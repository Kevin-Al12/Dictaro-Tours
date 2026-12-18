'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { KIND_LABEL } from '@/components/admin/nav';
import { useAdminTab, type CompanyRef } from './AdminTabContext';

const MARK: Record<CompanyRef['kind'], { text: string; color: string }> = {
  agencia: { text: "D'", color: '#c41e2c' },
  inmuebles: { text: 'BR', color: '#17804a' },
  agua: { text: 'AC', color: '#2a7d8c' },
};

function Mark({ kind, logo }: { kind: CompanyRef['kind']; logo?: string | null }) {
  if (logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={logo} alt="" aria-hidden="true" className="h-[34px] w-[34px] shrink-0 rounded-[9px] bg-white object-contain p-0.5" />
    );
  }
  return (
    <span className="admin-display grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[9px] font-bold text-white" style={{ background: MARK[kind].color, fontSize: kind === 'agencia' ? 19 : 13 }} aria-hidden="true">
      {MARK[kind].text}
    </span>
  );
}

// Selector de empresa en la cabecera del menú.
export default function CompanySwitcher() {
  const { company, companies, setCompany } = useAdminTab();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="listbox" aria-expanded={open} disabled={companies.length < 2}
        className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors enabled:hover:bg-white/[.06]"
      >
        {company ? <Mark kind={company.kind} logo={company.logoUrl} /> : <span className="h-[34px] w-[34px]" />}
        <span className="min-w-0 flex-1">
          <b className="admin-display block text-base leading-tight">{company?.name ?? ' '}</b>
          <small className="block text-[11px]" style={{ color: 'var(--a-navy-muted)' }}>{company ? KIND_LABEL[company.kind] : ' '}</small>
        </span>
        {companies.length > 1 && <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-60" />}
      </button>
      {open && (
        <ul role="listbox" aria-label="Elegir empresa" className="absolute inset-x-0 top-full z-50 mt-1 rounded-lg p-1" style={{ background: 'var(--a-surface)', color: 'var(--a-fg)', border: '1px solid var(--a-line)', boxShadow: '0 12px 32px rgba(0,0,0,.28)' }}>
          {companies.map((c) => (
            <li key={c.id} role="option" aria-selected={c.id === company?.id}>
              <button type="button" onClick={() => { setOpen(false); setCompany(c.id); }} className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left hover:bg-[var(--a-surface-2)]">
                <Mark kind={c.kind} logo={c.logoUrl} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[13px]">{c.name}</b>
                  <small className="block text-[11px]" style={{ color: 'var(--a-muted)' }}>{KIND_LABEL[c.kind]}</small>
                </span>
                {c.id === company?.id && <Check className="h-4 w-4 shrink-0" style={{ color: 'var(--a-ok)' }} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
