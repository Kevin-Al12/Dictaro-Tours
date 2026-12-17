'use client';

import { useState } from 'react';
import { Percent } from 'lucide-react';
import AdminTableShell from '@/components/admin/base/AdminTableShell';
import { Notice, PageHeader, Who } from '@/components/admin/base/ui';
import { useApi } from '@/hooks/useApi';
import { drDay } from '@/lib/codes';
import { formatPrice } from '@/lib/utils';

interface Row { name: string; pct: number; invoices: number; sold: number; profit: number; commission: number }

export default function CommissionsPanel() {
  const [month, setMonth] = useState(drDay().slice(0, 7));
  const { data, loading, error } = useApi<{ rows: Row[] }>(`/api/admin/commissions?month=${month}`);
  const rows = data?.rows ?? [];
  return (
    <div className="flex flex-col gap-[18px]">
      <PageHeader title="Comisiones" subtitle="Sobre la ganancia de las facturas que terminaron de cobrarse en el mes, sin impuestos." actions={<input type="month" aria-label="Mes" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="admin-input !w-auto" />} />
      <Notice tone="info">El porcentaje de cada persona se pone en Configuración → Usuarios. Si la agencia calcula la comisión de otra forma, anótalo en Datos pendientes.</Notice>
      <AdminTableShell loading={loading && !data} isEmpty={!rows.length} emptyIcon={Percent} emptyMessage={error ?? 'No hay facturas cobradas en ese mes.'}>
        <table className="admin-table">
          <thead><tr><th>Vendedor</th><th className="r">Facturas</th><th className="r">Vendido</th><th className="r">Ganancia</th><th className="r">%</th><th className="r">Comisión</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.name}><td><Who name={r.name} /></td><td className="r admin-num">{r.invoices}</td><td className="r admin-num">{formatPrice(r.sold)}</td><td className="r admin-num">{formatPrice(r.profit)}</td><td className="r admin-num">{r.pct || '—'}</td><td className="r admin-num"><b>{formatPrice(r.commission)}</b></td></tr>)}</tbody>
        </table>
      </AdminTableShell>
    </div>
  );
}
