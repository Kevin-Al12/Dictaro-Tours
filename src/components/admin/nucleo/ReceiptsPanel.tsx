'use client';

import { useState } from 'react';
import { ArrowLeft, Ban, HandCoins, MessageCircle, Plus, Printer, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import AdminModal from '@/components/admin/base/AdminModal';
import AdminTableShell from '@/components/admin/base/AdminTableShell';
import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import Letterhead from '@/components/admin/base/Letterhead';
import { Field, PageHeader, Pager, Pill, Who } from '@/components/admin/base/ui';
import { useApi, useDebounced } from '@/hooks/useApi';
import { api } from '@/lib/adminFetch';
import { can } from '@/lib/adminRoleConstants';
import { contractCode, invoiceCode, receiptCode, round2, waLink } from '@/lib/codes';
import { formatPrice, formatShortDate } from '@/lib/utils';
import ReceiptForm from './ReceiptForm';

interface App { id: string; amount: number; invoice: { number: number | null; ncfNumber: string | null; currency: string } | null; installment: { number: number; kind: string; contract: { number: number; lot?: { code: string; project: { name: string } } } } | null }
interface ReceiptRow {
  id: string; number: number; date: string; concept: string; currency: string; exchangeRate: number; cash: number; transfer: number; card: number; check: number; reference: string | null;
  lateFee: number; total: number; applied: number; status: string; voidReason: string | null; createdBy: string | null; client: { id: string; name: string; document: string | null; phone: string | null }; applications: App[];
}

const METHODS = [['cash', 'Efectivo'], ['transfer', 'Transferencia'], ['card', 'Tarjeta'], ['check', 'Cheque']] as const;
const appLabel = (a: App) => a.invoice
  ? a.invoice.ncfNumber ?? invoiceCode(a.invoice.number)
  : a.installment ? `${contractCode(a.installment.contract.number)}${a.installment.contract.lot ? ` · ${a.installment.contract.lot.project.name}, solar ${a.installment.contract.lot.code}` : ''} · ${a.installment.kind === 'cuota' ? 'cuota' : a.installment.kind.replace('_', ' ')} ${a.installment.number}` : '—';

export default function ReceiptsPanel() {
  const { itemId, setTab } = useAdminTab();
  if (itemId && itemId !== 'nuevo') return <ReceiptDetail key={itemId} id={itemId} />;
  return (
    <>
      <ReceiptList />
      <AdminModal open={itemId === 'nuevo'} onClose={() => setTab('receipts')} title="Nuevo recibo de pago" maxWidth="max-w-2xl">
        <ReceiptForm onCancel={() => setTab('receipts')} onSaved={(id) => setTab('receipts', id)} />
      </AdminModal>
    </>
  );
}

function ReceiptList() {
  const { setTab, me } = useAdminTab();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(query.trim());
  const { data, loading, error } = useApi<{ receipts: ReceiptRow[]; total: number; pages: number }>(`/api/admin/receipts?page=${page}${q ? `&q=${encodeURIComponent(q)}` : ''}`);
  const rows = data?.receipts ?? [];
  return (
    <div className="flex flex-col gap-[18px]">
      <PageHeader title="Recibos de pago" subtitle="Cada recibo baja el saldo de las facturas o cuotas que cubre." actions={can(me?.role, 'cobrar') && <button type="button" className="admin-btn" data-variant="primary" onClick={() => setTab('receipts', 'nuevo')}><Plus className="h-4 w-4" />Nuevo recibo</button>} />
      <AdminTableShell
        loading={loading && !data} isEmpty={!rows.length} emptyIcon={HandCoins} emptyMessage={error ?? (q ? 'Ningún recibo coincide.' : 'Aún no hay recibos.')}
        toolbar={<label className="relative w-full sm:w-72"><Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'var(--a-faint)' }} /><input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Número, cliente o referencia…" aria-label="Buscar recibos" className="admin-input pl-8" /></label>}
      >
        <table className="admin-table">
          <thead><tr><th>Recibo</th><th>Cliente</th><th>Se aplicó a</th><th>Fecha</th><th className="r">Monto</th><th>Estado</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const left = round2(r.total - r.applied - r.lateFee);
              return (
                <tr key={r.id}>
                  <td className="nowrap"><button type="button" onClick={() => setTab('receipts', r.id)} className="admin-num font-semibold hover:underline">{receiptCode(r.number)}</button></td>
                  <td><Who name={r.client.name} detail={r.concept} /></td>
                  <td className="text-xs">{r.applications.slice(0, 3).map((a) => <span key={a.id} className="block">{appLabel(a)}</span>)}{r.applications.length > 3 && `y ${r.applications.length - 3} más`}</td>
                  <td className="nowrap admin-num">{formatShortDate(r.date)}</td>
                  <td className="r nowrap admin-num"><b>{formatPrice(r.total, r.currency)}</b></td>
                  <td className="nowrap">{r.status === 'anulado' ? <Pill tone="bad">Anulado</Pill> : left > 0.005 ? <Pill tone="info">{formatPrice(left, r.currency)} a favor</Pill> : <Pill tone="ok">Aplicado</Pill>}</td>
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

function ReceiptDetail({ id }: { id: string }) {
  const { setTab, me, company } = useAdminTab();
  const { data, error, reload } = useApi<{ receipt: ReceiptRow }>(`/api/admin/receipts/${id}`);
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  if (error) return <p className="py-16 text-center" style={{ color: 'var(--a-muted)' }}>{error}</p>;
  if (!data || !company) return <p className="py-16 text-center text-sm" style={{ color: 'var(--a-faint)' }}>Cargando…</p>;
  const r = data.receipt;
  const left = round2(r.total - r.applied - r.lateFee);
  const wa = waLink(r.client.phone, `Hola ${r.client.name}, recibimos su pago de ${formatPrice(r.total, r.currency)} (recibo ${receiptCode(r.number)}). ¡Gracias! — ${company.name}`);

  async function doVoid(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try { await api(`/api/admin/receipts/${id}/void`, { reason }); toast.success('Recibo anulado. Los saldos volvieron a como estaban.'); setVoiding(false); reload(); } catch (err) { toast.error((err as Error).message); }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <div className="print:hidden"><button type="button" onClick={() => setTab('receipts')} className="admin-btn" data-size="sm"><ArrowLeft className="h-3.5 w-3.5" />Recibos</button></div>
      <div className="print:hidden">
        <PageHeader
          title={<span className="flex flex-wrap items-center gap-2.5">Recibo {receiptCode(r.number)}{r.status === 'anulado' && <Pill tone="bad">Anulado</Pill>}</span>}
          subtitle={`${r.client.name} · ${formatShortDate(r.date)}`}
          actions={<>
            <button type="button" onClick={() => window.print()} className="admin-btn"><Printer className="h-4 w-4" />Imprimir</button>
            {wa && r.status === 'activo' && <a href={wa} target="_blank" rel="noopener noreferrer" className="admin-btn"><MessageCircle className="h-4 w-4" />WhatsApp</a>}
            {r.status === 'activo' && can(me?.role, 'anular') && <button type="button" onClick={() => setVoiding(true)} className="admin-btn" data-variant="danger"><Ban className="h-4 w-4" />Anular</button>}
          </>}
        />
      </div>
      <section className={`admin-card flex max-w-3xl flex-col gap-5 p-5 sm:p-[26px] ${r.status === 'anulado' ? 'admin-watermark' : ''}`} data-watermark="ANULADO">
        <Letterhead company={company} right={<>Recibo de pago<br />N° <b className="admin-num font-mono text-[13px]" style={{ color: 'var(--a-fg)' }}>{receiptCode(r.number)}</b><br />Fecha {formatShortDate(r.date)}</>} />
        <p className="text-sm">Recibimos de <b>{r.client.name}</b>{r.client.document ? ` (${r.client.document})` : ''} la suma de <b className="admin-num">{formatPrice(r.total, r.currency)}</b> por concepto de {r.concept.toLowerCase()}.</p>
        <div className="relative overflow-x-auto rounded-lg" style={{ border: '1px solid var(--a-line)' }}>
          <table className="admin-table">
            <thead><tr><th>Aplicado a</th><th className="r">Monto</th></tr></thead>
            <tbody>
              {r.applications.map((a) => <tr key={a.id}><td>{appLabel(a)}</td><td className="r admin-num">{formatPrice(a.amount, a.invoice?.currency ?? 'DOP')}</td></tr>)}
              {r.lateFee > 0 && <tr><td>Cargo por mora</td><td className="r admin-num">{formatPrice(r.lateFee, r.currency)}</td></tr>}
              {left > 0.005 && <tr><td>Saldo a favor del cliente</td><td className="r admin-num">{formatPrice(left, r.currency)}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="admin-num flex flex-wrap gap-x-6 gap-y-1 text-[13px]" style={{ color: 'var(--a-muted)' }}>
          {METHODS.filter(([k]) => r[k] > 0).map(([k, label]) => <span key={k}>{label}: <b style={{ color: 'var(--a-fg)' }}>{formatPrice(r[k], r.currency)}</b></span>)}
          {r.reference && <span>Ref. {r.reference}</span>}
          {r.exchangeRate > 1 && <span>Tasa {r.exchangeRate}</span>}
        </div>
        {r.voidReason && <p className="text-[13px]" style={{ color: 'var(--a-bad)' }}>Anulado: {r.voidReason}</p>}
        <div className="mt-6 flex justify-between gap-8 text-xs" style={{ color: 'var(--a-muted)' }}><span className="w-52 pt-1.5 text-center" style={{ borderTop: '1px solid var(--a-faint)' }}>Recibido por{r.createdBy ? `: ${r.createdBy}` : ''}</span><span className="w-52 pt-1.5 text-center" style={{ borderTop: '1px solid var(--a-faint)' }}>Cliente</span></div>
      </section>
      <AdminModal open={voiding} onClose={() => setVoiding(false)} title="Anular recibo" subtitle="Las facturas y cuotas que cubría vuelven a quedar pendientes.">
        <form onSubmit={doVoid} className="flex flex-col gap-3.5">
          <Field label="Motivo (obligatorio)"><textarea required rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="admin-input" /></Field>
          <div className="flex justify-end gap-2"><button type="button" className="admin-btn" onClick={() => setVoiding(false)}>Cancelar</button><button type="submit" disabled={busy} className="admin-btn" data-variant="danger">Anular recibo</button></div>
        </form>
      </AdminModal>
    </div>
  );
}
