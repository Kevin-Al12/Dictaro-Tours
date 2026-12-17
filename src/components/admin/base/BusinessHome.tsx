'use client';

import { AlertTriangle, ListTodo } from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { useAdminTab } from './AdminTabContext';
import { CardHeader, Pill } from './ui';

export interface Summary {
  pendingCount: number; pending: { id: string; title: string; priority: string }[]; alerts: string[]; rate: number | null; collected: number | null; spent: number | null;
  lots?: Record<string, number>; prospects?: number; active?: number; balance?: number | null; overdue?: number | null; lateCount?: number;
  late?: { id: string; code: string; client: string; lot: string; overdue: number; overdueCount: number; daysLate: number }[];
}

export const useSummary = () => useApi<Summary>('/api/admin/summary');

/** Saludo común de las tres empresas. */
export function HomeHeader({ detail }: { detail?: string }) {
  const { me, company } = useAdminTab();
  const now = new Date();
  const h = now.getHours();
  return (
    <div>
      <h1 className="admin-display text-[23px] font-bold sm:text-[28px]">{h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'}{me ? `, ${me.name}` : ''}</h1>
      <p className="first-letter:uppercase" style={{ color: 'var(--a-muted)' }}>{now.toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long' })} · {detail ?? company?.name}</p>
    </div>
  );
}

/** Avisos de NCF y datos que faltan. Sale en el inicio de cada empresa. */
export function HomeNotices({ data }: { data: Summary | null }) {
  const { setTab } = useAdminTab();
  if (!data || (!data.alerts.length && !data.pendingCount)) return null;
  return (
    <section className="admin-card">
      <CardHeader title={<span className="flex items-center gap-2"><ListTodo className="h-4 w-4" />Datos que faltan <Pill tone="warn">{data.pendingCount}</Pill></span>} action={<button type="button" onClick={() => setTab('pendings')} className="text-[12.5px] font-semibold" style={{ color: 'var(--a-info)' }}>Ver todos →</button>} />
      {data.alerts.map((a) => <button type="button" key={a} onClick={() => setTab('sequences')} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-[13px] font-semibold" style={{ borderBottom: '1px solid var(--a-line)', color: 'var(--a-bad)' }}><AlertTriangle className="h-4 w-4" />{a}</button>)}
      {data.pending.map((p) => <div key={p.id} className="flex items-center gap-3 px-4 py-2.5 text-[13px]" style={{ borderBottom: '1px solid var(--a-line)' }}><span className="flex-1">{p.title}</span>{p.priority === 'alta' && <Pill tone="bad">Alta</Pill>}</div>)}
    </section>
  );
}
