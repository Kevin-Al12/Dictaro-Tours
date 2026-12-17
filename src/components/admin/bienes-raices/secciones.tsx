'use client';

import { Grid3X3, MapPinned, UserSearch } from 'lucide-react';
import CrudPanel from '@/components/admin/base/CrudPanel';
import { Notice, Pill, Who, type Tone } from '@/components/admin/base/ui';
import { formatPrice, formatShortDate } from '@/lib/utils';
import { LOT_STATUS } from './estados';

const opts = (o: Record<string, { label: string }>) => Object.entries(o).map(([value, s]) => ({ value, label: s.label }));

export function Projects() {
  return (
    <CrudPanel config={{
      resource: 'proyectos', title: 'Proyectos', subtitle: 'Las lotificaciones y la compañía dueña de cada una.', singular: 'proyecto', newLabel: 'Nuevo proyecto', icon: MapPinned, empty: 'Aún no hay proyectos.', write: 'catalogo', canDelete: true,
      columns: [
        { label: 'Código', cell: (r) => <span className="font-mono text-xs">{r.code}</span> }, { label: 'Proyecto', cell: (r) => <><b className="font-semibold">{r.name}</b>{r.location && <span className="block text-xs" style={{ color: 'var(--a-muted)' }}>{r.location}</span>}</> },
        { label: 'Compañía dueña', cell: (r) => r.legalEntity || <Pill tone="warn">Pendiente</Pill> },
        { label: 'Solares', right: true, cell: (r) => r.lots.length || null }, { label: 'Vendidos', right: true, cell: (r) => r.lots.filter((l: { status: string }) => l.status === 'vendido').length || null },
        { label: 'Disponibles', right: true, cell: (r) => r.lots.filter((l: { status: string }) => l.status === 'disponible').length || null },
      ],
      fields: [{ key: 'code', label: 'Código', required: true }, { key: 'name', label: 'Nombre', required: true }, { key: 'legalEntity', label: 'Compañía dueña (SRL)' }, { key: 'location', label: 'Ubicación' }, { key: 'notes', label: 'Notas', type: 'textarea' }, { key: 'active', label: 'Activo', type: 'check' }],
    }} />
  );
}

export function Lots() {
  return (
    <CrudPanel config={{
      resource: 'solares', title: 'Solares', subtitle: 'Precio, medidas y disponibilidad de cada uno.', singular: 'solar', newLabel: 'Nuevo solar', icon: Grid3X3, empty: 'Aún no hay solares.', write: 'catalogo', canDelete: true,
      filter: { key: 'status', options: opts(LOT_STATUS) },
      top: <Notice>Los solares «por confirmar» vienen del sistema viejo. No se pueden vender hasta poner el precio y marcarlos como disponibles.</Notice>,
      columns: [
        { label: 'Solar', cell: (r) => <b className="nowrap">{r.code}</b> }, { label: 'Proyecto', cell: (r) => r.project.name }, { label: 'Parcela / D.C.', cell: (r) => (r.parcel || r.cadastre) && <span className="text-xs">{r.parcel ?? '—'} / {r.cadastre ?? '—'}</span> },
        { label: 'Área', right: true, cell: (r) => r.area && `${r.area} m²` }, { label: 'Precio', right: true, cell: (r) => (r.price ? <b>{formatPrice(r.price)}</b> : <Pill tone="warn">Pendiente</Pill>) },
        { label: 'Estado', cell: (r) => <Pill tone={LOT_STATUS[r.status]?.tone ?? 'mute'}>{LOT_STATUS[r.status]?.label ?? r.status}</Pill> },
      ],
      fields: [
        { key: 'projectId', label: 'Proyecto', required: true, wide: true, from: { resource: 'proyectos', label: (p) => p.name } }, { key: 'code', label: 'Solar', required: true, placeholder: '14 F' }, { key: 'block', label: 'Manzana' },
        { key: 'area', label: 'Área (m²)', type: 'number' }, { key: 'price', label: 'Precio (RD$)', type: 'number' }, { key: 'parcel', label: 'Parcela' }, { key: 'cadastre', label: 'Distrito catastral' },
        { key: 'north', label: 'Al norte' }, { key: 'south', label: 'Al sur' }, { key: 'east', label: 'Al este' }, { key: 'west', label: 'Al oeste' },
        { key: 'status', label: 'Estado', type: 'select', required: true, initial: 'disponible', options: opts(LOT_STATUS) }, { key: 'notes', label: 'Notas', type: 'textarea' },
      ],
    }} />
  );
}

const STAGE: Record<string, { label: string; tone: Tone }> = { interesado: { label: 'Interesado', tone: 'mute' }, visita: { label: 'Visita', tone: 'info' }, reserva: { label: 'Reserva', tone: 'warn' }, contrato: { label: 'Firmó contrato', tone: 'ok' }, perdido: { label: 'Perdido', tone: 'bad' } };

export function Prospects() {
  return (
    <CrudPanel config={{
      resource: 'prospectos', title: 'Prospectos', subtitle: 'Personas interesadas en comprar y en qué paso van.', singular: 'prospecto', newLabel: 'Nuevo prospecto', icon: UserSearch, empty: 'Aún no hay prospectos.', write: 'ventas', canDelete: true,
      filter: { key: 'stage', options: opts(STAGE) },
      columns: [
        { label: 'Persona', cell: (r) => <Who name={r.name} detail={r.phone} /> }, { label: 'Le interesa', cell: (r) => r.interest }, { label: 'Etapa', cell: (r) => <Pill tone={STAGE[r.stage]?.tone ?? 'mute'}>{STAGE[r.stage]?.label ?? r.stage}</Pill> },
        { label: 'Vendedor', cell: (r) => r.seller }, { label: 'Próximo contacto', cell: (r) => r.nextDate && <span style={{ color: new Date(r.nextDate) < new Date() && !['contrato', 'perdido'].includes(r.stage) ? 'var(--a-bad)' : undefined }}>{formatShortDate(r.nextDate)}</span> },
      ],
      fields: [
        { key: 'name', label: 'Nombre', required: true }, { key: 'phone', label: 'Teléfono' }, { key: 'email', label: 'Correo' }, { key: 'interest', label: 'Proyecto o solar que le interesa' },
        { key: 'stage', label: 'Etapa', type: 'select', required: true, initial: 'interesado', options: opts(STAGE) }, { key: 'seller', label: 'Vendedor' }, { key: 'nextDate', label: 'Próximo contacto', type: 'date' }, { key: 'notes', label: 'Notas', type: 'textarea' },
      ],
    }} />
  );
}
