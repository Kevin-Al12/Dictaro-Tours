import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { ADMIN_SESSION_COOKIE, createAdminSession } from '@/lib/adminAuth';

const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  const { email, password } = await req.json();

  if (!email || !password) {
    return NextResponse.json({ error: 'Correo y contraseña son requeridos' }, { status: 400 });
  }

  const admin = await prisma.adminUser.findUnique({
    where: { email: String(email).toLowerCase().trim() },
  });

  // Mismo mensaje de error exista o no la cuenta, para no revelar qué correos son válidos.
  if (!admin || !admin.active) {
    return NextResponse.json({ error: 'Credenciales incorrectas' }, { status: 401 });
  }
  if (admin.lockedUntil && admin.lockedUntil > new Date()) {
    return NextResponse.json({ error: 'Demasiados intentos. Espera 15 minutos.' }, { status: 429 });
  }

  const valid = await bcrypt.compare(password, admin.passwordHash);
  if (!valid) {
    const failed = admin.failedAttempts + 1;
    await prisma.adminUser.update({
      where: { id: admin.id },
      data: failed >= MAX_ATTEMPTS
        ? { failedAttempts: 0, lockedUntil: new Date(Date.now() + LOCK_MS) }
        : { failedAttempts: failed },
    });
    return NextResponse.json({ error: 'Credenciales incorrectas' }, { status: 401 });
  }

  await prisma.adminUser.update({ where: { id: admin.id }, data: { failedAttempts: 0, lockedUntil: null } });
  const { token, maxAge } = await createAdminSession(admin.id, admin.role, admin.sessionVersion);

  const res = NextResponse.json({ success: true, name: admin.name });
  res.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  });
  return res;
}
