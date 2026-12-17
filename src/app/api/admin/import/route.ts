import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { drDay, parseDay, round2 } from '@/lib/codes';
import { addMonths } from '@/lib/loan';
import { AppError, handle, ok } from '@/lib/services/errors';

type Row = Record<string, string>;
const num = (v?: string) => {
  const n = parseFloat(String(v ?? '').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? round2(n) : 0;
};
const digits = (v?: string) => (v ?? '').replace(/\D/g, '');
// Acepta 2026-12-31 y 31/12/2026 (día primero, como en el sistema viejo).
const day = (v?: string) => {
  const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/.exec(v?.trim() ?? '');
  return parseDay(m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : v?.trim().slice(0, 10));
};

/** Busca al cliente por código viejo, documento o nombre exacto; si no existe, lo crea. */
async function clientFor(r: Row) {
  const doc = digits(r.document);
  const name = r.client?.trim() || r.name?.trim();
  const found = await prisma.client.findFirst({
    where: { OR: [...(r.legacyCode && r.legacyCode !== '0' ? [{ legacyCode: r.legacyCode }] : []), ...(doc.length >= 9 ? [{ document: doc }] : []), ...(name ? [{ name }] : [])] },
  });
  if (found) return found;
  if (!name) throw new AppError('sin cliente');
  return prisma.client.create({ data: { name, document: doc || null, legacyCode: r.legacyCode || null, phone: r.phone || null } });
}

type Importer = (r: Row, companyId: string) => Promise<'nuevo' | 'actualizado' | 'omitido'>;

const IMPORTERS: Record<string, Importer> = {
  clientes: async (r) => {
    const name = r.name?.trim();
    if (!name) return 'omitido';
    const doc = digits(r.document) || (digits(r.legacyCode).length >= 9 ? digits(r.legacyCode) : '');
    const code = r.legacyCode && r.legacyCode !== '0' ? r.legacyCode : null;
    const data = {
      name, legacyCode: code, document: doc || null, docType: doc.length === 9 ? 'rnc' : doc.length === 11 ? 'cedula' : null,
      phone: r.phone || r.phone2 || null, phone2: r.phone2 || null, address: r.address || null, city: r.city || null,
      group: /agencia/i.test(r.group ?? '') ? 'agencia' : /corp|empresa/i.test(r.group ?? '') ? 'corporativo' : 'personal',
    };
    const email = /^\S+@\S+\.\S+$/.test(r.email?.trim() ?? '') ? r.email.trim().toLowerCase() : null;
    const found = await prisma.client.findFirst({ where: { OR: [...(code ? [{ legacyCode: code }] : []), ...(doc.length >= 9 ? [{ document: doc }] : []), ...(!code && doc.length < 9 ? [{ name }] : [])] } });
    const free = email ? !(await prisma.client.findFirst({ where: { email, NOT: { id: found?.id ?? '' } } })) : false;
    if (found) {
      // No se pisa con vacío lo que ya se haya corregido en el sistema nuevo.
      const fill = Object.fromEntries(Object.entries(data).filter(([k, v]) => v && !found[k as keyof typeof found]));
      await prisma.client.update({ where: { id: found.id }, data: { ...fill, ...(free && !found.email ? { email } : {}) } });
      return 'actualizado';
    }
    await prisma.client.create({ data: { ...data, email: free ? email : null } });
    return 'nuevo';
  },
  productos: async (r, companyId) => {
    if (!r.code?.trim() || !r.description?.trim()) return 'omitido';
    const where = { companyId_code: { companyId, code: r.code.trim() } };
    const exists = await prisma.product.findUnique({ where });
    const data = { description: r.description.trim(), price: num(r.price), category: r.category?.trim() || exists?.category || 'General', ...(r.cost ? { cost: num(r.cost) } : {}) };
    await prisma.product.upsert({ where, update: data, create: { ...data, companyId, code: r.code.trim() } });
    return exists ? 'actualizado' : 'nuevo';
  },
  proyectos: async (r, companyId) => {
    if (!r.code?.trim() || !r.name?.trim()) return 'omitido';
    const where = { companyId_code: { companyId, code: r.code.trim() } };
    const exists = await prisma.project.findUnique({ where });
    await prisma.project.upsert({ where, update: { name: r.name.trim() }, create: { companyId, code: r.code.trim(), name: r.name.trim() } });
    return exists ? 'actualizado' : 'nuevo';
  },
  solares: async (r, companyId) => {
    const project = r.project ? await prisma.project.findFirst({ where: { companyId, OR: [{ name: r.project.trim() }, { code: r.project.trim() }] } }) : null;
    if (!project || !r.code?.trim()) throw new AppError(`proyecto "${r.project ?? ''}" no encontrado`);
    const exists = await prisma.lot.findFirst({ where: { projectId: project.id, code: r.code.trim() } });
    const data = { block: r.block || null, cadastre: r.cadastre || null, parcel: r.parcel || null, ...(num(r.price) ? { price: num(r.price) } : {}), ...(num(r.area) ? { area: num(r.area) } : {}) };
    if (exists) await prisma.lot.update({ where: { id: exists.id }, data });
    else await prisma.lot.create({ data: { ...data, companyId, projectId: project.id, code: r.code.trim(), status: /dispon/i.test(r.status ?? '') ? 'disponible' : 'por_confirmar' } });
    return exists ? 'actualizado' : 'nuevo';
  },
  // Saldo de un solar vendido en el sistema viejo: crea el contrato con lo que falta por pagar.
  contratos: async (r, companyId) => {
    const balance = num(r.balance);
    if (balance <= 0) return 'omitido';
    const project = await prisma.project.findFirst({ where: { companyId, OR: [{ name: r.project?.trim() ?? '' }, { code: r.project?.trim() ?? '' }] } });
    if (!project || !r.lot?.trim()) throw new AppError(`proyecto "${r.project ?? ''}" no encontrado`);
    const client = await clientFor(r);
    const lot = (await prisma.lot.findFirst({ where: { projectId: project.id, code: r.lot.trim() } })) ?? (await prisma.lot.create({ data: { companyId, projectId: project.id, code: r.lot.trim(), status: 'por_confirmar' } }));
    if (await prisma.contract.findFirst({ where: { lotId: lot.id, status: { not: 'cancelado' } } })) return 'omitido';
    const monthly = Math.min(num(r.monthly) || balance, balance);
    const count = Math.min(Math.ceil(balance / monthly), 480);
    const start = drDay(day(r.nextDue) ?? new Date(Date.now() + 30 * 86_400_000));
    const last = await prisma.contract.aggregate({ _max: { number: true }, where: { companyId } });
    await prisma.$transaction([
      prisma.contract.create({
        data: {
          companyId, number: (last._max.number ?? 0) + 1, date: day(r.date) ?? new Date(), lotId: lot.id, clientId: client.id, price: num(r.price) || balance, financed: balance, installmentsNo: count, monthlyPayment: monthly, notes: 'Saldo traído de ITMS Plus',
          installments: { create: Array.from({ length: count }, (_, i) => { const a = i === count - 1 ? round2(balance - monthly * (count - 1)) : monthly; return { number: i + 1, kind: 'saldo_anterior', dueDate: parseDay(addMonths(start, i))!, capital: a, amount: a }; }) },
        },
      }),
      prisma.lot.update({ where: { id: lot.id }, data: { status: 'vendido' } }),
    ]);
    return 'nuevo';
  },
  // Factura vieja con saldo. Solo se importan las que la administradora confirme.
  saldos: async (r, companyId) => {
    const balance = num(r.balance);
    if (balance <= 0) return 'omitido';
    const ref = r.reference?.trim();
    if (!ref) throw new AppError('falta el número de factura');
    if (await prisma.invoice.findFirst({ where: { companyId, origin: 'saldo_anterior', notes: `Saldo de ITMS Plus · ${ref}` } })) return 'omitido';
    const client = await clientFor(r);
    const last = await prisma.invoice.aggregate({ _max: { number: true }, where: { companyId } });
    const date = day(r.date) ?? new Date();
    await prisma.invoice.create({
      data: {
        companyId, clientId: client.id, number: (last._max.number ?? 0) + 1, docType: 'INT', status: 'emitida', origin: 'saldo_anterior', issueDate: date, dueDate: date,
        subtotal: balance, exempt: balance, total: balance, notes: `Saldo de ITMS Plus · ${ref}`, items: { create: [{ description: `Saldo pendiente de ${ref}`, unitPrice: balance, subtotal: balance, taxType: 'exento' }] },
      },
    });
    return 'nuevo';
  },
};

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, 'config');
  if (!auth.ok) return auth.response;
  return handle(async () => {
    const { type, rows, last } = (await req.json()) as { type: string; rows: Row[]; last?: boolean };
    const run = IMPORTERS[type];
    if (!run) throw new AppError('Tipo de importación no válido');
    if (!Array.isArray(rows) || rows.length > 500) throw new AppError('Se importan hasta 500 filas por envío');
    const result = { nuevo: 0, actualizado: 0, omitido: 0, errors: [] as string[] };
    for (const [i, r] of Array.from(rows.entries())) {
      try {
        result[await run(r, auth.companyId)]++;
      } catch (err) {
        result.errors.push(`Fila ${i + 1}: ${err instanceof AppError ? err.message : 'no se pudo guardar'}`);
      }
    }
    if (last) await logAudit(req, 'datos.importados', `importó ${type} desde un archivo`);
    return ok(result);
  });
}
