import { round2 } from './codes';

export type TaxType = 'gravado' | 'exento' | 'hotel';

export interface LineInput { unitPrice: number; quantity: number; discount?: number; taxType: TaxType }

/**
 * El precio se entiende como final (impuestos incluidos) y aquí se separa:
 *  - gravado: tarifa / 1.18
 *  - hotel:   tarifa / 1.28 (18% de ITBIS + 10% de ley, como la "Entrada de Facturas" del sistema viejo)
 *  - exento:  sin impuesto
 */
export function computeLine({ unitPrice, quantity, discount = 0, taxType }: LineInput, itbisRate: number, serviceRate: number) {
  const total = round2(unitPrice * quantity - discount);
  if (taxType === 'exento') return { total, base: total, itbis: 0, serviceCharge: 0, taxed: 0, exempt: total };
  const service = taxType === 'hotel' ? serviceRate : 0;
  const raw = total / (1 + itbisRate + service);
  const itbis = round2(raw * itbisRate);
  const serviceCharge = round2(raw * service);
  const base = round2(total - itbis - serviceCharge);
  return { total, base, itbis, serviceCharge, taxed: base, exempt: 0 };
}

export function sumLines(lines: (ReturnType<typeof computeLine> & { discount?: number })[]) {
  const sum = (f: (l: (typeof lines)[number]) => number) => round2(lines.reduce((s, l) => s + f(l), 0));
  return {
    subtotal: sum((l) => l.base),
    taxed: sum((l) => l.taxed),
    exempt: sum((l) => l.exempt),
    itbis: sum((l) => l.itbis),
    serviceCharge: sum((l) => l.serviceCharge),
    discount: sum((l) => l.discount ?? 0),
    total: sum((l) => l.total),
  };
}
