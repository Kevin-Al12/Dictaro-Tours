import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission, requireSession } from '@/lib/adminRoles';
import { parseDay } from '@/lib/codes';
import { createDraft } from '@/lib/services/invoices';
import { handle, ok } from '@/lib/services/errors';

const PAGE = 50;

export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const sp = req.nextUrl.searchParams;
    const status = sp.get('status');
    const clientId = sp.get('clientId');
    const q = sp.get('q')?.trim();
    const page = Math.max(1, Number(sp.get('page')) || 1);
    const base = { companyId: auth.companyId };
    const number = q ? parseInt(q.replace(/\D/g, ''), 10) : NaN;
    const where = {
      ...base,
      ...(status ? { status: { in: status.split(',') } } : {}),
      ...(clientId ? { clientId } : {}),
      ...(q ? { OR: [{ client: { name: { contains: q } } }, { ncfNumber: { contains: q.toUpperCase() } }, ...(Number.isFinite(number) ? [{ number }] : [])] } : {}),
    };
    const [invoices, total, groups] = await Promise.all([
      prisma.invoice.findMany({ where, include: { client: true, items: true, payments: true }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * PAGE, take: PAGE }),
      prisma.invoice.count({ where }),
      prisma.invoice.groupBy({ by: ['status'], where: base, _count: { _all: true } }),
    ]);
    return ok({ invoices, total, pages: Math.max(1, Math.ceil(total / PAGE)), counts: Object.fromEntries(groups.map((g) => [g.status, g._count._all])) });
  });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, 'facturar');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const b = await req.json();
    const invoice = await createDraft({
      companyId: auth.companyId, clientId: b.clientId, items: b.items, docType: b.docType, currency: b.currency, exchangeRate: b.exchangeRate,
      notes: b.notes, dueDate: parseDay(b.dueDate), clientDocument: b.clientDocument, createdById: auth.session.adminId,
    });
    return ok({ invoice }, 201);
  });
}
