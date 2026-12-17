'use client';

import { useState } from 'react';
import { Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import { CardHeader, Field, FilterChips, Notice, PageHeader } from '@/components/admin/base/ui';
import { api } from '@/lib/adminFetch';
import { readSheet } from '@/lib/readSheet';

type Col = [key: string, label: string, match: RegExp, required?: boolean];
interface Type { label: string; kinds?: string[]; help: string; cols: Col[] }

const CLIENT: Col[] = [['legacyCode', 'Código del cliente', /^(c[oó]d|id)/i], ['document', 'Cédula o RNC', /c[eé]dula|rnc|documento/i], ['phone', 'Teléfono', /tel|cel/i]];
const TYPES: Record<string, Type> = {
  clientes: {
    label: 'Clientes', help: 'En ITMS Plus: Clientes → Exportar. No duplica: si el código o la cédula ya existe, solo completa lo que falte.',
    cols: [['name', 'Nombre', /nombre|cliente|raz[oó]n/i, true], ['legacyCode', 'Código', /^(c[oó]d|id)/i], ['document', 'Cédula o RNC', /c[eé]dula|rnc|documento/i], ['phone', 'Teléfono', /^tel/i], ['phone2', 'Celular', /cel|m[oó]vil/i], ['email', 'Correo', /correo|mail/i], ['address', 'Dirección', /direc/i], ['city', 'Ciudad', /ciudad|provincia/i], ['group', 'Grupo o tipo', /grupo|tipo/i]],
  },
  productos: { label: 'Productos', kinds: ['agencia', 'agua'], help: 'Actualiza los que tengan el mismo código.', cols: [['code', 'Código', /c[oó]d/i, true], ['description', 'Descripción', /descrip|nombre|producto/i, true], ['price', 'Precio', /precio|venta/i], ['cost', 'Costo', /costo/i], ['category', 'Clase o categoría', /clase|categ|tipo/i]] },
  proyectos: { label: 'Proyectos', kinds: ['inmuebles'], help: 'Los 45 proyectos de ITMS Plus ya están cargados.', cols: [['code', 'Código', /c[oó]d/i, true], ['name', 'Nombre', /nombre|proyecto|descrip/i, true]] },
  solares: { label: 'Solares', kinds: ['inmuebles'], help: 'El proyecto debe existir con ese mismo nombre o código.', cols: [['project', 'Proyecto', /proyecto/i, true], ['code', 'Solar', /solar|lote|n[uú]mero|c[oó]d/i, true], ['block', 'Manzana', /manz/i], ['area', 'Área m²', /[aá]rea|metro|m2/i], ['price', 'Precio', /precio|valor|monto/i], ['cadastre', 'Distrito catastral', /catas/i], ['parcel', 'Parcela', /parcela/i], ['status', 'Estado', /estado|estatus/i]] },
  contratos: {
    label: 'Saldos de contratos', kinds: ['inmuebles'], help: 'Crea el contrato con lo que el cliente todavía debe, en cuotas mensuales iguales.',
    cols: [['client', 'Cliente', /cliente|nombre/i, true], ['project', 'Proyecto', /proyecto/i, true], ['lot', 'Solar', /solar|lote/i, true], ['balance', 'Saldo pendiente', /saldo|balance|pendiente/i, true], ['monthly', 'Cuota mensual', /cuota|mensual/i], ['nextDue', 'Próximo vencimiento', /pr[oó]x|vence/i], ['price', 'Precio de venta', /precio|valor/i], ['date', 'Fecha del contrato', /fecha/i], ...CLIENT],
  },
  saldos: {
    label: 'Cuentas por cobrar', help: 'Importa solo las que la administradora ya revisó: en el sistema viejo muchas salen pendientes estando pagadas.',
    cols: [['reference', 'N° de factura', /factura|n[uú]mero|referencia|ncf/i, true], ['client', 'Cliente', /cliente|nombre/i, true], ['balance', 'Saldo', /saldo|balance|pendiente/i, true], ['date', 'Fecha', /fecha/i], ...CLIENT],
  },
};

export default function ImportPanel() {
  const { company } = useAdminTab();
  const [type, setType] = useState('clientes');
  const [rows, setRows] = useState<string[][] | null>(null);
  const [fileName, setFileName] = useState('');
  const [map, setMap] = useState<Record<string, number>>({});
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{ nuevo: number; actualizado: number; omitido: number; errors: string[] } | null>(null);
  const spec = TYPES[type];
  const header = rows?.[0] ?? [];

  const guess = (t: string, head: string[]) => Object.fromEntries(TYPES[t].cols.map(([key, , match]) => [key, head.findIndex((h) => match.test(h))]));

  async function open(file?: File) {
    if (!file) return;
    setResult(null);
    try {
      const all = await readSheet(file);
      // Algunos reportes traen título arriba: el encabezado es la primera fila con 2 o más columnas llenas.
      const start = all.findIndex((r) => r.filter(Boolean).length >= 2);
      const data = start < 0 ? [] : all.slice(start);
      if (data.length < 2) throw new Error('El archivo no tiene filas');
      setRows(data); setFileName(file.name); setMap(guess(type, data[0]));
    } catch (err) { toast.error((err as Error).message); }
  }

  const missing = spec.cols.filter(([k, , , req]) => req && !(map[k] >= 0));
  const records = (rows ?? []).slice(1).map((r) => Object.fromEntries(spec.cols.filter(([k]) => map[k] >= 0).map(([k]) => [k, r[map[k]] ?? ''])));

  async function run() {
    if (!confirm(`¿Importar ${records.length} filas a ${company?.name}?`)) return;
    const sum = { nuevo: 0, actualizado: 0, omitido: 0, errors: [] as string[] };
    const size = 200;
    setProgress(0);
    try {
      for (let i = 0; i < records.length; i += size) {
        const r = await api<typeof sum>('/api/admin/import', { type, rows: records.slice(i, i + size), last: i + size >= records.length });
        sum.nuevo += r.nuevo; sum.actualizado += r.actualizado; sum.omitido += r.omitido;
        sum.errors.push(...r.errors.map((e) => e.replace(/^Fila (\d+)/, (_, n) => `Fila ${Number(n) + i + 1}`)));
        setProgress(Math.min(1, (i + size) / records.length));
      }
      toast.success('Importación terminada');
      setRows(null);
    } catch (err) { toast.error((err as Error).message); }
    setResult(sum); setProgress(null);
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <PageHeader title="Importar datos" subtitle={`Sube los archivos que se exportan de ITMS Plus a ${company?.name}.`} />
      <FilterChips value={type} onChange={(t) => { setType(t); setResult(null); if (rows) setMap(guess(t, rows[0])); }} options={Object.entries(TYPES).filter(([, t]) => !t.kinds || t.kinds.includes(company!.kind)).map(([value, t]) => ({ value, label: t.label }))} />
      <Notice tone={type === 'saldos' ? 'warn' : 'info'}>{spec.help}</Notice>

      <section className="admin-card p-4">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg px-4 py-8 text-center" style={{ border: '1.5px dashed var(--a-line)' }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); open(e.dataTransfer.files[0]); }}>
          <Upload className="h-6 w-6" style={{ color: 'var(--a-faint)' }} />
          <b className="text-sm">{fileName || 'Arrastra el archivo aquí o haz clic para elegirlo'}</b>
          <span className="text-xs" style={{ color: 'var(--a-muted)' }}>Excel (.xlsx), CSV o el .xls que da ITMS Plus</span>
          <input type="file" accept=".xlsx,.xls,.csv,.txt,.htm,.html" className="sr-only" onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
      </section>

      {rows && (
        <section className="admin-card overflow-hidden">
          <CardHeader title={`Revisa las columnas · ${records.length} filas`} />
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
            {spec.cols.map(([key, label, , req]) => (
              <Field key={key} label={`${label}${req ? ' *' : ''}`}><select value={map[key] ?? -1} onChange={(e) => setMap({ ...map, [key]: Number(e.target.value) })} className="admin-input"><option value={-1}>— No está —</option>{header.map((h, i) => <option key={i} value={i}>{h || `Columna ${i + 1}`}</option>)}</select></Field>
            ))}
          </div>
          <div className="relative overflow-x-auto" style={{ borderTop: '1px solid var(--a-line)' }}>
            <table className="admin-table"><thead><tr>{spec.cols.filter(([k]) => map[k] >= 0).map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
              <tbody>{records.slice(0, 6).map((r, i) => <tr key={i}>{spec.cols.filter(([k]) => map[k] >= 0).map(([k]) => <td key={k}>{r[k]}</td>)}</tr>)}</tbody></table>
          </div>
          <div className="flex items-center justify-end gap-3 p-4">
            {missing.length > 0 && <span className="text-sm" style={{ color: 'var(--a-bad)' }}>Falta elegir: {missing.map(([, l]) => l).join(', ')}</span>}
            <button type="button" className="admin-btn" onClick={() => setRows(null)}>Cancelar</button>
            <button type="button" disabled={missing.length > 0 || progress !== null} onClick={run} className="admin-btn" data-variant="primary">{progress === null ? 'Importar' : `Importando ${Math.round(progress * 100)}%`}</button>
          </div>
        </section>
      )}

      {result && (
        <section className="admin-card p-4 text-sm">
          <b>Resultado:</b> {result.nuevo} nuevos · {result.actualizado} actualizados · {result.omitido} omitidos · {result.errors.length} con error
          {result.errors.length > 0 && <ul className="mt-2 max-h-52 list-disc overflow-y-auto pl-5" style={{ color: 'var(--a-bad)' }}>{result.errors.slice(0, 100).map((e) => <li key={e}>{e}</li>)}</ul>}
        </section>
      )}
    </div>
  );
}
