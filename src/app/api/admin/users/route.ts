import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { ROLE_LABEL } from '@/lib/adminRoleConstants';
import { logAudit } from '@/lib/audit';
import { isUniqueConstraintError } from '@/lib/prismaErrors';
import { AppError, handle, ok } from '@/lib/services/errors';

// Nunca se devuelve passwordHash.
const SELECT = { id: true, name: true, email: true, role: true, active: true, companies: true, commissionPct: true, createdAt: true };

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, 'config');
  if (!auth.ok) return auth.response;
  return handle(async () => ok({ users: await prisma.adminUser.findMany({ orderBy: { createdAt: 'asc' }, select: SELECT }) }));
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, 'config');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const b = await req.json();
    const email = String(b.email ?? '').trim().toLowerCase();
    if (!b.name?.trim() || !/^\S+@\S+\.\S+$/.test(email)) throw new AppError('Nombre y correo son obligatorios');
    if (String(b.password ?? '').length < 10) throw new AppError('La contraseña necesita al menos 10 caracteres');
    if (!ROLE_LABEL[b.role]) throw new AppError('Elige un rol');
    if (b.role === 'owner' && auth.session.role !== 'owner') throw new AppError('Solo la administradora puede dar ese rol', 403);
    try {
      const user = await prisma.adminUser.create({
        data: { name: b.name.trim(), email, role: b.role, companies: b.companies || '*', commissionPct: Number(b.commissionPct) || 0, passwordHash: await bcrypt.hash(b.password, 10) },
        select: SELECT,
      });
      await logAudit(req, 'usuario.creado', `creó el usuario ${user.name} (${ROLE_LABEL[user.role]})`);
      return ok({ user }, 201);
    } catch (err) {
      if (isUniqueConstraintError(err)) throw new AppError('Ya existe un usuario con ese correo', 409);
      throw err;
    }
  });
}
