'use client';

import { useMemo, useState } from 'react';
import { ArrowLeft, PlusCircle, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import ClientPicker, { type ClientRef } from '@/components/admin/base/ClientPicker';
import { Field, IconButton, Notice, PageHeader } from '@/components/admin/base/ui';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/adminFetch';
import { drDay, round2 } from '@/lib/codes';
import { computeLine, sumLines, type TaxType } from '@/lib/invoiceMath';
import { formatPrice } from '@/lib/utils';
import type { InvoiceDocumentData } from './InvoiceDocument';

interface Product { id: string; code: string; description: string; price: number; taxType: TaxType; active?: boolean }
interface Draft { productId: string; description: string; unitPrice: string; unitCost: number; quantity: string; discount: string; taxType: TaxType }

export const DOC_LABEL: Record<string, string> = {
  B02: 'B02 · Consumo (cliente final)', B01: 'B01 · Crédito fiscal (empresa con RNC)', B14: 'B14 · Régimen especial', B15: 'B15 · Gubernamental', INT: 'Documento interno (sin NCF)',
};
const TAX_LABEL: Record<TaxType, string> = { gravado: 'ITBIS incluido', hotel: 'ITBIS + 10% de ley', exento: 'Exento' };
const empty = (): Draft => ({ productId: '', description: '', unitPrice: '', unitCost: 0, quantity: '1', discount: '', taxType: 'gravado' });
const n = (v: string) => parseFloat(v) || 0;

// Crear o corregir una factura en borrador. Los montos definitivos los calcula el servidor.
export default function InvoiceForm({ invoice, onClose, onSaved }: { invoice?: InvoiceDocumentData; onClose: () => void; onSaved: (id: string) => void }) {
  const { company } = useAdminTab();
  const { data: cat } = useApi<{ products: Product[] }>('/api/admin/products');
  const { data: rates } = useApi<{ records: { value: number; date: string }[] }>('/api/admin/r/tasas');
  const lastRate = rates?.records[0]?.value;
  const [client, setClient] = useState<ClientRef | null>(invoice?.client ?? null);
  const [doc, setDoc] = useState(invoice?.clientDocument ?? '');
  const [docType, setDocType] = useState(invoice?.docType ?? 'B02');
  const [currency, setCurrency] = useState(invoice?.currency ?? 'DOP');
  const [rate, setRate] = useState(invoice && invoice.currency === 'USD' ? String(invoice.exchangeRate) : '');
  const [dueDate, setDueDate] = useState(invoice?.dueDate ? drDay(invoice.dueDate) : '');
  const [notes, setNotes] = useState(invoice?.notes ?? '');
  const [items, setItems] = useState<Draft[]>(() => invoice?.items.map((i) => ({
    productId: i.productId ?? '', description: i.description, unitPrice: String(i.unitPrice), unitCost: i.unitCost ?? 0, quantity: String(i.quantity), discount: i.discount ? String(i.discount) : '', taxType: i.taxType as TaxType,
  })) ?? [empty()]);
  const [saving, setSaving] = useState(false);

  const usedRate = currency === 'USD' ? n(rate) || lastRate || 0 : 1;
  const patch = (i: number, p: Partial<Draft>) => setItems((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const pick = (i: number, id: string) => {
    const p = cat?.products.find((x) => x.id === id);
    // Los precios del catálogo están en pesos.
    patch(i, p ? { productId: id, description: p.description, unitPrice: String(round2(p.price / (usedRate || 1))), taxType: p.taxType } : { productId: '' });
  };

  const totals = useMemo(() => sumLines(items.map((i) => ({
    ...computeLine({ unitPrice: n(i.unitPrice), quantity: parseInt(i.quantity, 10) || 0, discount: n(i.discount), taxType: i.taxType }, company!.itbisRate, company!.serviceRate), discount: n(i.discount),
  }))), [items, company]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!client) { toast.error('Selecciona un cliente'); return; }
    setSaving(true);
    try {
      const body = { clientId: client.id, clientDocument: doc || client.document, docType, currency, exchangeRate: usedRate, dueDate, notes, items };
      const r = await api<{ invoice: { id: string } }>(invoice ? `/api/admin/invoices/${invoice.id}` : '/api/admin/invoices', body, invoice ? 'PUT' : 'POST');
      toast.success('Guardada en borrador');
      onSaved(r.invoice.id);
    } catch (err) { toast.error((err as Error).message); setSaving(false); }
  }

  const needsDoc = ['B01', 'B14', 'B15'].includes(docType);
  const docDigits = (doc || client?.document || '').replace(/\D/g, '').length;
  return (
    <form onSubmit={submit} className="flex flex-col gap-[18px]">
      <div><button type="button" onClick={onClose} className="admin-btn" data-size="sm"><ArrowLeft className="h-3.5 w-3.5" />Volver</button></div>
      <PageHeader title={invoice ? 'Corregir borrador' : 'Nueva factura'} subtitle="Se guarda en borrador. El NCF se toma al emitirla." />

      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-[18px]">
          <section className="admin-card grid grid-cols-1 gap-3.5 p-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><ClientPicker value={client} onChange={(c) => { setClient(c); setDoc(''); }} /></div>
            <Field label="Comprobante">
              <select value={docType} onChange={(e) => setDocType(e.target.value)} className="admin-input">{Object.entries(DOC_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </Field>
            <Field label={needsDoc ? 'RNC o cédula (obligatorio)' : 'RNC o cédula'}>
              <input value={doc || client?.document || ''} onChange={(e) => setDoc(e.target.value)} className="admin-input admin-num" placeholder="9 u 11 dígitos" />
            </Field>
            <Field label="Moneda">
              <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="admin-input"><option value="DOP">Pesos (RD$)</option><option value="USD">Dólares (US$)</option></select>
            </Field>
            {currency === 'USD' ? (
              <Field label="Tasa del dólar"><input type="number" step="any" min="1" value={rate} onChange={(e) => setRate(e.target.value)} placeholder={lastRate ? String(lastRate) : 'Ej. 62.00'} className="admin-input admin-num" /></Field>
            ) : (
              <Field label="Vence"><input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="admin-input" /></Field>
            )}
            {currency === 'USD' && <Field label="Vence"><input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="admin-input" /></Field>}
            {needsDoc && client && ![9, 11].includes(docDigits) && <div className="sm:col-span-2"><Notice>El {docType} no se puede emitir sin un RNC de 9 dígitos o una cédula de 11.</Notice></div>}
          </section>

          <section className="admin-card p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-[14.5px] font-bold">Productos y servicios</h2>
              <button type="button" onClick={() => setItems([...items, empty()])} className="admin-btn" data-size="sm"><PlusCircle className="h-3.5 w-3.5" />Agregar línea</button>
            </div>
            <div className="flex flex-col gap-2.5">
              {items.map((it, i) => (
                <div key={i} className="flex items-start gap-2 rounded-lg p-3" style={{ background: 'var(--a-surface-2)', border: '1px solid var(--a-line)' }}>
                  <div className="grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-6">
                    <Field label="Del catálogo" className="col-span-2 sm:col-span-3">
                      <select value={it.productId} onChange={(e) => pick(i, e.target.value)} className="admin-input">
                        <option value="">— Escribir a mano —</option>
                        {cat?.products.filter((p) => p.active !== false || p.id === it.productId).map((p) => <option key={p.id} value={p.id}>{p.description}</option>)}
                      </select>
                    </Field>
                    <Field label="Descripción" className="col-span-2 sm:col-span-3"><input required value={it.description} onChange={(e) => patch(i, { description: e.target.value })} className="admin-input" /></Field>
                    <Field label="Precio final" className="sm:col-span-2"><input required type="number" step="0.01" min="0" value={it.unitPrice} onChange={(e) => patch(i, { unitPrice: e.target.value })} className="admin-input admin-num" /></Field>
                    <Field label="Cant."><input required type="number" min="1" value={it.quantity} onChange={(e) => patch(i, { quantity: e.target.value })} className="admin-input admin-num" /></Field>
                    <Field label="Descuento"><input type="number" step="0.01" min="0" value={it.discount} onChange={(e) => patch(i, { discount: e.target.value })} className="admin-input admin-num" /></Field>
                    <Field label="Impuesto" className="sm:col-span-2">
                      <select value={it.taxType} onChange={(e) => patch(i, { taxType: e.target.value as TaxType })} className="admin-input">{Object.entries(TAX_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                    </Field>
                  </div>
                  <IconButton icon={Trash2} label="Quitar línea" danger disabled={items.length === 1} onClick={() => setItems(items.filter((_, j) => j !== i))} />
                </div>
              ))}
            </div>
          </section>

          <section className="admin-card p-4"><Field label="Notas"><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Condiciones, referencia de la reserva…" className="admin-input" /></Field></section>
        </div>

        <aside className="admin-card flex flex-col gap-2 self-start p-4 text-sm xl:sticky xl:top-[76px]">
          <h2 className="text-[14.5px] font-bold">Resumen</h2>
          {([['Gravado', totals.taxed], ['Exento', totals.exempt], ['Descuento', -totals.discount], ['ITBIS', totals.itbis], ['10% de ley', totals.serviceCharge]] as [string, number][]).filter(([, v]) => v).map(([k, v]) => (
            <div key={k} className="admin-num flex justify-between"><span style={{ color: 'var(--a-muted)' }}>{k}</span><span>{formatPrice(v, currency)}</span></div>
          ))}
          <div className="admin-num mt-1 flex justify-between pt-2 text-lg font-bold" style={{ borderTop: '1px solid var(--a-line)' }}><span>Total</span><span>{formatPrice(totals.total, currency)}</span></div>
          {currency === 'USD' && usedRate > 0 && <small className="admin-num text-right" style={{ color: 'var(--a-muted)' }}>≈ {formatPrice(round2(totals.total * usedRate))} a {usedRate}</small>}
          <button type="submit" disabled={saving} className="admin-btn mt-2 justify-center" data-variant="primary">{saving ? 'Guardando…' : 'Guardar borrador'}</button>
        </aside>
      </div>
    </form>
  );
}
