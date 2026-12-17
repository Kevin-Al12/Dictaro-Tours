import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { contractCode } from '@/lib/codes';
import { AppError, handle, ok } from '@/lib/services/errors';

type Ctx = { params: { token: string } };

async function find(token: string) {
  const c = token.length >= 30 ? await prisma.contract.findUnique({ where: { signToken: token }, include: { client: true, lot: { include: { project: true } }, installments: { orderBy: { number: 'asc' } } } }) : null;
  if (!c || c.status === 'cancelado') throw new AppError('Este enlace no es válido', 404);
  return c;
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  return handle(async () => {
    const c = await find(params.token);
    const company = await prisma.company.findUnique({ where: { id: c.companyId }, select: { name: true, legalName: true, rnc: true } });
    return ok({
      code: contractCode(c.number), company, client: c.client.name, lot: c.lot.code, project: c.lot.project.name, date: c.date, price: c.price, downPayment: c.downPayment,
      financed: c.financed, installmentsNo: c.installmentsNo, monthlyPayment: c.monthlyPayment, annualRate: c.annualRate, lateFeePct: c.lateFeePct, graceDays: c.graceDays,
      signedAt: c.signedAt, signedName: c.signedName, installments: c.installments.map(({ number, kind, dueDate, amount }) => ({ number, kind, dueDate, amount })),
    });
  });
}

export async function POST(req: NextRequest, { params }: Ctx) {
  return handle(async () => {
    const c = await find(params.token);
    const { name, accept } = await req.json();
    if (!accept || String(name ?? '').trim().length < 5) throw new AppError('Escribe tu nombre completo y acepta el contrato');
    const done = await prisma.contract.updateMany({ where: { id: c.id, signedAt: null }, data: { signedName: String(name).trim().slice(0, 120), signedAt: new Date() } });
    if (done.count !== 1) throw new AppError('Este contrato ya fue firmado', 409);
    await prisma.auditLog.create({ data: { actorName: c.client.name, action: 'contrato.firmado', detail: `firmó por enlace el contrato ${contractCode(c.number)}`, companyId: c.companyId } });
    return ok({ success: true });
  });
}
