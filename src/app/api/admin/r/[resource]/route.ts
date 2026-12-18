import { NextRequest } from 'next/server';
import { requirePermission, requireSession } from '@/lib/adminRoles';
import { AppError, handle, ok } from '@/lib/services/errors';
import { listRecords, saveRecord } from '@/lib/services/records';
import { RESOURCES } from '@/lib/resources';
import { ensureTemplates } from '@/lib/formTemplates';

type Ctx = { params: { resource: string } };

export async function GET(req: NextRequest, { params }: Ctx) {
  const r = RESOURCES[params.resource];
  const auth = r?.read ? await requirePermission(req, ...r.read) : await requireSession(req);
  if (!auth.ok) return auth.response;
  return handle(async () => {
    if (!r) throw new AppError('Sección no encontrada', 404);
    if (params.resource === 'plantillas') await ensureTemplates(auth.companyId);
    return ok(await listRecords(r, params.resource, auth.companyId, req.nextUrl.searchParams));
  });
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const r = RESOURCES[params.resource];
  const auth = await requirePermission(req, ...(r?.write ?? ['config']));
  if (!auth.ok) return auth.response;
  return handle(async () => {
    if (!r) throw new AppError('Sección no encontrada', 404);
    return ok({ record: await saveRecord(req, r, params.resource, auth, await req.json()) }, 201);
  });
}
