import { randomBytes } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/services/errors';
import { DEFAULT_FORMS, type VisaFormSpec, type VisaSection } from '@/lib/visaForms';

export const newFieldKey = () => `p_${randomBytes(4).toString('hex')}`;
export const newFormToken = () => randomBytes(24).toString('base64url');

/** La agencia arranca con DS-160, Schengen y Canadá; se crean solo la primera vez. */
export async function ensureTemplates(companyId: string) {
  if (companyId !== 'agencia') return;
  const ids = Object.keys(DEFAULT_FORMS);
  const have = await prisma.formTemplate.findMany({ where: { id: { in: ids } }, select: { id: true } });
  const missing = ids.filter((id) => !have.some((h) => h.id === id));
  for (const id of missing) {
    const f = DEFAULT_FORMS[id];
    await prisma.formTemplate.create({
      data: { id, companyId, code: f.code ?? id, name: f.name, flag: f.flag ?? null, sections: f.sections as object[], bring: f.bring ?? [], sort: ids.indexOf(id) },
    }).catch(() => null); // si dos pantallas lo crean a la vez, gana la primera
  }
  // Los que se crearon antes de tener bandera la reciben una vez; "sin bandera" se guarda como ''.
  for (const id of ids) await prisma.formTemplate.updateMany({ where: { id, flag: null }, data: { flag: DEFAULT_FORMS[id].flag ?? '' } });
}

export interface TemplateSpec extends VisaFormSpec { id: string; code: string; flag: string | null; published: boolean; sections: VisaSection[]; bring: string[] }

export async function getTemplate(id: string, companyId?: string): Promise<TemplateSpec> {
  if (DEFAULT_FORMS[id]) await ensureTemplates('agencia');
  const t = await prisma.formTemplate.findFirst({ where: { id, ...(companyId ? { companyId } : {}) } });
  if (!t) throw new AppError('Formulario no encontrado', 404);
  return { id: t.id, code: t.code, name: t.name, flag: t.flag || null, published: t.published, sections: t.sections as unknown as VisaSection[], bring: (t.bring as unknown as string[]) ?? [] };
}

export const fieldsOf = (t: { sections: VisaSection[] }) => t.sections.flatMap((s) => s.fields);
