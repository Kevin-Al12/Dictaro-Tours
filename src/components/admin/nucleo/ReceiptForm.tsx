'use client';

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import ClientPicker, { type ClientRef } from '@/components/admin/base/ClientPicker';
import { Field, Notice } from '@/components/admin/base/ui';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/adminFetch';
import { convert, drDay, receiptCode, round2 } from '@/lib/codes';
import { formatPrice, formatShortDate } from '@/lib/utils';

interface Open { key: string; invoiceId?: string; installmentId?: string; label: string; currency: string; dueDate: string; balance: number; lateFee: number }
interface Credit { id: string; number: number; currency: string; available: number }
const n = (v: string) => parseFloat(v) || 0;

/** Reparte un monto entre lo que debe el cliente, empezando por lo elegido y luego por lo más viejo. */
function spread(items: Open[], amount: number, receipt: { currency: string; exchangeRate: number }, first?: string) {
  let left = amount;
  const out: Record<string, number> = {};
  for (const it of [...items].sort((a, b) => Number(b.invoiceId === first || b.installmentId === first) - Number(a.invoiceId === first || a.installmentId === first))) {
    if (left <= 0.005) break;
    const inReceipt = convert(it.balance, it.currency, receipt);
    const use = Math.min(left, inReceipt);
    out[it.key] = use >= inReceipt - 0.005 ? it.balance : convert(use, receipt.currency, { currency: it.currency, exchangeRate: receipt.exchangeRate });
    left = round2(left - use);
  }
  return out;
}

// Un recibo cubre una o varias facturas y cuotas; lo que sobra queda a favor del cliente.
export default function ReceiptForm({ client: initial, invoiceId, installmentId, onCancel, onSaved }: {
  client?: ClientRef | null; invoiceId?: string; installmentId?: string; onCancel: () => void; onSaved: (id: string) => void;
}) {
  const [client, setClient] = useState<ClientRef | null>(initial ?? null);
  const { data, loading, reload } = useApi<{ items: Open[]; credit: Credit[] }>(client ? `/api/admin/receipts/open?clientId=${client.id}` : null);
  const { data: rates } = useApi<{ records: { value: number }[] }>('/api/admin/r/tasas');
  const [pay, setPay] = useState({ cash: '', transfer: '', card: '', check: '' });
  const [f, setF] = useState({ date: drDay(), currency: 'DOP', rate: '', reference: '', concept: '', lateFee: '' });
  const [manual, setManual] = useState<Record<string, string> | null>(null);
  const [saving, setSaving] = useState(false);

  const focus = invoiceId ?? installmentId;
  const items = useMemo(() => data?.items ?? [], [data]);
  const target = items.find((i) => (i.invoiceId ?? i.installmentId) === focus);
  // Una factura en dólares se cobra por defecto en dólares.
  useEffect(() => { if (target?.currency === 'USD') setF((p) => ({ ...p, currency: 'USD' })); }, [target?.currency]);

  const rate = n(f.rate) || rates?.records[0]?.value || 0;
  const total = round2(n(pay.cash) + n(pay.transfer) + n(pay.card) + n(pay.check));
  const receipt = { currency: f.currency, exchangeRate: rate || 1 };
  const auto = useMemo(() => spread(items, round2(total - n(f.lateFee)), { currency: f.currency, exchangeRate: rate || 1 }, focus), [items, total, f.lateFee, f.currency, rate, focus]);
  const amounts = manual ? Object.fromEntries(Object.entries(manual).map(([k, v]) => [k, n(v)])) : auto;
  const applied = round2(items.reduce((s, i) => s + convert(amounts[i.key] ?? 0, i.currency, receipt), 0));
  const left = round2(total - applied - n(f.lateFee));
  const suggestedFee = round2(items.filter((i) => amounts[i.key] > 0).reduce((s, i) => s + i.lateFee, 0));
  const mixed = f.currency === 'USD' || items.some((i) => i.currency === 'USD' && amounts[i.key] > 0);

  const apps = (source: Record<string, number>) => items.filter((i) => source[i.key] > 0).map((i) => ({ invoiceId: i.invoiceId, installmentId: i.installmentId, amount: source[i.key] }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!client) { toast.error('Selecciona un cliente'); return; }
    if (left < -0.01) { toast.error('Lo aplicado pasa del monto recibido'); return; }
    setSaving(true);
    try {
      const r = await api<{ receipt: { id: string; number: number } }>('/api/admin/receipts', {
        clientId: client.id, ...pay, date: f.date, currency: f.currency, exchangeRate: mixed ? rate : undefined, reference: f.reference, concept: f.concept, lateFee: f.lateFee, applications: apps(amounts),
      });
      toast.success(`Recibo ${receiptCode(r.receipt.number)} registrado`);
      onSaved(r.receipt.id);
    } catch (err) { toast.error((err as Error).message); setSaving(false); }
  }

  async function useCredit(c: Credit) {
    setSaving(true);
    try {
      await api(`/api/admin/receipts/${c.id}/apply`, { applications: apps(spread(items, c.available, { currency: c.currency, exchangeRate: rate || 1 }, focus)) });
      toast.success('Saldo a favor aplicado');
      if (focus) onSaved(c.id); else reload();
    } catch (err) { toast.error((err as Error).message); }
    setSaving(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5">
      {!initial && <ClientPicker value={client} onChange={(c) => { setClient(c); setManual(null); }} />}

      {data?.credit.map((c) => (
        <Notice key={c.id} tone="ok">
          <span className="flex flex-wrap items-center gap-2">
            Tiene {formatPrice(c.available, c.currency)} a favor en {receiptCode(c.number)}.
            {items.length > 0 && <button type="button" disabled={saving} onClick={() => useCredit(c)} className="admin-btn ml-auto" data-size="sm">Aplicar a lo que debe</button>}
          </span>
        </Notice>
      ))}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([['cash', 'Efectivo'], ['transfer', 'Transferencia'], ['card', 'Tarjeta'], ['check', 'Cheque']] as const).map(([k, label], i) => (
          <Field key={k} label={label}><input autoFocus={i === 0 && !!initial} type="number" step="0.01" min="0" value={pay[k]} onChange={(e) => setPay({ ...pay, [k]: e.target.value })} placeholder="0.00" className="admin-input admin-num" /></Field>
        ))}
        <Field label="Fecha"><input type="date" required value={f.date} max={drDay()} onChange={(e) => setF({ ...f, date: e.target.value })} className="admin-input" /></Field>
        <Field label="Moneda"><select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })} className="admin-input"><option value="DOP">RD$</option><option value="USD">US$</option></select></Field>
        {mixed && <Field label="Tasa"><input type="number" step="any" min="1" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} placeholder={String(rate || '')} className="admin-input admin-num" /></Field>}
        <Field label="Referencia" className={mixed ? '' : 'col-span-2'}><input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} placeholder="N° de transferencia…" className="admin-input" /></Field>
        {(suggestedFee > 0 || n(f.lateFee) > 0) && (
          <Field label="Mora cobrada" className="col-span-2">
            <span className="flex gap-2">
              <input type="number" step="0.01" min="0" value={f.lateFee} onChange={(e) => setF({ ...f, lateFee: e.target.value })} placeholder="0.00" className="admin-input admin-num" />
              <button type="button" className="admin-btn shrink-0" data-size="sm" onClick={() => setF({ ...f, lateFee: String(suggestedFee) })}>Sugerida {formatPrice(suggestedFee)}</button>
            </span>
          </Field>
        )}
        <Field label="Concepto (opcional)" className="col-span-2 sm:col-span-4"><input value={f.concept} onChange={(e) => setF({ ...f, concept: e.target.value })} placeholder="Pago de viaje, cuota, separación…" className="admin-input" /></Field>
      </div>

      {client && (
        <div className="overflow-hidden rounded-lg" style={{ border: '1px solid var(--a-line)' }}>
          <div className="flex items-center gap-2 px-3 py-2 text-xs font-semibold" style={{ background: 'var(--a-surface-2)', color: 'var(--a-muted)' }}>
            Se aplica a
            <button type="button" className="ml-auto" style={{ color: 'var(--a-info)' }} onClick={() => setManual(manual ? null : Object.fromEntries(items.map((i) => [i.key, auto[i.key] ? String(auto[i.key]) : ''])))}>{manual ? 'Repartir solo' : 'Repartir a mano'}</button>
          </div>
          <div className="max-h-60 overflow-y-auto">
            {items.map((i) => (
              <div key={i.key} className="flex items-center gap-3 px-3 py-2 text-[13px]" style={{ borderTop: '1px solid var(--a-line)' }}>
                <span className="min-w-0 flex-1"><b className="block truncate font-semibold">{i.label}</b><span style={{ color: new Date(i.dueDate) < new Date() ? 'var(--a-bad)' : 'var(--a-muted)' }}>{formatShortDate(i.dueDate)} · debe {formatPrice(i.balance, i.currency)}</span></span>
                {manual ? (
                  <input type="number" step="0.01" min="0" max={i.balance} aria-label={`Monto para ${i.label}`} value={manual[i.key] ?? ''} onChange={(e) => setManual({ ...manual, [i.key]: e.target.value })} className="admin-input admin-num !w-28" />
                ) : <span className="admin-num font-semibold" style={{ color: auto[i.key] ? 'var(--a-ok)' : 'var(--a-faint)' }}>{auto[i.key] ? formatPrice(auto[i.key], i.currency) : '—'}</span>}
              </div>
            ))}
            {!items.length && <p className="px-3 py-4 text-center text-sm" style={{ color: 'var(--a-muted)' }}>{loading ? 'Buscando lo que debe…' : 'No debe nada. El pago quedará a su favor.'}</p>}
          </div>
        </div>
      )}

      <div className="admin-num flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        <span>Recibido <b>{formatPrice(total, f.currency)}</b></span>
        {left > 0.005 && <span style={{ color: 'var(--a-info)' }}>A favor del cliente <b>{formatPrice(left, f.currency)}</b></span>}
        {left < -0.01 && <span style={{ color: 'var(--a-bad)' }}>Se pasa por <b>{formatPrice(-left, f.currency)}</b></span>}
        <span className="ml-auto flex gap-2">
          <button type="button" onClick={onCancel} className="admin-btn">Cancelar</button>
          <button type="submit" disabled={saving || total <= 0} className="admin-btn" data-variant="primary">{saving ? 'Guardando…' : 'Guardar recibo'}</button>
        </span>
      </div>
    </form>
  );
}
