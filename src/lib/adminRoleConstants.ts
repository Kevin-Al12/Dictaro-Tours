// Constantes puras (sin dependencias de servidor), seguras de importar tanto en
// componentes cliente (para mostrar/ocultar UI) como en rutas API (para autorizar).
export type AdminRole = 'owner' | 'admin' | 'vendedor' | 'caja' | 'contador';

export const FULL_ACCESS_ROLES: AdminRole[] = ['owner', 'admin'];

export function hasFullAccess(role: string | undefined | null): boolean {
  return FULL_ACCESS_ROLES.includes(role as AdminRole);
}

export type Permission =
  | 'ventas' // cotizar, reservar, prospectos, seguros, asesorías
  | 'clientes'
  | 'facturar'
  | 'cobrar' // recibos y cuentas por cobrar
  | 'caja' // cuadre, gastos y egresos
  | 'catalogo' // productos, destinos, proyectos, solares, precios
  | 'reportes'
  | 'impuestos'
  | 'anular' // anular facturas, recibos y contratos; borrar registros
  | 'config';

const ROLE_PERMISSIONS: Record<AdminRole, Permission[] | '*'> = {
  owner: '*',
  admin: '*',
  vendedor: ['ventas', 'clientes'],
  caja: ['clientes', 'facturar', 'cobrar', 'caja'],
  contador: ['reportes', 'impuestos'],
};

export function can(role: string | undefined | null, permission: Permission): boolean {
  const perms = ROLE_PERMISSIONS[role as AdminRole];
  if (!perms) return false;
  return perms === '*' || perms.includes(permission);
}

export const ROLE_LABEL: Record<string, string> = {
  owner: 'Administradora',
  admin: 'Administración',
  vendedor: 'Ventas',
  caja: 'Caja',
  contador: 'Contabilidad',
};

export const ROLE_CAN: Record<string, string> = {
  owner: 'Todo',
  admin: 'Todo',
  vendedor: 'Cotizar, reservar y ver clientes',
  caja: 'Facturar, cobrar, gastos y cuadre de caja',
  contador: 'Reportes e impuestos (solo ver)',
};
