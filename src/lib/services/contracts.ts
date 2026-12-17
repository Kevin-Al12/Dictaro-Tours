import { round2 } from '@/lib/codes';
import { lateFee } from '@/lib/loan';

interface Q { dueDate: Date; amount: number; paid: number }

/** Saldo, atraso y mora de hoy. Se calcula siempre al consultar: nunca queda en cero por olvido. */
export function contractTotals(c: { status: string; lateFeePct: number; graceDays: number; installments: Q[] }, today = new Date()) {
  const open = c.status === 'activo' ? c.installments.filter((q) => q.amount - q.paid > 0.005) : [];
  const endOfToday = today.getTime();
  const overdue = open.filter((q) => q.dueDate.getTime() < endOfToday - 86_400_000 / 2);
  const next = open.filter((q) => !overdue.includes(q)).sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())[0];
  const oldest = overdue.reduce<number>((m, q) => Math.min(m, q.dueDate.getTime()), Infinity);
  return {
    balance: round2(open.reduce((s, q) => s + q.amount - q.paid, 0)),
    paid: round2(c.installments.reduce((s, q) => s + q.paid, 0)),
    overdue: round2(overdue.reduce((s, q) => s + q.amount - q.paid, 0)),
    overdueCount: overdue.length,
    daysLate: overdue.length ? Math.floor((endOfToday - oldest) / 86_400_000) : 0,
    lateFee: round2(overdue.reduce((s, q) => s + lateFee(q.amount - q.paid, q.dueDate, c.lateFeePct, c.graceDays, today), 0)),
    nextDue: next?.dueDate ?? null,
    nextAmount: next ? round2(next.amount - next.paid) : 0,
  };
}
