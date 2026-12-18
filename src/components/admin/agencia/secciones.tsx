'use client';

import { useState } from 'react';
import { ClipboardList, Copy, Eye, ListChecks, MessageCircle, Printer, Receipt, ShieldCheck, Stamp, Umbrella } from 'lucide-react';
import toast from 'react-hot-toast';
import AdminModal from '@/components/admin/base/AdminModal';
import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import CrudPanel, { type Row } from '@/components/admin/base/CrudPanel';
import { IconButton, Notice, Pill, Who, type Tone } from '@/components/admin/base/ui';
import { api } from '@/lib/adminFetch';
import { waLink } from '@/lib/codes';
import { formatPrice, formatShortDate } from '@/lib/utils';
import Flag from '@/components/ui/Flag';
import { useApi } from '@/hooks/useApi';
import { can } from '@/lib/adminRoleConstants';
import type { VisaFormSpec } from '@/lib/visaForms';

const opts = (o: Record<string, { label: string }>) => Object.entries(o).map(([value, s]) => ({ value, label: s.label }));
type States = Record<string, { label: string; tone: Tone }>;
const StatePill = ({ s, v }: { s: States; v: string }) => <Pill tone={s[v]?.tone ?? 'mute'}>{s[v]?.label ?? v}</Pill>;

// Crea el borrador de factura de una póliza o asesoría y lo abre.
function BillButton({ kind, row }: { kind: 'poliza' | 'asesoria'; row: Row }) {
  const { setTab } = useAdminTab();
  const [busy, setBusy] = useState(false);
  if (row.invoiceId) return <button type="button" className="admin-btn" data-size="sm" onClick={() => setTab('invoices', row.invoiceId)}><Receipt className="h-3.5 w-3.5" />Ver factura</button>;
  async function bill() {
    setBusy(true);
    try { const r = await api<{ invoice: { id: string } }>('/api/admin/bill', { kind, id: row.id }); toast.success('Factura en borrador'); setTab('invoices', r.invoice.id); } catch (err) { toast.error((err as Error).message); setBusy(false); }
  }
  return <button type="button" disabled={busy} className="admin-btn" data-size="sm" onClick={bill}><Receipt className="h-3.5 w-3.5" />Facturar</button>;
}

const POLICY: States = { cotizada: { label: 'Cotizada', tone: 'mute' }, activa: { label: 'Activa', tone: 'ok' }, vencida: { label: 'Vencida', tone: 'warn' }, cancelada: { label: 'Cancelada', tone: 'bad' } };

export function Policies() {
  return (
    <CrudPanel config={{
      resource: 'polizas', title: 'Seguros de viaje', subtitle: 'Pólizas vendidas, vigencia y su factura.', singular: 'póliza', newLabel: 'Nueva póliza', icon: ShieldCheck, empty: 'Aún no hay pólizas.', write: 'ventas', canDelete: true,
      filter: { key: 'status', options: opts(POLICY) },
      top: <Notice>El seguro se factura como <b>exento de ITBIS</b>. Falta que el contador lo confirme.</Notice>,
      columns: [
        { label: 'Cliente', cell: (r) => <Who name={r.client.name} detail={[r.policyNo, r.plan?.name].filter(Boolean).join(' · ') || 'Sin número'} /> },
        { label: 'Destino', cell: (r) => r.destination },
        { label: 'Vigencia', cell: (r) => <span className="nowrap admin-num">{formatShortDate(r.startDate)} → {formatShortDate(r.endDate)}</span> },
        { label: 'Precio', right: true, cell: (r) => (r.premium ? <b>{formatPrice(r.premium)}</b> : null) },
        { label: 'Estado', cell: (r) => <StatePill s={POLICY} v={r.status === 'activa' && new Date(r.endDate) < new Date() ? 'vencida' : r.status} /> },
      ],
      actions: (r) => <BillButton kind="poliza" row={r} />,
      fields: [
        { key: 'clientId', label: 'Cliente', type: 'client' }, { key: 'planId', label: 'Plan', from: { resource: 'planes', label: (p) => `${p.name}${p.insurer ? ` · ${p.insurer}` : ''}` } }, { key: 'policyNo', label: 'N° de póliza' },
        { key: 'startDate', label: 'Desde', type: 'date', required: true }, { key: 'endDate', label: 'Hasta', type: 'date', required: true }, { key: 'destination', label: 'Destino' },
        { key: 'status', label: 'Estado', type: 'select', required: true, initial: 'cotizada', options: opts(POLICY) }, { key: 'premium', label: 'Precio al cliente', type: 'number' }, { key: 'cost', label: 'Costo de la aseguradora', type: 'number' },
        { key: 'travelers', label: 'Viajeros asegurados', type: 'textarea', placeholder: 'Un nombre por línea' }, { key: 'notes', label: 'Notas', type: 'textarea' },
      ],
    }} />
  );
}

export function Plans() {
  return (
    <CrudPanel config={{
      resource: 'planes', title: 'Planes de seguro', subtitle: 'Los planes que vende la agencia y su precio.', singular: 'plan', newLabel: 'Nuevo plan', icon: Umbrella, empty: 'Aún no hay planes. Falta la lista de la administradora.', write: 'catalogo', canDelete: true,
      columns: [
        { label: 'Plan', cell: (r) => <b className="font-semibold">{r.name}</b> }, { label: 'Aseguradora', cell: (r) => r.insurer }, { label: 'Cobertura', cell: (r) => r.coverage },
        { label: 'Costo', right: true, cell: (r) => (r.cost ? formatPrice(r.cost) : null) }, { label: 'Precio', right: true, cell: (r) => (r.price ? formatPrice(r.price) : <Pill tone="warn">Pendiente</Pill>) },
      ],
      fields: [{ key: 'name', label: 'Nombre', required: true }, { key: 'insurer', label: 'Aseguradora' }, { key: 'price', label: 'Precio', type: 'number' }, { key: 'cost', label: 'Costo', type: 'number' }, { key: 'coverage', label: 'Cobertura', type: 'textarea' }, { key: 'active', label: 'Se sigue vendiendo', type: 'check' }],
    }} />
  );
}

const ADVISORY: States = {
  en_agenda: { label: 'En agenda', tone: 'mute' }, confirmada: { label: 'Confirmada', tone: 'info' }, realizada: { label: 'Realizada', tone: 'ok' },
  no_realizada: { label: 'No realizada', tone: 'bad' }, reprogramada: { label: 'Reprogramada', tone: 'warn' }, cancelada: { label: 'Cancelada', tone: 'bad' },
};
const dateTime = (v: string) => new Date(v).toLocaleString('es-DO', { timeZone: 'America/Santo_Domingo', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export function Advisories() {
  return (
    <CrudPanel config={{
      resource: 'asesorias', title: 'Asesorías y citas', subtitle: 'Visas, pasaportes y sus citas. También salen en el calendario.', singular: 'asesoría', newLabel: 'Nueva asesoría', icon: ClipboardList, empty: 'Aún no hay asesorías.', write: 'ventas', canDelete: true,
      filter: { key: 'status', options: opts(ADVISORY) },
      columns: [
        { label: 'Cliente', cell: (r) => <Who name={r.client.name} detail={r.client.phone} /> }, { label: 'Servicio', cell: (r) => <>{r.service}{r.applicationNo && <span className="block font-mono text-xs" style={{ color: 'var(--a-muted)' }}>{r.applicationNo}</span>}</> },
        { label: 'Cita', cell: (r) => <span className="nowrap admin-num">{dateTime(r.appointmentAt)}</span> },
        { label: 'VAC / Consulado', cell: (r) => (r.vacDate || r.consulateDate) && <span className="nowrap admin-num text-xs">{r.vacDate ? formatShortDate(r.vacDate) : '—'} / {r.consulateDate ? formatShortDate(r.consulateDate) : '—'}</span> },
        { label: 'Monto', right: true, cell: (r) => (r.amount ? <b>{formatPrice(r.amount)}</b> : null) }, { label: 'Estado', cell: (r) => <StatePill s={ADVISORY} v={r.status} /> },
      ],
      actions: (r) => <BillButton kind="asesoria" row={r} />,
      fields: [
        { key: 'clientId', label: 'Cliente', type: 'client' }, { key: 'service', label: 'Servicio', required: true, placeholder: 'Visa de turismo EE. UU.' }, { key: 'appointmentAt', label: 'Cita en la agencia', type: 'datetime', required: true },
        { key: 'passport', label: 'Pasaporte' }, { key: 'applicationNo', label: 'N° de aplicación' }, { key: 'vacDate', label: 'Cita Galería 360 (VAC)', type: 'date' }, { key: 'consulateDate', label: 'Cita en el consulado', type: 'date' },
        { key: 'travelDate', label: 'Fecha de viaje', type: 'date' }, { key: 'amount', label: 'Monto', type: 'number' }, { key: 'status', label: 'Estado', type: 'select', required: true, initial: 'en_agenda', options: opts(ADVISORY) }, { key: 'notes', label: 'Notas', type: 'textarea' },
      ],
    }} />
  );
}

const FORM: States = { enviado: { label: 'Esperando al cliente', tone: 'mute' }, en_progreso: { label: 'A medias', tone: 'warn' }, completado: { label: 'Completado', tone: 'ok' }, presentado: { label: 'Presentado', tone: 'info' }, cerrado: { label: 'Cerrado', tone: 'mute' } };

export function VisaForms() {
  const { setTab, me } = useAdminTab();
  const [viewing, setViewing] = useState<Row | null>(null);
  const url = (r: Row) => `${window.location.origin}/formularios/${r.token}`;
  const { data: list } = useApi<{ records: Row[] }>('/api/admin/r/plantillas?all=1');
  const { data: spec } = useApi<{ template: VisaFormSpec }>(viewing ? `/api/admin/form-templates/${viewing.type}` : null);
  const nameOf = (type: string) => list?.records.find((t) => t.id === type)?.name ?? type;
  return (
    <>
      <CrudPanel config={{
        resource: 'formularios', title: 'Formularios de visa', subtitle: 'El cliente los llena desde su teléfono con un enlace.', singular: 'formulario', newLabel: 'Enviar formulario', icon: Stamp, empty: 'Aún no se ha enviado ningún formulario.', write: 'ventas', canDelete: true,
        filter: { key: 'status', options: opts(FORM) },
        top: (
          <>
            <Notice tone="info">Recoge los datos que se necesitan para llenar la solicitud oficial del consulado; no la sustituye. Para que el cliente lo reciba, primero el sistema tiene que estar publicado en línea.</Notice>
            <div><button type="button" className="admin-btn" onClick={() => setTab('formtemplates')}><ListChecks className="h-4 w-4" />{can(me?.role, 'config') ? 'Ver y editar las preguntas' : 'Ver las preguntas'}</button></div>
          </>
        ),
        columns: [
          { label: 'Cliente', cell: (r) => <Who name={r.name} detail={r.phone} /> }, { label: 'Formulario', cell: (r) => <span className="flex items-center gap-2"><Flag code={list?.records.find((t) => t.id === r.type)?.flag} />{nameOf(r.type)}</span> },
          { label: 'Estado', cell: (r) => <StatePill s={FORM} v={r.status} /> }, { label: 'Creado', cell: (r) => <span className="nowrap">{formatShortDate(r.createdAt)}</span> },
        ],
        actions: (r) => {
          const wa = waLink(r.phone, `Hola ${r.name}, por favor llene este formulario para su ${nameOf(r.type)}: ${url(r)}`);
          return (
            <>
              {['enviado', 'en_progreso'].includes(r.status) && <IconButton icon={Copy} label="Copiar enlace" onClick={() => navigator.clipboard.writeText(url(r)).then(() => toast.success('Enlace copiado'))} />}
              {wa && ['enviado', 'en_progreso'].includes(r.status) && <a href={wa} target="_blank" rel="noopener noreferrer" className="admin-icon-btn" aria-label="Enviar por WhatsApp" title="Enviar por WhatsApp"><MessageCircle className="h-4 w-4" /></a>}
              {Object.keys(r.data ?? {}).length > 0 && <IconButton icon={Eye} label="Ver respuestas" onClick={() => setViewing(r)} />}
            </>
          );
        },
        fields: [
          { key: 'type', label: 'Formulario', required: true, initial: 'DS160', createOnly: true, wide: true, from: { resource: 'plantillas', label: (t) => `${t.name}${t.published ? '' : ' (sin publicar)'}` } },
          { key: 'name', label: 'Nombre del cliente', required: true }, { key: 'phone', label: 'WhatsApp' }, { key: 'email', label: 'Correo' },
          { key: 'status', label: 'Estado', type: 'select', initial: 'enviado', options: opts(FORM) }, { key: 'notes', label: 'Notas', type: 'textarea' },
        ],
      }} />
      <AdminModal open={!!viewing} onClose={() => setViewing(null)} title={viewing?.name} subtitle={viewing ? nameOf(viewing.type) : ''} maxWidth="max-w-2xl">
        {viewing && !spec && <p className="py-8 text-center text-sm" style={{ color: 'var(--a-faint)' }}>Cargando…</p>}
        {viewing && spec && (
          <div className="admin-print flex flex-col gap-5">
            {spec.template.sections.filter((s) => s.fields.length).map((s, i) => (
              <section key={i}>
                <h3 className="mb-1.5 text-sm font-bold">{s.title}</h3>
                <dl className="grid grid-cols-1 gap-x-5 gap-y-1.5 text-[13px] sm:grid-cols-[220px_1fr]">
                  {s.fields.map((f) => <div key={f.key} className="contents"><dt style={{ color: 'var(--a-muted)' }}>{f.label}</dt><dd className="whitespace-pre-wrap font-medium">{viewing.data[f.key] || <span style={{ color: 'var(--a-faint)' }}>Sin respuesta</span>}</dd></div>)}
                </dl>
              </section>
            ))}
            <button type="button" className="admin-btn self-end print:hidden" onClick={() => window.print()}><Printer className="h-4 w-4" />Imprimir</button>
          </div>
        )}
      </AdminModal>
    </>
  );
}
