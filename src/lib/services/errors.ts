import { NextResponse } from 'next/server';

/** Error de negocio con un mensaje que se puede mostrar al usuario. */
export class AppError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** Envuelve una ruta: los AppError salen como JSON y lo demás no expone detalles técnicos. */
export async function handle(fn: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: 'No se pudo completar la acción. Intenta de nuevo.' }, { status: 500 });
  }
}

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status });

/** Número de dinero válido: rechaza texto, negativos e infinitos. */
export function money(v: unknown, label = 'monto'): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? 0).replace(/,/g, '') || '0');
  if (!Number.isFinite(n) || n < 0) throw new AppError(`El ${label} no es válido`);
  return Math.round(n * 100) / 100;
}
