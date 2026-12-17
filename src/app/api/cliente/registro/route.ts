import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { CLIENT_SESSION_COOKIE, createClientSession } from '@/lib/clientAuth';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { name, email, phone, password } = body;

  if (!name || !email || !password) {
    return NextResponse.json({ error: 'Nombre, correo y contraseña son requeridos' }, { status: 400 });
  }
  if (String(password).length < 8) {
    return NextResponse.json({ error: 'La contraseña debe tener al menos 8 caracteres' }, { status: 400 });
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  const passwordHash = await bcrypt.hash(password, 10);

  const existing = await prisma.client.findUnique({ where: { email: normalizedEmail }, omit: { passwordHash: false } });

  if (existing) {
    if (existing.passwordHash) {
      return NextResponse.json({ error: 'Ya existe una cuenta con ese correo. Inicia sesión.' }, { status: 409 });
    }
    // Hay historial de reservas o facturas con este correo. Sin verificar que el correo es suyo,
    // dar acceso dejaría ver los datos de otra persona. Cuando haya envío de correos, aquí va el enlace.
    return NextResponse.json(
      { error: 'Ya tienes historial con la agencia. Escríbenos para activar tu acceso.' },
      { status: 409 },
    );
  }
  const client = await prisma.client.create({
    data: { name, email: normalizedEmail, phone: phone || null, passwordHash },
  });

  const { token, maxAge } = await createClientSession(client.id);
  const res = NextResponse.json({ success: true, name: client.name }, { status: 201 });
  res.cookies.set(CLIENT_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  });
  return res;
}
