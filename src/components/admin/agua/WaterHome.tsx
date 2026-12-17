'use client';

import { ShoppingCart } from 'lucide-react';
import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import { HomeHeader, HomeNotices, useSummary } from '@/components/admin/base/BusinessHome';
import { CardHeader, Kpi, Pill } from '@/components/admin/base/ui';
import { useApi } from '@/hooks/useApi';
import { formatPrice } from '@/lib/utils';
import type { WaterData } from './tipos';

export default function WaterHome() {
  const { setTab } = useAdminTab();
  const { data: summary } = useSummary();
  const { data } = useApi<WaterData>('/api/admin/water');
  const lent = data?.bottles.reduce((s, b) => s + b.lent, 0) ?? 0;
  return (
    <div className="flex flex-col gap-[22px]">
      <HomeHeader />
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Kpi label="Vendido hoy" value={formatPrice(data?.today.total ?? 0)} extra={`${data?.today.count ?? 0} ventas`} />
        {summary?.collected != null && <Kpi label="Cobrado este mes" value={formatPrice(summary.collected)} extra={`${formatPrice(summary.spent ?? 0)} en gastos`} />}
        <Kpi label="Botellones prestados" value={lent} extra={`en ${data?.bottles.length ?? 0} ${data?.bottles.length === 1 ? 'cliente' : 'clientes'}`} />
        <button type="button" onClick={() => setTab('pos')} className="admin-card flex flex-col items-center justify-center gap-1.5 p-4 font-semibold hover:bg-[var(--a-surface-2)]"><ShoppingCart className="h-6 w-6" style={{ color: 'var(--a-brand)' }} />Vender</button>
      </section>
      <section className="admin-card">
        <CardHeader title="Inventario" action={<button type="button" onClick={() => setTab('stock')} className="text-[12.5px] font-semibold" style={{ color: 'var(--a-info)' }}>Registrar entrada →</button>} />
        {data?.products.map((p) => <div key={p.id} className="flex items-center gap-3 px-4 py-2.5 text-sm" style={{ borderBottom: '1px solid var(--a-line)' }}><span className="flex-1 font-medium">{p.description}</span>{p.price ? <span className="admin-num" style={{ color: 'var(--a-muted)' }}>{formatPrice(p.price)}</span> : <Pill tone="warn">Precio pendiente</Pill>}<b className="admin-num w-16 text-right" style={{ color: p.trackStock && p.stock <= 0 ? 'var(--a-bad)' : undefined }}>{p.trackStock ? p.stock : '—'}</b></div>)}
      </section>
      <HomeNotices data={summary} />
    </div>
  );
}
