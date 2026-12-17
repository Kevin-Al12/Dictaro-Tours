import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { receiptCode } from '@/lib/codes';
import { voidReceipt } from '@/lib/services/receipts';
import { AppError, handle, ok } from '@/lib/services/errors';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePermission(req, 'anular');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const reason = String((await req.json()).reason ?? '').trim();
    if (!reason) throw new AppError('Indica el motivo');
    const receipt = await prisma.$transaction((tx) => voidReceipt(tx, auth.companyId, params.id, reason));
    await logAudit(req, 'recibo.anulado', `anuló el recibo ${receiptCode(receipt.number)} de ${receipt.client.name} (${reason})`);
    return ok({ receipt });
  });
}
