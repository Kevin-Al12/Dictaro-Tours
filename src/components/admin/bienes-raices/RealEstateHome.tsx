'use client';

import { HomeHeader, HomeNotices, useSummary } from '@/components/admin/base/BusinessHome';
import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import { CardHeader, Kpi } from '@/components/admin/base/ui';
import DonutChart from '@/components/admin/base/charts/DonutChart';
import { formatPrice } from '@/lib/utils';
import { LOT_STATUS } from './estados';

export default function RealEstateHome() {
  const { setTab } = useAdminTab();
  const { data, error } = useSummary();
  const lots = data?.lots ?? {};
  const money = data?.balance != null;
  return (
    <div className="flex flex-col gap-[22px]">
      <HomeHeader detail={data ? `${data.active} contratos activos · ${data.lateCount} con atraso` : undefined} />
      {error && <p style={{ color: 'var(--a-bad)' }}>{error}</p>}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {money && <><Kpi label="Cobrado este mes" value={formatPrice(data!.collected ?? 0)} /><Kpi label="Atrasado" value={formatPrice(data!.overdue ?? 0)} extra={`${data!.lateCount} ${data!.lateCount === 1 ? 'contrato' : 'contratos'}`} extraTone={data!.overdue ? 'down' : 'up'} /><Kpi label="Por cobrar en total" value={formatPrice(data!.balance ?? 0)} /></>}
        <Kpi label="Prospectos abiertos" value={data?.prospects ?? '—'} />
      </section>
      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="admin-card">
          <CardHeader title="Clientes atrasados" action={<button type="button" onClick={() => setTab('messages')} className="text-[12.5px] font-semibold" style={{ color: 'var(--a-info)' }}>Avisarles →</button>} />
          {data?.late?.map((l) => (
            <button type="button" key={l.id} onClick={() => setTab('contracts', l.id)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[13px] hover:bg-[var(--a-surface-2)]" style={{ borderBottom: '1px solid var(--a-line)' }}>
              <span className="min-w-0 flex-1"><b className="block truncate">{l.client}</b><span style={{ color: 'var(--a-muted)' }}>{l.code} · solar {l.lot} · {l.overdueCount} {l.overdueCount === 1 ? 'cuota' : 'cuotas'}</span></span>
              <span className="text-right"><b className="admin-num block" style={{ color: 'var(--a-bad)' }}>{formatPrice(l.overdue)}</b><span style={{ color: 'var(--a-muted)' }}>{l.daysLate} días</span></span>
            </button>
          ))}
          {data && !data.late?.length && <p className="px-4 py-6 text-sm" style={{ color: 'var(--a-muted)' }}>{data.active ? 'Nadie está atrasado.' : 'Todavía no hay contratos. Crea uno o importa los saldos de ITMS Plus.'}</p>}
        </section>
        <section className="admin-card">
          <CardHeader title="Solares" action={<button type="button" onClick={() => setTab('lots')} className="text-[12.5px] font-semibold" style={{ color: 'var(--a-info)' }}>Ver →</button>} />
          <div className="p-4"><DonutChart data={Object.entries(LOT_STATUS).map(([k, s]) => ({ label: s.label, value: lots[k] ?? 0, color: s.color }))} /></div>
        </section>
      </div>
      <HomeNotices data={data} />
    </div>
  );
}
