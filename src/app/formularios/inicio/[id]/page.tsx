'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Flag from '@/components/ui/Flag';

// Enlace general de un formulario: la persona pone sus datos de contacto y empieza su solicitud.
export default function StartFormPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [name, setName] = useState<string | null>(null);
  const [flag, setFlag] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState({ nombres: '', apellidos: '', telefono: '', email: '' });

  useEffect(() => {
    fetch(`/api/formularios/inicio/${params.id}`).then(async (r) => { const j = await r.json(); if (r.ok) { setName(j.name); setFlag(j.flag); } else setError(j.error); }).catch(() => setError('No se pudo abrir el formulario'));
  }, [params.id]);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setError('');
    const r = await fetch(`/api/formularios/inicio/${params.id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (!r?.ok) { setSaving(false); setError(j?.error ?? 'No se pudo guardar. Revisa tu conexión.'); return; }
    router.replace(`/formularios/${j.token}`);
  }

  if (name === null) return <main className="grid min-h-screen place-items-center bg-gray-50 p-6 text-center text-gray-700">{error || 'Cargando…'}</main>;
  const input = (key: keyof typeof f, label: string, type = 'text', required = true) => (
    <label className="text-sm font-medium">{label}{required && <span className="text-red-600"> *</span>}
      <input type={type} required={required} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base" autoComplete={key === 'telefono' ? 'tel' : key === 'email' ? 'email' : key === 'nombres' ? 'given-name' : 'family-name'} />
    </label>
  );
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 text-gray-900">
      <form onSubmit={start} className="mx-auto max-w-xl rounded-xl border border-gray-200 bg-white p-5 sm:p-8">
        <p className="text-sm text-gray-500">D&apos;Itaros Tours</p>
        <h1 className="mt-1 flex items-center gap-2.5 text-xl font-bold"><Flag code={flag} size={30} />{name}</h1>
        <p className="mt-2 text-sm text-gray-600">Complete los siguientes datos para empezar. Después podrá llenar el formulario por pasos; se guarda solo.</p>
        <div className="mt-5 flex flex-col gap-4">
          {input('nombres', 'Nombre(s)')}{input('apellidos', 'Apellido(s)')}{input('telefono', 'Teléfono', 'tel')}{input('email', 'Correo electrónico', 'email', false)}
        </div>
        {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
        <button disabled={saving} className="mt-6 w-full rounded-lg bg-[#1d2a55] px-4 py-3 font-semibold text-white disabled:opacity-50">{saving ? 'Abriendo…' : 'Iniciar proceso'}</button>
      </form>
    </main>
  );
}
