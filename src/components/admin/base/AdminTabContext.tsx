'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { SECTIONS, sectionBySlug } from '@/components/admin/nav';

export interface CompanyRef { id: string; name: string; kind: 'agencia' | 'inmuebles' | 'agua'; testMode: boolean; legalName: string | null; rnc: string | null; address: string | null; phone: string | null; email: string | null; logoUrl: string | null; itbisRate: number; serviceRate: number }
export interface AdminIdentity { id: string; name: string; role: string }

interface AdminTabContextValue {
  tab: string;
  itemId: string | null;
  setTab: (tab: string, itemId?: string | null) => void;
  me: AdminIdentity | null;
  companies: CompanyRef[];
  company: CompanyRef | null;
  setCompany: (id: string) => void;
  refresh: () => void;
}

const AdminTabContext = createContext<AdminTabContextValue | null>(null);
const LAST = 'ditaros-admin-empresa';

/** La sección abierta vive en la dirección: /admin/<empresa>/<sección>/<registro>. */
export function AdminTabProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [, , companyId = '', slug = '', item = ''] = pathname.split('/');
  const [me, setMe] = useState<AdminIdentity | null>(null);
  const [companies, setCompanies] = useState<CompanyRef[]>([]);

  const refresh = useCallback(() => {
    fetch('/api/admin/me')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { setMe(d.admin); setCompanies(d.companies); })
      .catch(() => router.replace('/admin/login'));
  }, [router]);
  useEffect(() => refresh(), [refresh]);

  const company = companies.find((c) => c.id === companyId) ?? null;

  // Sin empresa en la dirección (o una que no existe): se abre la última usada.
  useEffect(() => {
    if (!companies.length) return;
    if (company) { try { localStorage.setItem(LAST, company.id); } catch { /* sin almacenamiento */ } return; }
    let last: string | null = null;
    try { last = localStorage.getItem(LAST); } catch { /* sin almacenamiento */ }
    router.replace(`/admin/${(companies.find((c) => c.id === last) ?? companies[0]).id}`);
  }, [companies, company, router]);

  const setTab = useCallback((tab: string, itemId?: string | null) => {
    const s = SECTIONS.find((x) => x.id === tab);
    router.push(`/admin/${companyId}/${s?.slug ?? ''}${itemId ? `/${itemId}` : ''}`);
  }, [router, companyId]);
  const setCompany = useCallback((id: string) => router.push(`/admin/${id}`), [router]);

  const tab = slug ? sectionBySlug(slug)?.id ?? 'no-existe' : 'dashboard';
  const value = useMemo(
    () => ({ tab, itemId: item || null, setTab, me, companies, company, setCompany, refresh }),
    [tab, item, setTab, me, companies, company, setCompany, refresh],
  );
  return <AdminTabContext.Provider value={value}>{children}</AdminTabContext.Provider>;
}

export function useAdminTab() {
  const ctx = useContext(AdminTabContext);
  if (!ctx) throw new Error('useAdminTab must be used within AdminTabProvider');
  return ctx;
}
