import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission, requireSession } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { contractCode, drDay, parseDay, round2 } from '@/lib/codes';
import { buildPlan } from '@/lib/loan';
import { formatPrice } from '@/lib/utils';
import { contractTotals } from '@/lib/services/contracts';
import { AppError, handle, money, ok } from '@/lib/services/errors';

export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const q = req.nextUrl.searchParams.get('q')?.trim();
    const contracts = await prisma.contract.findMany({
      where: {
        companyId: auth.companyId,
        ...(q ? { OR: [{ client: { name: { contains: q } } }, { lot: { code: { contains: q } } }, { lot: { project: { name: { contains: q } } } }] } : {}),
      },
      include: { client: { select: { id: true, name: true, phone: true } }, lot: { include: { project: { select: { name: true } } } }, installments: true },
      orderBy: { number: 'desc' },
    });
    return ok({ contracts: contracts.map(({ installments, ...c }) => ({ ...c, ...contractTotals({ ...c, installments }) })) });
  });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, 'ventas');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const b = await req.json();
    const { companyId } = auth;
    const price = money(b.price, 'precio'), separation = money(b.separation, 'monto de separación'), downPayment = money(b.downPayment, 'inicial');
    if (price <= 0) throw new AppError('Indica el precio del solar');
    if (Math.max(separation, downPayment) > price) throw new AppError('El inicial no puede pasar del precio');
    const int = (v: unknown, max: number) => Math.min(max, Math.max(0, parseInt(String(v ?? 0), 10) || 0));
    const pct = (v: unknown) => {
      const n = Number(v ?? 0);
      if (!Number.isFinite(n) || n < 0 || n > 100) throw new AppError('El interés y la mora van de 0 a 100');
      return n / 100;
    };
    const start = parseDay(b.date) ?? new Date();
    const installmentsNo = int(b.installmentsNo, 480);
    const plan = buildPlan({ price, separation, downPayment, downMonths: int(b.downMonths, 60), installmentsNo, annualRate: pct(b.annualRate), start: drDay(start) });
    if (plan.financed > 0 && installmentsNo === 0) throw new AppError('Indica en cuántas cuotas se paga el balance');

    const contract = await prisma.$transaction(async (tx) => {
      const lot = await tx.lot.findFirst({ where: { id: b.lotId, companyId } });
      if (!lot) throw new AppError('Selecciona un solar', 404);
      if (!(await tx.client.findUnique({ where: { id: b.clientId ?? '' } }))) throw new AppError('Selecciona un cliente', 404);
      // La condición sobre el estado evita vender el mismo solar dos veces.
      const taken = await tx.lot.updateMany({ where: { id: lot.id, status: { in: ['disponible', 'reservado'] } }, data: { status: 'vendido' } });
      if (taken.count !== 1) throw new AppError(lot.status === 'vendido' ? 'Ese solar ya está vendido' : 'Confirma primero si ese solar está disponible');
      const last = await tx.contract.aggregate({ _max: { number: true }, where: { companyId } });
      return tx.contract.create({
        data: {
          companyId, number: (last._max.number ?? 0) + 1, date: start, lotId: lot.id, clientId: b.clientId, seller: b.seller || null,
          price, separation, downPayment: round2(Math.max(downPayment, separation)), financed: plan.financed, installmentsNo, annualRate: pct(b.annualRate),
          monthlyPayment: plan.monthly, lateFeePct: pct(b.lateFeePct), graceDays: int(b.graceDays, 60), notes: b.notes || null,
          installments: { create: plan.rows.map((r) => ({ ...r, dueDate: parseDay(r.dueDate)! })) },
        },
        include: { client: true, lot: true },
      });
    });
    await logAudit(req, 'contrato.creado', `creó el contrato ${contractCode(contract.number)} de ${contract.client.name} por el solar ${contract.lot.code} en ${formatPrice(price)}`);
    return ok({ contract }, 201);
  });
}
