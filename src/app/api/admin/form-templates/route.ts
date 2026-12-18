import { NextRequest } from 'next/server';
import { requirePermission, requireSession } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { ensureTemplates } from '@/lib/formTemplates';
import { prisma } from '@/lib/prisma';
import { AppError, handle, ok } from '@/lib/services/errors';

// Lista de formularios con cuántas solicitudes tiene cada uno.
export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (!auth.ok) return auth.response;
  return handle(async () => {
    await ensureTemplates(auth.companyId);
    const [templates, counts] = await Promise.all([
      prisma.formTemplate.findMany({ where: { companyId: auth.companyId }, orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }] }),
      prisma.visaForm.groupBy({ by: ['type'], where: { companyId: auth.companyId }, _count: { _all: true } }),
    ]);
    return ok({
      templates: templates.map((t) => ({
        id: t.id, code: t.code, name: t.name, flag: t.flag || null, published: t.published, updatedAt: t.updatedAt,
        questions: (t.sections as { fields: unknown[] }[]).reduce((n, s) => n + (s.fields?.length ?? 0), 0),
        requests: counts.find((c) => c.type === t.id)?._count._all ?? 0,
      })),
    });
  });
}

// Formulario nuevo, vacío, con una sección para empezar.
export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, 'config');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const b = await req.json();
    const name = String(b.name ?? '').trim().slice(0, 150);
    const code = String(b.code ?? '').trim().toUpperCase().replace(/\s+/g, '-').slice(0, 60);
    if (!name) throw new AppError('Falta la descripción');
    if (!code) throw new AppError('Falta el código');
    if (await prisma.formTemplate.findFirst({ where: { companyId: auth.companyId, code } })) throw new AppError('Ya existe un formulario con ese código', 409);
    const last = await prisma.formTemplate.aggregate({ where: { companyId: auth.companyId }, _max: { sort: true } });
    const t = await prisma.formTemplate.create({
      data: { companyId: auth.companyId, code, name, published: false, sections: [{ title: 'Informaciones generales', fields: [] }], bring: [], sort: (last._max.sort ?? 0) + 1 },
    });
    await logAudit(req, 'formulario.plantilla.creada', `creó el formulario ${code}`);
    return ok({ template: { id: t.id } }, 201);
  });
}
