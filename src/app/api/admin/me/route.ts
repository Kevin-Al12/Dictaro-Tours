import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession, canSeeCompany } from '@/lib/adminRoles';

export async function GET(req: NextRequest) {
  const session = await getAdminSession(req);
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  const companies = await prisma.company.findMany({
    where: { active: true },
    orderBy: { sort: 'asc' },
    select: { id: true, name: true, kind: true, testMode: true, legalName: true, rnc: true, address: true, phone: true, email: true, logoUrl: true, itbisRate: true, serviceRate: true },
  });
  return NextResponse.json({
    admin: { id: session.adminId, name: session.name, role: session.role },
    companies: companies.filter((c) => canSeeCompany(session.companies, c.id)),
  });
}
