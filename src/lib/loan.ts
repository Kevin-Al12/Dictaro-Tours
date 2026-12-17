import { round2 } from './codes';

export interface PlanInput {
  price: number;
  separation: number; // pagada al separar
  downPayment: number; // inicial completo, incluye la separación
  downMonths: number; // en cuántas cuotas (sin interés) se completa el inicial
  installmentsNo: number;
  annualRate: number; // 0.12 = 12% anual
  start: string; // AAAA-MM-DD
}

export interface PlanRow { number: number; kind: 'separacion' | 'inicial' | 'cuota'; dueDate: string; capital: number; interest: number; amount: number }

export function addMonths(day: string, months: number) {
  const [y, m, d] = day.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}

/** Plan de pagos: separación, resto del inicial sin interés y cuotas niveladas sobre el balance. */
export function buildPlan(p: PlanInput): { rows: PlanRow[]; financed: number; monthly: number } {
  const rows: PlanRow[] = [];
  const down = Math.max(p.downPayment, p.separation);
  const financed = round2(p.price - down);
  let n = 1;
  if (p.separation > 0) rows.push({ number: n++, kind: 'separacion', dueDate: p.start, capital: p.separation, interest: 0, amount: p.separation });

  const rest = round2(down - p.separation);
  const downMonths = rest > 0 ? Math.max(1, Math.floor(p.downMonths)) : 0;
  for (let i = 1; i <= downMonths; i++) {
    const each = round2(rest / downMonths);
    const amount = i === downMonths ? round2(rest - each * (downMonths - 1)) : each;
    rows.push({ number: n++, kind: 'inicial', dueDate: addMonths(p.start, i), capital: amount, interest: 0, amount });
  }

  const count = Math.floor(p.installmentsNo);
  let monthly = 0;
  if (financed > 0 && count > 0) {
    const r = p.annualRate / 12;
    monthly = round2(r > 0 ? (financed * r) / (1 - Math.pow(1 + r, -count)) : financed / count);
    let balance = financed;
    for (let i = 1; i <= count; i++) {
      const interest = round2(balance * r);
      const capital = i === count ? balance : Math.min(balance, round2(monthly - interest));
      balance = round2(balance - capital);
      rows.push({ number: n++, kind: 'cuota', dueDate: addMonths(p.start, downMonths + i), capital, interest, amount: round2(capital + interest) });
    }
  }
  return { rows, financed, monthly };
}

/** Mora sugerida: % mensual sobre lo vencido, proporcional a los días después de la gracia. */
export function lateFee(balance: number, dueDate: Date, monthlyPct: number, graceDays: number, today = new Date()) {
  const days = Math.floor((today.getTime() - dueDate.getTime()) / 86_400_000);
  if (balance <= 0 || monthlyPct <= 0 || days <= graceDays) return 0;
  return round2((balance * monthlyPct * days) / 30);
}
