'use client';

import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import AdminTableShell from '@/components/admin/base/AdminTableShell';
import { FilterChips, Notice, PageHeader, Pill, Who } from '@/components/admin/base/ui';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/adminFetch';
import { waLink } from '@/lib/codes';
import { formatShortDate } from '@/lib/utils';

interface Msg { key: string; type: string; toName: string; phone: string | null; body: string; late: boolean; sentAt: string | null }

export default function MessagesPanel() {
  const { data, loading, error, reload } = useApi<{ messages: Msg[] }>('/api/admin/messages');
  const [view, setView] = useState<'todo' | 'sent'>('todo');
  const all = data?.messages ?? [];
  const rows = all.filter((m) => (view === 'sent') === !!m.sentAt);

  async function send(m: Msg, link: string) {
    window.open(link, '_blank', 'noopener');
    await api('/api/admin/messages', { key: m.key, toName: m.toName, phone: m.phone, body: m.body }).catch(() => {});
    reload();
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <PageHeader title="Avisos a clientes" subtitle="Cuotas, facturas, citas y seguros que tocan recordar hoy." />
      <Notice tone="info">El mensaje se abre escrito en WhatsApp y tú lo envías. Para que salgan solos hace falta la cuenta de WhatsApp Business de Meta (está en Datos pendientes).</Notice>
      <AdminTableShell
        loading={loading && !data} isEmpty={!rows.length} emptyIcon={MessageCircle} emptyMessage={error ?? (view === 'todo' ? 'No hay avisos por enviar.' : 'Todavía no se ha enviado ninguno.')}
        toolbar={<FilterChips value={view} onChange={setView} options={[{ value: 'todo', label: 'Por enviar', count: all.filter((m) => !m.sentAt).length }, { value: 'sent', label: 'Enviados', count: all.filter((m) => m.sentAt).length }]} />}
      >
        <table className="admin-table">
          <thead><tr><th>Cliente</th><th>Aviso</th><th>Mensaje</th><th className="r"><span className="sr-only">Enviar</span></th></tr></thead>
          <tbody>
            {rows.map((m) => {
              const link = waLink(m.phone, m.body);
              return (
                <tr key={m.key}>
                  <td><Who name={m.toName} detail={m.phone ?? 'Sin teléfono'} /></td><td className="nowrap"><Pill tone={m.late ? 'bad' : 'info'}>{m.type}</Pill></td>
                  <td className="max-w-md text-xs" style={{ color: 'var(--a-muted)' }}>{m.body}</td>
                  <td className="r nowrap">{m.sentAt && <span className="mr-2 text-xs" style={{ color: 'var(--a-muted)' }}>{formatShortDate(m.sentAt)}</span>}{link ? <button type="button" className="admin-btn" data-size="sm" onClick={() => send(m, link)}><MessageCircle className="h-3.5 w-3.5" />{m.sentAt ? 'Repetir' : 'WhatsApp'}</button> : <span className="text-xs" style={{ color: 'var(--a-faint)' }}>Falta el teléfono</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </AdminTableShell>
    </div>
  );
}
