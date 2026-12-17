import { NextRequest, NextResponse } from 'next/server';
import { requirePermission, requireSession } from '@/lib/adminRoles';
import { prisma } from '@/lib/prisma';
import { isUniqueConstraintOnField } from '@/lib/prismaErrors';

export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (!auth.ok) return auth.response;

  // ?q= busca en el servidor (hay más de 2,000 clientes); sin q devuelve los más recientes.
  const q = req.nextUrl.searchParams.get('q')?.trim();
  const take = Math.min(Number(req.nextUrl.searchParams.get('take')) || 200, 500);
  const digits = q?.replace(/\D/g, '') ?? '';
  const where = q
    ? { OR: [
        { name: { contains: q } }, { document: { contains: q } }, { phone: { contains: q } }, { email: { contains: q } }, { legacyCode: { contains: q } },
        ...(digits.length >= 4 ? [{ document: { contains: digits } }, { phone: { contains: digits } }] : []),
      ] }
    : {};
  const [clients, total] = await Promise.all([
    prisma.client.findMany({ where, orderBy: { createdAt: 'desc' }, take, omit: { passwordHash: true } }),
    prisma.client.count({ where }),
  ]);
  return NextResponse.json({ clients, total });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, 'clientes');
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const { name, phone, email, document, notes, passportNumber, passportExpiry, docType, group, address, city, birthDate } = body;
  const extra = {
    ...(docType !== undefined ? { docType: docType || null } : {}),
    ...(group ? { group } : {}),
    ...(address !== undefined ? { address: address || null } : {}),
    ...(city !== undefined ? { city: city || null } : {}),
    ...(birthDate !== undefined ? { birthDate: parseDate(birthDate) } : {}),
  };

  if (!name) {
    return NextResponse.json({ error: 'El nombre es requerido' }, { status: 400 });
  }

  const dup = document?.replace(/\D/g, '').length >= 9 && !body.allowDuplicate
    ? await prisma.client.findFirst({ where: { OR: [{ document }, { document: document.replace(/\D/g, '') }] }, select: { name: true } })
    : null;
  if (dup) return NextResponse.json({ error: `Ese documento ya es de ${dup.name}` }, { status: 409 });

  const normalizedEmail = email?.trim().toLowerCase() || null;

  try {
    const client = await prisma.client.create({
      data: { name, phone: phone || null, email: normalizedEmail, document: document || null, notes: notes || null, ...extra,
        passportNumber: passportNumber?.trim() || null, passportExpiry: parseDate(passportExpiry),
      },
    });
    return NextResponse.json({ client }, { status: 201 });
  } catch (err) {
    if (isUniqueConstraintOnField(err, 'email')) {
      return NextResponse.json({ error: 'Ya existe un cliente con ese correo' }, { status: 409 });
    }
    throw err;
  }
}

function parseDate(value: unknown): Date | null {
  if (!value || typeof value !== 'string') return null;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
  return Number.isNaN(d.getTime()) ? null : d;
}
