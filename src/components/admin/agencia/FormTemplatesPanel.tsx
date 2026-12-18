'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Edit3, ExternalLink, Eye, Link2, ListChecks, MessageCircle, Plus, Printer, Save, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import AdminModal from '@/components/admin/base/AdminModal';
import AdminTableShell from '@/components/admin/base/AdminTableShell';
import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import { CardHeader, Field, IconButton, Notice, PageHeader, Pill } from '@/components/admin/base/ui';
import Flag, { FLAGS } from '@/components/ui/Flag';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/adminFetch';
import { can } from '@/lib/adminRoleConstants';
import { formatShortDate } from '@/lib/utils';
import { FIELD_TYPES, optionsOf, type VisaField, type VisaFieldType, type VisaSection } from '@/lib/visaForms';

interface Summary { id: string; code: string; name: string; flag: string | null; published: boolean; questions: number; requests: number; updatedAt: string }
interface Template { id: string; code: string; name: string; flag: string | null; published: boolean; sections: VisaSection[]; bring: string[] }

const typeLabel = (t?: VisaFieldType) => FIELD_TYPES.find((x) => x.value === (t ?? 'text'))?.label ?? 'Texto';
const startLink = (id: string) => `${window.location.origin}/formularios/inicio/${id}`;

// Administración de formularios, como en ITMS Plus: lista, ver, modificar, enlace y solicitudes.
export default function FormTemplatesPanel() {
  const { itemId } = useAdminTab();
  return itemId ? <Editor id={itemId} /> : <List />;
}

function List() {
  const { setTab, me } = useAdminTab();
  const { data, loading, error, reload } = useApi<{ templates: Summary[] }>('/api/admin/form-templates');
  const [preview, setPreview] = useState<string | null>(null);
  const [linkOf, setLinkOf] = useState<Summary | null>(null);
  const [creating, setCreating] = useState(false);
  const canEdit = can(me?.role, 'config');
  const list = data?.templates ?? [];

  async function remove(t: Summary) {
    if (!confirm(`¿Borrar el formulario ${t.code}? No se puede deshacer.`)) return;
    try { await api(`/api/admin/form-templates/${t.id}`, undefined, 'DELETE'); toast.success('Formulario borrado'); reload(); } catch (err) { toast.error((err as Error).message); }
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <PageHeader
        title="Administrar formularios"
        subtitle="Las preguntas de cada formulario de visa, su enlace y cuántas solicitudes tiene."
        actions={canEdit && <button type="button" className="admin-btn" data-variant="primary" onClick={() => setCreating(true)}><Plus className="h-4 w-4" />Nuevo formulario</button>}
      />
      <Notice tone="info">Si cambias una pregunta, las solicitudes que ya llegaron conservan sus respuestas. Si la borras, su respuesta deja de mostrarse.</Notice>
      <AdminTableShell loading={loading && !data} isEmpty={!list.length} emptyIcon={ListChecks} emptyMessage={error ?? 'Aún no hay formularios.'}>
        <table className="admin-table">
          <thead><tr><th>Código</th><th>Descripción</th><th className="r">Preguntas</th><th>Publicado</th><th className="r">Solicitudes</th><th className="r"><span className="sr-only">Acciones</span></th></tr></thead>
          <tbody>
            {list.map((t) => (
              <tr key={t.id}>
                <td><span className="font-mono text-xs">{t.code}</span></td>
                <td><div className="flex items-center gap-2.5"><Flag code={t.flag} size={26} /><div><b className="font-semibold">{t.name}</b><span className="block text-xs" style={{ color: 'var(--a-muted)' }}>Cambiado el {formatShortDate(t.updatedAt)}</span></div></div></td>
                <td className="r admin-num">{t.questions}</td>
                <td>{t.published ? <Pill tone="ok">Sí</Pill> : <Pill tone="mute">No</Pill>}</td>
                <td className="r"><button type="button" className="admin-btn" data-size="sm" onClick={() => setTab('visaforms')}>{t.requests}</button></td>
                <td className="r">
                  <div className="flex items-center justify-end gap-1">
                    <IconButton icon={Eye} label="Ver preguntas" onClick={() => setPreview(t.id)} />
                    {canEdit && <IconButton icon={Edit3} label="Modificar" onClick={() => setTab('formtemplates', t.id)} />}
                    <IconButton icon={Link2} label="Enlace" onClick={() => setLinkOf(t)} />
                    {can(me?.role, 'anular') && <IconButton icon={Trash2} label="Borrar" danger onClick={() => remove(t)} />}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
      <Preview id={preview} onClose={() => setPreview(null)} />
      <LinkModal t={linkOf} onClose={() => setLinkOf(null)} />
      <AdminModal open={creating} onClose={() => setCreating(false)} title="Nuevo formulario" subtitle="Después le agregas las secciones y preguntas.">
        {creating && <NewForm onDone={(id) => { setCreating(false); setTab('formtemplates', id); }} onCancel={() => setCreating(false)} />}
      </AdminModal>
    </div>
  );
}

function NewForm({ onDone, onCancel }: { onDone: (id: string) => void; onCancel: () => void }) {
  const [code, setCode] = useState('DITAROSTOURS-');
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try { const r = await api<{ template: { id: string } }>('/api/admin/form-templates', { code, name }); toast.success('Formulario creado'); onDone(r.template.id); } catch (err) { toast.error((err as Error).message); setSaving(false); }
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5">
      <Field label="Código"><input required className="admin-input font-mono" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} /></Field>
      <Field label="Descripción"><input required className="admin-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Visa de turismo de México" /></Field>
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className="admin-btn" onClick={onCancel}>Cancelar</button>
        <button type="submit" disabled={saving} className="admin-btn" data-variant="primary">{saving ? 'Creando…' : 'Crear'}</button>
      </div>
    </form>
  );
}

function LinkModal({ t, onClose }: { t: Summary | null; onClose: () => void }) {
  const link = t ? startLink(t.id) : '';
  // Sin número: WhatsApp deja elegir a quién mandarlo.
  const wa = t ? `https://wa.me/?text=${encodeURIComponent(`Llene este formulario para su ${t.name}: ${link}`)}` : null;
  return (
    <AdminModal open={!!t} onClose={onClose} title={t ? <span className="flex items-center gap-2"><Flag code={t.flag} />{t.name}</span> : ''} subtitle="Enlace general: cualquier persona con el enlace empieza su propia solicitud.">
      {t && (
        <div className="flex flex-col gap-3.5">
          {!t.published && <Notice>Este formulario no está publicado: el enlace no recibe solicitudes hasta que lo publiques.</Notice>}
          <input readOnly className="admin-input font-mono text-xs" value={link} onFocus={(e) => e.target.select()} aria-label="Enlace del formulario" />
          <div className="flex flex-wrap justify-end gap-2">
            <a href={link} target="_blank" rel="noopener noreferrer" className="admin-btn"><ExternalLink className="h-4 w-4" />Abrir</a>
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="admin-btn"><MessageCircle className="h-4 w-4" />WhatsApp</a>}
            <button type="button" className="admin-btn" data-variant="primary" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success('Enlace copiado'))}><Copy className="h-4 w-4" />Copiar</button>
          </div>
          <p className="text-xs" style={{ color: 'var(--a-muted)' }}>Para un cliente en particular, usa &quot;Enviar formulario&quot; en Formularios de visa: así queda a su nombre desde el principio.</p>
        </div>
      )}
    </AdminModal>
  );
}

// Todas las preguntas numeradas, para revisarlas o imprimirlas.
function Preview({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data } = useApi<{ template: Template }>(id ? `/api/admin/form-templates/${id}` : null);
  const t = id && data?.template.id === id ? data.template : null;
  let n = 0;
  return (
    <AdminModal open={!!id} onClose={onClose} title={t ? <span className="flex items-center gap-2"><Flag code={t.flag} />{t.name}</span> : 'Formulario'} subtitle={t?.code} maxWidth="max-w-2xl">
      {!t ? <p className="py-8 text-center text-sm" style={{ color: 'var(--a-faint)' }}>Cargando…</p> : (
        <div className="admin-print flex flex-col gap-5">
          {t.sections.map((s, i) => (
            <section key={i}>
              <h3 className="mb-2 text-sm font-bold">{s.title}</h3>
              {!s.fields.length && <p className="text-[13px]" style={{ color: 'var(--a-faint)' }}>Sin preguntas</p>}
              <ol className="flex flex-col gap-1.5 text-[13px]">
                {s.fields.map((f) => (
                  <li key={f.key} className="flex gap-2">
                    <span className="admin-num w-7 shrink-0 text-right" style={{ color: 'var(--a-muted)' }}>{++n}.</span>
                    <span className="min-w-0 flex-1 whitespace-pre-line">{f.label}{f.required && <span style={{ color: 'var(--a-bad)' }}> *</span>}
                      <span className="block text-xs" style={{ color: 'var(--a-muted)' }}>{typeLabel(f.type)}{f.type === 'select' ? `: ${optionsOf(f).join(', ')}` : ''}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ))}
          {t.bring.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-bold">Traer en físico</h3>
              <ul className="list-disc pl-5 text-[13px]">{t.bring.map((b) => <li key={b}>{b}</li>)}</ul>
            </section>
          )}
          <button type="button" className="admin-btn self-end print:hidden" onClick={() => window.print()}><Printer className="h-4 w-4" />Imprimir</button>
        </div>
      )}
    </AdminModal>
  );
}

// ── Editor: código, descripción, publicar, secciones y campos ──
type EField = VisaField & { uid: string; optionsText?: string };
type ESection = { uid: string; title: string; fields: EField[] };
let seq = 0;
const uid = () => `u${++seq}`;
const move = <T,>(list: T[], i: number, d: number) => {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
};

function Editor({ id }: { id: string }) {
  const { setTab, me } = useAdminTab();
  const { data, error } = useApi<{ template: Template }>(`/api/admin/form-templates/${id}`);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [published, setPublished] = useState(false);
  const [flag, setFlag] = useState('');
  const [sections, setSections] = useState<ESection[]>([]);
  const [bring, setBring] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const canEdit = can(me?.role, 'config');

  useEffect(() => {
    const t = data?.template;
    if (!t) return;
    setCode(t.code); setName(t.name); setFlag(t.flag ?? ''); setPublished(t.published); setBring(t.bring.join('\n'));
    setSections(t.sections.map((s) => ({ uid: uid(), title: s.title, fields: s.fields.map((f) => ({ ...f, uid: uid(), optionsText: (f.options ?? []).join(', ') })) })));
    setDirty(false);
  }, [data]);

  // Avisa antes de cerrar la pestaña con cambios sin guardar.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const total = useMemo(() => sections.reduce((n, s) => n + s.fields.length, 0), [sections]);
  const change = (fn: (s: ESection[]) => ESection[]) => { setSections(fn); setDirty(true); };
  const setSection = (i: number, patch: Partial<ESection>) => change((all) => all.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const setField = (i: number, j: number, patch: Partial<EField>) => change((all) => all.map((s, k) => (k === i ? { ...s, fields: s.fields.map((f, m) => (m === j ? { ...f, ...patch } : f)) } : s)));
  const addField = (i: number) => change((all) => all.map((s, k) => (k === i ? { ...s, fields: [...s.fields, { uid: uid(), key: '', label: '', type: 'text' }] } : s)));

  function back() {
    if (dirty && !confirm('Hay cambios sin guardar. ¿Salir sin guardar?')) return;
    setTab('formtemplates');
  }

  async function save() {
    setSaving(true);
    try {
      await api(`/api/admin/form-templates/${id}`, {
        code, name, flag, published, bring: bring.split('\n'),
        sections: sections.map((s) => ({ title: s.title, fields: s.fields.map((f) => ({ key: f.key || undefined, label: f.label, type: f.type, required: !!f.required, options: f.type === 'select' ? (f.optionsText ?? '').split(',') : undefined })) })),
      }, 'PUT');
      toast.success('Formulario guardado');
      setDirty(false);
      setTab('formtemplates');
    } catch (err) { toast.error((err as Error).message); setSaving(false); }
  }

  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!data) return <p className="py-16 text-center text-sm" style={{ color: 'var(--a-faint)' }}>Cargando…</p>;
  if (!canEdit) return <Notice>Tu rol puede ver los formularios, pero no cambiarlos.</Notice>;

  let n = 0;
  return (
    <div className="flex flex-col gap-[18px] pb-20">
      <PageHeader
        title="Modificar formulario"
        subtitle={`${sections.length} secciones · ${total} preguntas`}
        actions={<><button type="button" className="admin-btn" onClick={back}><ArrowLeft className="h-4 w-4" />Volver</button><button type="button" disabled={saving} className="admin-btn" data-variant="primary" onClick={save}><Save className="h-4 w-4" />{saving ? 'Guardando…' : 'Guardar'}</button></>}
      />

      <section className="admin-card grid grid-cols-1 gap-3.5 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_2fr_190px_130px]">
        <Field label="Código"><input className="admin-input font-mono" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setDirty(true); }} /></Field>
        <Field label="Descripción"><input className="admin-input" value={name} onChange={(e) => { setName(e.target.value); setDirty(true); }} /></Field>
        <Field label="Bandera">
          <div className="flex items-center gap-2"><Flag code={flag} size={28} /><select className="admin-input" value={flag} onChange={(e) => { setFlag(e.target.value); setDirty(true); }}><option value="">Sin bandera</option>{FLAGS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}</select></div>
        </Field>
        <Field label="Publicar"><select className="admin-input" value={published ? 'si' : 'no'} onChange={(e) => { setPublished(e.target.value === 'si'); setDirty(true); }}><option value="si">Sí</option><option value="no">No</option></select></Field>
      </section>

      {sections.map((s, i) => (
        <section key={s.uid} className="admin-card">
          <CardHeader
            title={<span className="flex items-center gap-2"><span style={{ color: 'var(--a-muted)' }}>Sección {i + 1}</span></span>}
            action={
              <div className="flex items-center gap-1">
                <IconButton icon={ArrowUp} label="Subir sección" disabled={i === 0} onClick={() => change((all) => move(all, i, -1))} />
                <IconButton icon={ArrowDown} label="Bajar sección" disabled={i === sections.length - 1} onClick={() => change((all) => move(all, i, 1))} />
                <IconButton icon={Trash2} label="Borrar sección" danger onClick={() => { if (!s.fields.length || confirm(`¿Borrar la sección "${s.title}" con sus ${s.fields.length} preguntas?`)) change((all) => all.filter((_, k) => k !== i)); }} />
              </div>
            }
          />
          <div className="flex flex-col gap-3 p-4">
            <Field label="Título de la sección"><input className="admin-input font-semibold" value={s.title} onChange={(e) => setSection(i, { title: e.target.value })} /></Field>
            {s.fields.map((f, j) => (
              <div key={f.uid} className="flex gap-2 rounded-lg p-3" style={{ border: '1px solid var(--a-line)', background: 'var(--a-surface-2)' }}>
                <span className="admin-num w-7 shrink-0 pt-2 text-right text-[13px] font-semibold" style={{ color: 'var(--a-muted)' }}>{++n}.</span>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <textarea rows={f.label.length > 90 ? 3 : 1} className="admin-input" value={f.label} placeholder="Escribe la pregunta" aria-label={`Pregunta ${n}`} onChange={(e) => setField(i, j, { label: e.target.value })} />
                  <div className="flex flex-wrap items-center gap-2">
                    <select className="admin-input" style={{ width: 'auto' }} value={f.type ?? 'text'} aria-label={`Tipo de la pregunta ${n}`} onChange={(e) => setField(i, j, { type: e.target.value as VisaFieldType })}>
                      {FIELD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                    <label className="flex items-center gap-1.5 text-[13px]"><input type="checkbox" className="h-4 w-4" checked={!!f.required} onChange={(e) => setField(i, j, { required: e.target.checked })} />Obligatoria</label>
                    <div className="ml-auto flex items-center gap-1">
                      <IconButton icon={ArrowUp} label="Subir pregunta" disabled={j === 0} onClick={() => setSection(i, { fields: move(s.fields, j, -1) })} />
                      <IconButton icon={ArrowDown} label="Bajar pregunta" disabled={j === s.fields.length - 1} onClick={() => setSection(i, { fields: move(s.fields, j, 1) })} />
                      <IconButton icon={Trash2} label="Borrar pregunta" danger onClick={() => setSection(i, { fields: s.fields.filter((_, m) => m !== j) })} />
                    </div>
                  </div>
                  {f.type === 'select' && <input className="admin-input" value={f.optionsText ?? ''} placeholder="Opciones separadas por coma: Una, Dos, Múltiples" aria-label={`Opciones de la pregunta ${n}`} onChange={(e) => setField(i, j, { optionsText: e.target.value })} />}
                </div>
              </div>
            ))}
            <div><button type="button" className="admin-btn" onClick={() => addField(i)}><Plus className="h-4 w-4" />Añadir campo</button></div>
          </div>
        </section>
      ))}

      <div><button type="button" className="admin-btn" onClick={() => change((all) => [...all, { uid: uid(), title: 'Nueva sección', fields: [] }])}><Plus className="h-4 w-4" />Añadir sección</button></div>

      <section className="admin-card">
        <CardHeader title="Traer en físico" />
        <div className="p-4">
          <Field label="Un documento por línea. Se le muestra al cliente al final del formulario.">
            <textarea rows={5} className="admin-input" value={bring} onChange={(e) => { setBring(e.target.value); setDirty(true); }} placeholder={'Pasaporte\nCédula\nFotos para pasaporte'} />
          </Field>
        </div>
      </section>

      <div className="flex justify-end gap-2">
        <button type="button" className="admin-btn" onClick={back}>Cancelar</button>
        <button type="button" disabled={saving} className="admin-btn" data-variant="primary" onClick={save}><Save className="h-4 w-4" />{saving ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </div>
  );
}
