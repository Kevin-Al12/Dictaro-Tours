import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { invoiceCode } from '@/lib/codes';
import { voidInvoice } from '@/lib/services/invoices';
import { AppError, handle, ok } from '@/lib/services/errors';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePermission(req, 'anular');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const { voidReason, creditNote } = await req.json();
    const reason = String(voidReason ?? '').trim();
    if (!reason) throw new AppError('Debes indicar el motivo de anulación');
    const { invoice, note } = await prisma.$transaction((tx) => voidInvoice(tx, auth.companyId, params.id, reason, !!creditNote, auth.session.adminId));
    await logAudit(req, 'factura.anulada', `anuló la factura ${invoice.ncfNumber ?? invoiceCode(invoice.number)} de ${invoice.client.name}${note ? ` con la nota de crédito ${note.ncfNumber}` : ''} (${reason})`);
    return ok({ invoice, note });
  });
}
