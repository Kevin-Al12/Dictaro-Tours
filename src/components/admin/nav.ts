import {
  Home, CalendarCheck, Plane, FileText, Receipt, Landmark, Users, Package, Settings, KanbanSquare, CalendarDays, Ticket, BarChart3, Building2,
  ShieldCheck, Stamp, ClipboardList, MapPinned, Grid3X3, FileSignature, UserSearch, PieChart, ShoppingCart, Boxes, Truck, Wallet, HandCoins,
  MessageCircle, Percent, Hash, DollarSign, ListTodo, Upload, Umbrella, ListChecks, type LucideIcon,
} from 'lucide-react';
import type { Permission } from '@/lib/adminRoleConstants';

export type Kind = 'agencia' | 'inmuebles' | 'agua';

export interface Section {
  id: string; // nombre interno que usan las pantallas
  slug: string; // lo que se ve en la dirección
  label: string;
  icon: LucideIcon;
  group: string;
  kinds?: Kind[]; // sin esto, sale en todas las empresas
  any?: Permission[]; // basta con tener uno
}

const A: Kind[] = ['agencia'], R: Kind[] = ['inmuebles'], W: Kind[] = ['agua'];

// El menú completo. Cada empresa ve lo suyo más el núcleo común.
export const SECTIONS: Section[] = [
  { id: 'dashboard', slug: '', label: 'Inicio', icon: Home, group: 'Día a día' },
  { id: 'pos', slug: 'venta', label: 'Venta rápida', icon: ShoppingCart, group: 'Día a día', kinds: W, any: ['facturar'] },
  { id: 'sales', slug: 'ventas', label: 'Ventas', icon: KanbanSquare, group: 'Día a día', kinds: A },
  { id: 'calendar', slug: 'calendario', label: 'Calendario', icon: CalendarDays, group: 'Día a día' },
  { id: 'bookings', slug: 'reservas', label: 'Reservas', icon: CalendarCheck, group: 'Día a día', kinds: A },
  { id: 'packages', slug: 'destinos', label: 'Destinos y paquetes', icon: Plane, group: 'Día a día', kinds: A },
  { id: 'prospects', slug: 'prospectos', label: 'Prospectos', icon: UserSearch, group: 'Día a día', kinds: R },
  { id: 'messages', slug: 'avisos', label: 'Avisos a clientes', icon: MessageCircle, group: 'Día a día', any: ['cobrar', 'ventas'] },

  { id: 'policies', slug: 'seguros', label: 'Seguros de viaje', icon: ShieldCheck, group: 'Seguros y visas', kinds: A },
  { id: 'plans', slug: 'planes', label: 'Planes de seguro', icon: Umbrella, group: 'Seguros y visas', kinds: A },
  { id: 'advisories', slug: 'asesorias', label: 'Asesorías y citas', icon: ClipboardList, group: 'Seguros y visas', kinds: A },
  { id: 'visaforms', slug: 'formularios', label: 'Formularios de visa', icon: Stamp, group: 'Seguros y visas', kinds: A },
  { id: 'formtemplates', slug: 'administrar-formularios', label: 'Administrar formularios', icon: ListChecks, group: 'Seguros y visas', kinds: A },

  { id: 'contracts', slug: 'contratos', label: 'Contratos y cuotas', icon: FileSignature, group: 'Solares', kinds: R },
  { id: 'lots', slug: 'solares', label: 'Solares', icon: Grid3X3, group: 'Solares', kinds: R },
  { id: 'projects', slug: 'proyectos', label: 'Proyectos', icon: MapPinned, group: 'Solares', kinds: R },
  { id: 'shareholders', slug: 'accionistas', label: 'Informe de accionistas', icon: PieChart, group: 'Solares', kinds: R, any: ['reportes'] },

  { id: 'stock', slug: 'inventario', label: 'Inventario y botellones', icon: Boxes, group: 'Reparto', kinds: W },
  { id: 'routes', slug: 'rutas', label: 'Rutas', icon: Truck, group: 'Reparto', kinds: W },
  { id: 'watercustomers', slug: 'clientes-ruta', label: 'Clientes por ruta', icon: Users, group: 'Reparto', kinds: W },

  { id: 'quotes', slug: 'cotizaciones', label: 'Cotizaciones', icon: FileText, group: 'Dinero', kinds: A },
  { id: 'invoices', slug: 'facturas', label: 'Facturas', icon: Receipt, group: 'Dinero' },
  { id: 'receipts', slug: 'recibos', label: 'Recibos de pago', icon: HandCoins, group: 'Dinero', any: ['cobrar', 'reportes'] },
  { id: 'receivables', slug: 'cobros', label: 'Cobros', icon: Landmark, group: 'Dinero', any: ['cobrar', 'reportes'] },
  { id: 'cash', slug: 'caja', label: 'Caja del día', icon: Wallet, group: 'Dinero', any: ['caja', 'reportes'] },
  { id: 'expenses', slug: 'gastos', label: 'Compras y gastos', icon: ShoppingCart, group: 'Dinero', any: ['caja', 'reportes', 'impuestos'] },
  { id: 'vouchers', slug: 'vouchers', label: 'Vouchers', icon: Ticket, group: 'Dinero', kinds: A },

  { id: 'clients', slug: 'clientes', label: 'Clientes', icon: Users, group: 'Catálogo' },
  { id: 'products', slug: 'productos', label: 'Productos y servicios', icon: Package, group: 'Catálogo' },

  { id: 'reports', slug: 'reportes', label: 'Reportes', icon: BarChart3, group: 'Control', any: ['reportes'] },
  { id: 'commissions', slug: 'comisiones', label: 'Comisiones', icon: Percent, group: 'Control', kinds: A, any: ['reportes'] },
  { id: 'dgii', slug: 'impuestos', label: 'Impuestos DGII', icon: Building2, group: 'Control', any: ['impuestos'] },
  { id: 'sequences', slug: 'secuencias', label: 'Secuencias NCF', icon: Hash, group: 'Control', any: ['config', 'impuestos', 'facturar'] },
  { id: 'rates', slug: 'tasa', label: 'Tasa del dólar', icon: DollarSign, group: 'Control' },
  { id: 'pendings', slug: 'pendientes', label: 'Datos pendientes', icon: ListTodo, group: 'Control' },
  { id: 'import', slug: 'importar', label: 'Importar datos', icon: Upload, group: 'Control', any: ['config'] },
  { id: 'settings', slug: 'configuracion', label: 'Configuración', icon: Settings, group: 'Control' },
];

export const sectionBySlug = (slug: string) => SECTIONS.find((s) => s.slug === slug);
export const KIND_LABEL: Record<Kind, string> = { agencia: 'Agencia de viajes', inmuebles: 'Bienes raíces', agua: 'Agua purificada' };
