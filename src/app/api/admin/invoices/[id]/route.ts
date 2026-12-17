import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission, requireSession } from '@/lib/adminRoles';
import { parseDay } from '@/lib/codes';
import { buildLines, DOC_TYPES } from '@/lib/services/invoices';
import { AppError, handle, money, ok } from '@/lib/services/errors';

type Ctx = { params: { id: string } };

async function draft(id: string, companyId: string) {
  const inv = await prisma.invoice.findFirst({ where: { id, companyId } });
  if (!inv) throw new AppError('Factura no encontrada', 404);
  if (inv.status !== 'borrador') throw new AppError('Una factura emitida no se puede cambiar ni eliminar');
  return inv;
}

export async function GET(req: NextRequest, { params }: Ctx) {
  const auth = await requireSession(req);
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const invoice = await prisma.invoice.findFirst({
      where: { id: params.id, companyId: auth.companyId },
      include: {
        client: true, items: true, payments: { orderBy: { receivedAt: 'desc' }, include: { receipt: { select: { id: true, number: true } } } },
        quote: { include: { booking: true } }, createdBy: { select: { name: true } },
        relatedInvoice: { select: { id: true, ncfNumber: true, number: true } }, creditNotes: { select: { id: true, ncfNumber: true } },
      },
    });
    if (!invoice) throw new AppError('Factura no encontrada', 404);
    const company = await prisma.company.findUnique({ where: { id: auth.companyId } });
    return ok({ invoice: { ...invoice, balanceDue: invoice.total - invoice.amountPaid }, company });
  });
}

export async function PUT(req: NextRequest, { params }: Ctx) {
  const auth = await requirePermission(req, 'facturar');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const existing = await draft(params.id, auth.companyId);
    const b = await req.json();
    const { rows, totals } = await buildLines(auth.companyId, b.items);
    const currency = b.currency === 'USD' ? 'USD' : 'DOP';
    const exchangeRate = currency === 'USD' ? money(b.exchangeRate, 'tasa') : 1;
    if (currency === 'USD' && exchangeRate <= 1) throw new AppError('Indica la tasa del dólar');
    const [, invoice] = await prisma.$transaction([
      prisma.invoiceItem.deleteMany({ where: { invoiceId: existing.id } }),
      prisma.invoice.update({
        where: { id: existing.id },
        data: {
          ...totals, currency, exchangeRate, clientId: b.clientId || existing.clientId, clientDocument: b.clientDocument?.trim() || null,
          docType: DOC_TYPES.includes(b.docType) ? b.docType : existing.docType,
          notes: b.notes || null, dueDate: parseDay(b.dueDate), items: { create: rows },
        },
        include: { items: true, client: true },
      }),
    ]);
    return ok({ invoice });
  });
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const auth = await requirePermission(req, 'facturar');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    await draft(params.id, auth.companyId);
    await prisma.$transaction([
      prisma.policy.updateMany({ where: { invoiceId: params.id }, data: { invoiceId: null } }),
      prisma.advisory.updateMany({ where: { invoiceId: params.id }, data: { invoiceId: null } }),
      prisma.invoice.delete({ where: { id: params.id } }),
    ]);
    return ok({ success: true });
  });
}
