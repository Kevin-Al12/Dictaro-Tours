import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { drDay, invoiceCode, round2 } from '@/lib/codes';
import { formatPrice, formatShortDate } from '@/lib/utils';
import { AppError, handle, ok } from '@/lib/services/errors';

const DAY = 86_400_000;

// Avisos que tocan hoy. Se envían con un clic por WhatsApp; el envío automático necesita la cuenta de Meta.
export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, 'cobrar', 'ventas');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const { companyId } = auth;
    const now = Date.now();
    const company = await prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    const [installments, invoices, advisories, policies, log] = await Promise.all([
      prisma.installment.findMany({ where: { contract: { companyId, status: 'activo' }, dueDate: { lte: new Date(now + 5 * DAY) } }, include: { contract: { include: { client: true, lot: true } } }, orderBy: { dueDate: 'asc' } }),
      prisma.invoice.findMany({ where: { companyId, status: { in: ['emitida', 'pagada_parcial'] }, dueDate: { lte: new Date(now + 5 * DAY) } }, include: { client: true }, orderBy: { dueDate: 'asc' } }),
      prisma.advisory.findMany({ where: { companyId, status: { in: ['en_agenda', 'confirmada', 'reprogramada'] }, appointmentAt: { gte: new Date(now), lte: new Date(now + 2 * DAY) } }, include: { client: true } }),
      prisma.policy.findMany({ where: { companyId, status: 'activa', endDate: { gte: new Date(now), lte: new Date(now + 7 * DAY) } }, include: { client: true } }),
      prisma.messageLog.findMany({ where: { companyId }, orderBy: { createdAt: 'desc' }, take: 300 }),
    ]);
    type Msg = { key: string; type: string; toName: string; phone: string | null; body: string; late: boolean };
    const msgs: Msg[] = [];

    // Un solo mensaje por contrato, aunque tenga varias cuotas atrasadas.
    const byContract = new Map<string, typeof installments>();
    for (const q of installments) if (q.amount - q.paid > 0.005) byContract.set(q.contractId, [...(byContract.get(q.contractId) ?? []), q]);
    for (const list of Array.from(byContract.values())) {
      const { contract: c } = list[0];
      const total = round2(list.reduce((s, q) => s + q.amount - q.paid, 0));
      const late = list[0].dueDate.getTime() < now - DAY / 2;
      msgs.push({
        key: `cuota-${c.id}-${drDay().slice(0, 7)}`, type: late ? 'Cuota vencida' : 'Cuota por vencer', toName: c.client.name, phone: c.client.phone, late,
        body: `Hola ${c.client.name}, le escribimos de ${company.name}. ${late ? `Tiene ${list.length === 1 ? 'una cuota pendiente' : `${list.length} cuotas pendientes`} del solar ${c.lot.code} por ${formatPrice(total)}.` : `Su cuota del solar ${c.lot.code} por ${formatPrice(total)} vence el ${formatShortDate(drDay(list[0].dueDate))}.`} Si ya pagó, por favor ignore este mensaje.`,
      });
    }
    for (const i of invoices) {
      const late = i.dueDate!.getTime() < now - DAY / 2;
      msgs.push({
        key: `factura-${i.id}-${late ? 'vencida' : 'proxima'}`, type: late ? 'Factura vencida' : 'Factura por vencer', toName: i.client.name, phone: i.client.phone, late,
        body: `Hola ${i.client.name}, le escribimos de ${company.name}. La factura ${i.ncfNumber ?? invoiceCode(i.number)} tiene un saldo de ${formatPrice(round2(i.total - i.amountPaid), i.currency)} y ${late ? 'venció' : 'vence'} el ${formatShortDate(drDay(i.dueDate!))}.`,
      });
    }
    for (const a of advisories) {
      const when = new Date(a.appointmentAt).toLocaleString('es-DO', { timeZone: 'America/Santo_Domingo', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
      msgs.push({ key: `cita-${a.id}-${drDay(a.appointmentAt)}`, type: 'Cita de asesoría', toName: a.client.name, phone: a.client.phone, late: false, body: `Hola ${a.client.name}, le recordamos su cita de ${a.service} en ${company.name}: ${when}.` });
    }
    for (const p of policies) msgs.push({ key: `poliza-${p.id}`, type: 'Seguro por vencer', toName: p.client.name, phone: p.client.phone, late: false, body: `Hola ${p.client.name}, su seguro de viaje vence el ${formatShortDate(drDay(p.endDate))}. ¿Desea extenderlo?` });

    const sent = new Map(log.map((l) => [l.key, l.createdAt]));
    return ok({ messages: msgs.map((m) => ({ ...m, sentAt: sent.get(m.key) ?? null })), log: log.slice(0, 30) });
  });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, 'cobrar', 'ventas');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const b = await req.json();
    if (!b.key || !b.body) throw new AppError('Mensaje incompleto');
    await prisma.messageLog.create({ data: { companyId: auth.companyId, key: String(b.key), toName: String(b.toName ?? ''), phone: b.phone || null, body: String(b.body).slice(0, 1000), sentBy: auth.session.name } });
    return ok({ success: true }, 201);
  });
}
