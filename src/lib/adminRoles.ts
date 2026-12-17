import { NextRequest, NextResponse } from 'next/server';
import { prisma } from './prisma';
import { ADMIN_SESSION_COOKIE, verifyAdminSession } from './adminAuth';
import { type AdminRole, type Permission, FULL_ACCESS_ROLES, can } from './adminRoleConstants';

export { type AdminRole, FULL_ACCESS_ROLES };

export interface AdminContext {
  adminId: string;
  role: string;
  name: string;
  companyId: string;
  companies: string; // "*" o ids separados por coma
}

export const canSeeCompany = (companies: string, id: string) =>
  companies === '*' || companies.split(',').map((c) => c.trim()).includes(id);

/**
 * Sesión del admin confirmada contra la base: un usuario desactivado, con el rol
 * cambiado o con las sesiones cerradas pierde el acceso de inmediato.
 * La empresa llega en la cabecera x-empresa y se valida contra las que puede ver.
 */
export async function getAdminSession(req: NextRequest): Promise<AdminContext | null> {
  const token = await verifyAdminSession(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
  if (!token) return null;
  const admin = await prisma.adminUser.findUnique({
    where: { id: token.adminId },
    select: { id: true, name: true, role: true, active: true, sessionVersion: true, companies: true },
  });
  if (!admin || !admin.active || admin.sessionVersion !== token.version) return null;

  const companyId = req.headers.get('x-empresa') || req.nextUrl.searchParams.get('empresa') || 'agencia';
  return { adminId: admin.id, role: admin.role, name: admin.name, companyId, companies: admin.companies };
}

type AuthResult = { ok: true; session: AdminContext; companyId: string } | { ok: false; response: NextResponse };

const deny = (status: number, error: string): AuthResult => ({ ok: false, response: NextResponse.json({ error }, { status }) });

async function check(req: NextRequest, allowed: (role: string) => boolean): Promise<AuthResult> {
  const session = await getAdminSession(req);
  if (!session) return deny(401, 'No autorizado');
  if (!canSeeCompany(session.companies, session.companyId)) return deny(403, 'No tienes acceso a esta empresa');
  if (!allowed(session.role)) return deny(403, 'No tienes permiso para esta acción');
  return { ok: true, session, companyId: session.companyId };
}

/** Cualquier usuario activo del panel, con acceso a la empresa. */
export const requireSession = (req: NextRequest) => check(req, () => true);

/** Permiso por acción. Ocultar el botón en pantalla no basta: cada ruta sensible llama esto. */
export const requirePermission = (req: NextRequest, ...any: Permission[]) =>
  check(req, (role) => any.some((p) => can(role, p)));

export const requireRole = (req: NextRequest, allowed: AdminRole[]) =>
  check(req, (role) => allowed.includes(role as AdminRole));
