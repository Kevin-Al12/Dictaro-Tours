// Códigos y redondeos usados en todo el sistema (servidor y pantallas).
export const pad = (n: number, size = 4) => String(n).padStart(size, '0');
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const quoteCode = (n: number) => `COT-${pad(n)}`;
export const invoiceCode = (n: number | null | undefined, kind = 'factura') =>
  n ? `${kind === 'nota_credito' ? 'NC' : 'FAC'}-${pad(n)}` : 'Borrador';
export const receiptCode = (n: number) => `REC-${pad(n)}`;
export const contractCode = (n: number) => `CTR-${pad(n)}`;

// República Dominicana está en UTC-4 todo el año.
const DR_MS = 4 * 3600 * 1000;
export const drDay = (d: Date | string = new Date()) => new Date(new Date(d).getTime() - DR_MS).toISOString().slice(0, 10);
export const drDayStart = (day: string) => new Date(`${day}T00:00:00-04:00`);
export const drDayEnd = (day: string) => new Date(drDayStart(day).getTime() + 86_400_000);
// Una fecha de formulario (AAAA-MM-DD) se guarda a mediodía para que no se corra de día.
export const parseDay = (v: unknown): Date | null => {
  if (!v || typeof v !== 'string') return null;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T12:00:00-04:00` : v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Pasa un monto de la moneda del documento a la moneda del recibo. */
export function convert(amount: number, docCurrency: string, receipt: { currency: string; exchangeRate: number }) {
  if (docCurrency === receipt.currency) return amount;
  return round2(docCurrency === 'DOP' ? amount / receipt.exchangeRate : amount * receipt.exchangeRate);
}

/** Enlace de WhatsApp con el mensaje escrito. Los números de 10 dígitos son de RD o EE. UU. (+1). */
export function waLink(phone: string | null | undefined, text?: string) {
  const digits = phone?.replace(/\D/g, '') ?? '';
  if (digits.length < 10) return null;
  return `https://wa.me/${digits.length === 10 ? `1${digits}` : digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
