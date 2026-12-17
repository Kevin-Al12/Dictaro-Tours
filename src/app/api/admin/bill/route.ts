import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { drDay } from '@/lib/codes';
import { createDraft } from '@/lib/services/invoices';
import { AppError, handle, ok } from '@/lib/services/errors';

// Convierte una póliza o una asesoría en factura (borrador) desde su propia ficha.
export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, 'facturar', 'ventas');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const { kind, id } = await req.json();
    const { companyId, session } = auth;
    const invoice = await prisma.$transaction(async (tx) => {
      if (kind === 'poliza') {
        const p = await tx.policy.findFirst({ where: { id, companyId }, include: { plan: true } });
        if (!p) throw new AppError('Póliza no encontrada', 404);
        if (p.invoiceId) throw new AppError('Esta póliza ya tiene factura');
        if (p.premium <= 0) throw new AppError('Ponle el precio a la póliza antes de facturarla');
        const inv = await createDraft({
          companyId, clientId: p.clientId, origin: 'seguro', createdById: session.adminId,
          // Pendiente de confirmar con el contador: el seguro se factura como exento.
          items: [{ description: `Seguro de viaje${p.plan ? ` ${p.plan.name}` : ''} · ${drDay(p.startDate)} a ${drDay(p.endDate)}${p.travelers ? ` · ${p.travelers}` : ''}`, unitPrice: p.premium, unitCost: p.cost, quantity: 1, taxType: 'exento' }],
        }, tx);
        await tx.policy.update({ where: { id }, data: { invoiceId: inv.id } });
        return inv;
      }
      if (kind === 'asesoria') {
        const a = await tx.advisory.findFirst({ where: { id, companyId } });
        if (!a) throw new AppError('Asesoría no encontrada', 404);
        if (a.invoiceId) throw new AppError('Esta asesoría ya tiene factura');
        if (a.amount <= 0) throw new AppError('Ponle el monto a la asesoría antes de facturarla');
        const inv = await createDraft({ companyId, clientId: a.clientId, origin: 'asesoria', createdById: session.adminId, items: [{ description: `Asesoría: ${a.service}`, unitPrice: a.amount, unitCost: 0, quantity: 1, taxType: 'gravado' }] }, tx);
        await tx.advisory.update({ where: { id }, data: { invoiceId: inv.id } });
        return inv;
      }
      throw new AppError('Tipo no válido');
    });
    return ok({ invoice }, 201);
  });
}
