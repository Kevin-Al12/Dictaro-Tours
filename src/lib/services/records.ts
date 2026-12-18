import { randomBytes } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import type { AdminContext } from '@/lib/adminRoles';
import { logAudit } from '@/lib/audit';
import { ensureTemplates } from '@/lib/formTemplates';
import { parseDay, round2 } from '@/lib/codes';
import { can } from '@/lib/adminRoleConstants';
import type { Resource } from '@/lib/resources';
import { AppError, money } from './errors';

type Row = Record<string, unknown> & { id: string };
interface Delegate {
  findMany(a: unknown): Promise<Row[]>; findFirst(a: unknown): Promise<Row | null>; count(a: unknown): Promise<number>;
  create(a: unknown): Promise<Row>; update(a: unknown): Promise<Row>; delete(a: unknown): Promise<Row>;
}
const delegate = (r: Resource) => (prisma as unknown as Record<string, Delegate>)[r.model];
const PAGE = 50;

const scopeOf = (r: Resource, name: string, companyId: string) =>
  r.companyScoped === false ? {} : name === 'pendientes' ? { OR: [{ companyId }, { companyId: null }] } : { companyId };

export async function listRecords(r: Resource, name: string, companyId: string, sp: URLSearchParams) {
  const q = sp.get('q')?.trim();
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const size = sp.get('all') ? 1000 : PAGE;
  const filters = Object.fromEntries((r.filters ?? []).filter((f) => sp.get(f)).map((f) => [f, sp.get(f)]));
  const search = q ? [{ OR: r.search.map((f) => (f.includes('.') ? { [f.split('.')[0]]: { [f.split('.')[1]]: { contains: q } } } : { [f]: { contains: q } })) }] : [];
  const where = { AND: [scopeOf(r, name, companyId), filters, ...search] };
  const [records, total] = await Promise.all([
    delegate(r).findMany({ where, orderBy: r.orderBy, ...(r.include ? { include: r.include } : {}), skip: (page - 1) * size, take: size }),
    delegate(r).count({ where }),
  ]);
  return { records, total, pages: Math.max(1, Math.ceil(total / size)) };
}

function clean(r: Resource, body: Record<string, unknown>, creating: boolean) {
  const data: Record<string, unknown> = {};
  for (const [key, f] of Object.entries(r.fields)) {
    const v = body[key];
    const empty = v === undefined || v === null || v === '';
    if (f.required && (creating ? empty : v !== undefined && empty)) throw new AppError(`Falta ${f.required}`);
    if (v === undefined) continue;
    if (f.type === 'bool') data[key] = v === true || v === 'true';
    else if (empty) { if (!creating || !['num', 'int'].includes(f.type)) data[key] = ['num'].includes(f.type) ? 0 : null; }
    else if (f.type === 'num') data[key] = money(v, 'número');
    else if (f.type === 'int') {
      const n = parseInt(String(v), 10);
      if (!Number.isFinite(n) || n < 0) throw new AppError('Hay un número inválido');
      data[key] = n;
    } else if (f.type === 'date' || f.type === 'datetime') {
      // "2026-12-20T09:30" viene sin zona: es hora de República Dominicana.
      const d = parseDay(f.type === 'datetime' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(v)) ? `${v}:00-04:00` : v);
      if (!d) throw new AppError('Hay una fecha inválida');
      data[key] = d;
    } else data[key] = String(v).trim().slice(0, 4000);
  }
  return data;
}

/** Reglas propias de algunas secciones. */
async function rules(name: string, data: Record<string, unknown>, companyId: string, current: Row | null, role: string) {
  if (data.status === 'anulado' && !can(role, 'anular')) throw new AppError('Tu rol no puede anular', 403);
  if (name === 'gastos') {
    const total = Number(data.total ?? current?.total ?? 0);
    const itbis = Number(data.itbis ?? current?.itbis ?? 0);
    if (itbis > total) throw new AppError('El ITBIS no puede pasar del total');
    data.subtotal = round2(total - itbis);
    if (current?.status === 'anulado') throw new AppError('Este gasto está anulado');
    if (!current) {
      const last = await prisma.expense.aggregate({ _max: { number: true }, where: { companyId } });
      data.number = (last._max.number ?? 0) + 1;
    }
  }
  if (name === 'secuencias') {
    if (data.type) data.type = String(data.type).toUpperCase();
    const next = Number(data.next ?? current?.next ?? 1);
    const last = data.last === undefined ? current?.last : data.last;
    if (next < 1) throw new AppError('El próximo número debe ser 1 o mayor');
    if (last != null && next > Number(last) + 1) throw new AppError('El próximo número pasa del último autorizado');
    // Regresar el contador repetiría comprobantes ya usados.
    if (current && !current.isTest && data.next !== undefined && next < Number(current.next)) throw new AppError('El próximo NCF no puede ir hacia atrás: repetiría comprobantes');
  }
  if (name === 'polizas') {
    const a = (data.startDate ?? current?.startDate) as Date, b = (data.endDate ?? current?.endDate) as Date;
    if (b < a) throw new AppError('La fecha hasta debe ser después de la fecha desde');
  }
  if (name === 'plantillas') throw new AppError('Los formularios se cambian desde "Administrar formularios"');
  if (name === 'formularios' && !current) {
    await ensureTemplates(companyId);
    if (!data.type || !(await prisma.formTemplate.findFirst({ where: { id: String(data.type), companyId } }))) throw new AppError('Elige el formulario');
    Object.assign(data, { token: randomBytes(24).toString('base64url'), data: {}, status: 'enviado' });
  }
  if (name === 'solares' && current?.status === 'vendido' && data.status && data.status !== 'vendido') {
    const active = await prisma.contract.count({ where: { lotId: current.id, status: { not: 'cancelado' } } });
    if (active) throw new AppError('Este solar tiene un contrato. Cancela el contrato para liberarlo.');
  }
  // Las relaciones deben ser de la misma empresa.
  if (data.projectId && !(await prisma.project.findFirst({ where: { id: String(data.projectId), companyId } }))) throw new AppError('Proyecto no encontrado');
  if (data.planId && !(await prisma.insurancePlan.findFirst({ where: { id: String(data.planId), companyId } }))) throw new AppError('Plan no encontrado');
  if (data.routeId && !(await prisma.waterRoute.findFirst({ where: { id: String(data.routeId), companyId } }))) throw new AppError('Ruta no encontrada');
}

export async function saveRecord(req: NextRequest, r: Resource, name: string, auth: { companyId: string; session: AdminContext }, body: Record<string, unknown>, id?: string) {
  const current = id ? await delegate(r).findFirst({ where: { AND: [{ id }, scopeOf(r, name, auth.companyId)] } }) : null;
  if (id && !current) throw new AppError('Registro no encontrado', 404);
  const data = clean(r, body, !id);
  await rules(name, data, auth.companyId, current, auth.session.role);
  if (!id && r.companyScoped !== false) data.companyId = auth.companyId;
  if (!id && name === 'gastos') data.createdBy = auth.session.name;
  try {
    const record = id ? await delegate(r).update({ where: { id }, data }) : await delegate(r).create({ data });
    if (r.audit) await logAudit(req, `${name}.${id ? 'cambiado' : 'creado'}`, `${id ? 'cambió' : 'creó'} ${r.audit}: ${record[r.label ?? 'id'] ?? ''}${data.status && data.status !== current?.status ? ` (${data.status})` : ''}`);
    return record;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw new AppError('Ya existe un registro con esos datos', 409);
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') throw new AppError('El cliente elegido no existe');
    throw err;
  }
}

export async function deleteRecord(req: NextRequest, r: Resource, companyId: string, id: string) {
  const found = await delegate(r).findFirst({ where: { AND: [{ id }, r.companyScoped === false ? {} : { OR: [{ companyId }, ...(r.model === 'pendingItem' ? [{ companyId: null }] : [])] }] } });
  if (!found) throw new AppError('Registro no encontrado', 404);
  try {
    await delegate(r).delete({ where: { id } });
  } catch {
    throw new AppError('No se puede borrar porque ya se usó en otro lugar');
  }
  await logAudit(req, 'registro.borrado', `borró ${r.audit ?? r.model}: ${found[r.label ?? 'name'] ?? ''}`);
}
