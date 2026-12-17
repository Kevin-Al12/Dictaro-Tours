import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/adminRoles';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (!auth.ok) return auth.response;

  const bookings = await prisma.booking.findMany({
    orderBy: { createdAt: 'desc' },
    include: { quote: { select: { id: true, number: true } } },
  });
  return NextResponse.json({ bookings });
}
