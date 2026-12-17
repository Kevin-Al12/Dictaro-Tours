'use client';

import { MessageCircle, Truck, Users } from 'lucide-react';
import CrudPanel from '@/components/admin/base/CrudPanel';
import { Pill, Who } from '@/components/admin/base/ui';
import { waLink } from '@/lib/codes';

const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map((d) => ({ value: d, label: d }));

export function Routes() {
  return (
    <CrudPanel config={{
      resource: 'rutas', title: 'Rutas de reparto', subtitle: 'Qué día sale cada ruta y quién la hace.', singular: 'ruta', newLabel: 'Nueva ruta', icon: Truck, empty: 'Aún no hay rutas. Falta que la administradora diga cómo se reparte.', write: 'catalogo', canDelete: true,
      columns: [{ label: 'Ruta', cell: (r) => <b className="font-semibold">{r.name}</b> }, { label: 'Día', cell: (r) => r.day }, { label: 'Chofer', cell: (r) => r.driver }, { label: 'Clientes', right: true, cell: (r) => r.customers.length || null }, { label: 'Notas', cell: (r) => r.notes }],
      fields: [{ key: 'name', label: 'Nombre', required: true }, { key: 'day', label: 'Día', type: 'select', options: DAYS }, { key: 'driver', label: 'Chofer' }, { key: 'notes', label: 'Notas', type: 'textarea' }],
    }} />
  );
}

export function RouteCustomers() {
  return (
    <CrudPanel config={{
      resource: 'clientes-agua', title: 'Clientes por ruta', subtitle: 'A quién se le lleva agua, dónde y cada cuánto.', singular: 'cliente', newLabel: 'Agregar cliente', icon: Users, empty: 'Aún no hay clientes en rutas.', write: 'clientes', canDelete: true,
      columns: [{ label: 'Cliente', cell: (r) => <Who name={r.client.name} detail={r.client.phone} /> }, { label: 'Ruta', cell: (r) => r.route?.name ?? <Pill tone="warn">Sin ruta</Pill> }, { label: 'Dirección', cell: (r) => r.address }, { label: 'Frecuencia', cell: (r) => r.frequency }, { label: 'Notas', cell: (r) => r.notes }],
      actions: (r) => { const wa = waLink(r.client.phone); return wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="admin-icon-btn" aria-label="WhatsApp" title="WhatsApp"><MessageCircle className="h-4 w-4" /></a>; },
      fields: [{ key: 'clientId', label: 'Cliente', type: 'client' }, { key: 'routeId', label: 'Ruta', from: { resource: 'rutas', label: (r) => r.name } }, { key: 'frequency', label: 'Frecuencia', placeholder: 'Semanal, quincenal…' }, { key: 'address', label: 'Dirección de entrega', type: 'textarea' }, { key: 'notes', label: 'Notas', type: 'textarea' }],
    }} />
  );
}
