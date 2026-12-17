'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, Menu, Search, Plus, FlaskConical } from 'lucide-react';
import { AdminTabProvider, useAdminTab } from '@/components/admin/base/AdminTabContext';
import { AdminThemeProvider, useAdminTheme } from '@/components/admin/base/AdminThemeContext';
import CommandPalette, { type PaletteItem } from '@/components/admin/base/CommandPalette';
import CompanySwitcher from '@/components/admin/base/CompanySwitcher';
import { initials } from '@/components/admin/base/ui';
import { SECTIONS } from '@/components/admin/nav';
import { can, ROLE_LABEL } from '@/lib/adminRoleConstants';
import '../admin.css';

/** Secciones que esta persona puede abrir en la empresa actual. */
function useSections() {
  const { me, company } = useAdminTab();
  return useMemo(
    () => (company && me ? SECTIONS.filter((s) => (!s.kinds || s.kinds.includes(company.kind)) && (!s.any || s.any.some((p) => can(me.role, p)))) : []),
    [me, company],
  );
}

// El botón principal de cada negocio.
const MAIN_ACTION = {
  agencia: { label: 'Nueva cotización', tab: 'quotes', perm: 'ventas' },
  inmuebles: { label: 'Nuevo contrato', tab: 'contracts', perm: 'ventas' },
  agua: { label: 'Nueva venta', tab: 'pos', perm: 'facturar' },
} as const;

function Sidebar({ open, onLogout, onNavigate }: { open: boolean; onLogout: () => void; onNavigate: () => void }) {
  const { tab, setTab, me } = useAdminTab();
  const sections = useSections();
  const groups = Array.from(new Set(sections.map((s) => s.group)));

  return (
    <aside
      aria-label="Menú principal"
      className={`admin-sidebar print:hidden fixed inset-y-0 left-0 z-40 flex w-[250px] flex-col gap-5 overflow-y-auto px-3 py-[18px] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:w-[232px] lg:translate-x-0 ${
        open ? 'translate-x-0 shadow-[0_0_0_100vmax_rgba(0,0,0,.4)] lg:shadow-none' : '-translate-x-full'
      }`}
      style={{ background: 'var(--a-navy)', color: 'var(--a-navy-fg)' }}
    >
      <CompanySwitcher />

      <nav className="flex flex-col gap-4">
        {groups.map((group) => (
          <div key={group} className="flex flex-col gap-0.5">
            <span className="px-2.5 pb-1 text-[10.5px] uppercase tracking-[0.09em]" style={{ color: 'var(--a-navy-muted)' }}>{group}</span>
            {sections.filter((s) => s.group === group).map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => { setTab(id); onNavigate(); }}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-white/[.06] ${
                    active ? 'bg-white/[.11] font-semibold opacity-100' : 'opacity-[.82] hover:opacity-100'
                  }`}
                >
                  <Icon className="h-[17px] w-[17px] shrink-0" />
                  {label}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="mt-auto flex items-center gap-2.5 border-t border-white/[.08] px-2 pt-3">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#3f66a9] text-xs font-bold text-white">{me ? initials(me.name) : '·'}</div>
        <div className="min-w-0 flex-1">
          <b className="block truncate text-[13px]">{me?.name ?? ' '}</b>
          <small className="block text-[11px]" style={{ color: 'var(--a-navy-muted)' }}>{me ? ROLE_LABEL[me.role] ?? 'Rol no válido' : ''}</small>
        </div>
        <button type="button" onClick={onLogout} aria-label="Cerrar sesión" title="Cerrar sesión" className="rounded-lg p-1.5 opacity-80 transition-colors hover:bg-white/[.08] hover:opacity-100">
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}

function Topbar({ onMenu, onSearch }: { onMenu: () => void; onSearch: () => void }) {
  const { setTab, company, me } = useAdminTab();
  const main = company && MAIN_ACTION[company.kind];
  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 print:hidden px-4 py-2.5 sm:px-7 sm:py-3.5" style={{ background: 'var(--a-surface)', borderBottom: '1px solid var(--a-line)' }}>
      <button type="button" onClick={onMenu} aria-label="Abrir menú" className="rounded-lg p-1.5 lg:hidden" style={{ border: '1px solid var(--a-line)' }}>
        <Menu className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={onSearch}
        className="flex max-w-[460px] flex-1 items-center gap-2 rounded-[9px] px-3 py-[7px] text-left text-sm"
        style={{ background: 'var(--a-surface-2)', border: '1px solid var(--a-line)', color: 'var(--a-faint)' }}
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="truncate">Buscar sección o acción…</span>
        <kbd className="ml-auto hidden rounded-[5px] px-1.5 font-mono text-[11px] sm:inline" style={{ border: '1px solid var(--a-line)', background: 'var(--a-surface)' }}>Ctrl K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-2">
        {company?.testMode && (
          <span className="hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold md:inline-flex" style={{ background: 'var(--a-warn-soft)', color: 'var(--a-warn)' }} title="Los comprobantes que se emitan ahora no tienen valor fiscal. Se cambia en Configuración.">
            <FlaskConical className="h-3.5 w-3.5" />Modo prueba
          </span>
        )}
        {main && can(me?.role, main.perm) && (
          <button type="button" className="admin-btn" data-variant="primary" aria-label={main.label} onClick={() => setTab(main.tab, main.tab === 'pos' ? null : 'nueva')}>
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">{main.label}</span>
          </button>
        )}
      </div>
    </header>
  );
}

function AdminChrome({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { tab, setTab, companies, company, setCompany } = useAdminTab();
  const { theme } = useAdminTheme();
  const sections = useSections();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Al cambiar de sección en el celular, se cierra el menú lateral.
  useEffect(() => setMenuOpen(false), [tab]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(true);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function handleLogout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.push('/admin/login');
    router.refresh();
  }

  const paletteItems = useMemo<PaletteItem[]>(() => [
    ...sections.map((s) => ({ id: `go-${s.id}`, label: s.label, section: 'Ir a', hint: s.group, run: () => setTab(s.id) })),
    { id: 'new-invoice', label: 'Nueva factura', section: 'Acciones', run: () => setTab('invoices', 'nueva') },
    { id: 'new-receipt', label: 'Nuevo recibo de pago', section: 'Acciones', run: () => setTab('receipts', 'nuevo') },
    { id: 'appearance', label: 'Cambiar a modo claro u oscuro', section: 'Acciones', hint: 'Configuración', run: () => setTab('settings') },
    ...companies.filter((c) => c.id !== company?.id).map((c) => ({ id: `co-${c.id}`, label: `Cambiar a ${c.name}`, section: 'Empresa', run: () => setCompany(c.id) })),
  ], [sections, setTab, companies, company, setCompany]);

  return (
    <div className="admin-shell min-h-screen lg:flex" data-admin-theme={theme}>
      <Sidebar open={menuOpen} onLogout={handleLogout} onNavigate={() => setMenuOpen(false)} />
      {menuOpen && <button type="button" aria-label="Cerrar menú" className="fixed inset-0 z-30 cursor-default lg:hidden" onClick={() => setMenuOpen(false)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setMenuOpen(true)} onSearch={() => setPaletteOpen(true)} />
        {children}
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} items={paletteItems} />
    </div>
  );
}

export default function AdminProtectedLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminThemeProvider>
      <AdminTabProvider>
        <AdminChrome>{children}</AdminChrome>
      </AdminTabProvider>
    </AdminThemeProvider>
  );
}
