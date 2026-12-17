import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { computeLine, sumLines, type TaxType } from '@/lib/invoiceMath';
import { round2 } from '@/lib/codes';
import { AppError, money } from './errors';

type Tx = Prisma.TransactionClient;

// Los saldos traídos del sistema viejo se cobran, pero no son ventas nuevas.
export const NOT_OPENING = { OR: [{ origin: null }, { origin: { not: 'saldo_anterior' } }] };

export const DOC_TYPES = ['B01', 'B02', 'B14', 'B15', 'INT'];
const TAX_TYPES: TaxType[] = ['gravado', 'exento', 'hotel'];

export interface ItemInput {
  productId?: string | null; description: string; unitPrice: unknown; unitCost?: unknown;
  quantity: unknown; discount?: unknown; taxType?: string;
}

/** Arma las líneas y los totales. Todo se calcula aquí; nunca se confía en el navegador. */
export async function buildLines(companyId: string, items: ItemInput[], db: Tx | typeof prisma = prisma) {
  if (!Array.isArray(items) || items.length === 0) throw new AppError('Agrega al menos un producto o servicio');
  const company = await db.company.findUniqueOrThrow({ where: { id: companyId } });
  const ids = items.map((i) => i.productId).filter((x): x is string => !!x);
  const products = new Map((await db.product.findMany({ where: { id: { in: ids }, companyId } })).map((p) => [p.id, p]));

  const lines = items.map((it) => {
    const product = it.productId ? products.get(it.productId) : undefined;
    const description = String(it.description || product?.description || '').trim();
    if (!description) throw new AppError('Cada línea necesita una descripción');
    const quantity = Math.max(1, parseInt(String(it.quantity), 10) || 1);
    const unitPrice = money(it.unitPrice, 'precio');
    const discount = money(it.discount ?? 0, 'descuento');
    const taxType = (TAX_TYPES.includes(it.taxType as TaxType) ? it.taxType : product?.taxType ?? 'gravado') as TaxType;
    if (discount > unitPrice * quantity) throw new AppError('El descuento no puede pasar del importe de la línea');
    const unitCost = it.unitCost === undefined || it.unitCost === '' ? product?.cost ?? 0 : money(it.unitCost, 'costo');
    const a = computeLine({ unitPrice, quantity, discount, taxType }, company.itbisRate, company.serviceRate);
    return {
      a: { ...a, discount },
      row: {
        description, unitPrice, unitCost, quantity, discount, taxType,
        itbisRate: taxType === 'exento' ? 0 : company.itbisRate,
        itbis: a.itbis, serviceCharge: a.serviceCharge, subtotal: a.base, productId: product?.id ?? null,
      },
    };
  });
  return { rows: lines.map((l) => l.row), totals: sumLines(lines.map((l) => l.a)) };
}

export async function createDraft(opts: {
  companyId: string; clientId: string; items: ItemInput[]; createdById?: string | null; docType?: string;
  currency?: string; exchangeRate?: unknown; notes?: string | null; dueDate?: Date | null; quoteId?: string; origin?: string; clientDocument?: string | null;
}, tx: Tx | typeof prisma = prisma) {
  const client = await tx.client.findUnique({ where: { id: opts.clientId } });
  if (!client) throw new AppError('Selecciona un cliente', 404);
  const { rows, totals } = await buildLines(opts.companyId, opts.items, tx);
  const currency = opts.currency === 'USD' ? 'USD' : 'DOP';
  const rate = currency === 'USD' ? money(opts.exchangeRate, 'tasa') : 1;
  if (currency === 'USD' && rate <= 1) throw new AppError('Indica la tasa del dólar');
  return tx.invoice.create({
    data: {
      ...totals, companyId: opts.companyId, clientId: client.id, status: 'borrador', currency, exchangeRate: rate,
      docType: DOC_TYPES.includes(opts.docType ?? '') ? opts.docType! : 'B02',
      clientDocument: opts.clientDocument?.trim() || client.document || null,
      notes: opts.notes || null, dueDate: opts.dueDate ?? null, quoteId: opts.quoteId, origin: opts.origin,
      createdById: opts.createdById ?? null, items: { create: rows },
    },
    include: { items: true, client: true, payments: true },
  });
}

/** Toma el siguiente NCF del tipo. La condición sobre `next` evita que dos facturas usen el mismo. */
async function takeNcf(tx: Tx, companyId: string, type: string, isTest: boolean) {
  const seq = await tx.ncfSequence.findFirst({ where: { companyId, type, isTest, active: true }, orderBy: { createdAt: 'asc' } });
  if (!seq) throw new AppError(`No hay una secuencia ${type} activa. Cárgala en Impuestos → Secuencias NCF.`);
  if (seq.expiresAt && seq.expiresAt < new Date()) throw new AppError(`La secuencia ${type} está vencida`);
  if (seq.last !== null && seq.next > seq.last) throw new AppError(`Se acabaron los comprobantes ${type}. Pide más a la DGII.`);
  const taken = await tx.ncfSequence.updateMany({ where: { id: seq.id, next: seq.next }, data: { next: { increment: 1 } } });
  if (taken.count !== 1) throw new AppError('Otra factura tomó ese número al mismo tiempo. Intenta de nuevo.', 409);
  return { ncf: `${type}${String(seq.next).padStart(8, '0')}`, label: seq.label, expiresAt: seq.expiresAt };
}

async function nextInvoiceNumber(tx: Tx, companyId: string) {
  const last = await tx.invoice.aggregate({ _max: { number: true }, where: { companyId } });
  return (last._max.number ?? 0) + 1;
}

export async function emitInvoice(tx: Tx, companyId: string, id: string) {
  const inv = await tx.invoice.findFirst({ where: { id, companyId } });
  if (!inv) throw new AppError('Factura no encontrada', 404);
  if (inv.status !== 'borrador') throw new AppError('Solo se pueden emitir facturas en borrador');
  const company = await tx.company.findUniqueOrThrow({ where: { id: companyId } });

  let fiscal: { ncf: string; label: string; expiresAt: Date | null } | null = null;
  if (inv.docType !== 'INT') {
    const digits = (inv.clientDocument ?? '').replace(/\D/g, '');
    if (['B01', 'B14', 'B15'].includes(inv.docType) && ![9, 11].includes(digits.length)) {
      throw new AppError(`Para emitir ${inv.docType} el cliente necesita un RNC (9 dígitos) o cédula (11 dígitos)`);
    }
    fiscal = await takeNcf(tx, companyId, inv.docType, company.testMode);
  }
  return tx.invoice.update({
    where: { id },
    data: {
      number: await nextInvoiceNumber(tx, companyId), status: 'emitida', issueDate: new Date(), isTest: company.testMode,
      ncfNumber: fiscal?.ncf ?? null, ncfType: fiscal?.label ?? null, ncfExpiresAt: fiscal?.expiresAt ?? null,
    },
    include: { items: true, client: true, payments: true },
  });
}

/**
 * Anula una factura. Con `creditNote` genera una nota de crédito B04 por el total.
 * Lo que el cliente ya pagó queda a su favor en el recibo, listo para aplicarse a otra factura.
 */
export async function voidInvoice(tx: Tx, companyId: string, id: string, reason: string, creditNote: boolean, adminId: string) {
  const inv = await tx.invoice.findFirst({ where: { id, companyId }, include: { items: true, client: true, payments: true, applications: { include: { receipt: true } } } });
  if (!inv) throw new AppError('Factura no encontrada', 404);
  if (inv.status === 'anulada') throw new AppError('Esta factura ya está anulada');
  if (inv.kind === 'nota_credito') throw new AppError('Una nota de crédito no se anula desde aquí');
  if (inv.status === 'borrador') throw new AppError('Un borrador se elimina, no se anula');
  if (inv.payments.some((p) => !p.receiptId)) throw new AppError('Esta factura tiene pagos sin recibo. Revísalos antes de anular.');

  for (const a of inv.applications) {
    if (a.receipt.status !== 'activo') continue;
    await tx.receipt.update({ where: { id: a.receiptId }, data: { applied: round2(Math.max(0, a.receipt.applied - convert(a.amount, inv.currency, a.receipt))) } });
    await tx.receiptApplication.delete({ where: { id: a.id } });
  }
  await tx.payment.deleteMany({ where: { invoiceId: id } });

  let note = null;
  if (creditNote) {
    if (!inv.ncfNumber) throw new AppError('Solo una factura con NCF lleva nota de crédito');
    const company = await tx.company.findUniqueOrThrow({ where: { id: companyId } });
    const f = await takeNcf(tx, companyId, 'B04', company.testMode);
    note = await tx.invoice.create({
      data: {
        companyId, kind: 'nota_credito', docType: 'B04', status: 'aplicada', number: await nextInvoiceNumber(tx, companyId),
        ncfNumber: f.ncf, ncfType: f.label, ncfExpiresAt: f.expiresAt, isTest: company.testMode,
        clientId: inv.clientId, clientDocument: inv.clientDocument, currency: inv.currency, exchangeRate: inv.exchangeRate,
        subtotal: inv.subtotal, taxed: inv.taxed, exempt: inv.exempt, itbis: inv.itbis, serviceCharge: inv.serviceCharge, discount: inv.discount, total: inv.total,
        notes: `Modifica la factura ${inv.ncfNumber}. ${reason}`, relatedInvoiceId: inv.id, createdById: adminId,
        items: { create: inv.items.map(({ id: _i, invoiceId: _v, ...rest }) => rest) },
      },
    });
  }
  // Lo vendido de agua vuelve al inventario y los botellones entregados se descuentan al cliente.
  for (const m of await tx.stockMovement.findMany({ where: { refId: id, type: 'venta' } })) {
    await tx.stockMovement.create({ data: { companyId, productId: m.productId, type: 'anulacion', quantity: -m.quantity, refId: id, note: reason } });
  }
  for (const m of await tx.bottleMovement.findMany({ where: { refId: id } })) {
    await tx.bottleMovement.create({ data: { companyId, clientId: m.clientId, delivered: -m.delivered, returned: -m.returned, note: 'Venta anulada', refId: id } });
  }
  const invoice = await tx.invoice.update({
    where: { id }, data: { status: 'anulada', voidReason: reason, voidedAt: new Date(), amountPaid: 0 }, include: { client: true },
  });
  return { invoice, note };
}

/** Pasa un monto en la moneda del documento a la moneda del recibo. */
export function convert(amount: number, docCurrency: string, receipt: { currency: string; exchangeRate: number }) {
  if (docCurrency === receipt.currency) return amount;
  return round2(docCurrency === 'DOP' ? amount / receipt.exchangeRate : amount * receipt.exchangeRate);
}
