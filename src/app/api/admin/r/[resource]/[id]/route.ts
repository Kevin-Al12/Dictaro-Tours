import { NextRequest } from 'next/server';
import { requirePermission } from '@/lib/adminRoles';
import { AppError, handle, ok } from '@/lib/services/errors';
import { deleteRecord, saveRecord } from '@/lib/services/records';
import { RESOURCES } from '@/lib/resources';

type Ctx = { params: { resource: string; id: string } };

export async function PUT(req: NextRequest, { params }: Ctx) {
  const r = RESOURCES[params.resource];
  const auth = await requirePermission(req, ...(r?.write ?? ['config']));
  if (!auth.ok) return auth.response;
  return handle(async () => {
    if (!r) throw new AppError('Sección no encontrada', 404);
    return ok({ record: await saveRecord(req, r, params.resource, auth, await req.json(), params.id) });
  });
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const r = RESOURCES[params.resource];
  const auth = await requirePermission(req, 'anular');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    if (!r || r.noDelete) throw new AppError('Este registro no se borra; desactívalo o anúlalo');
    await deleteRecord(req, r, auth.companyId, params.id);
    return ok({ success: true });
  });
}
