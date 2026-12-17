import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { contractCode, invoiceCode, round2 } from '@/lib/codes';
import { lateFee } from '@/lib/loan';
import { handle, ok } from '@/lib/services/errors';

// Todo lo que un cliente debe en esta empresa, del más viejo al más nuevo.
export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, 'cobrar');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const clientId = req.nextUrl.searchParams.get('clientId') ?? '';
    const { companyId } = auth;
    const [invoices, installments, receipts] = await Promise.all([
      prisma.invoice.findMany({ where: { companyId, clientId, status: { in: ['emitida', 'pagada_parcial'] } }, orderBy: { issueDate: 'asc' } }),
      prisma.installment.findMany({ where: { contract: { companyId, clientId, status: 'activo' } }, include: { contract: { include: { lot: true } } }, orderBy: { dueDate: 'asc' } }),
      prisma.receipt.findMany({ where: { companyId, clientId, status: 'activo' } }),
    ]);
    const items = [
      ...invoices.map((i) => ({ key: i.id, invoiceId: i.id, label: i.ncfNumber ?? invoiceCode(i.number), currency: i.currency, dueDate: i.dueDate ?? i.issueDate, balance: round2(i.total - i.amountPaid), lateFee: 0 })),
      ...installments.map((q) => ({
        key: q.id, installmentId: q.id, label: `${contractCode(q.contract.number)} · solar ${q.contract.lot.code} · ${q.kind === 'cuota' ? 'cuota' : q.kind.replace('_', ' ')} ${q.number}`,
        currency: 'DOP', dueDate: q.dueDate, balance: round2(q.amount - q.paid), lateFee: lateFee(q.amount - q.paid, q.dueDate, q.contract.lateFeePct, q.contract.graceDays),
      })),
    ].filter((x) => x.balance > 0.005);
    const credit = receipts
      .map((r) => ({ id: r.id, number: r.number, currency: r.currency, available: round2(r.total - r.applied - r.lateFee) }))
      .filter((r) => r.available > 0.005);
    return ok({ items, credit });
  });
}
