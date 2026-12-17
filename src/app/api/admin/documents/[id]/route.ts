import { NextRequest, NextResponse } from 'next/server';
import { readFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '@/lib/prisma';
import { requirePermission, requireSession } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { DOCUMENT_DIR } from '@/lib/services/storage';
import { AppError, handle, ok } from '@/lib/services/errors';

type Ctx = { params: { id: string } };

export async function GET(req: NextRequest, { params }: Ctx) {
  const auth = await requireSession(req);
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const doc = await prisma.clientDocument.findUnique({ where: { id: params.id } });
    if (!doc) throw new AppError('Documento no encontrado', 404);
    const body = await readFile(path.join(DOCUMENT_DIR, doc.storedName));
    return new NextResponse(new Uint8Array(body), {
      headers: { 'Content-Type': doc.mime, 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(doc.name)}`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
    });
  });
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const auth = await requirePermission(req, 'anular');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const doc = await prisma.clientDocument.findUnique({ where: { id: params.id }, include: { client: true } });
    if (!doc) throw new AppError('Documento no encontrado', 404);
    await prisma.clientDocument.delete({ where: { id: doc.id } });
    await unlink(path.join(DOCUMENT_DIR, doc.storedName)).catch(() => {});
    await logAudit(req, 'documento.borrado', `borró "${doc.name}" de la ficha de ${doc.client.name}`);
    return ok({ success: true });
  });
}
