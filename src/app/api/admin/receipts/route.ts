import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { parseDay, receiptCode } from '@/lib/codes';
import { formatPrice } from '@/lib/utils';
import { createReceipt } from '@/lib/services/receipts';
import { handle, ok } from '@/lib/services/errors';

const PAGE = 50;

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, 'cobrar', 'reportes');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const sp = req.nextUrl.searchParams;
    const q = sp.get('q')?.trim();
    const page = Math.max(1, Number(sp.get('page')) || 1);
    const number = q ? parseInt(q.replace(/\D/g, ''), 10) : NaN;
    const where = { companyId: auth.companyId, ...(q ? { OR: [{ client: { name: { contains: q } } }, { reference: { contains: q } }, ...(Number.isFinite(number) ? [{ number }] : [])] } : {}) };
    const [receipts, total] = await Promise.all([
      prisma.receipt.findMany({
        where, orderBy: { number: 'desc' }, skip: (page - 1) * PAGE, take: PAGE,
        include: { client: true, applications: { include: { invoice: { select: { number: true, ncfNumber: true, currency: true } }, installment: { select: { number: true, kind: true, contract: { select: { number: true } } } } } } },
      }),
      prisma.receipt.count({ where }),
    ]);
    return ok({ receipts, total, pages: Math.max(1, Math.ceil(total / PAGE)) });
  });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, 'cobrar');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const b = await req.json();
    const receipt = await prisma.$transaction((tx) => createReceipt(tx, {
      companyId: auth.companyId, clientId: b.clientId, concept: b.concept, date: parseDay(b.date), currency: b.currency, exchangeRate: b.exchangeRate,
      cash: b.cash, transfer: b.transfer, card: b.card, check: b.check, reference: b.reference, lateFee: b.lateFee, applications: b.applications,
      createdById: auth.session.adminId, createdBy: auth.session.name,
    }));
    await logAudit(req, 'recibo.creado', `registró el recibo ${receiptCode(receipt.number)} de ${receipt.client.name} por ${formatPrice(receipt.total, receipt.currency)}`);
    return ok({ receipt }, 201);
  });
}
