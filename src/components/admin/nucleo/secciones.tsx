'use client';

import { Check, DollarSign, Hash, ListTodo, ShoppingCart } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import CrudPanel, { type Row } from '@/components/admin/base/CrudPanel';
import { Notice, Pill } from '@/components/admin/base/ui';
import { api } from '@/lib/adminFetch';
import { can } from '@/lib/adminRoleConstants';
import { pad } from '@/lib/codes';
import { formatPrice, formatShortDate } from '@/lib/utils';

const opts = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));

const KIND = { compra: 'Compra o factura', egreso: 'Egreso', caja_chica: 'Caja chica' };
// Tipos de bienes y servicios del formato 606.
const CATEGORY = {
  '01': '01 · Personal', '02': '02 · Trabajos, suministros y servicios', '03': '03 · Alquileres', '04': '04 · Activos fijos', '05': '05 · Representación', '06': '06 · Otras deducciones',
  '07': '07 · Gastos financieros', '08': '08 · Gastos extraordinarios', '09': '09 · Costo de venta', '10': '10 · Adquisición de activos', '11': '11 · Seguros',
};
const METHOD = { efectivo: 'Efectivo', transferencia: 'Transferencia', tarjeta: 'Tarjeta', cheque: 'Cheque', credito: 'A crédito' };

export function Expenses() {
  const { me } = useAdminTab();
  async function annul(r: Row, reload: () => void) {
    if (!confirm(`¿Anular "${r.concept}"? Queda en el historial, pero deja de contar.`)) return;
    try { await api(`/api/admin/r/gastos/${r.id}`, { status: 'anulado' }, 'PUT'); toast.success('Gasto anulado'); reload(); } catch (err) { toast.error((err as Error).message); }
  }
  return (
    <CrudPanel config={{
      resource: 'gastos', title: 'Compras y gastos', subtitle: 'Lo que sale de la empresa. Los que tienen NCF alimentan el 606.', singular: 'gasto', newLabel: 'Nuevo gasto', icon: ShoppingCart, empty: 'Aún no hay gastos registrados.', write: 'caja',
      filter: { key: 'kind', options: opts(KIND) },
      columns: [
        { label: 'Fecha', cell: (r) => <span className="nowrap admin-num">{formatShortDate(r.date)}</span> },
        { label: 'Concepto', cell: (r) => <><b className="font-semibold">{r.concept}</b><span className="block text-xs" style={{ color: 'var(--a-muted)' }}>{[r.supplierName, r.createdBy].filter(Boolean).join(' · ')}</span></> },
        { label: 'NCF', cell: (r) => r.ncf && <span className="font-mono text-xs">{r.ncf}</span> },
        { label: 'Pago', cell: (r) => METHOD[r.method as keyof typeof METHOD] ?? r.method },
        { label: 'ITBIS', right: true, cell: (r) => (r.itbis ? formatPrice(r.itbis) : null) },
        { label: 'Total', right: true, cell: (r) => (r.status === 'anulado' ? <Pill tone="bad">Anulado</Pill> : <b>{formatPrice(r.total)}</b>) },
      ],
      actions: (r, reload) => r.status !== 'anulado' && can(me?.role, 'anular') && <button type="button" className="admin-btn" data-size="sm" data-variant="danger" onClick={() => annul(r, reload)}>Anular</button>,
      fields: [
        { key: 'concept', label: 'Concepto', required: true, wide: true, placeholder: 'Combustible, papelería, pago a proveedor…' },
        { key: 'date', label: 'Fecha', type: 'date', required: true, initial: new Date().toISOString() },
        { key: 'kind', label: 'Tipo', type: 'select', options: opts(KIND), required: true, initial: 'compra' },
        { key: 'total', label: 'Total pagado (RD$)', type: 'number', required: true },
        { key: 'itbis', label: 'ITBIS incluido', type: 'number' },
        { key: 'method', label: 'Forma de pago', type: 'select', options: opts(METHOD), required: true, initial: 'efectivo' },
        { key: 'category', label: 'Clasificación DGII', type: 'select', options: opts(CATEGORY), required: true, initial: '02' },
        { key: 'supplierName', label: 'Proveedor' }, { key: 'supplierDoc', label: 'RNC o cédula del proveedor' },
        { key: 'ncf', label: 'NCF de la factura', wide: true, placeholder: 'B0100000000', hint: 'Sin NCF no entra en el 606.' },
      ],
    }} />
  );
}

export function Sequences() {
  const { company } = useAdminTab();
  return (
    <CrudPanel config={{
      resource: 'secuencias', title: 'Secuencias NCF', subtitle: 'De aquí sale el número de cada factura.', singular: 'secuencia', newLabel: 'Nueva secuencia', icon: Hash, empty: 'No hay secuencias cargadas.', write: 'config',
      top: <Notice tone={company?.testMode ? 'warn' : 'info'}>{company?.testMode ? <><b>Modo prueba:</b> se usan solo las secuencias marcadas «de prueba». Las reales están guardadas y no se gastan.</> : <><b>Modo real:</b> cada factura gasta un comprobante autorizado por la DGII.</>} El contador debe confirmar los números antes de activar las reales.</Notice>,
      columns: [
        { label: 'Tipo', cell: (r) => <><b className="font-mono">{r.type}</b><span className="block text-xs" style={{ color: 'var(--a-muted)' }}>{r.label}</span></> },
        { label: 'Próximo', cell: (r) => <span className="font-mono text-xs">{r.type}{pad(r.next, 8)}</span> },
        { label: 'Quedan', right: true, cell: (r) => { if (r.last === null) return 'Sin límite'; const left = Math.max(0, r.last - r.next + 1); return <Pill tone={left === 0 ? 'bad' : left <= r.alertAt ? 'warn' : 'ok'}>{left}</Pill>; } },
        { label: 'Vence', cell: (r) => r.expiresAt && <span style={{ color: new Date(r.expiresAt) < new Date() ? 'var(--a-bad)' : undefined }}>{formatShortDate(r.expiresAt)}</span> },
        { label: 'Estado', cell: (r) => <span className="flex flex-wrap gap-1"><Pill tone={r.isTest ? 'warn' : 'info'}>{r.isTest ? 'De prueba' : 'Real'}</Pill><Pill tone={r.active ? 'ok' : 'mute'}>{r.active ? 'Activa' : 'Por confirmar'}</Pill></span> },
        { label: 'Nota', cell: (r) => r.notes && <span className="text-xs" style={{ color: 'var(--a-muted)' }}>{r.notes}</span> },
      ],
      fields: [
        { key: 'type', label: 'Tipo', type: 'select', required: true, initial: 'B02', createOnly: true, options: ['B01', 'B02', 'B04', 'B14', 'B15'].map((v) => ({ value: v, label: v })) },
        { key: 'label', label: 'Nombre', required: true, placeholder: 'Factura de consumo' },
        { key: 'next', label: 'Próximo número', type: 'number', required: true, initial: 1, hint: 'El que sigue al último usado.' },
        { key: 'last', label: 'Último autorizado', type: 'number', hint: 'Vacío = sin límite.' },
        { key: 'expiresAt', label: 'Vence', type: 'date' }, { key: 'alertAt', label: 'Avisar cuando queden', type: 'number', initial: 10 },
        { key: 'active', label: 'Activa', type: 'check' }, { key: 'isTest', label: 'Es de prueba', type: 'check', initial: false, createOnly: true },
        { key: 'notes', label: 'Nota', type: 'textarea' },
      ],
    }} />
  );
}

export function Rates() {
  return (
    <CrudPanel config={{
      resource: 'tasas', title: 'Tasa del dólar', subtitle: 'La más reciente se propone en facturas y recibos. Es la misma para todas las empresas.', singular: 'tasa', newLabel: 'Nueva tasa', icon: DollarSign, empty: 'No hay tasa cargada.', write: 'facturar', canDelete: true,
      columns: [
        { label: 'Fecha', cell: (r) => formatShortDate(r.date) }, { label: 'RD$ por dólar', cell: (r) => <b className="admin-num">{Number(r.value).toFixed(2)}</b> },
        { label: 'Nota', cell: (r) => r.notes && <span style={{ color: 'var(--a-muted)' }}>{r.notes}</span> },
      ],
      fields: [{ key: 'date', label: 'Fecha', type: 'date', required: true, initial: new Date().toISOString() }, { key: 'value', label: 'RD$ por dólar', type: 'number', required: true }, { key: 'notes', label: 'Nota', wide: true, placeholder: 'Banco, compra o venta…' }],
    }} />
  );
}

export function Pendings() {
  const { me } = useAdminTab();
  async function receive(r: Row, reload: () => void) {
    const answer = window.prompt(`${r.title}\n\n¿Qué respondieron?`, r.answer ?? '');
    if (answer === null) return;
    try { await api(`/api/admin/r/pendientes/${r.id}`, { status: 'recibido', answer }, 'PUT'); toast.success('Marcado como recibido'); reload(); } catch (err) { toast.error((err as Error).message); }
  }
  const tone = { alta: 'bad', media: 'warn', baja: 'mute' } as const;
  return (
    <CrudPanel config={{
      resource: 'pendientes', title: 'Datos pendientes', subtitle: 'Lo que falta para completar el sistema y quién lo tiene.', singular: 'pendiente', newLabel: 'Nuevo pendiente', icon: ListTodo, empty: 'No falta nada.', write: 'config', canDelete: true,
      filter: { key: 'status', options: [{ value: 'pendiente', label: 'Faltan' }, { value: 'recibido', label: 'Recibidos' }] },
      columns: [
        { label: 'Qué falta', cell: (r) => <div className="min-w-[220px]"><b className="font-semibold">{r.title}</b>{r.detail && <span className="block text-xs" style={{ color: 'var(--a-muted)' }}>{r.detail}</span>}{r.answer && <span className="mt-1 block text-xs" style={{ color: 'var(--a-ok)' }}>Respuesta: {r.answer}</span>}</div> },
        { label: 'Área', cell: (r) => r.area }, { label: 'Quién lo tiene', cell: (r) => r.who },
        { label: 'Prioridad', cell: (r) => <Pill tone={r.status === 'recibido' ? 'ok' : tone[r.priority as keyof typeof tone] ?? 'mute'}>{r.status === 'recibido' ? 'Recibido' : r.priority}</Pill> },
        { label: 'Para cuándo', cell: (r) => r.dueDate && <span className="nowrap">{formatShortDate(r.dueDate)}</span> },
      ],
      actions: (r, reload) => r.status !== 'recibido' && can(me?.role, 'config') && <button type="button" className="admin-btn" data-size="sm" onClick={() => receive(r, reload)}><Check className="h-3.5 w-3.5" />Ya lo tengo</button>,
      fields: [
        { key: 'title', label: 'Qué falta', required: true, wide: true }, { key: 'detail', label: 'Detalle', type: 'textarea' }, { key: 'area', label: 'Área', required: true }, { key: 'who', label: 'Quién lo tiene', initial: 'Administradora' },
        { key: 'priority', label: 'Prioridad', type: 'select', required: true, initial: 'media', options: opts({ alta: 'Alta', media: 'Media', baja: 'Baja' }) }, { key: 'dueDate', label: 'Para cuándo', type: 'date' },
        { key: 'status', label: 'Estado', type: 'select', required: true, initial: 'pendiente', options: opts({ pendiente: 'Pendiente', recibido: 'Recibido' }) }, { key: 'answer', label: 'Respuesta', type: 'textarea' },
      ],
    }} />
  );
}
