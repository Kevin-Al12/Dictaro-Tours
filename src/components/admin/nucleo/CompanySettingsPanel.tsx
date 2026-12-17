'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useAdminTab, type CompanyRef } from '@/components/admin/base/AdminTabContext';
import { CardHeader, Field, Notice } from '@/components/admin/base/ui';
import { api } from '@/lib/adminFetch';

const toForm = (c: CompanyRef) => ({
  name: c.name, legalName: c.legalName ?? '', rnc: c.rnc ?? '', address: c.address ?? '', phone: c.phone ?? '', email: c.email ?? '', logoUrl: c.logoUrl ?? '',
  itbisRate: String(+(c.itbisRate * 100).toFixed(2)), serviceRate: String(+(c.serviceRate * 100).toFixed(2)), testMode: c.testMode,
});

export default function CompanySettingsPanel() {
  const { company, refresh, companies } = useAdminTab();
  const [form, setForm] = useState(() => toForm(company!));
  const [saving, setSaving] = useState(false);
  const [extra, setExtra] = useState({ name: '', kind: 'inmuebles' });
  useEffect(() => { if (company) setForm(toForm(company)); }, [company]);
  const input = (key: 'name' | 'legalName' | 'rnc' | 'address' | 'phone' | 'email' | 'logoUrl' | 'itbisRate' | 'serviceRate', label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, wide = false) => (
    <Field label={label} className={wide ? 'sm:col-span-2' : ''}><input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="admin-input" {...props} /></Field>
  );

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (company?.testMode && !form.testMode && !confirm('¿Pasar a modo real? Desde ahora cada factura gastará un NCF autorizado por la DGII.')) return;
    setSaving(true);
    try { await api('/api/admin/companies', form, 'PUT'); toast.success('Datos guardados'); refresh(); } catch (err) { toast.error((err as Error).message); }
    setSaving(false);
  }
  async function add(e: React.FormEvent) {
    e.preventDefault();
    try { await api('/api/admin/companies', extra); toast.success('Empresa creada'); setExtra({ ...extra, name: '' }); refresh(); } catch (err) { toast.error((err as Error).message); }
  }

  return (
    <>
      <section className="admin-card">
        <CardHeader title={`Datos de ${company?.name}`} action={<span className="text-xs" style={{ color: 'var(--a-muted)' }}>Salen en facturas, recibos y contratos</span>} />
        <form onSubmit={save} className="flex flex-col gap-3.5 p-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {input('name', 'Nombre en pantalla', { required: true })}{input('legalName', 'Razón social', { placeholder: 'Pendiente' })}{input('rnc', 'RNC', { placeholder: 'Pendiente' })}{input('phone', 'Teléfono', { placeholder: 'Pendiente' })}
            {input('email', 'Correo', { type: 'email', placeholder: 'Pendiente' })}{input('logoUrl', 'Logo (dirección de la imagen)', { placeholder: '/logo.png' })}{input('address', 'Dirección fiscal', { placeholder: 'Pendiente' }, true)}
            {input('itbisRate', 'ITBIS (%)', { type: 'number', step: 'any', min: 0, max: 100 })}{input('serviceRate', 'Servicio de ley (%)', { type: 'number', step: 'any', min: 0, max: 100 })}
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={form.testMode} onChange={(e) => setForm({ ...form, testMode: e.target.checked })} className="mt-0.5 h-4 w-4" />
            <span><b>Modo prueba</b><span className="block text-xs" style={{ color: 'var(--a-muted)' }}>Las facturas salen con NCF de ensayo y la marca «Prueba». Para quitarlo hacen falta el RNC y una secuencia real activa.</span></span>
          </label>
          <Notice>La factura electrónica (e-CF) todavía no está conectada: falta contratar un proveedor certificado. Confirma con el contador la fecha que les toca.</Notice>
          <div className="flex justify-end"><button type="submit" disabled={saving} className="admin-btn" data-variant="primary">{saving ? 'Guardando…' : 'Guardar'}</button></div>
        </form>
      </section>
      <section className="admin-card">
        <CardHeader title="Empresas" action={<span className="text-xs" style={{ color: 'var(--a-muted)' }}>{companies.map((c) => c.name).join(' · ')}</span>} />
        <form onSubmit={add} className="flex flex-wrap items-end gap-3 p-4">
          <Field label="Agregar otra empresa" className="min-w-[200px] flex-1"><input required value={extra.name} onChange={(e) => setExtra({ ...extra, name: e.target.value })} placeholder="Inmobiliaria Doña Lucila I, SRL" className="admin-input" /></Field>
          <Field label="Tipo de negocio"><select value={extra.kind} onChange={(e) => setExtra({ ...extra, kind: e.target.value })} className="admin-input"><option value="agencia">Agencia</option><option value="inmuebles">Bienes raíces</option><option value="agua">Agua</option></select></Field>
          <button type="submit" className="admin-btn">Agregar</button>
        </form>
      </section>
    </>
  );
}
