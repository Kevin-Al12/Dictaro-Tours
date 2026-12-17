import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { slugify } from '@/lib/utils';
import { AppError, handle, ok } from '@/lib/services/errors';

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, 'config');
  if (!auth.ok) return auth.response;
  return handle(async () => ok({ company: await prisma.company.findUnique({ where: { id: auth.companyId } }) }));
}

export async function PUT(req: NextRequest) {
  const auth = await requirePermission(req, 'config');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const b = await req.json();
    const pct = (v: unknown, label: string) => {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0 || n > 100) throw new AppError(`${label} debe estar entre 0 y 100`);
      return n / 100;
    };
    if (b.testMode === false) {
      const real = await prisma.ncfSequence.count({ where: { companyId: auth.companyId, isTest: false, active: true } });
      const current = await prisma.company.findUniqueOrThrow({ where: { id: auth.companyId } });
      if (current.testMode && (!b.rnc || !real)) throw new AppError('Para salir del modo prueba hacen falta el RNC y al menos una secuencia NCF real activa');
    }
    const company = await prisma.company.update({
      where: { id: auth.companyId },
      data: {
        name: b.name, legalName: b.legalName || null, rnc: b.rnc || null, address: b.address || null, phone: b.phone || null, email: b.email || null,
        logoUrl: b.logoUrl || null, itbisRate: pct(b.itbisRate, 'El ITBIS'), serviceRate: pct(b.serviceRate, 'El servicio'), testMode: b.testMode !== false,
      },
    });
    await logAudit(req, 'empresa.actualizada', `cambió los datos de ${company.name}${company.testMode ? ' (modo prueba)' : ' (modo real)'}`);
    return ok({ company });
  });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, 'config');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const { name, kind } = await req.json();
    if (!name?.trim() || !['agencia', 'inmuebles', 'agua'].includes(kind)) throw new AppError('Indica el nombre y el tipo de negocio');
    if (auth.session.companies !== '*') throw new AppError('Solo quien ve todas las empresas puede crear otra', 403);
    const id = slugify(name);
    if (!id || (await prisma.company.findUnique({ where: { id } }))) throw new AppError('Ya existe una empresa con ese nombre');
    const company = await prisma.company.create({ data: { id, name: name.trim(), kind, sort: await prisma.company.count() } });
    await logAudit(req, 'empresa.creada', `creó la empresa ${company.name}`);
    return ok({ company }, 201);
  });
}
