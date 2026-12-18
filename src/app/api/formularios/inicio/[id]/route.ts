import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { fieldsOf, getTemplate, newFormToken } from '@/lib/formTemplates';
import { AppError, handle, ok } from '@/lib/services/errors';

// Enlace general del formulario (como el de ITMS Plus): la persona pone su nombre y
// contacto, y se le crea su propia solicitud. Límite por conexión para evitar abusos.
type Ctx = { params: { id: string } };
const LIMIT = 5, WINDOW = 60 * 60 * 1000;
const hits = new Map<string, number[]>();

function tooMany(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW);
  if (list.length >= LIMIT) return true;
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return false;
}

async function published(id: string) {
  const t = await getTemplate(id).catch(() => null);
  if (!t || !t.published) throw new AppError('Este formulario no está disponible', 404);
  return t;
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  return handle(async () => {
    const t = await published(params.id);
    return ok({ name: t.name, flag: t.flag });
  });
}

export async function POST(req: NextRequest, { params }: Ctx) {
  return handle(async () => {
    const t = await published(params.id);
    const b = await req.json();
    const clean = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
    const nombres = clean(b.nombres, 80), apellidos = clean(b.apellidos, 80), phone = clean(b.telefono, 30), email = clean(b.email, 120).toLowerCase();
    if (!nombres || !apellidos) throw new AppError('Escribe tu nombre y apellido');
    if (phone.replace(/\D/g, '').length < 7) throw new AppError('Escribe un teléfono válido');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError('El correo no es válido');
    const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.ip || 'local';
    if (tooMany(ip)) throw new AppError('Demasiadas solicitudes. Intenta más tarde o llama a la agencia.', 429);
    const tpl = await prisma.formTemplate.findUnique({ where: { id: t.id }, select: { companyId: true } });
    // Lo que ya escribió se pone en las preguntas que coinciden, para no pedirlo dos veces.
    const keys = new Set(fieldsOf(t).map((f) => f.key));
    const data: Record<string, string> = {};
    if (keys.has('apellidos')) { data.nombres = nombres; data.apellidos = apellidos; } else if (keys.has('nombres')) data.nombres = `${nombres} ${apellidos}`;
    const phoneKey = ['celular', 'telefono'].find((k) => keys.has(k));
    if (phoneKey) data[phoneKey] = phone;
    if (email && keys.has('correo')) data.correo = email;
    const token = newFormToken();
    await prisma.visaForm.create({
      data: { companyId: tpl!.companyId, type: t.id, token, name: `${nombres} ${apellidos}`, phone, email: email || null, status: 'enviado', data, notes: 'Llegó por el enlace general' },
    });
    return ok({ token }, 201);
  });
}
