// Prueba de punta a punta de los flujos del admin, contra una COPIA de la base.
//
// Uso:  npm run build && npm run probar
//
// Copia prisma/dev.db a prisma/prueba.db, levanta el sistema en el puerto 3100, hace las
// operaciones por la API como si fuera una persona y borra la copia al terminar.

import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFileSync, rmSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const PORT = 3100;
const URL_ = `http://localhost:${PORT}`;
const DB = 'file:./prueba.db';
copyFileSync('prisma/dev.db', 'prisma/prueba.db');
const db = new PrismaClient({ datasources: { db: { url: DB } } });
const password = randomBytes(12).toString('hex');
const hash = await bcrypt.hash(password, 10);
for (const role of ['owner', 'vendedor', 'caja', 'contador']) {
  await db.adminUser.create({ data: { id: `test-${role}`, email: `${role}@prueba.test`, name: `Prueba ${role}`, role, passwordHash: hash, companies: role === 'caja' ? 'agencia' : '*' } });
}

const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], { env: { ...process.env, DATABASE_URL: DB }, stdio: ['ignore', 'ignore', 'inherit'] });
let failed = 0, passed = 0;
const check = (name, cond, extra) => { cond ? passed++ : failed++; console.log(`${cond ? '  ✓' : '  ✗'} ${name}${cond ? '' : `  → ${JSON.stringify(extra)?.slice(0, 400)}`}`); return cond; };
const near = (a, b) => Math.abs(a - b) < 0.011;

const cookies = {};
async function call(role, company, method, path, body) {
  const res = await fetch(`${URL_}${path}`, {
    method, redirect: 'manual',
    headers: { ...(cookies[role] ? { cookie: cookies[role] } : {}), ...(company ? { 'x-empresa': company } : {}), ...(body && !(body instanceof FormData) ? { 'content-type': 'application/json' } : {}) },
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { s: res.status, d: data, cookie: res.headers.get('set-cookie') };
}
const A = (m, p, b) => call('owner', 'agencia', m, `/api/admin${p}`, b);
const R = (m, p, b) => call('owner', 'bienes-raices', m, `/api/admin${p}`, b);
const W = (m, p, b) => call('owner', 'agua', m, `/api/admin${p}`, b);

try {
  for (let i = 0; ; i++) {
    try { await fetch(`${URL_}/admin/login`); break; } catch { if (i > 60) throw new Error('El servidor no abrió'); await new Promise((r) => setTimeout(r, 500)); }
  }
  console.log('\nEntrada y permisos');
  check('sin sesión no se entra', (await call('nadie', 'agencia', 'GET', '/api/admin/invoices')).s === 401);
  for (const role of ['owner', 'vendedor', 'caja', 'contador']) {
    const r = await call(role, null, 'POST', '/api/admin/login', { email: `${role}@prueba.test`, password });
    cookies[role] = r.cookie?.split(';')[0];
    check(`entra ${role}`, r.s === 200 && cookies[role], r.d);
  }
  check('ve las tres empresas', (await A('GET', '/me')).d.companies?.length === 3);
  check('caja solo ve la agencia', (await call('caja', 'agencia', 'GET', '/api/admin/me')).d.companies?.length === 1);
  check('caja no entra a bienes raíces', (await call('caja', 'bienes-raices', 'GET', '/api/admin/invoices')).s === 403);
  check('empresa inventada se rechaza', (await call('caja', 'otra', 'GET', '/api/admin/invoices')).s === 403);
  for (const [role, method, path, body] of [['vendedor', 'POST', '/invoices', {}], ['vendedor', 'GET', '/receipts'], ['vendedor', 'GET', '/users'], ['caja', 'POST', '/invoices/x/void', { voidReason: 'x' }], ['caja', 'GET', '/dgii'], ['contador', 'POST', '/receipts', {}], ['contador', 'POST', '/r/gastos', {}], ['vendedor', 'PUT', '/companies', {}], ['vendedor', 'GET', '/r/secuencias'], ['vendedor', 'POST', '/import', {}]]) {
    const r = await call(role, 'agencia', method, `/api/admin${path}`, body);
    check(`${role} no puede ${method} ${path}`, r.s === 403, r);
  }

  console.log('\nFactura → cobro → anulación');
  const client = (await A('POST', '/clients', { name: 'Cliente de Prueba', document: '131246796', phone: '809-555-0000' })).d.client;
  check('crea cliente', client?.id, client);
  const items = [{ description: 'Servicio', unitPrice: 1180, quantity: 1, taxType: 'gravado' }, { description: 'Boleto', unitPrice: 5000, quantity: 1, taxType: 'exento' }, { description: 'Hotel', unitPrice: 1280, quantity: 1, taxType: 'hotel' }];
  const draft = async (over = {}) => (await A('POST', '/invoices', { clientId: client.id, docType: 'B01', items, total: 1, ...over })).d.invoice;
  const d1 = await draft();
  check('el servidor calcula el total, no el navegador', near(d1.total, 7460), d1);
  check('ITBIS y 10% de ley', near(d1.itbis, 360) && near(d1.serviceCharge, 100) && near(d1.exempt, 5000), d1);
  const e1 = (await A('POST', `/invoices/${d1.id}/emit`)).d.invoice;
  check('emite con NCF B01 de prueba', e1?.ncfNumber === 'B0100000001' && e1.isTest, e1);
  check('no se emite dos veces', (await A('POST', `/invoices/${d1.id}/emit`)).s >= 400);
  check('no se edita una emitida', (await A('PUT', `/invoices/${d1.id}`, { clientId: client.id, items })).s >= 400);
  const noRnc = (await A('POST', '/clients', { name: 'Sin RNC' })).d.client;
  const d2 = await draft({ clientId: noRnc.id });
  check('B01 sin RNC se rechaza', (await A('POST', `/invoices/${d2.id}/emit`)).s === 400);
  const many = await Promise.all((await Promise.all([1, 2, 3, 4].map(() => draft()))).map((d) => A('POST', `/invoices/${d.id}/emit`)));
  const ncfs = many.filter((r) => r.s === 200).map((r) => r.d.invoice.ncfNumber);
  check('emisiones simultáneas no repiten NCF', ncfs.length > 0 && new Set(ncfs).size === ncfs.length, many.map((r) => [r.s, r.d.error]));

  const over = await A('POST', '/receipts', { clientId: client.id, cash: 9000, applications: [{ invoiceId: e1.id, amount: 9000 }] });
  check('no se cobra más del saldo', over.s === 400, over);
  const r1 = (await A('POST', '/receipts', { clientId: client.id, cash: 3000, transfer: 1000, reference: 'T1', applications: [{ invoiceId: e1.id, amount: 4000 }] })).d.receipt;
  let inv = (await A('GET', `/invoices/${e1.id}`)).d.invoice;
  check('el recibo baja el saldo solo', inv?.status === 'pagada_parcial' && near(inv.amountPaid, 4000), inv);
  const r2 = await A('POST', '/receipts', { clientId: client.id, currency: 'USD', exchangeRate: 60, cash: 100, applications: [{ invoiceId: e1.id, amount: 3460 }] });
  inv = (await A('GET', `/invoices/${e1.id}`)).d.invoice;
  check('recibo en dólares paga el resto', inv.status === 'pagada', r2);
  const open = (await A('GET', `/receipts/open?clientId=${client.id}`)).d;
  check('lo que sobra queda a favor', open.credit?.length === 1 && near(open.credit[0].available, 100 - 3460 / 60), open.credit);
  const ap = await A('POST', `/receipts/${open.credit[0].id}/apply`, { applications: [{ invoiceId: many.find((r) => r.s === 200).d.invoice.id, amount: 1000 }] });
  check('el saldo a favor se aplica a otra factura', ap.s === 200, ap);
  const vr = await A('POST', `/receipts/${r1.id}/void`, { reason: 'Prueba', voidReason: 'Prueba' });
  inv = (await A('GET', `/invoices/${e1.id}`)).d.invoice;
  check('anular el recibo devuelve el saldo', vr.s === 200 && near(inv.amountPaid, 3460), vr);
  check('anular sin motivo se rechaza', (await A('POST', `/invoices/${e1.id}/void`, {})).s === 400);
  const v = await A('POST', `/invoices/${e1.id}/void`, { voidReason: 'Error en el nombre', creditNote: true });
  check('anula con nota de crédito B04', v.d.note?.ncfNumber === 'B0400000001', v);
  check('lo pagado vuelve a quedar a favor', (await A('GET', `/receipts/open?clientId=${client.id}`)).d.credit?.[0]?.available > 40);
  const usd = await A('POST', '/invoices', { clientId: client.id, docType: 'B02', currency: 'USD', items });
  check('factura en dólares exige tasa', usd.s === 400, usd);
  check('precio negativo se rechaza', (await A('POST', '/invoices', { clientId: client.id, items: [{ description: 'x', unitPrice: -5, quantity: 1 }] })).s === 400);

  console.log('\nCotización, caja y gastos');
  const q = (await A('GET', '/quotes')).d.quotes?.find((x) => x.status === 'aceptada') ?? (await A('GET', '/quotes')).d.quotes?.[0];
  const conv = await A('POST', `/quotes/${q?.id}/convert`, {});
  check('cotización pasa a factura (o dice por qué no)', conv.s < 300 || (conv.s < 500 && conv.d.error), conv);
  const g = await A('POST', '/r/gastos', { kind: 'compra', category: '02', concept: 'Papel', supplierName: 'Librería', supplierDoc: '101000001', ncf: 'B0100000077', itbis: 180, total: 1180, method: 'efectivo' });
  check('registra un gasto', g.s < 300 && near(g.d.item?.subtotal ?? g.d.record?.subtotal ?? 1000, 1000), g);
  const cash = (await A('GET', '/cash')).d;
  const expected = 500 + cash.dop.cash - cash.cashOut;
  const close = await A('POST', '/cash', { day: cash.day, opening: 500, dop: { 100: 3 }, usd: {} });
  check('cierra la caja y calcula la diferencia', close.s === 201 && near(close.d.close.difference, 300 - expected), close);
  check('no se cierra dos veces', (await A('POST', '/cash', { day: cash.day })).s === 409);

  console.log('\nImpuestos');
  const period = cash.day.slice(0, 7).replace('-', '');
  for (const f of ['606', '607', '608']) {
    const t = (await A('GET', `/dgii?period=${period}&format=${f}`)).d;
    const lines = String(t).trim().split('\r\n');
    check(`archivo ${f}: encabezado y cantidad de líneas`, lines[0].startsWith(`${f}|`) && Number(lines[0].split('|')[3]) === lines.length - 1, lines);
    if (f !== '608') check(`archivo ${f}: 23 columnas`, lines.slice(1).length > 0 && lines.slice(1).every((l) => l.split('|').length === 23), lines.slice(0, 3));
  }

  console.log('\nBienes raíces');
  const unsure = (await R('GET', '/r/solares')).d;
  const list = unsure.items ?? unsure.records ?? unsure.rows ?? [];
  const bad = list.find((l) => l.status === 'por_confirmar');
  check('lista los solares reales', list.length > 0, unsure);
  const plan = { clientId: client.id, price: 600000, separation: 50000, downPayment: 150000, downMonths: 2, installmentsNo: 24, annualRate: 12, lateFeePct: 5, graceDays: 5 };
  if (bad) check('no se vende un solar sin confirmar', (await R('POST', '/contracts', { ...plan, lotId: bad.id })).s === 400);
  const k = await R('POST', '/contracts', { ...plan, lotId: 'demo-s3' });
  check('crea el contrato', k.s === 201, k);
  check('no se vende dos veces el mismo solar', (await R('POST', '/contracts', { ...plan, lotId: 'demo-s3' })).s === 400);
  const full = (await R('GET', `/contracts/${k.d.contract.id}`)).d.contract;
  check('separación + 2 de inicial + 24 cuotas', full.installments?.length === 27, full.installments?.map((x) => x.kind));
  check('el capital de las cuotas suma el precio', near(full.installments.reduce((s, x) => s + x.capital, 0), 600000), full.installments);
  const first = full.installments[0];
  const pay = await R('POST', '/receipts', { clientId: client.id, cash: 50000, applications: [{ installmentId: first.id, amount: 50000 }] });
  check('cobra la separación', pay.s === 201, pay);
  check('otra empresa no ve el contrato', (await A('GET', `/contracts/${full.id}`)).s === 404);
  check('un recibo de la agencia no paga cuotas de bienes raíces', (await A('POST', '/receipts', { clientId: client.id, cash: 10, applications: [{ installmentId: full.installments[1].id, amount: 10 }] })).s === 404);
  const late = (await R('GET', '/receipts/open?clientId=demo-c10')).d.items;
  check('calcula la mora de las cuotas atrasadas', late?.some((x) => x.lateFee > 0), late?.slice(0, 2));
  const link = (await R('POST', `/contracts/${full.id}`, { action: 'enlace' })).d.path;
  const token = link?.split('/').pop();
  check('el cliente abre el enlace de firma', (await call(null, null, 'GET', `/api/firma/${token}`)).s === 200);
  check('firma', (await call(null, null, 'POST', `/api/firma/${token}`, { name: 'Cliente de Prueba', accept: true })).s === 200);
  check('no se firma dos veces', (await call(null, null, 'POST', `/api/firma/${token}`, { name: 'Otra Persona', accept: true })).s === 409);
  check('enlace inventado no abre', (await call(null, null, 'GET', `/api/firma/${'x'.repeat(32)}`)).s === 404);
  check('reparto de accionistas', (await R('GET', '/shareholders')).s === 200);

  console.log('\nAgua');
  const w0 = (await W('GET', '/water')).d;
  const bottle = w0.products.find((p) => p.id === 'demo-ag1');
  const noPrice = w0.products.find((p) => p.price === 0);
  check('producto sin precio no se vende', (await W('POST', '/water', { items: [{ productId: noPrice.id, quantity: 1 }], method: 'efectivo' })).s === 400);
  const sale = await W('POST', '/water', { items: [{ productId: bottle.id, quantity: 5, unitPrice: 1 }], method: 'efectivo', clientId: client.id, delivered: 5, returned: 2 });
  check('venta con precio del catálogo', sale.s === 201 && near(sale.d.invoice.total, 300), sale);
  let w1 = (await W('GET', '/water')).d;
  check('baja el inventario', w1.products.find((p) => p.id === bottle.id).stock === bottle.stock - 5);
  check('anota los botellones prestados', w1.bottles.find((b) => b.id === client.id)?.lent === 3, w1.bottles);
  const vw = await W('POST', `/invoices/${sale.d.invoice.id}/void`, { voidReason: 'Prueba' });
  w1 = (await W('GET', '/water')).d;
  check('anular la venta devuelve el inventario', vw.s === 200 && w1.products.find((p) => p.id === bottle.id).stock === bottle.stock, vw);
  check('fiado sin cliente se rechaza', (await W('POST', '/water', { items: [{ productId: bottle.id, quantity: 1 }], method: 'credito' })).s === 400);

  console.log('\nSeguros, visas, importar, documentos');
  const b1 = await A('POST', '/bill', { kind: 'poliza', id: 'demo-po1' });
  check('la póliza se factura', b1.s === 201, b1);
  check('y no dos veces', (await A('POST', '/bill', { kind: 'poliza', id: 'demo-po1' })).s === 400);
  check('la asesoría se factura', (await A('POST', '/bill', { kind: 'asesoria', id: 'demo-ad1' })).s === 201);
  const form = await A('POST', '/r/formularios', { type: 'DS160', name: 'Prueba' });
  const vf = await db.visaForm.findFirst({ orderBy: { createdAt: 'desc' } });
  check('crea formulario de visa con enlace', form.s < 300 && vf?.token?.length >= 30, form);
  if (vf) {
    check('guarda el avance', (await call(null, null, 'POST', `/api/formularios/${vf.token}`, { data: { apellidos: 'Prueba' } })).s === 200);
    check('no se envía incompleto', (await call(null, null, 'POST', `/api/formularios/${vf.token}`, { data: { apellidos: 'Prueba' }, submit: true, consent: true })).s === 400);
  }
  console.log('\nAdministrar formularios');
  const tplList = await A('GET', '/form-templates');
  const ds = tplList.d.templates?.find((t) => t.id === 'DS160');
  check('trae los 3 formularios de ITMS Plus', tplList.d.templates?.length >= 3 && ds?.code === 'DITAROSTOURS-DS-160' && ds.flag === 'us' && ds.questions > 100, tplList.d);
  const dsFull = (await A('GET', '/form-templates/DS160')).d.template;
  check('vendedor ve las preguntas', (await call('vendedor', 'agencia', 'GET', '/api/admin/form-templates/DS160')).s === 200);
  check('vendedor no las cambia', (await call('vendedor', 'agencia', 'PUT', '/api/admin/form-templates/DS160', dsFull)).s === 403);
  const dsEdited = { ...dsFull, sections: dsFull.sections.map((sec, i) => (i === 0 ? { ...sec, fields: [...sec.fields, { label: 'Pregunta nueva de prueba', type: 'yesno', required: false }] } : sec)) };
  check('la Administradora agrega una pregunta', (await A('PUT', '/form-templates/DS160', dsEdited)).s === 200);
  const dsAfter = (await A('GET', '/form-templates/DS160')).d.template;
  const dsNueva = dsAfter.sections[0].fields.at(-1);
  check('la pregunta queda guardada con su clave', dsNueva?.label === 'Pregunta nueva de prueba' && /^p_/.test(dsNueva.key) && dsAfter.sections[0].fields[0].key === dsFull.sections[0].fields[0].key, dsNueva);
  check('una pregunta vacía se rechaza', (await A('PUT', '/form-templates/DS160', { ...dsFull, sections: [{ title: 'X', fields: [{ label: '' }] }] })).s === 400);
  const ntpl = await A('POST', '/form-templates', { code: 'prueba mexico', name: 'Visa de prueba' });
  check('crea un formulario nuevo', ntpl.s === 201, ntpl.d);
  check('sin publicar, el enlace general no abre', (await call(null, null, 'GET', `/api/formularios/inicio/${ntpl.d.template?.id}`)).s === 404);
  check('no se publica sin preguntas', (await A('PUT', `/form-templates/${ntpl.d.template?.id}`, { code: 'PRUEBA-MEXICO', name: 'Visa de prueba', published: true, sections: [{ title: 'A', fields: [] }] })).s === 400);
  const gen = await call(null, null, 'POST', '/api/formularios/inicio/DS160', { nombres: 'Ana', apellidos: 'Prueba', telefono: '809-555-0000', email: 'ana@prueba.test' });
  check('el enlace general crea la solicitud', gen.s === 201 && gen.d.token?.length >= 30, gen.d);
  const genOpen = await call(null, null, 'GET', `/api/formularios/${gen.d.token}`);
  check('ya trae el nombre y la pregunta nueva', genOpen.d.data?.nombres === 'Ana' && genOpen.d.data?.apellidos === 'Prueba' && genOpen.d.form?.sections?.[0]?.fields?.some((f) => f.key === dsNueva?.key), genOpen.d.data);
  await call(null, null, 'POST', `/api/formularios/${gen.d.token}`, { data: { [dsNueva.key]: 'Tal vez', sexo: 'Femenino' } });
  const genSaved = await db.visaForm.findFirst({ where: { token: gen.d.token } });
  check('una respuesta fuera de las opciones no se guarda', genSaved?.data?.[dsNueva.key] === undefined && genSaved?.data?.sexo === 'Femenino', genSaved?.data);
  let genLimited = false;
  for (let i = 0; i < 6; i++) if ((await call(null, null, 'POST', '/api/formularios/inicio/DS160', { nombres: 'Otro', apellidos: 'Más', telefono: '8095550000' })).s === 429) genLimited = true;
  check('el enlace general tiene límite de solicitudes', genLimited);
  check('no se borra un formulario con solicitudes', (await A('DELETE', '/form-templates/DS160')).s === 400);
  check('se borra uno sin usar', (await A('DELETE', `/form-templates/${ntpl.d.template?.id}`)).s === 200);
  const imp = await A('POST', '/import', { type: 'clientes', rows: [{ legacyCode: 'Z1', name: 'Importado Uno', document: '001-0000000-1' }, { legacyCode: 'Z1', name: 'Importado Uno', phone: '809' }, { name: '' }] });
  check('importa sin duplicar', imp.d.nuevo === 1 && imp.d.actualizado === 1 && imp.d.omitido === 1, imp);
  const impK = await R('POST', '/import', { type: 'contratos', rows: [{ client: 'Importado Dos', project: '0004', lot: '9 Z', balance: '100,000.00', monthly: '7,500', nextDue: '15/01/2027' }] });
  check('importa un contrato con su saldo', impK.d.nuevo === 1, impK);
  const impS = [{ client: 'Importado Uno', reference: 'B0200000001', balance: '1,500', date: '01/02/2025' }];
  await A('POST', '/import', { type: 'saldos', rows: impS });
  check('importar saldos dos veces no duplica', (await A('POST', '/import', { type: 'saldos', rows: impS })).d.omitido === 1);
  const fd = new FormData(); fd.set('clientId', client.id); fd.set('file', new File(['<script>'], 'foto.png', { type: 'image/png' }));
  check('un archivo disfrazado se rechaza', (await A('POST', '/documents', fd)).s === 400);
  const fd2 = new FormData(); fd2.set('clientId', client.id); fd2.set('file', new File(['%PDF-1.4 prueba'], 'a.pdf', { type: 'application/pdf' }));
  const doc = await A('POST', '/documents', fd2);
  check('sube un PDF', doc.s === 201, doc);
  check('y lo descarga con sesión', String((await A('GET', `/documents/${doc.d.id}`)).d).startsWith('%PDF'));
  check('borra el PDF', (await A('DELETE', `/documents/${doc.d.id}`)).s === 200);

  console.log('\nModo real y demás pantallas');
  check('no sale del modo prueba sin RNC ni secuencia', (await R('PUT', '/companies', { name: 'Bienes Raíces', itbisRate: 18, serviceRate: 10, testMode: false })).s === 400);
  const gets = { agencia: ['/dashboard', '/reports', '/bookings', '/sales-board', '/vouchers', '/commissions', '/calendar', '/messages', '/receivables', '/audit', '/summary', '/destinations', '/products', '/r/secuencias', '/r/tasas', '/r/pendientes', '/r/planes', '/r/polizas', '/r/asesorias', `/clients/${client.id}`, `/receipts/${r1.id}`, '/dgii'], 'bienes-raices': ['/summary', '/calendar', '/messages', '/receivables', '/reports', '/contracts', '/r/proyectos', '/r/prospectos', '/dgii'], agua: ['/summary', '/r/rutas', '/r/clientes-agua', '/messages', '/reports', '/calendar'] };
  for (const [company, paths] of Object.entries(gets)) for (const p of paths) { const r = await call('owner', company, 'GET', `/api/admin${p}`); if (r.s !== 200) check(`${company} ${p}`, false, r); else passed++; }
  for (const p of ['/', '/destinos', '/hoteles', '/excursiones', '/reservas', '/contacto', '/auth/login', '/admin/login']) { const r = await call(null, null, 'GET', p); if (r.s !== 200) check(p, false, r.s); else passed++; }
} catch (err) {
  failed++; console.error('\nSe detuvo:', err);
} finally {
  server.kill();
  await db.$disconnect();
  await new Promise((r) => setTimeout(r, 800));
  for (const f of ['prisma/prueba.db', 'prisma/prueba.db-journal']) rmSync(f, { force: true });
}
console.log(`\n${passed} bien, ${failed} mal`);
process.exit(failed ? 1 : 0);
