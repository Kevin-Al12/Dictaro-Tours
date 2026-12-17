import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { drDay, drDayStart, invoiceCode, round2 } from '@/lib/codes';
import { addMonths } from '@/lib/loan';
import { handle } from '@/lib/services/errors';
import { NOT_OPENING } from '@/lib/services/invoices';

// Las facturas de consumo por debajo de este monto van resumidas en el 607, no línea por línea.
const CONSUMER_LIMIT = 250_000;

const digits = (s: string | null | undefined) => (s ?? '').replace(/\D/g, '');
const idType = (doc: string) => (doc.length === 9 ? '1' : doc.length === 11 ? '2' : '');
const ymd = (d: Date) => drDay(d).replace(/-/g, '');
const amt = (n: number) => (n ? n.toFixed(2) : '');

/**
 * Estructura de columnas de los formatos 606, 607 y 608.
 * Antes de presentar el primero hay que pasarlo por la herramienta de validación de la DGII
 * y que el contador lo revise.
 */
export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, 'impuestos');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const { companyId } = auth;
    const sp = req.nextUrl.searchParams;
    const raw = sp.get('period');
    const prev = addMonths(`${drDay().slice(0, 7)}-01`, -1).slice(0, 7).replace('-', '');
    const period = raw && /^\d{4}(0[1-9]|1[0-2])$/.test(raw) ? raw : prev;
    const first = `${period.slice(0, 4)}-${period.slice(4)}-01`;
    const range = { gte: drDayStart(first), lt: drDayStart(addMonths(first, 1)) };
    const company = await prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    // En modo real, las facturas de prueba no existen para la DGII.
    const live = company.testMode ? {} : { isTest: false };

    const [sales, voided, purchases] = await Promise.all([
      prisma.invoice.findMany({
        // Una factura anulada con nota de crédito se reporta igual, junto con su nota.
        where: { companyId, ...live, AND: [NOT_OPENING, { OR: [{ status: { in: ['emitida', 'pagada_parcial', 'pagada', 'aplicada'] } }, { status: 'anulada', creditNotes: { some: {} } }] }], docType: { not: 'INT' }, issueDate: range },
        include: { client: true, payments: { include: { receipt: true } }, relatedInvoice: { select: { ncfNumber: true } } }, orderBy: { issueDate: 'asc' },
      }),
      prisma.invoice.findMany({ where: { companyId, ...live, status: 'anulada', docType: { not: 'INT' }, creditNotes: { none: {} }, voidedAt: range }, include: { client: true }, orderBy: { voidedAt: 'asc' } }),
      prisma.expense.findMany({ where: { companyId, status: 'activo', date: range }, orderBy: { date: 'asc' } }),
    ]);
    const internal = await prisma.invoice.count({ where: { companyId, ...live, AND: [NOT_OPENING], docType: 'INT', status: { in: ['emitida', 'pagada_parcial', 'pagada'] }, issueDate: range } });

    const rate = (i: { exchangeRate: number }) => i.exchangeRate;
    const isSummary = (i: (typeof sales)[number]) => i.docType === 'B02' && i.total * rate(i) < CONSUMER_LIMIT;
    const detail = sales.filter((i) => !isSummary(i));
    const summary = sales.filter(isSummary);
    const fiscalPurchases = purchases.filter((e) => e.ncf?.trim());
    const rnc = digits(company.rnc);

    const format = sp.get('format');
    if (format && ['606', '607', '608'].includes(format)) {
      const lines: string[] = [];
      if (format === '606') {
        lines.push(`606|${rnc}|${period}|${fiscalPurchases.length}`);
        const pay: Record<string, string> = { efectivo: '1', cheque: '2', transferencia: '2', tarjeta: '3', credito: '4' };
        for (const e of fiscalPurchases) {
          const doc = digits(e.supplierDoc);
          const goods = ['09', '10'].includes(e.category);
          lines.push([doc, idType(doc), e.category, e.ncf, '', ymd(e.date), e.method === 'credito' ? '' : ymd(e.date), goods ? '' : amt(e.subtotal), goods ? amt(e.subtotal) : '', amt(e.subtotal), amt(e.itbis), '', '', '', amt(e.itbis), '', '', '', '', '', '', '', pay[e.method] ?? '1'].join('|'));
        }
      } else if (format === '607') {
        lines.push(`607|${rnc}|${period}|${detail.length}`);
        for (const i of detail) {
          const doc = digits(i.clientDocument ?? i.client.document);
          const part = (k: 'cash' | 'transfer' | 'card' | 'check') => i.payments.reduce((s, p) => s + (p.receipt && p.receipt.total > 0 ? (p.amount * p.receipt[k]) / p.receipt.total : 0), 0) * rate(i);
          const cash = part('cash'), bank = part('check') + part('transfer'), card = part('card');
          const credit = i.kind === 'nota_credito' ? 0 : round2(i.total * rate(i) - cash - bank - card);
          lines.push([doc, idType(doc), i.ncfNumber, i.relatedInvoice?.ncfNumber ?? '', '1', ymd(i.issueDate), '', amt(i.subtotal * rate(i)), amt(i.itbis * rate(i)), '', '', '', '', '', '', amt(i.serviceCharge * rate(i)), amt(cash), amt(bank), amt(card), amt(credit), '', '', ''].join('|'));
        }
      } else {
        lines.push(`608|${rnc}|${period}|${voided.length}`);
        for (const i of voided) lines.push(`${i.ncfNumber}|${ymd(i.issueDate)}|04`); // 04 = corrección de la información
      }
      return new NextResponse(lines.join('\r\n') + '\r\n', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': `attachment; filename="DGII_F_${format}_${rnc || 'SINRNC'}_${period}.txt"`, 'Cache-Control': 'no-store' },
      });
    }

    const sign = (i: (typeof sales)[number]) => (i.kind === 'nota_credito' ? -1 : 1) * rate(i);
    const row = (i: (typeof sales)[number]) => ({
      id: i.id, code: invoiceCode(i.number, i.kind), clientName: i.client.name, document: i.clientDocument ?? i.client.document, issueDate: i.issueDate, ncfNumber: i.ncfNumber,
      subtotal: round2(i.subtotal * sign(i)), itbis: round2(i.itbis * sign(i)), total: round2(i.total * sign(i)),
    });
    const sum = (list: typeof sales, k: 'subtotal' | 'itbis' | 'total') => round2(list.reduce((s, i) => s + i[k] * sign(i), 0));
    return NextResponse.json({
      period, rnc: company.rnc, testMode: company.testMode, internal,
      f606: { available: true, count: fiscalPurchases.length, withoutNcf: purchases.length - fiscalPurchases.length, subtotal: round2(fiscalPurchases.reduce((s, e) => s + e.subtotal, 0)), itbis: round2(fiscalPurchases.reduce((s, e) => s + e.itbis, 0)), total: round2(fiscalPurchases.reduce((s, e) => s + e.total, 0)) },
      f607: {
        count: sales.length, subtotal: sum(sales, 'subtotal'), itbis: sum(sales, 'itbis'), total: sum(sales, 'total'), withoutNcf: sales.filter((i) => !i.ncfNumber).length,
        consumer: { count: summary.length, subtotal: sum(summary, 'subtotal'), itbis: sum(summary, 'itbis'), total: sum(summary, 'total') }, rows: sales.map(row),
      },
      f608: { count: voided.length, rows: voided.map((i) => ({ id: i.id, code: invoiceCode(i.number), clientName: i.client.name, ncfNumber: i.ncfNumber, voidedAt: i.voidedAt, voidReason: i.voidReason, total: i.total })) },
    });
  });
}
