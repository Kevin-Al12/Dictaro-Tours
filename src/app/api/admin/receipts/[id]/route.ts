import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { AppError, handle, ok } from '@/lib/services/errors';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePermission(req, 'cobrar', 'reportes');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const receipt = await prisma.receipt.findFirst({
      where: { id: params.id, companyId: auth.companyId },
      include: {
        client: true,
        applications: { include: { invoice: { select: { id: true, number: true, ncfNumber: true, currency: true, total: true, amountPaid: true } }, installment: { include: { contract: { include: { lot: { include: { project: true } } } } } } } },
      },
    });
    if (!receipt) throw new AppError('Recibo no encontrado', 404);
    return ok({ receipt });
  });
}
