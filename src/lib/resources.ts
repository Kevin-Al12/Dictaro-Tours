import type { Permission } from './adminRoleConstants';

/**
 * Catálogo de secciones que funcionan como lista + formulario.
 * Una sola ruta (/api/admin/r/[resource]) las atiende todas, y solo acepta los campos declarados aquí.
 */
export type FieldType = 'str' | 'num' | 'int' | 'date' | 'datetime' | 'bool' | 'pct';

export interface Resource {
  model: string;
  read?: Permission[]; // sin esto, cualquier usuario activo con acceso a la empresa
  write: Permission[];
  companyScoped?: boolean; // por defecto true
  search: string[];
  orderBy: Record<string, unknown> | Record<string, unknown>[];
  include?: Record<string, unknown>;
  fields: Record<string, { type: FieldType; required?: string }>;
  filters?: string[];
  audit?: string; // nombre en la bitácora; sin esto no se registra
  label?: string; // campo que identifica el registro en la bitácora
  noDelete?: boolean;
}

const str = { type: 'str' } as const;
const num = { type: 'num' } as const;
const int = { type: 'int' } as const;
const date = { type: 'date' } as const;
const bool = { type: 'bool' } as const;
const req = (required: string, type: FieldType = 'str') => ({ type, required });
const client = { client: { select: { id: true, name: true, phone: true, document: true } } };

export const RESOURCES: Record<string, Resource> = {
  secuencias: {
    model: 'ncfSequence', read: ['facturar', 'impuestos', 'config'], write: ['config'], search: ['type', 'label'], orderBy: [{ isTest: 'asc' }, { type: 'asc' }],
    fields: { type: req('el tipo'), label: req('el nombre'), next: int, last: int, expiresAt: date, alertAt: int, active: bool, isTest: bool, notes: str },
    audit: 'secuencia NCF', label: 'type', noDelete: true,
  },
  tasas: {
    model: 'exchangeRate', write: ['facturar', 'config'], companyScoped: false, search: ['notes'], orderBy: { date: 'desc' },
    fields: { date, value: req('la tasa', 'num'), notes: str }, audit: 'tasa del dólar', label: 'value',
  },
  gastos: {
    model: 'expense', read: ['caja', 'reportes', 'impuestos'], write: ['caja'], search: ['concept', 'supplierName', 'ncf'], orderBy: { date: 'desc' }, filters: ['kind', 'status'],
    fields: { date, kind: req('el tipo'), category: str, concept: req('el concepto'), supplierName: str, supplierDoc: str, ncf: str, itbis: num, total: req('el total', 'num'), method: str, status: str },
    audit: 'gasto', label: 'concept', noDelete: true,
  },
  pendientes: {
    model: 'pendingItem', write: ['config'], search: ['title', 'area', 'who'], orderBy: [{ status: 'asc' }, { dueDate: 'asc' }], filters: ['status'],
    fields: { area: req('el área'), title: req('qué falta'), detail: str, who: str, priority: str, dueDate: date, status: str, answer: str },
    audit: 'pendiente', label: 'title',
  },
  proyectos: {
    model: 'project', write: ['catalogo'], search: ['name', 'code', 'legalEntity'], orderBy: { name: 'asc' }, include: { lots: { select: { status: true } } },
    fields: { code: req('el código'), name: req('el nombre'), legalEntity: str, location: str, notes: str, active: bool }, audit: 'proyecto', label: 'name',
  },
  solares: {
    model: 'lot', write: ['catalogo'], search: ['code', 'block', 'parcel', 'cadastre'], orderBy: [{ projectId: 'asc' }, { code: 'asc' }], filters: ['status', 'projectId'],
    include: { project: { select: { name: true } } },
    fields: { projectId: req('el proyecto'), code: req('el número de solar'), block: str, cadastre: str, parcel: str, area: num, price: num, status: str, north: str, south: str, east: str, west: str, notes: str },
    audit: 'solar', label: 'code',
  },
  prospectos: {
    model: 'prospect', write: ['ventas'], search: ['name', 'phone', 'interest'], orderBy: { updatedAt: 'desc' }, filters: ['stage'],
    fields: { name: req('el nombre'), phone: str, email: str, interest: str, stage: str, seller: str, nextDate: date, notes: str },
  },
  planes: {
    model: 'insurancePlan', write: ['catalogo'], search: ['name', 'insurer'], orderBy: { name: 'asc' },
    fields: { name: req('el nombre'), insurer: str, coverage: str, price: num, cost: num, active: bool }, audit: 'plan de seguro', label: 'name',
  },
  polizas: {
    model: 'policy', write: ['ventas'], search: ['policyNo', 'travelers', 'destination', 'client.name'], orderBy: { endDate: 'desc' }, filters: ['status'], include: { ...client, plan: { select: { name: true, insurer: true } } },
    fields: { clientId: req('el cliente'), planId: str, policyNo: str, startDate: req('la fecha desde', 'date'), endDate: req('la fecha hasta', 'date'), destination: str, travelers: str, premium: num, cost: num, status: str, notes: str },
    audit: 'póliza', label: 'policyNo',
  },
  asesorias: {
    model: 'advisory', write: ['ventas'], search: ['service', 'applicationNo', 'passport', 'client.name'], orderBy: { appointmentAt: 'desc' }, filters: ['status'], include: client,
    fields: { clientId: req('el cliente'), service: req('el servicio'), appointmentAt: req('la fecha de la cita', 'datetime'), passport: str, applicationNo: str, travelDate: date, vacDate: date, consulateDate: date, status: str, amount: num, notes: str },
    audit: 'asesoría', label: 'service',
  },
  formularios: {
    model: 'visaForm', write: ['ventas'], search: ['name', 'phone', 'email'], orderBy: { createdAt: 'desc' }, filters: ['status', 'type'],
    fields: { type: req('el formulario'), name: req('el nombre'), phone: str, email: str, status: str, notes: str }, audit: 'formulario de visa', label: 'name',
  },
  // Solo para elegir el formulario al enviarlo; las preguntas se editan en /api/admin/form-templates.
  plantillas: {
    model: 'formTemplate', read: ['ventas', 'config'], write: ['config'], noDelete: true, search: ['name', 'code'], orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
    fields: {},
  },
  rutas: {
    model: 'waterRoute', write: ['catalogo'], search: ['name', 'driver'], orderBy: { name: 'asc' }, include: { customers: { select: { id: true } } },
    fields: { name: req('el nombre'), day: str, driver: str, notes: str }, audit: 'ruta', label: 'name',
  },
  'clientes-agua': {
    model: 'waterCustomer', write: ['clientes', 'catalogo'], search: ['client.name', 'address'], orderBy: { createdAt: 'desc' }, filters: ['routeId'], include: { ...client, route: { select: { name: true } } },
    fields: { clientId: req('el cliente'), routeId: str, address: str, frequency: str, notes: str },
  },
};
