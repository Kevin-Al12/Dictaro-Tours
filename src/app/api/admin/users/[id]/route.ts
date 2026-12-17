import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { ROLE_LABEL } from '@/lib/adminRoleConstants';
import { logAudit } from '@/lib/audit';
import { AppError, handle, ok } from '@/lib/services/errors';

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePermission(req, 'config');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const b = await req.json();
    const user = await prisma.adminUser.findUnique({ where: { id: params.id } });
    if (!user) throw new AppError('Usuario no encontrado', 404);
    const isOwner = auth.session.role === 'owner';
    if ((user.role === 'owner' || b.role === 'owner') && !isOwner) throw new AppError('Solo la administradora puede cambiar esa cuenta', 403);
    if (!ROLE_LABEL[b.role]) throw new AppError('Elige un rol');
    if (user.id === auth.session.adminId && (b.active === false || b.role !== user.role)) throw new AppError('No puedes quitarte tu propio acceso');
    if (b.password && String(b.password).length < 10) throw new AppError('La contraseña necesita al menos 10 caracteres');
    await prisma.adminUser.update({
      where: { id: user.id },
      data: {
        name: b.name?.trim() || user.name, role: b.role, companies: b.companies || '*', commissionPct: Number(b.commissionPct) || 0, active: b.active !== false,
        ...(b.password ? { passwordHash: await bcrypt.hash(b.password, 10) } : {}),
        // Cualquier cambio de acceso cierra las sesiones que tuviera abiertas (menos la propia).
        ...(user.id !== auth.session.adminId ? { sessionVersion: { increment: 1 } } : {}),
      },
    });
    await logAudit(req, 'usuario.actualizado', `cambió el acceso de ${user.name}: ${ROLE_LABEL[b.role]}${b.active === false ? ', desactivado' : ''}`);
    return ok({ success: true });
  });
}
