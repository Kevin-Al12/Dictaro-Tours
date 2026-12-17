import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { createDraft } from '@/lib/services/invoices';
import { AppError, handle, ok } from '@/lib/services/errors';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePermission(req, 'facturar', 'ventas');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const quote = await prisma.quote.findFirst({ where: { id: params.id, companyId: auth.companyId }, include: { items: true, invoice: true } });
    if (!quote) throw new AppError('Cotización no encontrada', 404);
    if (quote.status !== 'aceptada') throw new AppError('Solo se pueden convertir cotizaciones aceptadas');
    if (quote.invoice) throw new AppError('Esta cotización ya fue convertida a factura', 409);
    // Sin taxType: cada línea toma el impuesto configurado en su producto.
    const invoice = await createDraft({
      companyId: auth.companyId, clientId: quote.clientId, quoteId: quote.id, createdById: auth.session.adminId,
      items: quote.items.map(({ productId, description, unitPrice, unitCost, quantity }) => ({ productId, description, unitPrice, unitCost, quantity })),
    });
    return ok({ invoice }, 201);
  });
}
