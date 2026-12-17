'use client';

import { useState } from 'react';
import { FileText, Trash2, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import { IconButton } from '@/components/admin/base/ui';
import { useApi } from '@/hooks/useApi';
import { adminFetch, adminLink, api } from '@/lib/adminFetch';
import { can } from '@/lib/adminRoleConstants';
import { formatShortDate } from '@/lib/utils';

interface Doc { id: string; name: string; size: number; uploadedBy: string | null; createdAt: string }

// Cédula, pasaporte, contratos… Se guardan fuera de la carpeta pública.
export default function ClientDocuments({ clientId }: { clientId: string }) {
  const { me } = useAdminTab();
  const { data, reload } = useApi<{ documents: Doc[] }>(`/api/admin/documents?clientId=${clientId}`);
  const [busy, setBusy] = useState(false);

  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    const body = new FormData();
    body.set('clientId', clientId); body.set('file', file);
    const r = await adminFetch('/api/admin/documents', { method: 'POST', body });
    if (r.ok) { toast.success('Documento guardado'); reload(); } else toast.error((await r.json().catch(() => ({}))).error || 'No se pudo subir');
    setBusy(false);
  }
  async function remove(d: Doc) {
    if (!confirm(`¿Borrar "${d.name}"? No se puede deshacer.`)) return;
    try { await api(`/api/admin/documents/${d.id}`, undefined, 'DELETE'); reload(); } catch (err) { toast.error((err as Error).message); }
  }

  return (
    <div role="tabpanel">
      {data?.documents.map((d) => (
        <div key={d.id} className="flex items-center gap-3 px-4 py-2.5 text-sm" style={{ borderBottom: '1px solid var(--a-line)' }}>
          <FileText className="h-4 w-4 shrink-0" style={{ color: 'var(--a-faint)' }} />
          <a href={adminLink(`/api/admin/documents/${d.id}`)} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate font-medium hover:underline">{d.name}</a>
          <span className="hidden text-xs sm:block" style={{ color: 'var(--a-muted)' }}>{formatShortDate(d.createdAt)} · {d.uploadedBy} · {Math.max(1, Math.round(d.size / 1024))} KB</span>
          {can(me?.role, 'anular') && <IconButton icon={Trash2} label="Borrar documento" danger onClick={() => remove(d)} />}
        </div>
      ))}
      {data && !data.documents.length && <p className="px-4 py-8 text-center text-sm" style={{ color: 'var(--a-muted)' }}>No hay documentos. Sube la cédula, el pasaporte o el contrato.</p>}
      {can(me?.role, 'clientes') && (
        <div className="p-4"><label className="admin-btn cursor-pointer"><Upload className="h-4 w-4" />{busy ? 'Subiendo…' : 'Subir documento'}<input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" disabled={busy} className="sr-only" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} /></label><span className="ml-3 text-xs" style={{ color: 'var(--a-muted)' }}>PDF, JPG, PNG o WEBP, hasta 10 MB</span></div>
      )}
    </div>
  );
}
