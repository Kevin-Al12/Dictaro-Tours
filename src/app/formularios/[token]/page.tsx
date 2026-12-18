'use client';

import { useEffect, useState } from 'react';
import Flag from '@/components/ui/Flag';
import { optionsOf, type VisaField, type VisaFormSpec } from '@/lib/visaForms';

// Página pública: el cliente llena sus datos por pasos desde el teléfono. Se guarda solo en cada paso.
export default function VisaFormPage({ params }: { params: { token: string } }) {
  const [form, setForm] = useState<{ name: string; open: boolean; form: VisaFormSpec } | null>(null);
  const [data, setData] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const [consent, setConsent] = useState(false);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/formularios/${params.token}`).then(async (r) => { const j = await r.json(); if (r.ok) { setForm(j); setData(j.data ?? {}); } else setError(j.error); }).catch(() => setError('No se pudo abrir el formulario'));
  }, [params.token]);

  const box = (text: string) => <main className="grid min-h-screen place-items-center bg-gray-50 p-6 text-center text-gray-700">{text}</main>;
  if (!form) return box(error || 'Cargando…');
  if (done || !form.open) return box('¡Gracias! Recibimos tu información. La agencia te contactará para el siguiente paso.');
  const spec = form.form;
  const section = spec.sections[step];
  const last = step === spec.sections.length - 1;

  async function next(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setError('');
    const r = await fetch(`/api/formularios/${params.token}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data, submit: last, consent }) }).catch(() => null);
    setSaving(false);
    if (!r?.ok) { setError((await r?.json().catch(() => null))?.error ?? 'No se pudo guardar. Revisa tu conexión.'); return; }
    if (last) setDone(true); else { setStep(step + 1); window.scrollTo(0, 0); }
  }

  const input = (f: VisaField) => {
    const common = { required: f.required, value: data[f.key] ?? '', onChange: (e: { target: { value: string } }) => setData({ ...data, [f.key]: e.target.value }), className: 'mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base' };
    if (f.type === 'textarea') return <textarea rows={3} {...common} />;
    if (f.type === 'select' || f.type === 'yesno') return <select {...common}><option value="">Elige</option>{optionsOf(f).map((o) => <option key={o}>{o}</option>)}</select>;
    return <input type={f.type === 'date' ? 'date' : 'text'} {...common} />;
  };

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 text-gray-900">
      <form onSubmit={next} className="mx-auto max-w-xl rounded-xl border border-gray-200 bg-white p-5 sm:p-8">
        <p className="text-sm text-gray-500">D&apos;Itaros Tours · {form.name}</p>
        <h1 className="mt-1 flex items-center gap-2.5 text-xl font-bold"><Flag code={spec.flag} size={30} />{spec.name}</h1>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={spec.sections.length}><div className="h-full bg-[#c41e2c]" style={{ width: `${((step + 1) / spec.sections.length) * 100}%` }} /></div>
        <h2 className="mb-4 mt-5 font-bold">{section.title}</h2>
        <div className="flex flex-col gap-4">{section.fields.map((f) => <label key={f.key} className="whitespace-pre-line text-sm font-medium">{f.label}{f.required && <span className="text-red-600"> *</span>}{input(f)}</label>)}</div>
        {last && spec.bring?.length ? (
          <div className="mt-5 rounded-lg bg-gray-50 p-4 text-sm">
            <p className="font-bold">Traer en físico a la agencia</p>
            <ul className="mt-2 list-disc pl-5 text-gray-700">{spec.bring.map((b) => <li key={b}>{b}</li>)}</ul>
          </div>
        ) : null}
        {last && <label className="mt-5 flex items-start gap-2 text-sm"><input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />Autorizo a la agencia a usar estos datos solo para tramitar mi visa.</label>}
        {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
        <div className="mt-6 flex gap-3">
          {step > 0 && <button type="button" onClick={() => setStep(step - 1)} className="rounded-lg border border-gray-300 px-4 py-3 font-semibold">Atrás</button>}
          <button disabled={saving} className="flex-1 rounded-lg bg-[#1d2a55] px-4 py-3 font-semibold text-white disabled:opacity-50">{saving ? 'Guardando…' : last ? 'Enviar' : 'Guardar y seguir'}</button>
        </div>
      </form>
    </main>
  );
}
