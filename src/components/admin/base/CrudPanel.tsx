'use client';

import { useState } from 'react';
import { Edit3, Inbox, Plus, Search, Trash2, type LucideIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@/lib/adminFetch';
import { can, type Permission } from '@/lib/adminRoleConstants';
import { useApi, useDebounced } from '@/hooks/useApi';
import AdminModal from './AdminModal';
import AdminTableShell from './AdminTableShell';
import { useAdminTab } from './AdminTabContext';
import ClientPicker, { type ClientRef } from './ClientPicker';
import { Field, FilterChips, IconButton, PageHeader, Pager } from './ui';

// Cada sección trae columnas distintas; la forma exacta la define src/lib/resources.ts.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any> & { id: string };
type Opt = { value: string; label: string };

export interface CrudField {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'datetime' | 'textarea' | 'select' | 'check' | 'client';
  options?: Opt[];
  /** Opciones que salen de otra sección. */
  from?: { resource: string; label: (r: Row) => string };
  required?: boolean;
  wide?: boolean;
  placeholder?: string;
  initial?: unknown;
  createOnly?: boolean;
  hint?: string;
}
export interface CrudColumn { label: string; right?: boolean; cell: (r: Row) => React.ReactNode }
export interface CrudConfig {
  resource: string;
  title: string;
  subtitle: string;
  singular: string;
  newLabel: string;
  icon?: LucideIcon;
  empty: string;
  columns: CrudColumn[];
  fields: CrudField[];
  write: Permission;
  filter?: { key: string; options: Opt[] };
  canDelete?: boolean;
  actions?: (r: Row, reload: () => void) => React.ReactNode;
  top?: React.ReactNode;
}

// Pantalla de lista + formulario que usan todas las secciones sencillas.
export default function CrudPanel({ config: c }: { config: CrudConfig }) {
  const { me } = useAdminTab();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const q = useDebounced(query.trim());
  const params = new URLSearchParams({ page: String(page), ...(q ? { q } : {}), ...(filter && c.filter ? { [c.filter.key]: filter } : {}) });
  const { data, loading, error, reload } = useApi<{ records: Row[]; total: number; pages: number }>(`/api/admin/r/${c.resource}?${params}`);
  const records = data?.records ?? [];
  const canWrite = can(me?.role, c.write);
  const canDelete = c.canDelete && can(me?.role, 'anular');

  async function remove(r: Row) {
    if (!confirm(`¿Borrar este registro (${c.singular})? No se puede deshacer.`)) return;
    try { await api(`/api/admin/r/${c.resource}/${r.id}`, undefined, 'DELETE'); toast.success('Borrado'); reload(); } catch (err) { toast.error((err as Error).message); }
  }

  const newButton = canWrite && (
    <button type="button" className="admin-btn" data-variant="primary" onClick={() => setEditing('new')}><Plus className="h-4 w-4" />{c.newLabel}</button>
  );

  return (
    <div className="flex flex-col gap-[18px]">
      <PageHeader title={c.title} subtitle={c.subtitle} actions={newButton} />
      {c.top}
      <AdminTableShell
        loading={loading && !data} isEmpty={!records.length} emptyIcon={c.icon ?? Inbox}
        emptyMessage={error ?? (q || filter ? 'Nada coincide con la búsqueda.' : c.empty)}
        toolbar={
          <>
            {c.filter && <FilterChips value={filter} onChange={(v) => { setFilter(v); setPage(1); }} options={[{ value: '', label: 'Todos' }, ...c.filter.options]} />}
            <label className="relative w-full sm:ml-auto sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'var(--a-faint)' }} />
              <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Buscar…" aria-label={`Buscar en ${c.title}`} className="admin-input pl-8" />
            </label>
          </>
        }
      >
        <table className="admin-table">
          <thead><tr>{c.columns.map((col) => <th key={col.label} className={col.right ? 'r' : ''}>{col.label}</th>)}<th className="r"><span className="sr-only">Acciones</span></th></tr></thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.id}>
                {c.columns.map((col) => <td key={col.label} className={col.right ? 'r nowrap admin-num' : ''}>{col.cell(r) ?? <span className="muted">—</span>}</td>)}
                <td className="r">
                  <div className="flex items-center justify-end gap-1">
                    {c.actions?.(r, reload)}
                    {canWrite && <IconButton icon={Edit3} label="Editar" onClick={() => setEditing(r)} />}
                    {canDelete && <IconButton icon={Trash2} label="Borrar" danger onClick={() => remove(r)} />}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pager page={page} pages={data?.pages ?? 1} total={data?.total ?? 0} onChange={setPage} />
      </AdminTableShell>
      <AdminModal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? c.newLabel : `Editar ${c.singular}`} maxWidth="max-w-xl">
        {editing && <CrudForm config={c} row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      </AdminModal>
    </div>
  );
}

// Para el formulario: la hora se muestra siempre en horario de República Dominicana.
const local = (v: string, time: boolean) => new Date(new Date(v).getTime() - 4 * 3600_000).toISOString().slice(0, time ? 16 : 10);

function CrudForm({ config: c, row, onClose, onSaved }: { config: CrudConfig; row: Row | null; onClose: () => void; onSaved: () => void }) {
  const fields = c.fields.filter((f) => !(row && f.createOnly));
  const [form, setForm] = useState<Record<string, unknown>>(() => Object.fromEntries(fields.map((f) => {
    const v = row ? row[f.key] : f.initial;
    if (f.type === 'date' || f.type === 'datetime') return [f.key, v ? local(String(v), f.type === 'datetime') : ''];
    if (f.type === 'check') return [f.key, row ? !!v : v ?? true];
    return [f.key, v ?? ''];
  })));
  const [client, setClient] = useState<ClientRef | null>(row?.client ?? null);
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: unknown) => setForm((p) => ({ ...p, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = { ...form };
    if (fields.some((f) => f.type === 'client')) {
      if (!client) { toast.error('Selecciona un cliente'); return; }
      body.clientId = client.id;
    }
    setSaving(true);
    try {
      await api(`/api/admin/r/${c.resource}${row ? `/${row.id}` : ''}`, body, row ? 'PUT' : 'POST');
      toast.success('Guardado');
      onSaved();
    } catch (err) { toast.error((err as Error).message); setSaving(false); }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        {fields.map((f) => {
          const wide = f.wide || f.type === 'textarea' || f.type === 'client' ? 'sm:col-span-2' : '';
          if (f.type === 'client') return <div key={f.key} className={wide}><ClientPicker value={client} onChange={setClient} /></div>;
          if (f.type === 'check') {
            return (
              <label key={f.key} className={`flex items-center gap-2 text-sm font-medium sm:self-end sm:pb-2 ${wide}`}>
                <input type="checkbox" checked={!!form[f.key]} onChange={(e) => set(f.key, e.target.checked)} className="h-4 w-4" />{f.label}
              </label>
            );
          }
          const common = { required: f.required, value: String(form[f.key] ?? ''), onChange: (e: { target: { value: string } }) => set(f.key, e.target.value) };
          return (
            <Field key={f.key} label={f.label} className={wide}>
              {f.type === 'textarea' ? <textarea rows={2} placeholder={f.placeholder} className="admin-input" {...common} />
                : f.from ? <RemoteSelect from={f.from} {...common} />
                : f.type === 'select' ? <select className="admin-input" {...common}>{(!f.required || !form[f.key]) && <option value="">—</option>}{f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                : <input className={`admin-input ${f.type === 'number' ? 'admin-num' : ''}`} placeholder={f.placeholder} type={f.type === 'datetime' ? 'datetime-local' : f.type ?? 'text'} {...(f.type === 'number' ? { step: 'any', min: 0 } : {})} {...common} />}
              {f.hint && <span className="mt-1 block text-xs" style={{ color: 'var(--a-muted)' }}>{f.hint}</span>}
            </Field>
          );
        })}
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className="admin-btn" onClick={onClose}>Cancelar</button>
        <button type="submit" disabled={saving} className="admin-btn" data-variant="primary">{saving ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </form>
  );
}

function RemoteSelect({ from, ...props }: { from: NonNullable<CrudField['from']>; required?: boolean; value: string; onChange: (e: { target: { value: string } }) => void }) {
  const { data } = useApi<{ records: Row[] }>(`/api/admin/r/${from.resource}?all=1`);
  return (
    <select className="admin-input" {...props}>
      <option value="">{data ? '—' : 'Cargando…'}</option>
      {data?.records.map((r) => <option key={r.id} value={r.id}>{from.label(r)}</option>)}
    </select>
  );
}
