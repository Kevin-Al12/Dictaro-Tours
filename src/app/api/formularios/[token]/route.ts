import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { fieldsOf, getTemplate } from '@/lib/formTemplates';
import { optionsOf } from '@/lib/visaForms';
import { AppError, handle, ok } from '@/lib/services/errors';

type Ctx = { params: { token: string } };
const OPEN = ['enviado', 'en_progreso'];

async function find(token: string) {
  const f = token.length >= 30 ? await prisma.visaForm.findUnique({ where: { token } }) : null;
  if (!f) throw new AppError('Este enlace no es válido', 404);
  return f;
}

// Al completarse, el enlace deja de mostrar los datos: son información personal.
export async function GET(_req: NextRequest, { params }: Ctx) {
  return handle(async () => {
    const f = await find(params.token);
    const open = OPEN.includes(f.status);
    const t = await getTemplate(f.type);
    return ok({ name: f.name, open, data: open ? f.data : {}, form: { name: t.name, flag: t.flag, sections: t.sections.filter((s) => s.fields.length), bring: t.bring } });
  });
}

export async function POST(req: NextRequest, { params }: Ctx) {
  return handle(async () => {
    const f = await find(params.token);
    if (!OPEN.includes(f.status)) throw new AppError('Este formulario ya fue enviado');
    const body = await req.json();
    const fields = fieldsOf(await getTemplate(f.type));
    const data = Object.fromEntries(fields.map((x) => {
      const v = String(body.data?.[x.key] ?? '').slice(0, 2000);
      // En las preguntas de lista solo vale una de las opciones.
      return [x.key, (x.type === 'select' || x.type === 'yesno') && v && !optionsOf(x).includes(v) ? '' : v];
    }).filter(([, v]) => v));
    if (body.submit) {
      const missing = fields.filter((x) => x.required && !data[x.key]);
      if (missing.length) throw new AppError(`Falta: ${missing.slice(0, 3).map((x) => x.label.slice(0, 60)).join(', ')}${missing.length > 3 ? '…' : ''}`);
      if (!body.consent) throw new AppError('Debes autorizar el uso de tus datos');
    }
    await prisma.visaForm.update({ where: { id: f.id }, data: { data, status: body.submit ? 'completado' : 'en_progreso', submittedAt: body.submit ? new Date() : null } });
    return ok({ success: true });
  });
}
