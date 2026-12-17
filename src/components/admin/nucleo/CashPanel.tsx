'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, Printer } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import { CardHeader, Field, Kpi, Notice, PageHeader } from '@/components/admin/base/ui';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/adminFetch';
import { can } from '@/lib/adminRoleConstants';
import { drDay, parseDay, receiptCode, round2 } from '@/lib/codes';
import { formatPrice, formatShortDate } from '@/lib/utils';

interface Totals { cash: number; transfer: number; card: number; check: number }
interface Close { day: string; opening: number; expected: number; counted: number; expectedUsd: number; countedUsd: number; difference: number; closedBy: string; notes: string | null }
interface CashDay {
  day: string; dop: Totals; usd: Totals; cashOut: number; close: Close | null; history: Close[]; bills: { dop: number[]; usd: number[] };
  receipts: { id: string; number: number; total: number; currency: string; client: { name: string } }[]; expenses: { id: string; concept: string; total: number; method: string }[];
}

export default function CashPanel() {
  const { me, setTab } = useAdminTab();
  const [day, setDay] = useState(drDay());
  const { data, error, reload } = useApi<CashDay>(`/api/admin/cash?day=${day}`);
  const [counts, setCounts] = useState<{ dop: Record<string, string>; usd: Record<string, string> }>({ dop: {}, usd: {} });
  const [opening, setOpening] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const shift = (d: number) => { setDay(drDay(new Date(parseDay(day)!.getTime() + d * 86_400_000))); setCounts({ dop: {}, usd: {} }); };
  const sum = (cur: 'dop' | 'usd') => (data?.bills[cur] ?? []).reduce((s, b) => s + b * (parseInt(counts[cur][b], 10) || 0), 0);
  const expected = round2((parseFloat(opening) || 0) + (data?.dop.cash ?? 0) - (data?.cashOut ?? 0));
  const diff = round2(sum('dop') - expected);

  async function close() {
    if (!confirm(`¿Cerrar la caja del ${formatShortDate(day)}? Después no se puede cambiar.`)) return;
    setSaving(true);
    try { await api('/api/admin/cash', { day, opening, dop: counts.dop, usd: counts.usd, notes }); toast.success('Caja cerrada'); reload(); } catch (err) { toast.error((err as Error).message); }
    setSaving(false);
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <PageHeader title="Caja del día" subtitle="Lo que entró, lo que salió y el conteo del efectivo." actions={
        <div className="flex items-center gap-1 print:hidden">
          <button type="button" aria-label="Día anterior" className="admin-btn" onClick={() => shift(-1)}><ChevronLeft className="h-4 w-4" /></button>
          <input type="date" aria-label="Día" value={day} max={drDay()} onChange={(e) => e.target.value && setDay(e.target.value)} className="admin-input !w-auto" />
          <button type="button" aria-label="Día siguiente" className="admin-btn" disabled={day >= drDay()} onClick={() => shift(1)}><ChevronRight className="h-4 w-4" /></button>
          <button type="button" className="admin-btn" onClick={() => window.print()}><Printer className="h-4 w-4" />Imprimir</button>
        </div>
      } />
      {error ? <Notice tone="bad">{error}</Notice> : !data ? <p className="py-10 text-center text-sm" style={{ color: 'var(--a-faint)' }}>Cargando…</p> : (
        <>
          <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <Kpi label="Efectivo recibido" value={formatPrice(data.dop.cash)} extra={data.usd.cash > 0 ? `más ${formatPrice(data.usd.cash, 'USD')}` : undefined} />
            <Kpi label="Transferencias" value={formatPrice(data.dop.transfer)} extra={data.usd.transfer > 0 ? `más ${formatPrice(data.usd.transfer, 'USD')}` : undefined} />
            <Kpi label="Tarjeta y cheque" value={formatPrice(data.dop.card + data.dop.check)} />
            <Kpi label="Salió en efectivo" value={formatPrice(data.cashOut)} color={data.cashOut ? 'var(--a-bad)' : undefined} />
          </section>

          <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-2">
            {data.close ? (
              <section className="admin-card self-start">
                <CardHeader title={<span className="flex items-center gap-2"><Lock className="h-4 w-4" />Caja cerrada por {data.close.closedBy}</span>} />
                <dl className="admin-num grid grid-cols-[1fr_auto] gap-y-2 p-4 text-sm">
                  <dt>Fondo inicial</dt><dd>{formatPrice(data.close.opening)}</dd><dt>Debía haber</dt><dd>{formatPrice(data.close.expected)}</dd><dt>Se contó</dt><dd>{formatPrice(data.close.counted)}</dd>
                  {(data.close.expectedUsd > 0 || data.close.countedUsd > 0) && <><dt>Dólares (debía / contado)</dt><dd>{formatPrice(data.close.expectedUsd, 'USD')} / {formatPrice(data.close.countedUsd, 'USD')}</dd></>}
                  <dt className="font-bold">Diferencia</dt><dd className="font-bold" style={{ color: data.close.difference ? 'var(--a-bad)' : 'var(--a-ok)' }}>{formatPrice(data.close.difference)}</dd>
                </dl>
                {data.close.notes && <p className="px-4 pb-4 text-[13px]" style={{ color: 'var(--a-muted)' }}>{data.close.notes}</p>}
              </section>
            ) : can(me?.role, 'caja') ? (
              <section className="admin-card self-start">
                <CardHeader title="Conteo de efectivo" />
                <div className="flex flex-col gap-3.5 p-4">
                  <Field label="Fondo con que abrió la caja"><input type="number" min="0" step="0.01" value={opening} onChange={(e) => setOpening(e.target.value)} placeholder="0.00" className="admin-input admin-num" /></Field>
                  {(['dop', 'usd'] as const).map((cur) => (cur === 'dop' || data.usd.cash > 0) && (
                    <div key={cur} className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
                      {data.bills[cur].map((b) => (
                        <label key={b} className="admin-num flex items-center gap-2 text-[13px]"><span className="w-12 text-right" style={{ color: 'var(--a-muted)' }}>{cur === 'usd' ? 'US$' : ''}{b.toLocaleString('es-DO')}</span>×
                          <input type="number" min="0" aria-label={`Cantidad de ${b}`} value={counts[cur][b] ?? ''} onChange={(e) => setCounts({ ...counts, [cur]: { ...counts[cur], [b]: e.target.value } })} className="admin-input admin-num !py-1" />
                        </label>
                      ))}
                    </div>
                  ))}
                  <div className="admin-num grid grid-cols-[1fr_auto] gap-y-1 text-sm"><span>Debe haber</span><b>{formatPrice(expected)}</b><span>Contado</span><b>{formatPrice(sum('dop'))}</b><span>Diferencia</span><b style={{ color: diff ? 'var(--a-bad)' : 'var(--a-ok)' }}>{formatPrice(diff)}</b></div>
                  <Field label="Nota"><input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Explica la diferencia, si hay" className="admin-input" /></Field>
                  <button type="button" disabled={saving} onClick={close} className="admin-btn justify-center" data-variant="primary"><Lock className="h-4 w-4" />Cerrar caja</button>
                </div>
              </section>
            ) : <Notice tone="mute">La caja de este día no se ha cerrado.</Notice>}

            <div className="flex flex-col gap-[18px]">
              <section className="admin-card">
                <CardHeader title={`Recibos del día (${data.receipts.length})`} />
                {data.receipts.map((r) => <button type="button" key={r.id} onClick={() => setTab('receipts', r.id)} className="flex w-full justify-between gap-3 px-4 py-2 text-left text-[13px] hover:bg-[var(--a-surface-2)]" style={{ borderBottom: '1px solid var(--a-line)' }}><span className="truncate">{receiptCode(r.number)} · {r.client.name}</span><b className="admin-num">{formatPrice(r.total, r.currency)}</b></button>)}
                {!data.receipts.length && <p className="px-4 py-5 text-sm" style={{ color: 'var(--a-muted)' }}>No entraron pagos.</p>}
              </section>
              <section className="admin-card">
                <CardHeader title={`Gastos del día (${data.expenses.length})`} />
                {data.expenses.map((e) => <div key={e.id} className="flex justify-between gap-3 px-4 py-2 text-[13px]" style={{ borderBottom: '1px solid var(--a-line)' }}><span className="truncate">{e.concept} <span style={{ color: 'var(--a-muted)' }}>· {e.method}</span></span><b className="admin-num">{formatPrice(e.total)}</b></div>)}
                {!data.expenses.length && <p className="px-4 py-5 text-sm" style={{ color: 'var(--a-muted)' }}>No hubo gastos.</p>}
              </section>
              {data.history.length > 0 && (
                <section className="admin-card print:hidden">
                  <CardHeader title="Cierres anteriores" />
                  {data.history.map((h) => <button type="button" key={h.day} onClick={() => setDay(h.day)} className="admin-num flex w-full justify-between gap-3 px-4 py-2 text-left text-[13px] hover:bg-[var(--a-surface-2)]" style={{ borderBottom: '1px solid var(--a-line)' }}><span>{formatShortDate(h.day)} · {h.closedBy}</span><span style={{ color: h.difference ? 'var(--a-bad)' : 'var(--a-ok)' }}>{h.difference ? formatPrice(h.difference) : 'Cuadró'}</span></button>)}
                </section>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
