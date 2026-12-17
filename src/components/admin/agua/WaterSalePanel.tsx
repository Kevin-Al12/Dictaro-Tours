'use client';

import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import ClientPicker, { type ClientRef } from '@/components/admin/base/ClientPicker';
import { Field, Notice, PageHeader } from '@/components/admin/base/ui';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/adminFetch';
import { formatPrice } from '@/lib/utils';
import type { WaterData } from './tipos';

const METHODS = [['efectivo', 'Efectivo'], ['transferencia', 'Transferencia'], ['tarjeta', 'Tarjeta'], ['credito', 'A crédito']] as const;

// Pensada para el teléfono: tocar el producto, cobrar y listo.
export default function WaterSalePanel() {
  const { setTab } = useAdminTab();
  const { data, reload } = useApi<WaterData>('/api/admin/water');
  const [qty, setQty] = useState<Record<string, number>>({});
  const [client, setClient] = useState<ClientRef | null>(null);
  const [method, setMethod] = useState('efectivo');
  const [docType, setDocType] = useState('INT');
  const [bottles, setBottles] = useState({ delivered: '', returned: '' });
  const [saving, setSaving] = useState(false);
  const products = data?.products ?? [];
  const total = products.reduce((s, p) => s + p.price * (qty[p.id] ?? 0), 0);
  const change = (id: string, d: number) => setQty((q) => ({ ...q, [id]: Math.max(0, (q[id] ?? 0) + d) }));
  const owed = client && data?.bottles.find((b) => b.id === client.id)?.lent;

  async function sell() {
    setSaving(true);
    try {
      const r = await api<{ invoice: { id: string; total: number } }>('/api/admin/water', { clientId: client?.id, method, docType, ...bottles, items: Object.entries(qty).filter(([, q]) => q > 0).map(([productId, quantity]) => ({ productId, quantity })) });
      toast.success(`Venta registrada: ${formatPrice(r.invoice.total)}`);
      setQty({}); setClient(null); setBottles({ delivered: '', returned: '' }); setMethod('efectivo'); reload();
    } catch (err) { toast.error((err as Error).message); }
    setSaving(false);
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <PageHeader title="Venta rápida" subtitle={data ? `Hoy: ${data.today.count} ventas por ${formatPrice(data.today.total)}` : 'Cargando…'} actions={<button type="button" className="admin-btn" onClick={() => setTab('invoices')}>Ver ventas</button>} />
      {products.some((p) => !p.price) && <Notice>Hay productos sin precio. Ponlo en Productos y servicios para poder venderlos.</Notice>}
      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="grid grid-cols-1 gap-3 self-start sm:grid-cols-2">
          {products.map((p) => (
            <div key={p.id} className="admin-card flex flex-col gap-3 p-4" style={qty[p.id] ? { borderColor: 'var(--a-info)' } : undefined}>
              <div><b className="block">{p.description}</b><span className="admin-num text-sm" style={{ color: 'var(--a-muted)' }}>{p.price ? formatPrice(p.price) : 'Precio pendiente'}{p.trackStock ? ` · quedan ${p.stock}` : ''}</span></div>
              <div className="flex items-center gap-2">
                <button type="button" aria-label={`Quitar ${p.description}`} disabled={!qty[p.id]} onClick={() => change(p.id, -1)} className="admin-btn !p-3"><Minus className="h-4 w-4" /></button>
                <input type="number" min="0" aria-label={`Cantidad de ${p.description}`} value={qty[p.id] || ''} placeholder="0" disabled={!p.price} onChange={(e) => setQty({ ...qty, [p.id]: Math.max(0, parseInt(e.target.value, 10) || 0) })} className="admin-input admin-num text-center text-lg font-bold" />
                <button type="button" aria-label={`Agregar ${p.description}`} disabled={!p.price} onClick={() => change(p.id, 1)} className="admin-btn !p-3"><Plus className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </section>
        <aside className="admin-card flex flex-col gap-3.5 self-start p-4">
          <ClientPicker value={client} onChange={setClient} label="Cliente (vacío = de contado)" />
          {!!owed && <Notice tone="info">Tiene {owed} botellones prestados.</Notice>}
          {client && <div className="grid grid-cols-2 gap-3"><Field label="Botellones que se lleva"><input type="number" min="0" value={bottles.delivered} onChange={(e) => setBottles({ ...bottles, delivered: e.target.value })} className="admin-input admin-num" /></Field><Field label="Que devuelve"><input type="number" min="0" value={bottles.returned} onChange={(e) => setBottles({ ...bottles, returned: e.target.value })} className="admin-input admin-num" /></Field></div>}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Forma de pago">{METHODS.map(([v, l]) => <button key={v} type="button" className="admin-chip" aria-pressed={method === v} onClick={() => setMethod(v)}>{l}</button>)}</div>
          <Field label="Comprobante"><select value={docType} onChange={(e) => setDocType(e.target.value)} className="admin-input"><option value="INT">Interno (sin NCF)</option><option value="B02">B02 · Consumo</option><option value="B01">B01 · Crédito fiscal</option></select></Field>
          <div className="flex items-baseline justify-between"><span className="text-sm" style={{ color: 'var(--a-muted)' }}>Total</span><b className="admin-display admin-num text-2xl">{formatPrice(total)}</b></div>
          <button type="button" disabled={saving || total <= 0} onClick={sell} className="admin-btn justify-center !py-3 !text-[15px]" data-variant="primary">{saving ? 'Guardando…' : method === 'credito' ? 'Vender a crédito' : 'Cobrar'}</button>
        </aside>
      </div>
    </div>
  );
}
