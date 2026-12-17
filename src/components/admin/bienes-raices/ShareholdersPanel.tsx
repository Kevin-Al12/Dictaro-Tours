'use client';

import { useState } from 'react';
import { PieChart, Printer } from 'lucide-react';
import AdminTableShell from '@/components/admin/base/AdminTableShell';
import { Field, Kpi, PageHeader } from '@/components/admin/base/ui';
import { useApi } from '@/hooks/useApi';
import { drDay } from '@/lib/codes';
import { formatPrice } from '@/lib/utils';

interface Row { id: string; name: string; legalEntity: string | null; lots: number; sold: number; available: number; soldAmount: number; collected: number; balance: number; overdue: number }

export default function ShareholdersPanel() {
  const [from, setFrom] = useState(`${drDay().slice(0, 4)}-01-01`);
  const [to, setTo] = useState(drDay());
  const [all, setAll] = useState(false);
  const { data, loading, error } = useApi<{ rows: Row[]; expenses: number }>(`/api/admin/shareholders?from=${from}&to=${to}`);
  const rows = data?.rows ?? [];
  // De 45 proyectos, la mayoría aún no tiene solares cargados.
  const shown = all ? rows : rows.filter((r) => r.lots || r.balance || r.collected);
  const sum = (k: 'soldAmount' | 'collected' | 'balance' | 'overdue') => rows.reduce((s, r) => s + r[k], 0);
  return (
    <div className="flex flex-col gap-[18px]">
      <PageHeader title="Informe de accionistas" subtitle="Ventas, cobros y saldo por proyecto." actions={<>
        <Field label="Desde"><input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} className="admin-input" /></Field><Field label="Hasta"><input type="date" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} className="admin-input" /></Field>
        <button type="button" className="admin-btn self-end print:hidden" onClick={() => window.print()}><Printer className="h-4 w-4" />Imprimir</button>
      </>} />
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Kpi label="Vendido en el período" value={formatPrice(sum('soldAmount'))} /><Kpi label="Cobrado en el período" value={formatPrice(sum('collected'))} /><Kpi label="Gastos del período" value={formatPrice(data?.expenses ?? 0)} /><Kpi label="Por cobrar hoy" value={formatPrice(sum('balance'))} extra={`${formatPrice(sum('overdue'))} atrasado`} extraTone={sum('overdue') ? 'down' : 'up'} />
      </section>
      <AdminTableShell loading={loading && !data} isEmpty={!shown.length} emptyIcon={PieChart} emptyMessage={error ?? 'No hay movimiento en el período.'} toolbar={<label className="flex items-center gap-2 text-sm print:hidden"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="h-4 w-4" />Mostrar también los {rows.length - rows.filter((r) => r.lots || r.balance || r.collected).length} proyectos sin solares cargados</label>}>
        <table className="admin-table">
          <thead><tr><th>Proyecto</th><th className="r">Solares</th><th className="r">Vendidos</th><th className="r">Disponibles</th><th className="r">Vendido</th><th className="r">Cobrado</th><th className="r">Por cobrar</th><th className="r">Atrasado</th></tr></thead>
          <tbody>{shown.map((r) => <tr key={r.id}><td><b className="font-semibold">{r.name}</b>{r.legalEntity && <span className="block text-xs" style={{ color: 'var(--a-muted)' }}>{r.legalEntity}</span>}</td>{[r.lots, r.sold, r.available].map((v, i) => <td key={i} className="r admin-num">{v}</td>)}{[r.soldAmount, r.collected, r.balance, r.overdue].map((v, i) => <td key={i} className="r nowrap admin-num">{v ? formatPrice(v) : '—'}</td>)}</tr>)}</tbody>
        </table>
      </AdminTableShell>
    </div>
  );
}
