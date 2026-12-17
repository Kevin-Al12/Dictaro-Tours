import { NextRequest } from 'next/server';
import { randomBytes } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { requirePermission, requireSession } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { contractCode } from '@/lib/codes';
import { contractTotals } from '@/lib/services/contracts';
import { AppError, handle, ok } from '@/lib/services/errors';

type Ctx = { params: { id: string } };

async function find(id: string, companyId: string) {
  const c = await prisma.contract.findFirst({
    where: { id, companyId },
    include: {
      client: true, lot: { include: { project: true } },
      installments: { orderBy: { number: 'asc' }, include: { applications: { include: { receipt: { select: { number: true, date: true, status: true } } } } } },
    },
  });
  if (!c) throw new AppError('Contrato no encontrado', 404);
  return c;
}

export async function GET(req: NextRequest, { params }: Ctx) {
  const auth = await requireSession(req);
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const contract = await find(params.id, auth.companyId);
    const company = await prisma.company.findUnique({ where: { id: auth.companyId } });
    return ok({ contract: { ...contract, ...contractTotals(contract) }, company });
  });
}

// { action: 'enlace' } genera el enlace de firma; { action: 'cancelar', reason } cancela y libera el solar.
export async function POST(req: NextRequest, { params }: Ctx) {
  const body = await req.json().catch(() => ({}));
  const auth = await requirePermission(req, body.action === 'cancelar' ? 'anular' : 'ventas');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const c = await find(params.id, auth.companyId);
    if (body.action === 'enlace') {
      if (c.signedAt) throw new AppError('Este contrato ya está firmado');
      const signToken = c.signToken ?? randomBytes(24).toString('base64url');
      await prisma.contract.update({ where: { id: c.id }, data: { signToken } });
      return ok({ path: `/firma/${signToken}` });
    }
    if (body.action === 'cancelar') {
      const reason = String(body.reason ?? '').trim();
      if (!reason) throw new AppError('Indica el motivo');
      if (c.status === 'cancelado') throw new AppError('Este contrato ya está cancelado');
      await prisma.$transaction([
        prisma.contract.update({ where: { id: c.id }, data: { status: 'cancelado', signToken: null, notes: [c.notes, `Cancelado: ${reason}`].filter(Boolean).join('\n') } }),
        prisma.lot.update({ where: { id: c.lotId }, data: { status: 'disponible' } }),
      ]);
      await logAudit(req, 'contrato.cancelado', `canceló el contrato ${contractCode(c.number)} de ${c.client.name} (${reason})`);
      return ok({ success: true });
    }
    throw new AppError('Acción no válida');
  });
}
