import type { NextRequest } from 'next/server';
import { prisma } from './prisma';
import { getAdminSession } from './adminRoles';

/**
 * Agrega una línea a la bitácora de cambios. Nunca debe romper la acción principal:
 * si falla el registro, se ignora el error.
 */
export async function logAudit(req: NextRequest, action: string, detail: string) {
  try {
    const session = await getAdminSession(req);
    await prisma.auditLog.create({ data: { actorName: session?.name ?? 'Sistema', action, detail, companyId: session?.companyId ?? null } });
  } catch (err) {
    console.error('No se pudo escribir en la bitácora', err);
  }
}
