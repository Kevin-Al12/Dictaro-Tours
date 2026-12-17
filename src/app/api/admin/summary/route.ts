import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/adminRoles';
import { can } from '@/lib/adminRoleConstants';
import { contractCode, drDay, drDayStart, round2 } from '@/lib/codes';
import { contractTotals } from '@/lib/services/contracts';
import { handle, ok } from '@/lib/services/errors';

// Inicio de bienes raíces y agua, y los avisos comunes de las tres empresas.
export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const { companyId, session } = auth;
    const money = can(session.role, 'cobrar') || can(session.role, 'reportes');
    const company = await prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    const monthStart = drDayStart(`${drDay().slice(0, 7)}-01`);
    const [pending, sequences, rate, receipts, expenses] = await Promise.all([
      prisma.pendingItem.findMany({ where: { status: 'pendiente', OR: [{ companyId }, { companyId: null }] }, orderBy: [{ dueDate: 'asc' }] }),
      prisma.ncfSequence.findMany({ where: { companyId, active: true, isTest: company.testMode } }),
      prisma.exchangeRate.findFirst({ orderBy: { date: 'desc' } }),
      prisma.receipt.findMany({ where: { companyId, status: 'activo', date: { gte: monthStart } }, select: { total: true, currency: true, exchangeRate: true } }),
      prisma.expense.findMany({ where: { companyId, status: 'activo', date: { gte: monthStart } }, select: { total: true } }),
    ]);
    const soon = new Date(Date.now() + 30 * 86_400_000);
    const alerts = sequences.flatMap((s) => {
      const left = s.last === null ? Infinity : s.last - s.next + 1;
      return [
        ...(left <= s.alertAt ? [`Quedan ${left} comprobantes ${s.type}`] : []),
        ...(s.expiresAt && s.expiresAt < soon ? [`La secuencia ${s.type} vence pronto`] : []),
      ];
    });
    const collected = round2(receipts.reduce((t, r) => t + r.total * (r.currency === 'USD' ? r.exchangeRate : 1), 0));
    const spent = round2(expenses.reduce((t, e) => t + e.total, 0));
    const base = { company: { name: company.name, kind: company.kind, testMode: company.testMode }, pendingCount: pending.length, pending: pending.slice(0, 5), alerts, rate: rate?.value ?? null, collected: money ? collected : null, spent: money ? spent : null };

    if (company.kind === 'inmuebles') {
      const [contracts, lots, prospects] = await Promise.all([
        prisma.contract.findMany({ where: { companyId }, include: { installments: true, client: { select: { name: true } }, lot: { select: { code: true } } } }),
        prisma.lot.groupBy({ by: ['status'], where: { companyId }, _count: { _all: true } }),
        prisma.prospect.count({ where: { companyId, stage: { in: ['interesado', 'visita', 'reserva'] } } }),
      ]);
      const rows = contracts.map((c) => ({ id: c.id, code: contractCode(c.number), client: c.client.name, lot: c.lot.code, ...contractTotals(c) }));
      const late = rows.filter((r) => r.overdue > 0).sort((a, b) => b.overdue - a.overdue);
      return ok({
        ...base, lots: Object.fromEntries(lots.map((l) => [l.status, l._count._all])), prospects, active: contracts.filter((c) => c.status === 'activo').length,
        balance: money ? round2(rows.reduce((t, r) => t + r.balance, 0)) : null, overdue: money ? round2(rows.reduce((t, r) => t + r.overdue, 0)) : null, late: money ? late.slice(0, 8) : [], lateCount: late.length,
      });
    }
    return ok(base);
  });
}
