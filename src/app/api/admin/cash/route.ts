import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { drDay, drDayEnd, drDayStart, round2 } from '@/lib/codes';
import { formatPrice } from '@/lib/utils';
import { AppError, handle, money, ok } from '@/lib/services/errors';

const BILLS_DOP = [2000, 1000, 500, 200, 100, 50, 25, 10, 5, 1];
const BILLS_USD = [100, 50, 20, 10, 5, 1];

async function dayTotals(companyId: string, day: string) {
  const range = { gte: drDayStart(day), lt: drDayEnd(day) };
  const [receipts, expenses] = await Promise.all([
    prisma.receipt.findMany({ where: { companyId, date: range, status: 'activo' }, include: { client: { select: { name: true } } }, orderBy: { number: 'asc' } }),
    prisma.expense.findMany({ where: { companyId, date: range, status: 'activo' }, orderBy: { date: 'asc' } }),
  ]);
  const sum = (cur: string, k: 'cash' | 'transfer' | 'card' | 'check') => round2(receipts.filter((r) => r.currency === cur).reduce((s, r) => s + r[k], 0));
  const cashOut = round2(expenses.filter((e) => e.method === 'efectivo').reduce((s, e) => s + e.total, 0));
  return {
    receipts, expenses, cashOut,
    dop: { cash: sum('DOP', 'cash'), transfer: sum('DOP', 'transfer'), card: sum('DOP', 'card'), check: sum('DOP', 'check') },
    usd: { cash: sum('USD', 'cash'), transfer: sum('USD', 'transfer'), card: sum('USD', 'card'), check: sum('USD', 'check') },
  };
}

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, 'caja', 'reportes');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const raw = req.nextUrl.searchParams.get('day');
    const day = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : drDay();
    const [totals, close, history] = await Promise.all([
      dayTotals(auth.companyId, day),
      prisma.cashClose.findUnique({ where: { companyId_day: { companyId: auth.companyId, day } } }),
      prisma.cashClose.findMany({ where: { companyId: auth.companyId }, orderBy: { day: 'desc' }, take: 15 }),
    ]);
    return ok({ day, ...totals, close, history, bills: { dop: BILLS_DOP, usd: BILLS_USD } });
  });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, 'caja');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const b = await req.json();
    const day = String(b.day);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new AppError('Fecha inválida');
    const { companyId } = auth;
    if (await prisma.cashClose.findUnique({ where: { companyId_day: { companyId, day } } })) throw new AppError('Esta caja ya se cerró', 409);
    const t = await dayTotals(companyId, day);
    const count = (list: number[], src: Record<string, unknown> = {}) => round2(list.reduce((s, bill) => s + bill * Math.max(0, parseInt(String(src[bill] ?? 0), 10) || 0), 0));
    const opening = money(b.opening, 'fondo');
    const counted = count(BILLS_DOP, b.dop);
    const countedUsd = count(BILLS_USD, b.usd);
    const expected = round2(opening + t.dop.cash - t.cashOut);
    const close = await prisma.cashClose.create({
      data: {
        companyId, day, opening, expected, counted, expectedUsd: t.usd.cash, countedUsd, difference: round2(counted - expected),
        counts: { dop: b.dop ?? {}, usd: b.usd ?? {} }, notes: b.notes || null, closedBy: auth.session.name,
      },
    });
    await logAudit(req, 'caja.cerrada', `cerró la caja del ${day} con una diferencia de ${formatPrice(close.difference)}`);
    return ok({ close }, 201);
  });
}
