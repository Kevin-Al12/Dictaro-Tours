'use client';

import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@/lib/adminFetch';
import { useApi, useDebounced } from '@/hooks/useApi';

export interface ClientRef { id: string; name: string; phone?: string | null; document?: string | null }

// Busca el cliente en el servidor (son miles) y permite crearlo sin salir de la pantalla.
export default function ClientPicker({ value, onChange, label = 'Cliente', placeholder }: {
  value: ClientRef | null;
  onChange: (client: ClientRef | null) => void;
  label?: string;
  placeholder?: string;
}) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [creating, setCreating] = useState(false);
  const q = useDebounced(text.trim());
  const { data, loading } = useApi<{ clients: ClientRef[] }>(open ? `/api/admin/clients?take=8&q=${encodeURIComponent(q)}` : null);
  const list = data?.clients ?? [];
  useEffect(() => setActive(0), [q]);

  function pick(c: ClientRef) { onChange(c); setOpen(false); setText(''); }

  async function create() {
    setCreating(true);
    try {
      const { client } = await api<{ client: ClientRef }>('/api/admin/clients', { name: text.trim() });
      toast.success('Cliente creado. Completa su ficha después.');
      pick(client);
    } catch (err) { toast.error((err as Error).message); }
    setCreating(false);
  }

  return (
    <div>
      <span className="admin-label">{label}</span>
      {value ? (
        <div className="admin-input flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate"><b className="font-semibold">{value.name}</b>{(value.document || value.phone) && <span style={{ color: 'var(--a-muted)' }}> · {value.document || value.phone}</span>}</span>
          <button type="button" onClick={() => onChange(null)} aria-label="Cambiar cliente" style={{ color: 'var(--a-faint)' }}><X className="h-4 w-4" /></button>
        </div>
      ) : (
        <div className="relative">
          <input
            value={text} onChange={(e) => { setText(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, list.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
              if (e.key === 'Enter') { e.preventDefault(); if (open && list[active]) pick(list[active]); }
            }}
            role="combobox" aria-expanded={open} aria-controls="lista-clientes" aria-label={label} autoComplete="off"
            placeholder={placeholder ?? 'Nombre, teléfono o cédula…'} className="admin-input"
          />
          {open && (
            <ul id="lista-clientes" role="listbox" className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-lg p-1" style={{ background: 'var(--a-surface)', border: '1px solid var(--a-line)', boxShadow: '0 12px 32px rgba(0,0,0,.2)' }}>
              {list.map((c, i) => (
                <li key={c.id} role="option" aria-selected={i === active}>
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(c)} onMouseEnter={() => setActive(i)} className="block w-full rounded-md px-2.5 py-1.5 text-left text-sm" style={i === active ? { background: 'var(--a-surface-2)' } : undefined}>
                    <b className="font-semibold">{c.name}</b>
                    <span className="block text-xs" style={{ color: 'var(--a-muted)' }}>{[c.document, c.phone].filter(Boolean).join(' · ') || 'Sin documento ni teléfono'}</span>
                  </button>
                </li>
              ))}
              {!list.length && <li className="px-2.5 py-2 text-sm" style={{ color: 'var(--a-muted)' }}>{loading ? 'Buscando…' : 'Ningún cliente coincide.'}</li>}
              {q.length > 2 && (
                <li>
                  <button type="button" disabled={creating} onMouseDown={(e) => e.preventDefault()} onClick={create} className="flex w-full items-center gap-1.5 rounded-md px-2.5 py-2 text-left text-sm font-semibold" style={{ color: 'var(--a-info)' }}>
                    <Plus className="h-4 w-4" />Crear “{text.trim()}”
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
