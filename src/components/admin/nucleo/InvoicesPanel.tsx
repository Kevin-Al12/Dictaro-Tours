'use client';

import { useState } from 'react';
import { Ban, Edit3, HandCoins, Plus, Printer, Receipt, Search, Send, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import AdminModal from '@/components/admin/base/AdminModal';
import AdminTableShell from '@/components/admin/base/AdminTableShell';
import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import { Field, FilterChips, Notice, PageHeader, Pager, Pill, Who, type Tone } from '@/components/admin/base/ui';
import { useApi, useDebounced } from '@/hooks/useApi';
import { api } from '@/lib/adminFetch';
import { can } from '@/lib/adminRoleConstants';
import { invoiceCode } from '@/lib/codes';
import { formatPrice, formatShortDate } from '@/lib/utils';
import InvoiceDocument, { type InvoiceDocumentData } from './InvoiceDocument';
import InvoiceForm from './InvoiceForm';
import ReceiptForm from './ReceiptForm';

export const INVOICE_STATUS: Record<string, { label: string; tone: Tone }> = {
  borrador: { label: 'Borrador', tone: 'mute' }, emitida: { label: 'Por cobrar', tone: 'info' }, pagada_parcial: { label: 'Pago parcial', tone: 'warn' },
  pagada: { label: 'Pagada', tone: 'ok' }, anulada: { label: 'Anulada', tone: 'bad' }, aplicada: { label: 'Nota de crédito', tone: 'mute' },
};

interface List { invoices: InvoiceDocumentData[]; total: number; pages: number; counts: Record<string, number> }

export default function InvoicesPanel() {
  const { itemId, setTab } = useAdminTab();
  if (itemId === 'nueva') return <InvoiceForm onClose={() => setTab('invoices')} onSaved={(id) => setTab('invoices', id)} />;
  if (itemId) return <InvoiceDetail key={itemId} id={itemId} />;
  return <InvoiceList />;
}

function InvoiceList() {
  const { setTab, me, company } = useAdminTab();
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(query.trim());
  const { data, loading, error } = useApi<List>(`/api/admin/invoices?page=${page}${status ? `&status=${status}` : ''}${q ? `&q=${encodeURIComponent(q)}` : ''}`);
  const counts = data?.counts ?? {};
  const invoices = data?.invoices ?? [];
  const all = Object.values(counts).reduce((s, n) => s + n, 0);
  const newButton = can(me?.role, 'facturar') && <button type="button" onClick={() => setTab('invoices', 'nueva')} className="admin-btn" data-variant="primary"><Plus className="h-4 w-4" />Nueva factura</button>;

  return (
    <div className="flex flex-col gap-[18px]">
      <PageHeader title="Facturas" subtitle={data ? `${all} en total · ${(counts.emitida ?? 0) + (counts.pagada_parcial ?? 0)} por cobrar · ${counts.borrador ?? 0} en borrador` : 'Cargando…'} actions={newButton} />
      {company?.testMode && <Notice><b>Modo prueba.</b> Los NCF que salen ahora son de ensayo y no gastan los de la DGII. Se pasa a modo real en Configuración, cuando el contador confirme las secuencias.</Notice>}
      <AdminTableShell
        loading={loading && !data} isEmpty={!invoices.length} emptyIcon={Receipt} emptyMessage={error ?? (all ? 'Ninguna factura coincide con el filtro.' : 'Aún no hay facturas.')}
        toolbar={
          <>
            <FilterChips value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: '', label: 'Todas', count: all }, ...Object.entries(INVOICE_STATUS).filter(([k]) => counts[k]).map(([value, s]) => ({ value, label: s.label, count: counts[value] }))]} />
            <label className="relative ml-auto w-full sm:w-60">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'var(--a-faint)' }} />
              <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Número, NCF o cliente…" aria-label="Buscar facturas" className="admin-input pl-8" />
            </label>
          </>
        }
      >
        <table className="admin-table">
          <thead><tr><th>N°</th><th>Cliente</th><th>Fecha</th><th className="r">Total</th><th className="r">Saldo</th><th>Estado</th></tr></thead>
          <tbody>
            {invoices.map((inv) => {
              const balance = ['emitida', 'pagada_parcial'].includes(inv.status) ? inv.total - inv.amountPaid : 0;
              const s = INVOICE_STATUS[inv.status] ?? { label: inv.status, tone: 'mute' as Tone };
              return (
                <tr key={inv.id}>
                  <td className="nowrap admin-num">
                    <button type="button" onClick={() => setTab('invoices', inv.id)} className="text-left hover:underline">
                      <b>{inv.number ? invoiceCode(inv.number, inv.kind) : 'Borrador'}</b>
                      {inv.ncfNumber && <span className="block font-mono text-xs" style={{ color: 'var(--a-muted)' }}>{inv.ncfNumber}{inv.isTest ? ' · prueba' : ''}</span>}
                    </button>
                  </td>
                  <td><Who name={inv.client.name} detail={inv.dueDate && balance > 0 ? `Vence ${formatShortDate(inv.dueDate)}` : undefined} /></td>
                  <td className="nowrap admin-num">{formatShortDate(inv.issueDate)}</td>
                  <td className="r admin-num nowrap"><b>{formatPrice(inv.total, inv.currency)}</b></td>
                  <td className="r admin-num nowrap" style={{ color: balance > 0.005 ? 'var(--a-bad)' : 'var(--a-muted)' }}>{formatPrice(balance, inv.currency)}</td>
                  <td><Pill tone={s.tone}>{s.label}</Pill></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <Pager page={page} pages={data?.pages ?? 1} total={data?.total ?? 0} onChange={setPage} />
      </AdminTableShell>
    </div>
  );
}

function InvoiceDetail({ id }: { id: string }) {
  const { setTab, me, company } = useAdminTab();
  const { data, error, reload } = useApi<{ invoice: InvoiceDocumentData }>(`/api/admin/invoices/${id}`);
  const [mode, setMode] = useState<'view' | 'edit' | 'void' | 'pay'>('view');
  const [reason, setReason] = useState('');
  const [creditNote, setCreditNote] = useState(true);
  const [busy, setBusy] = useState(false);

  if (error) return <p className="py-16 text-center" style={{ color: 'var(--a-muted)' }}>{error}</p>;
  if (!data || !company) return <p className="py-16 text-center text-sm" style={{ color: 'var(--a-faint)' }}>Cargando…</p>;
  const inv = data.invoice;
  const draft = inv.status === 'borrador';
  const open = ['emitida', 'pagada_parcial'].includes(inv.status);
  const bill = can(me?.role, 'facturar');

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    try { await fn(); toast.success(done); setMode('view'); reload(); } catch (err) { toast.error((err as Error).message); }
    setBusy(false);
  }
  async function remove() {
    if (!confirm('¿Eliminar este borrador?')) return;
    try { await api(`/api/admin/invoices/${id}`, undefined, 'DELETE'); toast.success('Borrador eliminado'); setTab('invoices'); } catch (err) { toast.error((err as Error).message); }
  }

  if (mode === 'edit') return <InvoiceForm invoice={inv} onClose={() => setMode('view')} onSaved={() => { setMode('view'); reload(); }} />;

  const actions = (
    <>
      <button type="button" onClick={() => window.print()} className="admin-btn"><Printer className="h-4 w-4" />Imprimir</button>
      {draft && bill && (
        <>
          <button type="button" onClick={remove} className="admin-btn" data-variant="danger"><Trash2 className="h-4 w-4" />Eliminar</button>
          <button type="button" onClick={() => setMode('edit')} className="admin-btn"><Edit3 className="h-4 w-4" />Corregir</button>
          <button type="button" disabled={busy} onClick={() => run(() => api(`/api/admin/invoices/${id}/emit`, {}), 'Factura emitida')} className="admin-btn" data-variant="primary"><Send className="h-4 w-4" />{busy ? 'Emitiendo…' : 'Emitir factura'}</button>
        </>
      )}
      {!draft && inv.status !== 'anulada' && inv.kind === 'factura' && can(me?.role, 'anular') && <button type="button" onClick={() => setMode('void')} className="admin-btn" data-variant="danger"><Ban className="h-4 w-4" />Anular</button>}
      {open && can(me?.role, 'cobrar') && <button type="button" onClick={() => setMode('pay')} className="admin-btn" data-variant="primary"><HandCoins className="h-4 w-4" />Cobrar</button>}
    </>
  );

  return (
    <InvoiceDocument invoice={inv} company={company} actions={actions} onBack={() => setTab('invoices')} onOpenReceipt={(r) => setTab('receipts', r)} onOpenInvoice={(i) => setTab('invoices', i)}>
      <AdminModal open={mode === 'pay'} onClose={() => setMode('view')} title="Registrar pago" subtitle={inv.client.name} maxWidth="max-w-2xl">
        <ReceiptForm client={inv.client} invoiceId={inv.id} onCancel={() => setMode('view')} onSaved={() => { setMode('view'); reload(); }} />
      </AdminModal>
      <AdminModal open={mode === 'void'} onClose={() => setMode('view')} title="Anular factura" subtitle={inv.ncfNumber ?? invoiceCode(inv.number)}>
        <form onSubmit={(e) => { e.preventDefault(); run(() => api(`/api/admin/invoices/${id}/void`, { voidReason: reason, creditNote: !!inv.ncfNumber && creditNote }), 'Factura anulada'); }} className="flex flex-col gap-3.5">
          <Field label="Motivo (obligatorio)"><textarea required rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="admin-input" /></Field>
          {inv.ncfNumber && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={creditNote} onChange={(e) => setCreditNote(e.target.checked)} className="mt-0.5 h-4 w-4" />
              <span>Emitir nota de crédito B04 <span className="block text-xs" style={{ color: 'var(--a-muted)' }}>Necesaria si la factura ya se entregó al cliente. Sin ella, el NCF va al 608 como anulado. Consulta con el contador.</span></span>
            </label>
          )}
          {inv.amountPaid > 0 && <Notice tone="info">El cliente ya pagó {formatPrice(inv.amountPaid, inv.currency)}. Ese dinero queda a su favor en el recibo para aplicarlo a otra factura.</Notice>}
          <div className="flex justify-end gap-2">
            <button type="button" className="admin-btn" onClick={() => setMode('view')}>Cancelar</button>
            <button type="submit" disabled={busy} className="admin-btn" data-variant="danger">{busy ? 'Anulando…' : 'Anular factura'}</button>
          </div>
        </form>
      </AdminModal>
    </InvoiceDocument>
  );
}
