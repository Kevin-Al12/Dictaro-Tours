import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { drDay, drDayEnd, drDayStart, round2 } from '@/lib/codes';
import { contractTotals } from '@/lib/services/contracts';
import { handle, ok } from '@/lib/services/errors';

// Informe para accionistas: vendido, cobrado y por cobrar de cada proyecto.
export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, 'reportes');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const sp = req.nextUrl.searchParams;
    const valid = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
    const from = valid(sp.get('from')) ?? `${drDay().slice(0, 4)}-01-01`;
    const to = valid(sp.get('to')) ?? drDay();
    const range = { gte: drDayStart(from), lt: drDayEnd(to) };
    const { companyId } = auth;
    const [projects, applied, expenses] = await Promise.all([
      prisma.project.findMany({ where: { companyId }, include: { lots: { include: { contracts: { where: { status: { not: 'cancelado' } }, include: { installments: true } } } } }, orderBy: { name: 'asc' } }),
      prisma.receiptApplication.findMany({ where: { installmentId: { not: null }, receipt: { companyId, status: 'activo', date: range } }, include: { installment: { include: { contract: { include: { lot: { select: { projectId: true } } } } } } } }),
      prisma.expense.aggregate({ _sum: { total: true }, where: { companyId, status: 'activo', date: range } }),
    ]);
    const rows = projects.map((p) => {
      const contracts = p.lots.flatMap((l) => l.contracts);
      const totals = contracts.map((c) => contractTotals(c));
      return {
        id: p.id, name: p.name, legalEntity: p.legalEntity, lots: p.lots.length, sold: p.lots.filter((l) => l.status === 'vendido').length, available: p.lots.filter((l) => l.status === 'disponible').length,
        soldAmount: round2(contracts.filter((c) => c.date >= range.gte && c.date < range.lt).reduce((s, c) => s + c.price, 0)),
        collected: round2(applied.filter((a) => a.installment?.contract.lot.projectId === p.id).reduce((s, a) => s + a.amount, 0)),
        balance: round2(totals.reduce((s, t) => s + t.balance, 0)), overdue: round2(totals.reduce((s, t) => s + t.overdue, 0)),
      };
    });
    return ok({ from, to, rows, expenses: expenses._sum.total ?? 0 });
  });
}
