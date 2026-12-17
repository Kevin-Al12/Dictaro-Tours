import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { receiptCode } from '@/lib/codes';
import { applyReceipt } from '@/lib/services/receipts';
import { AppError, handle, ok } from '@/lib/services/errors';

// Aplica el dinero que quedó a favor del cliente en un recibo ya hecho.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePermission(req, 'cobrar');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const { applications } = await req.json();
    const own = await prisma.receipt.findFirst({ where: { id: params.id, companyId: auth.companyId } });
    if (!own) throw new AppError('Recibo no encontrado', 404);
    const receipt = await prisma.$transaction((tx) => applyReceipt(tx, own.id, applications ?? []));
    await logAudit(req, 'recibo.aplicado', `aplicó el saldo a favor del recibo ${receiptCode(receipt.number)}`);
    return ok({ receipt });
  });
}
