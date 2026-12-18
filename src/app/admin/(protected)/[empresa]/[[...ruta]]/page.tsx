'use client';

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import { useAdminTab, type CompanyRef } from '@/components/admin/base/AdminTabContext';
import { sectionBySlug, SECTIONS } from '@/components/admin/nav';
import { can } from '@/lib/adminRoleConstants';

const Loading = () => <p className="py-16 text-center text-sm" style={{ color: 'var(--a-faint)' }}>Cargando…</p>;
// Cada pantalla se descarga solo cuando se abre.
const load = (fn: () => Promise<{ default: ComponentType }>) => dynamic(fn, { loading: Loading, ssr: false });

const CORE: Record<string, ComponentType> = {
  calendar: load(() => import('@/components/admin/nucleo/CalendarPanel')),
  messages: load(() => import('@/components/admin/nucleo/MessagesPanel')),
  invoices: load(() => import('@/components/admin/nucleo/InvoicesPanel')),
  receipts: load(() => import('@/components/admin/nucleo/ReceiptsPanel')),
  receivables: load(() => import('@/components/admin/nucleo/ReceivablesPanel')),
  cash: load(() => import('@/components/admin/nucleo/CashPanel')),
  expenses: load(() => import('@/components/admin/nucleo/secciones').then((m) => ({ default: m.Expenses }))),
  clients: load(() => import('@/components/admin/nucleo/ClientsPanel')),
  products: load(() => import('@/components/admin/nucleo/ProductsPanel')),
  reports: load(() => import('@/components/admin/nucleo/ReportsPanel')),
  dgii: load(() => import('@/components/admin/nucleo/DgiiPanel')),
  sequences: load(() => import('@/components/admin/nucleo/secciones').then((m) => ({ default: m.Sequences }))),
  rates: load(() => import('@/components/admin/nucleo/secciones').then((m) => ({ default: m.Rates }))),
  pendings: load(() => import('@/components/admin/nucleo/secciones').then((m) => ({ default: m.Pendings }))),
  import: load(() => import('@/components/admin/nucleo/ImportPanel')),
  settings: load(() => import('@/components/admin/nucleo/SettingsPanel')),
};

const AGENCIA: Record<string, ComponentType> = {
  dashboard: load(() => import('@/components/admin/agencia/Dashboard')),
  sales: load(() => import('@/components/admin/agencia/SalesBoardPanel')),
  bookings: load(() => import('@/components/admin/agencia/BookingsPanel')),
  packages: load(() => import('@/components/admin/agencia/DestinationsPanel')),
  quotes: load(() => import('@/components/admin/agencia/QuotesPanel')),
  vouchers: load(() => import('@/components/admin/agencia/VouchersPanel')),
  commissions: load(() => import('@/components/admin/agencia/CommissionsPanel')),
  policies: load(() => import('@/components/admin/agencia/secciones').then((m) => ({ default: m.Policies }))),
  plans: load(() => import('@/components/admin/agencia/secciones').then((m) => ({ default: m.Plans }))),
  advisories: load(() => import('@/components/admin/agencia/secciones').then((m) => ({ default: m.Advisories }))),
  visaforms: load(() => import('@/components/admin/agencia/secciones').then((m) => ({ default: m.VisaForms }))),
  formtemplates: load(() => import('@/components/admin/agencia/FormTemplatesPanel')),
};

const INMUEBLES: Record<string, ComponentType> = {
  dashboard: load(() => import('@/components/admin/bienes-raices/RealEstateHome')),
  contracts: load(() => import('@/components/admin/bienes-raices/ContractsPanel')),
  shareholders: load(() => import('@/components/admin/bienes-raices/ShareholdersPanel')),
  projects: load(() => import('@/components/admin/bienes-raices/secciones').then((m) => ({ default: m.Projects }))),
  lots: load(() => import('@/components/admin/bienes-raices/secciones').then((m) => ({ default: m.Lots }))),
  prospects: load(() => import('@/components/admin/bienes-raices/secciones').then((m) => ({ default: m.Prospects }))),
};

const AGUA: Record<string, ComponentType> = {
  dashboard: load(() => import('@/components/admin/agua/WaterHome')),
  pos: load(() => import('@/components/admin/agua/WaterSalePanel')),
  stock: load(() => import('@/components/admin/agua/StockPanel')),
  routes: load(() => import('@/components/admin/agua/secciones').then((m) => ({ default: m.Routes }))),
  watercustomers: load(() => import('@/components/admin/agua/secciones').then((m) => ({ default: m.RouteCustomers }))),
};

const SCREENS: Record<CompanyRef['kind'], Record<string, ComponentType>> = { agencia: { ...CORE, ...AGENCIA }, inmuebles: { ...CORE, ...INMUEBLES }, agua: { ...CORE, ...AGUA } };

export default function SectionPage({ params }: { params: { empresa: string; ruta?: string[] } }) {
  const { company, me } = useAdminTab();
  if (!company || !me) return <Loading />;
  const id = params.ruta?.[0] ? sectionBySlug(params.ruta[0])?.id : 'dashboard';
  const section = SECTIONS.find((s) => s.id === id);
  const allowed = !section?.any || section.any.some((p) => can(me.role, p));
  const Screen = id ? SCREENS[company.kind][id] : undefined;
  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 pb-12 pt-5 sm:px-7 sm:pt-6 print:p-0">
      {!Screen ? <p className="py-16 text-center" style={{ color: 'var(--a-muted)' }}>Esta sección no existe en {company.name}.</p>
        : !allowed ? <p className="py-16 text-center" style={{ color: 'var(--a-muted)' }}>Tu rol no tiene acceso a esta sección.</p>
        : <Screen key={`${company.id}-${id}`} />}
    </main>
  );
}
