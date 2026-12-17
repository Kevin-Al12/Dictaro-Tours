import { NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '@/lib/prisma';
import { requirePermission, requireSession } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { DOCUMENT_DIR } from '@/lib/services/storage';
import { AppError, handle, ok } from '@/lib/services/errors';

const MAX = 10 * 1024 * 1024;
// Se revisa el contenido real del archivo, no solo el nombre.
const TYPES: { mime: string; test: (b: Buffer) => boolean }[] = [
  { mime: 'application/pdf', test: (b) => b.subarray(0, 5).toString() === '%PDF-' },
  { mime: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/png', test: (b) => b.subarray(1, 4).toString() === 'PNG' },
  { mime: 'image/webp', test: (b) => b.subarray(8, 12).toString() === 'WEBP' },
];

export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (!auth.ok) return auth.response;
  return handle(async () => ok({
    documents: await prisma.clientDocument.findMany({
      where: { clientId: req.nextUrl.searchParams.get('clientId') ?? '' }, orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, mime: true, size: true, uploadedBy: true, createdAt: true },
    }),
  }));
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, 'clientes');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const form = await req.formData();
    const file = form.get('file');
    const client = await prisma.client.findUnique({ where: { id: String(form.get('clientId') ?? '') } });
    if (!client || !(file instanceof File)) throw new AppError('Elige un archivo');
    if (file.size > MAX) throw new AppError('El archivo pasa de 10 MB');
    const buffer = Buffer.from(await file.arrayBuffer());
    const type = TYPES.find((t) => t.test(buffer));
    if (!type) throw new AppError('Solo se aceptan PDF, JPG, PNG o WEBP');
    const storedName = randomUUID();
    await mkdir(DOCUMENT_DIR, { recursive: true });
    await writeFile(path.join(DOCUMENT_DIR, storedName), buffer);
    const doc = await prisma.clientDocument.create({ data: { clientId: client.id, name: file.name.slice(0, 150), mime: type.mime, size: file.size, storedName, uploadedBy: auth.session.name } });
    await logAudit(req, 'documento.subido', `subió "${doc.name}" a la ficha de ${client.name}`);
    return ok({ id: doc.id }, 201);
  });
}
