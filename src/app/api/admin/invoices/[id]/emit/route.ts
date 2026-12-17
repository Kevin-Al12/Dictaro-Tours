import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { invoiceCode } from '@/lib/codes';
import { formatPrice } from '@/lib/utils';
import { emitInvoice } from '@/lib/services/invoices';
import { handle, ok } from '@/lib/services/errors';

// e-CF: cuando se elija el proveedor certificado, aquí se envía la factura ya emitida
// y se guardan el e-NCF, el código de seguridad y el QR que devuelva.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePermission(req, 'facturar');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const invoice = await prisma.$transaction((tx) => emitInvoice(tx, auth.companyId, params.id));
    await logAudit(req, 'factura.emitida', `emitió la factura ${invoice.ncfNumber ?? invoiceCode(invoice.number)} a ${invoice.client.name} por ${formatPrice(invoice.total, invoice.currency)}`);
    return ok({ invoice });
  });
}
