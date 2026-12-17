'use client';

import { useEffect, useState } from 'react';
import { drDay } from '@/lib/codes';
import { formatPrice, formatShortDate } from '@/lib/utils';

interface Data {
  code: string; company: { name: string; legalName: string | null; rnc: string | null }; client: string; lot: string; project: string; date: string; price: number; downPayment: number; financed: number; installmentsNo: number; monthlyPayment: number;
  annualRate: number; lateFeePct: number; graceDays: number; signedAt: string | null; signedName: string | null; installments: { number: number; kind: string; dueDate: string; amount: number }[];
}
const KIND: Record<string, string> = { separacion: 'Separación', inicial: 'Inicial', cuota: 'Cuota', saldo_anterior: 'Saldo anterior' };

// Página pública: el comprador revisa el plan de pagos y firma con su nombre.
export default function SignPage({ params }: { params: { token: string } }) {
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [accept, setAccept] = useState(false);
  const [sending, setSending] = useState(false);
  const load = () => fetch(`/api/firma/${params.token}`).then(async (r) => { const j = await r.json(); if (r.ok) setD(j); else setError(j.error); }).catch(() => setError('No se pudo abrir el contrato'));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  async function sign(e: React.FormEvent) {
    e.preventDefault();
    setSending(true); setError('');
    const r = await fetch(`/api/firma/${params.token}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, accept }) });
    if (!r.ok) setError((await r.json()).error); else await load();
    setSending(false);
  }

  if (!d) return <main className="grid min-h-screen place-items-center bg-gray-50 p-6 text-center text-gray-600">{error || 'Cargando…'}</main>;
  const terms: [string, string][] = [
    ['Comprador', d.client], ['Solar', `${d.lot}, ${d.project}`], ['Fecha', formatShortDate(drDay(d.date))], ['Precio', formatPrice(d.price)], ['Inicial', formatPrice(d.downPayment)], ['Financiado', formatPrice(d.financed)],
    ['Cuotas', `${d.installmentsNo} de ${formatPrice(d.monthlyPayment)}`], ['Interés anual', `${+(d.annualRate * 100).toFixed(2)}%`], ['Mora', d.lateFeePct ? `${+(d.lateFeePct * 100).toFixed(2)}% mensual después de ${d.graceDays} días` : 'No aplica'],
  ];
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 text-gray-900">
      <article className="mx-auto max-w-2xl rounded-xl border border-gray-200 bg-white p-5 sm:p-8">
        <p className="text-sm text-gray-500">{d.company.legalName || d.company.name}{d.company.rnc ? ` · RNC ${d.company.rnc}` : ''}</p>
        <h1 className="mt-1 text-2xl font-bold">Contrato de venta {d.code}</h1>
        <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">{terms.map(([k, v]) => <div key={k} className="contents"><dt className="text-gray-500">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl>
        <h2 className="mb-2 mt-7 font-bold">Plan de pagos</h2>
        <div className="max-h-72 overflow-y-auto rounded-lg border border-gray-200"><table className="w-full text-sm"><tbody>{d.installments.map((q) => <tr key={q.number} className="border-b border-gray-100"><td className="px-3 py-2">{KIND[q.kind]} {q.number}</td><td className="px-3 py-2">{formatShortDate(drDay(q.dueDate))}</td><td className="px-3 py-2 text-right font-medium">{formatPrice(q.amount)}</td></tr>)}</tbody></table></div>
        {d.signedAt ? (
          <p className="mt-7 rounded-lg bg-green-50 p-4 text-sm text-green-800">Firmado por <b>{d.signedName}</b> el {formatShortDate(drDay(d.signedAt))}.</p>
        ) : (
          <form onSubmit={sign} className="mt-7 flex flex-col gap-3">
            <label className="text-sm font-medium">Tu nombre completo, como firma<input required minLength={5} value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base" /></label>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-1" />Revisé los datos y el plan de pagos, y estoy de acuerdo.</label>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <button disabled={sending || !accept} className="rounded-lg bg-[#1d2a55] px-4 py-3 font-semibold text-white disabled:opacity-50">{sending ? 'Firmando…' : 'Firmar'}</button>
          </form>
        )}
      </article>
    </main>
  );
}
