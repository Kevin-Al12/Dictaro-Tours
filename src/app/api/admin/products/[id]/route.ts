import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/adminRoles';
import { prisma } from '@/lib/prisma';
import { isUniqueConstraintError } from '@/lib/prismaErrors';

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePermission(req, 'catalogo');
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const { code, description, price, cost, category, taxType, active } = body;

  try {
    const product = await prisma.product.update({
      where: { id: params.id, companyId: auth.companyId },
      data: { code, description, price: parseFloat(price), cost: parseFloat(cost) || 0, category, ...(taxType ? { taxType } : {}), ...(active !== undefined ? { active: !!active } : {}) },
    });
    return NextResponse.json({ product });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return NextResponse.json({ error: 'Ya existe un producto con ese código' }, { status: 409 });
    }
    return NextResponse.json({ error: 'No se pudo actualizar el producto' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePermission(req, 'catalogo');
  if (!auth.ok) return auth.response;

  try {
    await prisma.product.delete({ where: { id: params.id, companyId: auth.companyId } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'No se puede eliminar: ya se usó en una venta. Desactívalo.' }, { status: 400 });
  }
}
