import { NextRequest, NextResponse } from 'next/server';
import { requirePermission, requireSession } from '@/lib/adminRoles';
import { prisma } from '@/lib/prisma';
import { isUniqueConstraintError } from '@/lib/prismaErrors';

export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (!auth.ok) return auth.response;

  const products = await prisma.product.findMany({ where: { companyId: auth.companyId }, orderBy: { createdAt: 'desc' } });
  return NextResponse.json({ products });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, 'catalogo');
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const { code, description, price, cost, category, taxType, trackStock } = body;

  if (!code || !description || price === undefined || !category) {
    return NextResponse.json({ error: 'Faltan campos requeridos' }, { status: 400 });
  }

  try {
    const product = await prisma.product.create({
      data: { code, description, price: parseFloat(price), cost: parseFloat(cost) || 0, category, taxType: taxType || 'gravado', trackStock: !!trackStock, companyId: auth.companyId },
    });
    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return NextResponse.json({ error: 'Ya existe un producto con ese código' }, { status: 409 });
    }
    return NextResponse.json({ error: 'No se pudo crear el producto' }, { status: 500 });
  }
}
