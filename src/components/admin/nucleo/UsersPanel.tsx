'use client';

import { useState } from 'react';
import { Edit3, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import AdminModal from '@/components/admin/base/AdminModal';
import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import { CardHeader, Field, IconButton, Pill, Who } from '@/components/admin/base/ui';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/adminFetch';
import { ROLE_CAN, ROLE_LABEL } from '@/lib/adminRoleConstants';

interface UserRow { id: string; name: string; email: string; role: string; active: boolean; companies: string; commissionPct: number }
interface Entry { id: string; createdAt: string; actorName: string; detail: string; companyId: string | null }

const when = (iso: string) => new Date(iso).toLocaleString('es-DO', { timeZone: 'America/Santo_Domingo', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function UsersPanel() {
  const { companies } = useAdminTab();
  const users = useApi<{ users: UserRow[] }>('/api/admin/users');
  const audit = useApi<{ entries: Entry[] }>('/api/admin/audit');
  const [editing, setEditing] = useState<UserRow | 'new' | null>(null);
  const where = (c: string) => (c === '*' ? 'Todas' : c.split(',').map((id) => companies.find((x) => x.id === id)?.name ?? id).join(', '));

  return (
    <>
      <section className="admin-card overflow-hidden">
        <CardHeader title="Usuarios y permisos" action={<button type="button" className="admin-btn" data-size="sm" onClick={() => setEditing('new')}><Plus className="h-3.5 w-3.5" />Nuevo usuario</button>} />
        <div className="relative overflow-x-auto">
          <table className="admin-table">
            <thead><tr><th>Usuario</th><th>Rol</th><th>Puede</th><th>Empresas</th><th className="r">Comisión</th><th className="r"><span className="sr-only">Acciones</span></th></tr></thead>
            <tbody>
              {users.data?.users.map((u) => (
                <tr key={u.id} style={u.active ? undefined : { opacity: 0.55 }}>
                  <td><Who name={u.name} detail={u.email} /></td>
                  <td className="nowrap"><Pill tone={u.active ? 'info' : 'mute'}>{u.active ? ROLE_LABEL[u.role] ?? u.role : 'Desactivado'}</Pill></td>
                  <td className="muted">{ROLE_CAN[u.role]}</td><td className="muted">{where(u.companies)}</td><td className="r admin-num">{u.commissionPct ? `${u.commissionPct}%` : '—'}</td>
                  <td className="r"><IconButton icon={Edit3} label={`Editar a ${u.name}`} onClick={() => setEditing(u)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {users.error && <p className="p-4 text-sm" style={{ color: 'var(--a-bad)' }}>{users.error}</p>}
      </section>

      <section className="admin-card overflow-hidden">
        <CardHeader title="Bitácora de cambios" action={<span className="text-xs" style={{ color: 'var(--a-muted)' }}>Solo lectura</span>} />
        <ol className="max-h-[420px] overflow-y-auto">
          {audit.data?.entries.map((e) => (
            <li key={e.id} className="grid grid-cols-[120px_1fr] gap-3.5 px-4 py-2.5 text-[13px]" style={{ borderBottom: '1px solid var(--a-line)' }}>
              <time dateTime={e.createdAt} className="admin-num" style={{ color: 'var(--a-faint)' }}>{when(e.createdAt)}</time>
              <div><b className="font-semibold">{e.actorName}</b> {e.detail.charAt(0).toLowerCase() + e.detail.slice(1)}{e.companyId && <span style={{ color: 'var(--a-faint)' }}> · {companies.find((c) => c.id === e.companyId)?.name}</span>}</div>
            </li>
          ))}
        </ol>
      </section>

      <AdminModal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nuevo usuario' : 'Editar usuario'}>
        {editing && <UserForm user={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); users.reload(); audit.reload(); }} />}
      </AdminModal>
    </>
  );
}

function UserForm({ user, onClose, onSaved }: { user: UserRow | null; onClose: () => void; onSaved: () => void }) {
  const { companies } = useAdminTab();
  const [f, setF] = useState({ name: user?.name ?? '', email: user?.email ?? '', role: user?.role ?? 'vendedor', password: '', commissionPct: String(user?.commissionPct || ''), active: user?.active ?? true });
  const [all, setAll] = useState(user ? user.companies === '*' : true);
  const [some, setSome] = useState<string[]>(user && user.companies !== '*' ? user.companies.split(',') : []);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!all && !some.length) { toast.error('Elige al menos una empresa'); return; }
    setSaving(true);
    try { await api(user ? `/api/admin/users/${user.id}` : '/api/admin/users', { ...f, companies: all ? '*' : some.join(',') }, user ? 'PUT' : 'POST'); toast.success('Usuario guardado'); onSaved(); } catch (err) { toast.error((err as Error).message); setSaving(false); }
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5" autoComplete="off">
      <Field label="Nombre"><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="admin-input" /></Field>
      {!user && <Field label="Correo"><input required type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className="admin-input" /></Field>}
      <Field label={user ? 'Contraseña nueva (vacío = no cambiar)' : 'Contraseña (10 caracteres o más)'}><input type="password" autoComplete="new-password" required={!user} minLength={10} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} className="admin-input" /></Field>
      <div className="grid grid-cols-2 gap-3.5">
        <Field label="Rol"><select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} className="admin-input">{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Comisión (% de la ganancia)"><input type="number" min="0" max="100" step="any" value={f.commissionPct} onChange={(e) => setF({ ...f, commissionPct: e.target.value })} className="admin-input admin-num" /></Field>
      </div>
      <p className="-mt-1.5 text-xs" style={{ color: 'var(--a-muted)' }}>{ROLE_CAN[f.role]}</p>
      <fieldset className="flex flex-col gap-1.5 text-sm">
        <legend className="admin-label">Empresas que puede ver</legend>
        <label className="flex items-center gap-2"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="h-4 w-4" />Todas</label>
        {!all && companies.map((c) => <label key={c.id} className="flex items-center gap-2"><input type="checkbox" checked={some.includes(c.id)} onChange={(e) => setSome(e.target.checked ? [...some, c.id] : some.filter((x) => x !== c.id))} className="h-4 w-4" />{c.name}</label>)}
      </fieldset>
      {user && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} className="h-4 w-4" />Puede entrar al sistema</label>}
      <div className="flex justify-end gap-2"><button type="button" className="admin-btn" onClick={onClose}>Cancelar</button><button type="submit" disabled={saving} className="admin-btn" data-variant="primary">{saving ? 'Guardando…' : 'Guardar'}</button></div>
    </form>
  );
}
