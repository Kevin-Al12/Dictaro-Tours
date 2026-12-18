import { NextRequest } from 'next/server';
import { requirePermission, requireSession } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { getTemplate, newFieldKey } from '@/lib/formTemplates';
import { prisma } from '@/lib/prisma';
import { AppError, handle, ok } from '@/lib/services/errors';
import { FLAGS } from '@/components/ui/Flag';
import { normalizeBring, normalizeSections } from '@/lib/visaForms';

type Ctx = { params: { id: string } };

export async function GET(req: NextRequest, { params }: Ctx) {
  const auth = await requireSession(req);
  if (!auth.ok) return auth.response;
  return handle(async () => ok({ template: await getTemplate(params.id, auth.companyId) }));
}

// Guarda código, descripción, publicar, secciones, preguntas y documentos.
export async function PUT(req: NextRequest, { params }: Ctx) {
  const auth = await requirePermission(req, 'config');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const current = await getTemplate(params.id, auth.companyId);
    const b = await req.json();
    const name = String(b.name ?? '').trim().slice(0, 150);
    const code = String(b.code ?? '').trim().toUpperCase().replace(/\s+/g, '-').slice(0, 60);
    if (!name) throw new AppError('Falta la descripción');
    if (!code) throw new AppError('Falta el código');
    if (code !== current.code && (await prisma.formTemplate.findFirst({ where: { companyId: auth.companyId, code } }))) throw new AppError('Ya existe un formulario con ese código', 409);
    let sections;
    try { sections = normalizeSections(b.sections, newFieldKey); } catch (err) { throw new AppError((err as Error).message); }
    if (b.published === true && !sections.some((s) => s.fields.length)) throw new AppError('Agrega al menos una pregunta antes de publicarlo');
    await prisma.formTemplate.update({ where: { id: current.id }, data: { name, code, flag: FLAGS.some((f) => f.value === b.flag) ? b.flag : '', published: b.published === true, sections: sections as object[], bring: normalizeBring(b.bring) } });
    const count = sections.reduce((n, s) => n + s.fields.length, 0);
    await logAudit(req, 'formulario.plantilla.cambiada', `cambió el formulario ${code} (${sections.length} secciones, ${count} preguntas${b.published === true ? ', publicado' : ', sin publicar'})`);
    return ok({ success: true });
  });
}

// Solo se borra si nunca se usó; si ya tiene solicitudes, se despublica.
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const auth = await requirePermission(req, 'anular');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const t = await getTemplate(params.id, auth.companyId);
    const used = await prisma.visaForm.count({ where: { type: t.id } });
    if (used) throw new AppError(`Tiene ${used} solicitudes. Ponlo en "No publicar" en vez de borrarlo.`);
    await prisma.formTemplate.delete({ where: { id: t.id } });
    await logAudit(req, 'formulario.plantilla.borrada', `borró el formulario ${t.code}`);
    return ok({ success: true });
  });
}
