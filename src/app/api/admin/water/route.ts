import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission, requireSession } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { drDay, drDayStart, round2 } from '@/lib/codes';
import { formatPrice } from '@/lib/utils';
import { createDraft, emitInvoice } from '@/lib/services/invoices';
import { createReceipt } from '@/lib/services/receipts';
import { AppError, handle, ok } from '@/lib/services/errors';

// Inventario, botellones prestados y ventas del día.
export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const { companyId } = auth;
    const [products, stock, bottles, movements, today] = await Promise.all([
      prisma.product.findMany({ where: { companyId, active: true }, orderBy: { code: 'asc' } }),
      prisma.stockMovement.groupBy({ by: ['productId'], where: { companyId }, _sum: { quantity: true } }),
      prisma.bottleMovement.groupBy({ by: ['clientId'], where: { companyId }, _sum: { delivered: true, returned: true } }),
      prisma.stockMovement.findMany({ where: { companyId }, orderBy: { createdAt: 'desc' }, take: 40, include: { product: { select: { description: true } } } }),
      prisma.invoice.findMany({ where: { companyId, status: { not: 'anulada' }, issueDate: { gte: drDayStart(drDay()) } }, include: { items: true } }),
    ]);
    const clients = await prisma.client.findMany({ where: { id: { in: bottles.map((b) => b.clientId) } }, select: { id: true, name: true, phone: true } });
    return ok({
      products: products.map((p) => ({ ...p, stock: stock.find((s) => s.productId === p.id)?._sum.quantity ?? 0 })),
      bottles: bottles
        .map((b) => ({ ...clients.find((c) => c.id === b.clientId), lent: (b._sum.delivered ?? 0) - (b._sum.returned ?? 0) }))
        .filter((b) => b.lent !== 0).sort((a, b) => b.lent - a.lent),
      movements, today: { count: today.length, total: round2(today.reduce((s, i) => s + i.total, 0)) },
    });
  });
}

// Venta rápida: crea la factura, el recibo y baja el inventario en un solo paso.
export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, 'facturar');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const b = await req.json();
    const { companyId, session } = auth;
    const items = (b.items ?? []).filter((i: { quantity: unknown }) => Number(i.quantity) > 0);
    if (!items.length) throw new AppError('Agrega al menos un producto');
    const credit = b.method === 'credito';
    const bottles = { delivered: Math.max(0, parseInt(b.delivered, 10) || 0), returned: Math.max(0, parseInt(b.returned, 10) || 0) };

    const invoice = await prisma.$transaction(async (tx) => {
      const walkIn = await tx.client.upsert({ where: { id: 'cliente-contado' }, update: {}, create: { id: 'cliente-contado', name: 'Cliente de contado' } });
      const clientId = b.clientId || walkIn.id;
      if (clientId === walkIn.id && (credit || bottles.delivered || bottles.returned)) throw new AppError('Para fiar o prestar botellones hay que elegir el cliente');
      // El precio siempre sale del catálogo, no de la pantalla.
      const products = await tx.product.findMany({ where: { companyId, id: { in: items.map((i: { productId: string }) => i.productId) } } });
      const lines = items.map((i: { productId: string; quantity: number }) => {
        const p = products.find((x) => x.id === i.productId);
        if (!p) throw new AppError('Producto no encontrado');
        if (p.price <= 0) throw new AppError(`${p.description} no tiene precio. Ponlo en Productos.`);
        return { productId: p.id, description: p.description, unitPrice: p.price, quantity: i.quantity };
      });
      const draft = await createDraft({ companyId, clientId, items: lines, createdById: session.adminId, docType: b.docType ?? 'INT', origin: 'agua' }, tx);
      const inv = await emitInvoice(tx, companyId, draft.id);
      for (const l of inv.items) {
        if (!l.productId || !products.find((p) => p.id === l.productId)?.trackStock) continue;
        await tx.stockMovement.create({ data: { companyId, productId: l.productId, type: 'venta', quantity: -l.quantity, refId: inv.id, createdBy: session.name } });
      }
      if (bottles.delivered || bottles.returned) await tx.bottleMovement.create({ data: { companyId, clientId, ...bottles, refId: inv.id } });
      if (!credit) {
        const key = ({ efectivo: 'cash', transferencia: 'transfer', tarjeta: 'card' } as Record<string, string>)[b.method] ?? 'cash';
        await createReceipt(tx, { companyId, clientId, concept: 'Venta de agua', [key]: inv.total, applications: [{ invoiceId: inv.id, amount: inv.total }], createdById: session.adminId, createdBy: session.name });
      }
      return inv;
    });
    await logAudit(req, 'agua.venta', `registró una venta de agua por ${formatPrice(invoice.total)} a ${invoice.client.name}${credit ? ' a crédito' : ''}`);
    return ok({ invoice }, 201);
  });
}

// Entrada de producción, compra o ajuste de inventario.
export async function PUT(req: NextRequest) {
  const auth = await requirePermission(req, 'catalogo', 'caja');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const b = await req.json();
    const quantity = parseInt(b.quantity, 10);
    if (!quantity || !['produccion', 'compra', 'ajuste'].includes(b.type)) throw new AppError('Indica el movimiento y la cantidad');
    if (quantity < 0 && b.type !== 'ajuste') throw new AppError('Solo un ajuste puede restar');
    if (b.type === 'ajuste' && !b.note?.trim()) throw new AppError('Explica el motivo del ajuste');
    const product = await prisma.product.findFirst({ where: { id: b.productId, companyId: auth.companyId } });
    if (!product) throw new AppError('Producto no encontrado', 404);
    await prisma.stockMovement.create({ data: { companyId: auth.companyId, productId: product.id, type: b.type, quantity, note: b.note || null, createdBy: auth.session.name } });
    await logAudit(req, 'agua.inventario', `registró ${b.type} de ${quantity} ${product.description}`);
    return ok({ success: true }, 201);
  });
}
