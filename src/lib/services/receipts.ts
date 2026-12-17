import type { Prisma, Receipt } from '@prisma/client';
import { round2 } from '@/lib/codes';
import { AppError, money } from './errors';
import { convert } from './invoices';

type Tx = Prisma.TransactionClient;
export interface ApplicationInput { invoiceId?: string; installmentId?: string; amount: unknown }

const methodOf = (r: Receipt) => {
  const used = (['cash', 'transfer', 'card', 'check'] as const).filter((m) => r[m] > 0);
  const label = { cash: 'efectivo', transfer: 'transferencia', card: 'tarjeta', check: 'cheque' };
  return used.length === 1 ? label[used[0]] : 'mixto';
};

/** Aplica dinero del recibo a facturas o cuotas. El saldo de cada una baja aquí y solo aquí. */
export async function applyReceipt(tx: Tx, receiptId: string, apps: ApplicationInput[]) {
  let receipt = await tx.receipt.findUniqueOrThrow({ where: { id: receiptId } });
  if (receipt.status !== 'activo') throw new AppError('El recibo está anulado');
  const contracts = new Set<string>();

  for (const app of apps) {
    const amount = money(app.amount);
    if (amount <= 0) continue;
    let currency = 'DOP';

    if (app.invoiceId) {
      const inv = await tx.invoice.findFirst({ where: { id: app.invoiceId, companyId: receipt.companyId, clientId: receipt.clientId } });
      if (!inv) throw new AppError('La factura no es de este cliente', 404);
      if (!['emitida', 'pagada_parcial'].includes(inv.status)) throw new AppError('Solo se puede cobrar una factura emitida con saldo');
      const paid = round2(inv.amountPaid + amount);
      if (paid > inv.total + 0.005) throw new AppError('El pago excede el saldo pendiente de la factura');
      // La condición sobre amountPaid evita que dos cobros a la vez pasen del saldo.
      const done = await tx.invoice.updateMany({
        where: { id: inv.id, amountPaid: inv.amountPaid },
        data: { amountPaid: paid, status: paid >= inv.total - 0.005 ? 'pagada' : 'pagada_parcial' },
      });
      if (done.count !== 1) throw new AppError('Otra persona cobró esta factura al mismo tiempo. Intenta de nuevo.', 409);
      currency = inv.currency;
      await tx.payment.create({ data: { amount, method: methodOf(receipt), reference: receipt.reference, receivedAt: receipt.date, invoiceId: inv.id, receivedById: receipt.createdById, receiptId } });
    } else if (app.installmentId) {
      const q = await tx.installment.findUnique({ where: { id: app.installmentId }, include: { contract: true } });
      if (!q || q.contract.clientId !== receipt.clientId || q.contract.companyId !== receipt.companyId) throw new AppError('La cuota no es de este cliente', 404);
      if (q.contract.status === 'cancelado') throw new AppError('El contrato está cancelado');
      const paid = round2(q.paid + amount);
      if (paid > q.amount + 0.005) throw new AppError(`El pago excede el saldo de la cuota ${q.number}`);
      const done = await tx.installment.updateMany({ where: { id: q.id, paid: q.paid }, data: { paid } });
      if (done.count !== 1) throw new AppError('Otra persona cobró esta cuota al mismo tiempo. Intenta de nuevo.', 409);
      contracts.add(q.contractId);
    } else continue;

    await tx.receiptApplication.create({ data: { receiptId, invoiceId: app.invoiceId || null, installmentId: app.installmentId || null, amount } });
    const applied = round2(receipt.applied + convert(amount, currency, receipt));
    if (applied + receipt.lateFee > receipt.total + 0.015) throw new AppError('Lo aplicado pasa del monto del recibo');
    receipt = await tx.receipt.update({ where: { id: receiptId }, data: { applied } });
  }
  for (const id of Array.from(contracts)) await refreshContract(tx, id);
  return receipt;
}

export async function refreshContract(tx: Tx, contractId: string) {
  const c = await tx.contract.findUniqueOrThrow({ where: { id: contractId }, include: { installments: true } });
  if (c.status === 'cancelado') return;
  const left = c.installments.reduce((s, q) => s + q.amount - q.paid, 0);
  await tx.contract.update({ where: { id: contractId }, data: { status: left <= 0.01 ? 'saldado' : 'activo' } });
}

export async function createReceipt(tx: Tx, o: {
  companyId: string; clientId: string; concept?: string; date?: Date | null; currency?: string; exchangeRate?: unknown;
  cash?: unknown; transfer?: unknown; card?: unknown; check?: unknown; reference?: string | null; lateFee?: unknown;
  applications?: ApplicationInput[]; createdById: string; createdBy: string;
}) {
  const client = await tx.client.findUnique({ where: { id: o.clientId } });
  if (!client) throw new AppError('Selecciona un cliente', 404);
  const cash = money(o.cash), transfer = money(o.transfer), card = money(o.card), check = money(o.check), lateFee = money(o.lateFee, 'cargo por mora');
  const total = round2(cash + transfer + card + check);
  if (total <= 0) throw new AppError('Indica cuánto pagó el cliente');
  if (lateFee > total) throw new AppError('La mora no puede pasar del monto del recibo');
  const currency = o.currency === 'USD' ? 'USD' : 'DOP';
  const exchangeRate = currency === 'USD' || o.exchangeRate ? money(o.exchangeRate || 1, 'tasa') : 1;
  if (currency === 'USD' && exchangeRate <= 1) throw new AppError('Indica la tasa del dólar');
  const last = await tx.receipt.aggregate({ _max: { number: true }, where: { companyId: o.companyId } });
  const receipt = await tx.receipt.create({
    data: {
      companyId: o.companyId, clientId: client.id, number: (last._max.number ?? 0) + 1, date: o.date ?? new Date(),
      concept: o.concept?.trim() || 'Pago', currency, exchangeRate, cash, transfer, card, check, lateFee, total,
      reference: o.reference || null, createdById: o.createdById, createdBy: o.createdBy,
    },
  });
  await applyReceipt(tx, receipt.id, o.applications ?? []);
  return tx.receipt.findUniqueOrThrow({ where: { id: receipt.id }, include: { client: true, applications: { include: { invoice: true, installment: true } } } });
}

/** Anula el recibo y devuelve el saldo a las facturas y cuotas que había cubierto. */
export async function voidReceipt(tx: Tx, companyId: string, id: string, reason: string) {
  const r = await tx.receipt.findFirst({ where: { id, companyId }, include: { applications: true, client: true } });
  if (!r) throw new AppError('Recibo no encontrado', 404);
  if (r.status === 'anulado') throw new AppError('Este recibo ya está anulado');
  const contracts = new Set<string>();
  for (const a of r.applications) {
    if (a.invoiceId) {
      const inv = await tx.invoice.findUniqueOrThrow({ where: { id: a.invoiceId } });
      const paid = round2(Math.max(0, inv.amountPaid - a.amount));
      await tx.invoice.update({ where: { id: inv.id }, data: { amountPaid: paid, ...(inv.status === 'anulada' ? {} : { status: paid > 0 ? 'pagada_parcial' : 'emitida' }) } });
    }
    if (a.installmentId) {
      const q = await tx.installment.findUniqueOrThrow({ where: { id: a.installmentId } });
      await tx.installment.update({ where: { id: q.id }, data: { paid: round2(Math.max(0, q.paid - a.amount)) } });
      contracts.add(q.contractId);
    }
  }
  await tx.payment.deleteMany({ where: { receiptId: id } });
  for (const c of Array.from(contracts)) await refreshContract(tx, c);
  return tx.receipt.update({ where: { id }, data: { status: 'anulado', voidReason: reason, voidedAt: new Date(), applied: 0 }, include: { client: true } });
}
