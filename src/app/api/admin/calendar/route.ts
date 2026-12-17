import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/adminRoles';
import { drDay } from '@/lib/codes';

// Eventos del calendario: salidas de viajes, vencimientos de facturas y de pasaportes.

type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'mute';

interface CalendarEvent {
  id: string;
  date: string; // AAAA-MM-DD
  label: string;
  tone: Tone;
  kind: 'salida' | 'factura' | 'pasaporte' | 'cita' | 'cuota';
  targetTab: 'bookings' | 'invoices' | 'clients' | 'advisories' | 'contracts';
}

const pad = (n: number) => String(n).padStart(2, '0');
const pad4 = (n: number | null) => String(n ?? 0).padStart(4, '0');
const localIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// Las fechas guardadas como DateTime se leen en UTC para no correrse un día.
const utcIso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const toUtc = (iso: string, extraDays = 0) => {
  const [y, mo, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1, d + extraDays));
};

const BOOKING_TONE: Record<string, Tone> = { confirmada: 'info', completada: 'ok', pendiente: 'mute' };
const KIND_ORDER: Record<CalendarEvent['kind'], number> = { cita: 0, pasaporte: 1, factura: 2, cuota: 3, salida: 4 };

// Junta los eventos entre dos fechas AAAA-MM-DD (ambas incluidas).
async function collectEvents(companyId: string, first: string, last: string, today: string): Promise<CalendarEvent[]> {
  const inRange = (d: string) => d >= first && d <= last;
  // Rango holgado para los DateTime; luego se filtra por la fecha exacta.
  const from = toUtc(first, -1);
  const to = toUtc(last, 2);

  // Las salidas y los pasaportes son cosa de la agencia.
  const agency = (await prisma.company.findUnique({ where: { id: companyId } }))?.kind === 'agencia';
  const [bookings, invoices, clients, advisories, installments] = await Promise.all([
    !agency ? [] : prisma.booking.findMany({
      where: { date: { gte: first, lte: `${last}￿` }, status: { not: 'cancelada' } },
      include: { client: true },
    }),
    prisma.invoice.findMany({
      where: { companyId, status: { in: ['emitida', 'pagada_parcial'] }, dueDate: { gte: from, lt: to } },
      include: { client: true },
    }),
    !agency ? [] : prisma.client.findMany({ where: { passportExpiry: { gte: from, lt: to } } }),
    prisma.advisory.findMany({ where: { companyId, status: { not: 'cancelada' }, appointmentAt: { gte: from, lt: to } }, include: { client: true } }),
    prisma.installment.findMany({ where: { contract: { companyId, status: 'activo' }, dueDate: { gte: from, lt: to } }, include: { contract: { include: { client: true, lot: true } } } }),
  ]);

  const events: CalendarEvent[] = [];

  for (const b of bookings) {
    const date = (b.date ?? '').slice(0, 10);
    if (!inRange(date)) continue;
    const name = b.client?.name ?? b.customerName;
    events.push({
      id: `b-${b.id}`,
      date,
      label: `Sale ${name} · ${b.itemLabel}`,
      tone: BOOKING_TONE[b.status] ?? 'mute',
      kind: 'salida',
      targetTab: 'bookings',
    });
  }

  for (const inv of invoices) {
    if (!inv.dueDate || inv.total - inv.amountPaid <= 0.01) continue;
    const date = utcIso(inv.dueDate);
    if (!inRange(date)) continue;
    events.push({
      id: `i-${inv.id}`,
      date,
      label: `Vence FAC-${pad4(inv.number)} · ${inv.client.name}`,
      tone: date < today ? 'bad' : 'warn',
      kind: 'factura',
      targetTab: 'invoices',
    });
  }

  for (const c of clients) {
    if (!c.passportExpiry) continue;
    const date = utcIso(c.passportExpiry);
    if (!inRange(date)) continue;
    events.push({
      id: `p-${c.id}`,
      date,
      label: `Pasaporte de ${c.name} vence`,
      tone: 'bad',
      kind: 'pasaporte',
      targetTab: 'clients',
    });
  }

  for (const a of advisories) {
    const date = drDay(a.appointmentAt);
    if (!inRange(date)) continue;
    const time = a.appointmentAt.toLocaleTimeString('es-DO', { timeZone: 'America/Santo_Domingo', hour: 'numeric', minute: '2-digit' });
    const tone: Tone = a.status === 'realizada' ? 'ok' : a.status === 'no_realizada' ? 'bad' : a.status === 'confirmada' ? 'info' : 'mute';
    events.push({ id: `a-${a.id}`, date, label: `${time} · ${a.service} · ${a.client.name}`, tone, kind: 'cita', targetTab: 'advisories' });
  }

  for (const q of installments) {
    const date = drDay(q.dueDate);
    if (!inRange(date) || q.amount - q.paid <= 0.005) continue;
    events.push({ id: `q-${q.id}`, date, label: `Cuota ${q.number} · solar ${q.contract.lot.code} · ${q.contract.client.name}`, tone: date < today ? 'bad' : 'warn', kind: 'cuota', targetTab: 'contracts' });
  }

  events.sort((a, b) => a.date.localeCompare(b.date) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.label.localeCompare(b.label));
  return events;
}

// GET ?month=AAAA-MM (por defecto el mes actual). Devuelve también los próximos 14 días.
export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (!auth.ok) return auth.response;

  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth() + 1;
  const param = req.nextUrl.searchParams.get('month');
  if (param) {
    const m = /^(\d{4})-(\d{2})$/.exec(param);
    if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) {
      return NextResponse.json({ error: 'Mes inválido (use AAAA-MM)' }, { status: 400 });
    }
    year = Number(m[1]);
    month = Number(m[2]);
  }

  const monthKey = `${year}-${pad(month)}`;
  const first = `${monthKey}-01`;
  const last = `${monthKey}-${pad(new Date(year, month, 0).getDate())}`;
  const today = localIso(now);
  const upcomingEnd = localIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 14));

  const [events, upcoming] = await Promise.all([
    collectEvents(auth.companyId, first, last, today),
    collectEvents(auth.companyId, today, upcomingEnd, today),
  ]);

  return NextResponse.json({ month: monthKey, today, events, upcoming });
}
