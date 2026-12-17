import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { drDay, drDayStart, round2 } from '@/lib/codes';
import { addMonths } from '@/lib/loan';
import { handle, ok } from '@/lib/services/errors';
import { NOT_OPENING } from '@/lib/services/invoices';

// Comisión = % del vendedor sobre la ganancia (sin impuestos) de las facturas que terminaron de cobrarse en el mes.
export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, 'reportes');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const raw = req.nextUrl.searchParams.get('month');
    const month = raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) ? raw : drDay().slice(0, 7);
    const from = drDayStart(`${month}-01`), to = drDayStart(addMonths(`${month}-01`, 1));
    const invoices = await prisma.invoice.findMany({
      where: { companyId: auth.companyId, ...NOT_OPENING, kind: 'factura', status: 'pagada', payments: { some: { receivedAt: { gte: from, lt: to } }, none: { receivedAt: { gte: to } } } },
      include: { items: true, createdBy: { select: { id: true, name: true, commissionPct: true } } },
    });
    const map = new Map<string, { name: string; pct: number; invoices: number; sold: number; profit: number }>();
    for (const i of invoices) {
      if (!i.createdBy) continue;
      const row = map.get(i.createdBy.id) ?? { name: i.createdBy.name, pct: i.createdBy.commissionPct, invoices: 0, sold: 0, profit: 0 };
      row.invoices++;
      row.sold += i.subtotal * i.exchangeRate;
      row.profit += (i.subtotal - i.items.reduce((s, it) => s + it.unitCost * it.quantity, 0)) * i.exchangeRate;
      map.set(i.createdBy.id, row);
    }
    return ok({ month, rows: Array.from(map.values()).map((r) => ({ ...r, sold: round2(r.sold), profit: round2(r.profit), commission: round2((Math.max(0, r.profit) * r.pct) / 100) })) });
  });
}
