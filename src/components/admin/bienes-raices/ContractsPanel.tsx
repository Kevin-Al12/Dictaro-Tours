'use client';

import { useMemo, useState } from 'react';
import { ArrowLeft, Ban, FileSignature, HandCoins, Link2, MessageCircle, Plus, Printer, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import AdminModal from '@/components/admin/base/AdminModal';
import AdminTableShell from '@/components/admin/base/AdminTableShell';
import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import ClientPicker, { type ClientRef } from '@/components/admin/base/ClientPicker';
import type { Row } from '@/components/admin/base/CrudPanel';
import Letterhead from '@/components/admin/base/Letterhead';
import { CardHeader, Field, FilterChips, Kpi, Notice, PageHeader, Pill, Who, type Tone } from '@/components/admin/base/ui';
import ReceiptForm from '@/components/admin/nucleo/ReceiptForm';
import { useApi, useDebounced } from '@/hooks/useApi';
import { api } from '@/lib/adminFetch';
import { can } from '@/lib/adminRoleConstants';
import { contractCode, drDay, receiptCode, waLink } from '@/lib/codes';
import { buildPlan, lateFee } from '@/lib/loan';
import { formatPrice, formatShortDate } from '@/lib/utils';

interface Totals { balance: number; paid: number; overdue: number; overdueCount: number; daysLate: number; lateFee: number; nextDue: string | null; nextAmount: number }
interface Base extends Totals { id: string; number: number; status: string; price: number; monthlyPayment: number; signedAt: string | null; client: ClientRef; lot: { code: string; project: { name: string } } }
interface Installment { id: string; number: number; kind: string; dueDate: string; capital: number; interest: number; amount: number; paid: number; applications: { receipt: { number: number; date: string; status: string } }[] }
interface Detail extends Base { date: string; separation: number; downPayment: number; financed: number; installmentsNo: number; annualRate: number; lateFeePct: number; graceDays: number; seller: string | null; notes: string | null; signedName: string | null; installments: Installment[] }

const STATUS: Record<string, { label: string; tone: Tone }> = { activo: { label: 'Activo', tone: 'info' }, saldado: { label: 'Saldado', tone: 'ok' }, cancelado: { label: 'Cancelado', tone: 'bad' } };
export const KIND: Record<string, string> = { separacion: 'Separación', inicial: 'Inicial', cuota: 'Cuota', saldo_anterior: 'Saldo anterior' };

export default function ContractsPanel() {
  const { itemId } = useAdminTab();
  if (itemId === 'nueva' || itemId === 'nuevo') return <NewContract />;
  if (itemId) return <ContractDetail key={itemId} id={itemId} />;
  return <ContractList />;
}

function ContractList() {
  const { setTab, me } = useAdminTab();
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'todos' | 'atraso' | 'saldado' | 'cancelado'>('todos');
  const q = useDebounced(query.trim());
  const { data, loading, error } = useApi<{ contracts: Base[] }>(`/api/admin/contracts${q ? `?q=${encodeURIComponent(q)}` : ''}`);
  const all = data?.contracts ?? [];
  const is = { todos: () => true, atraso: (c: Base) => c.overdue > 0, saldado: (c: Base) => c.status === 'saldado', cancelado: (c: Base) => c.status === 'cancelado' };
  const rows = all.filter(is[view]);
  return (
    <div className="flex flex-col gap-[18px]">
      <PageHeader title="Contratos y cuotas" subtitle={data ? `${all.filter((c) => c.status === 'activo').length} activos · ${all.filter(is.atraso).length} con atraso` : 'Cargando…'} actions={can(me?.role, 'ventas') && <button type="button" className="admin-btn" data-variant="primary" onClick={() => setTab('contracts', 'nuevo')}><Plus className="h-4 w-4" />Nuevo contrato</button>} />
      <AdminTableShell
        loading={loading && !data} isEmpty={!rows.length} emptyIcon={FileSignature} emptyMessage={error ?? (all.length || q ? 'Ningún contrato coincide.' : 'Aún no hay contratos. Los saldos de ITMS Plus se cargan en Importar datos.')}
        toolbar={<>
          <FilterChips value={view} onChange={setView} options={[{ value: 'todos', label: 'Todos', count: all.length }, { value: 'atraso', label: 'Con atraso', count: all.filter(is.atraso).length }, { value: 'saldado', label: 'Saldados' }, { value: 'cancelado', label: 'Cancelados' }]} />
          <label className="relative ml-auto w-full sm:w-60"><Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'var(--a-faint)' }} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cliente, solar o proyecto…" aria-label="Buscar contratos" className="admin-input pl-8" /></label>
        </>}
      >
        <table className="admin-table">
          <thead><tr><th>Contrato</th><th>Cliente</th><th>Solar</th><th>Próxima cuota</th><th className="r">Atrasado</th><th className="r">Saldo</th><th>Estado</th></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td className="nowrap"><button type="button" onClick={() => setTab('contracts', c.id)} className="admin-num font-semibold hover:underline">{contractCode(c.number)}</button></td>
                <td><Who name={c.client.name} detail={c.client.phone} /></td><td><b className="font-semibold">{c.lot.code}</b><span className="block text-xs" style={{ color: 'var(--a-muted)' }}>{c.lot.project.name}</span></td>
                <td className="nowrap admin-num">{c.nextDue ? <>{formatShortDate(c.nextDue)}<span className="block text-xs" style={{ color: 'var(--a-muted)' }}>{formatPrice(c.nextAmount)}</span></> : <span className="muted">—</span>}</td>
                <td className="r nowrap admin-num">{c.overdue > 0 ? <span style={{ color: 'var(--a-bad)' }}><b>{formatPrice(c.overdue)}</b><span className="block text-xs">{c.daysLate} días</span></span> : <span className="muted">—</span>}</td>
                <td className="r nowrap admin-num"><b>{formatPrice(c.balance)}</b></td><td><Pill tone={STATUS[c.status]?.tone ?? 'mute'}>{STATUS[c.status]?.label ?? c.status}</Pill></td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
    </div>
  );
}

const n = (v: string) => parseFloat(v) || 0;

function NewContract() {
  const { setTab, me } = useAdminTab();
  const { data } = useApi<{ records: Row[] }>('/api/admin/r/solares?all=1');
  const [client, setClient] = useState<ClientRef | null>(null);
  const [f, setF] = useState({ lotId: '', date: drDay(), seller: me?.name ?? '', price: '', separation: '50000', downPayment: '', downMonths: '3', installmentsNo: '36', annualRate: '0', lateFeePct: '0', graceDays: '5', notes: '' });
  const [saving, setSaving] = useState(false);
  const lots = (data?.records ?? []).filter((l) => ['disponible', 'reservado'].includes(l.status));
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const plan = useMemo(() => buildPlan({ price: n(f.price), separation: n(f.separation), downPayment: n(f.downPayment), downMonths: n(f.downMonths), installmentsNo: Math.min(480, n(f.installmentsNo)), annualRate: n(f.annualRate) / 100, start: f.date || drDay() }), [f]);
  const total = plan.rows.reduce((s, r) => s + r.amount, 0);
  const field = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => <Field label={label}><input type="number" step="any" min="0" value={f[k]} onChange={set(k)} className="admin-input admin-num" {...props} /></Field>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!client) { toast.error('Selecciona un cliente'); return; }
    setSaving(true);
    try { const r = await api<{ contract: { id: string } }>('/api/admin/contracts', { ...f, clientId: client.id }); toast.success('Contrato creado'); setTab('contracts', r.contract.id); } catch (err) { toast.error((err as Error).message); setSaving(false); }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-[18px]">
      <div><button type="button" onClick={() => setTab('contracts')} className="admin-btn" data-size="sm"><ArrowLeft className="h-3.5 w-3.5" />Contratos</button></div>
      <PageHeader title="Nuevo contrato" subtitle="El plan de pagos se calcula solo mientras llenas los datos." />
      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-[18px]">
          <section className="admin-card grid grid-cols-1 gap-3.5 p-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><ClientPicker value={client} onChange={setClient} /></div>
            <Field label="Solar" className="sm:col-span-2">
              <select required value={f.lotId} onChange={(e) => { const l = lots.find((x) => x.id === e.target.value); setF({ ...f, lotId: e.target.value, price: l?.price ? String(l.price) : f.price }); }} className="admin-input">
                <option value="">{data ? (lots.length ? 'Elige un solar disponible' : 'No hay solares disponibles') : 'Cargando…'}</option>
                {lots.map((l) => <option key={l.id} value={l.id}>{l.code} · {l.project.name}{l.price ? ` · ${formatPrice(l.price)}` : ''}</option>)}
              </select>
            </Field>
            {data && !lots.length && <div className="sm:col-span-2"><Notice>Marca primero el solar como «Disponible» en Solares.</Notice></div>}
            <Field label="Fecha del contrato"><input type="date" required value={f.date} onChange={set('date')} className="admin-input" /></Field>
            <Field label="Vendedor"><input value={f.seller} onChange={set('seller')} className="admin-input" /></Field>
          </section>
          <section className="admin-card grid grid-cols-2 gap-3.5 p-4 sm:grid-cols-3">
            {field('price', 'Precio (RD$)', { required: true })}{field('separation', 'Separación')}{field('downPayment', 'Inicial completo')}
            {field('downMonths', 'Meses para el inicial', { step: 1 })}{field('installmentsNo', 'Número de cuotas', { step: 1, max: 480 })}{field('annualRate', 'Interés anual (%)', { max: 100 })}
            {field('lateFeePct', 'Mora mensual (%)', { max: 100 })}{field('graceDays', 'Días de gracia', { step: 1 })}
            <p className="col-span-2 text-xs sm:col-span-3" style={{ color: 'var(--a-muted)' }}>El inicial incluye la separación y se paga sin interés. La mora y el interés de la empresa están por confirmar: revísalos antes de firmar.</p>
            <Field label="Notas" className="col-span-2 sm:col-span-3"><textarea rows={2} value={f.notes} onChange={set('notes')} className="admin-input" /></Field>
          </section>
        </div>
        <aside className="admin-card self-start overflow-hidden">
          <CardHeader title="Plan de pagos" />
          <dl className="admin-num grid grid-cols-[1fr_auto] gap-y-1.5 px-4 py-3 text-sm"><dt>A financiar</dt><dd>{formatPrice(plan.financed)}</dd><dt>Cuota mensual</dt><dd className="font-bold">{formatPrice(plan.monthly)}</dd><dt>Total a pagar</dt><dd>{formatPrice(total)}</dd></dl>
          <div className="max-h-[340px] overflow-y-auto" style={{ borderTop: '1px solid var(--a-line)' }}>
            <table className="admin-table"><tbody>{plan.rows.map((r) => <tr key={r.number}><td>{KIND[r.kind]} {r.number}</td><td className="nowrap">{formatShortDate(r.dueDate)}</td><td className="r admin-num">{formatPrice(r.amount)}</td></tr>)}</tbody></table>
          </div>
          <div className="p-4"><button type="submit" disabled={saving} className="admin-btn w-full justify-center" data-variant="primary">{saving ? 'Creando…' : 'Crear contrato'}</button></div>
        </aside>
      </div>
    </form>
  );
}

function ContractDetail({ id }: { id: string }) {
  const { setTab, me, company } = useAdminTab();
  const { data, error, reload } = useApi<{ contract: Detail }>(`/api/admin/contracts/${id}`);
  const [modal, setModal] = useState<'pay' | 'cancel' | null>(null);
  const [focus, setFocus] = useState<string>();
  const [reason, setReason] = useState('');
  if (error) return <p className="py-16 text-center" style={{ color: 'var(--a-muted)' }}>{error}</p>;
  if (!data || !company) return <p className="py-16 text-center text-sm" style={{ color: 'var(--a-faint)' }}>Cargando…</p>;
  const c = data.contract;
  const wa = waLink(c.client.phone, `Hola ${c.client.name}, su estado de cuenta del solar ${c.lot.code} (${c.lot.project.name}): pagado ${formatPrice(c.paid)}, saldo ${formatPrice(c.balance)}${c.overdue > 0 ? `, atrasado ${formatPrice(c.overdue)}` : ''}${c.nextDue ? `. Próxima cuota: ${formatPrice(c.nextAmount)} el ${formatShortDate(c.nextDue)}` : ''}. — ${company.name}`);

  async function link() {
    try {
      const r = await api<{ path: string }>(`/api/admin/contracts/${id}`, { action: 'enlace' });
      await navigator.clipboard.writeText(window.location.origin + r.path);
      toast.success('Enlace de firma copiado');
    } catch (err) { toast.error((err as Error).message); }
  }
  async function cancel(e: React.FormEvent) {
    e.preventDefault();
    try { await api(`/api/admin/contracts/${id}`, { action: 'cancelar', reason }); toast.success('Contrato cancelado. El solar quedó disponible.'); setModal(null); reload(); } catch (err) { toast.error((err as Error).message); }
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <div className="print:hidden"><button type="button" onClick={() => setTab('contracts')} className="admin-btn" data-size="sm"><ArrowLeft className="h-3.5 w-3.5" />Contratos</button></div>
      <div className="print:hidden">
        <PageHeader
          title={<span className="flex flex-wrap items-center gap-2.5">Contrato {contractCode(c.number)}<Pill tone={STATUS[c.status]?.tone ?? 'mute'}>{STATUS[c.status]?.label}</Pill>{c.signedAt && <Pill tone="ok">Firmado por {c.signedName}</Pill>}</span>}
          subtitle={`${c.client.name} · solar ${c.lot.code}, ${c.lot.project.name}`}
          actions={<>
            <button type="button" onClick={() => window.print()} className="admin-btn"><Printer className="h-4 w-4" />Estado de cuenta</button>
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="admin-btn"><MessageCircle className="h-4 w-4" />WhatsApp</a>}
            {!c.signedAt && c.status === 'activo' && can(me?.role, 'ventas') && <button type="button" onClick={link} className="admin-btn"><Link2 className="h-4 w-4" />Enlace para firmar</button>}
            {c.status !== 'cancelado' && can(me?.role, 'anular') && <button type="button" onClick={() => setModal('cancel')} className="admin-btn" data-variant="danger"><Ban className="h-4 w-4" />Cancelar</button>}
            {c.status === 'activo' && can(me?.role, 'cobrar') && <button type="button" onClick={() => { setFocus(undefined); setModal('pay'); }} className="admin-btn" data-variant="primary"><HandCoins className="h-4 w-4" />Cobrar</button>}
          </>}
        />
      </div>
      <div className="hidden print:block"><Letterhead company={company} right={<>Estado de cuenta<br /><b>{contractCode(c.number)}</b><br />Al {formatShortDate(drDay())}</>} /><p className="mt-4 text-sm"><b>{c.client.name}</b> · solar {c.lot.code}, {c.lot.project.name}</p></div>

      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Kpi label="Pagado" value={formatPrice(c.paid)} /><Kpi label="Saldo" value={formatPrice(c.balance)} />
        <Kpi label="Atrasado" value={formatPrice(c.overdue)} extra={c.overdue ? `${c.overdueCount} cuotas · ${c.daysLate} días` : 'Al día'} extraTone={c.overdue ? 'down' : 'up'} />
        <Kpi label="Mora sugerida a hoy" value={formatPrice(c.lateFee)} extra={c.lateFeePct ? `${+(c.lateFeePct * 100).toFixed(2)}% mensual, ${c.graceDays} días de gracia` : 'Sin mora definida'} />
      </section>

      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-[minmax(0,1fr)_280px]">
        <section className="admin-card overflow-hidden">
          <CardHeader title="Cuotas" />
          <div className="relative overflow-x-auto">
            <table className="admin-table">
              <thead><tr><th>Cuota</th><th>Vence</th>{c.annualRate > 0 && <><th className="r">Capital</th><th className="r">Interés</th></>}<th className="r">Monto</th><th className="r">Pagado</th><th>Estado</th></tr></thead>
              <tbody>
                {c.installments.map((q) => {
                  const left = q.amount - q.paid, late = left > 0.005 && drDay(q.dueDate) < drDay() && c.status === 'activo';
                  const fee = late ? lateFee(left, new Date(q.dueDate), c.lateFeePct, c.graceDays) : 0;
                  return (
                    <tr key={q.id}>
                      <td className="nowrap">{KIND[q.kind]} {q.number}{q.applications.length > 0 && <span className="block text-xs" style={{ color: 'var(--a-muted)' }}>{q.applications.filter((a) => a.receipt.status === 'activo').map((a) => receiptCode(a.receipt.number)).join(', ')}</span>}</td>
                      <td className="nowrap admin-num">{formatShortDate(q.dueDate)}</td>{c.annualRate > 0 && <><td className="r admin-num">{formatPrice(q.capital)}</td><td className="r admin-num">{q.interest ? formatPrice(q.interest) : '—'}</td></>}<td className="r admin-num"><b>{formatPrice(q.amount)}</b></td><td className="r admin-num">{q.paid ? formatPrice(q.paid) : '—'}</td>
                      <td className="nowrap">{left <= 0.005 ? <Pill tone="ok">Pagada</Pill> : late ? <button type="button" onClick={() => { setFocus(q.id); setModal('pay'); }} title="Cobrar esta cuota"><Pill tone="bad">Vencida{fee ? ` · mora ${formatPrice(fee)}` : ''}</Pill></button> : <Pill tone="mute">{q.paid ? 'Abonada' : 'Pendiente'}</Pill>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        <aside className="admin-card self-start">
          <CardHeader title="Condiciones" />
          <dl className="admin-num grid grid-cols-[1fr_auto] gap-y-2 p-4 text-[13px]">
            {([['Fecha', formatShortDate(c.date)], ['Precio', formatPrice(c.price)], ['Separación', formatPrice(c.separation)], ['Inicial', formatPrice(c.downPayment)], ['Financiado', formatPrice(c.financed)], ['Cuotas', `${c.installmentsNo} de ${formatPrice(c.monthlyPayment)}`], ['Interés anual', `${+(c.annualRate * 100).toFixed(2)}%`], ['Vendedor', c.seller ?? '—']] as const).map(([k, v]) => <div key={k} className="contents"><dt style={{ color: 'var(--a-muted)' }}>{k}</dt><dd className="text-right">{v}</dd></div>)}
          </dl>
          {c.notes && <p className="whitespace-pre-wrap px-4 pb-4 text-[13px]" style={{ color: 'var(--a-muted)' }}>{c.notes}</p>}
        </aside>
      </div>

      <AdminModal open={modal === 'pay'} onClose={() => setModal(null)} title="Cobrar" subtitle={c.client.name} maxWidth="max-w-2xl"><ReceiptForm client={c.client} installmentId={focus} onCancel={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} /></AdminModal>
      <AdminModal open={modal === 'cancel'} onClose={() => setModal(null)} title="Cancelar contrato" subtitle="El solar vuelve a quedar disponible.">
        <form onSubmit={cancel} className="flex flex-col gap-3.5">
          {c.paid > 0 && <Notice>El cliente ya pagó {formatPrice(c.paid)}. Si se le devuelve dinero, regístralo en Compras y gastos como egreso.</Notice>}
          <Field label="Motivo (obligatorio)"><textarea required rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="admin-input" /></Field>
          <div className="flex justify-end gap-2"><button type="button" className="admin-btn" onClick={() => setModal(null)}>Volver</button><button type="submit" className="admin-btn" data-variant="danger">Cancelar contrato</button></div>
        </form>
      </AdminModal>
    </div>
  );
}
