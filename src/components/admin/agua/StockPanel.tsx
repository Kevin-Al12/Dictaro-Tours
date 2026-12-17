'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import { CardHeader, Field, PageHeader, Who } from '@/components/admin/base/ui';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/adminFetch';
import { can } from '@/lib/adminRoleConstants';
import { formatShortDate } from '@/lib/utils';
import type { WaterData } from './tipos';

const TYPE: Record<string, string> = { produccion: 'Producción', compra: 'Compra', ajuste: 'Ajuste', venta: 'Venta', anulacion: 'Venta anulada' };

export default function StockPanel() {
  const { me } = useAdminTab();
  const { data, error, reload } = useApi<WaterData>('/api/admin/water');
  const [f, setF] = useState({ productId: '', type: 'produccion', quantity: '', note: '' });
  const tracked = data?.products.filter((p) => p.trackStock) ?? [];
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try { await api('/api/admin/water', f, 'PUT'); toast.success('Inventario actualizado'); setF({ ...f, quantity: '', note: '' }); reload(); } catch (err) { toast.error((err as Error).message); }
  }
  const row = { borderBottom: '1px solid var(--a-line)' };
  return (
    <div className="flex flex-col gap-[18px]">
      <PageHeader title="Inventario y botellones" subtitle="Lo que hay, lo que entra y los envases que tienen los clientes." />
      {error && <p style={{ color: 'var(--a-bad)' }}>{error}</p>}
      {(can(me?.role, 'catalogo') || can(me?.role, 'caja')) && (
        <form onSubmit={submit} className="admin-card grid grid-cols-2 items-end gap-3 p-4 sm:grid-cols-5">
          <Field label="Producto" className="col-span-2 sm:col-span-1"><select required value={f.productId} onChange={(e) => setF({ ...f, productId: e.target.value })} className="admin-input"><option value="">Elige</option>{tracked.map((p) => <option key={p.id} value={p.id}>{p.description}</option>)}</select></Field>
          <Field label="Movimiento"><select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} className="admin-input"><option value="produccion">Producción</option><option value="compra">Compra</option><option value="ajuste">Ajuste (+ o −)</option></select></Field>
          <Field label="Cantidad"><input required type="number" min={f.type === 'ajuste' ? undefined : 1} value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} className="admin-input admin-num" /></Field>
          <Field label={f.type === 'ajuste' ? 'Motivo' : 'Nota'}><input required={f.type === 'ajuste'} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} className="admin-input" /></Field>
          <button type="submit" className="admin-btn justify-center" data-variant="primary">Registrar</button>
        </form>
      )}
      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-3">
        <section className="admin-card self-start"><CardHeader title="Existencia" />{tracked.map((p) => <div key={p.id} className="flex justify-between px-4 py-2.5 text-sm" style={row}><span>{p.description}</span><b className="admin-num" style={{ color: p.stock <= 0 ? 'var(--a-bad)' : undefined }}>{p.stock}</b></div>)}</section>
        <section className="admin-card self-start"><CardHeader title="Botellones prestados" />{data?.bottles.map((b) => <div key={b.id} className="flex items-center justify-between gap-2 px-4 py-2" style={row}><Who name={b.name} detail={b.phone} /><b className="admin-num">{b.lent}</b></div>)}{data && !data.bottles.length && <p className="px-4 py-5 text-sm" style={{ color: 'var(--a-muted)' }}>Nadie tiene botellones prestados.</p>}</section>
        <section className="admin-card self-start"><CardHeader title="Últimos movimientos" /><div className="max-h-96 overflow-y-auto">{data?.movements.map((m) => <div key={m.id} className="flex justify-between gap-2 px-4 py-2 text-[13px]" style={row}><span><b className="font-semibold">{TYPE[m.type] ?? m.type}</b> · {m.product.description}<span className="block text-xs" style={{ color: 'var(--a-muted)' }}>{formatShortDate(m.createdAt)}{m.createdBy ? ` · ${m.createdBy}` : ''}{m.note ? ` · ${m.note}` : ''}</span></span><b className="admin-num" style={{ color: m.quantity < 0 ? 'var(--a-bad)' : 'var(--a-ok)' }}>{m.quantity > 0 ? '+' : ''}{m.quantity}</b></div>)}{data && !data.movements.length && <p className="px-4 py-5 text-sm" style={{ color: 'var(--a-muted)' }}>Registra la primera entrada para empezar.</p>}</div></section>
      </div>
    </div>
  );
}
