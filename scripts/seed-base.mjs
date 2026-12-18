// Carga los datos REALES que ya se conocen (sacados de ITMS Plus) y la lista de lo que falta.
//
// Uso:  node scripts/seed-base.mjs
//
// Se puede correr las veces que haga falta: solo agrega lo que no exista, nunca pisa lo que
// ya se corrigió en el sistema.

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const day = (d) => new Date(`${d}T12:00:00-04:00`);
const once = (model, id, data) => prisma[model].upsert({ where: { id }, update: {}, create: { id, ...data } });

// ── Empresas ──
const old = await prisma.companySettings.findFirst();
await once('company', 'agencia', { name: "D'Itaros Tours", kind: 'agencia', legalName: old?.legalName ?? "D'Itaros Tours", rnc: old?.rnc, address: old?.address, logoUrl: old?.logoUrl ?? '/images/empresas/ditaros-tours.png', itbisRate: old?.itbisRate ?? 0.18, sort: 0 });
await once('company', 'bienes-raices', { name: 'Bienes Raíces', kind: 'inmuebles', logoUrl: '/images/empresas/bienes-raices.png', sort: 1 });
await once('company', 'agua', { name: 'Agua La Castellana', kind: 'agua', logoUrl: '/images/empresas/agua-la-castellana.png', sort: 2 });
// Logos: solo se ponen si la empresa todavía no tiene uno.
for (const [id, logoUrl] of [['agencia', '/images/empresas/ditaros-tours.png'], ['bienes-raices', '/images/empresas/bienes-raices.png'], ['agua', '/images/empresas/agua-la-castellana.png']]) {
  await prisma.company.updateMany({ where: { id, OR: [{ logoUrl: null }, { logoUrl: '' }] }, data: { logoUrl } });
}

// ── Comprobantes ── las de prueba se usan ya; las reales esperan al contador.
const LABEL = { B01: 'Factura de crédito fiscal', B02: 'Factura de consumo', B04: 'Nota de crédito', B14: 'Régimen especial', B15: 'Gubernamental' };
for (const company of ['agencia', 'bienes-raices', 'agua']) {
  for (const [type, label] of Object.entries(LABEL)) await once('ncfSequence', `prueba-${company}-${type}`, { companyId: company, type, label, isTest: true, notes: 'Para ensayar. No es de la DGII.' });
}
const REAL = [
  ['B01', 415, 426, '2027-12-31', 'ITMS Plus iba por el 414. Quedan 12 autorizados.'], ['B02', 2460, null, null, 'ITMS Plus iba por el 2459.'],
  ['B04', 1, null, null, 'Sin uso en ITMS Plus.'], ['B14', 1, null, '2024-12-31', 'Vencida en ITMS Plus. Pedir otra si hace falta.'], ['B15', 1, null, '2024-12-31', 'Vencida en ITMS Plus. Pedir otra si hace falta.'],
];
for (const [type, next, last, expires, note] of REAL) {
  await once('ncfSequence', `real-agencia-${type}`, { companyId: 'agencia', type, label: LABEL[type], next, last, expiresAt: expires ? day(expires) : null, active: false, isTest: false, notes: `${note} Confirmar el último usado el día del cambio.` });
}

await once('exchangeRate', 'itms-62', { value: 62, notes: 'La que tenía ITMS Plus. Actualizar.' });

// ── Bienes raíces ──
const PROJECTS = `0022 BRISAS DE DON JUAN;0007 CIUDAD PLENA;0032 CIUDAD PLENA ADA;0031 CIUDAD PLENA JUAN JOSE;0034 CIUDAD PLENA LOS MATEO;0033 CIUDAD PLENA RUBEN DARIO;0036 COMERCIAL CANDELARIO;0037 DON AMADO 2;0038 DON AMADO III;0018 DON GREGORIO;0028 DON JUAN 1;0011 DON JUAN 10;0008 DON JUAN 2;0041 DON JUAN 3;0030 DON JUAN 4;0026 DON JUAN 5;0027 DON JUAN 7;0016 DON JUAN 8;0045 DON SILVIO;0013 DOÑA CARIDAD;0021 DOÑA CELIA;0039 DOÑA ELVIRA;0012 DOÑA FLORA;0004 EL OASIS;0005 GRAN PRADERA;0001 INMOBILIARIA DOÑA LUCILA I, SRL;0002 INMOBILIARIA DOÑA LUCILA II, SRL;0003 INMOBILIARIA DOÑA LUCILA III, SRL;0024 ISABEL;0019 LA PALOMA;0017 LECHERIA;0040 LECHERIA;0025 LLANO DE DIOS;0014 LLANURA DEL ESTE;0015 LOS BRITOS;0006 PRADERA DEL CIELO;0042 PRADERA DEL CIELO 2;0023 PRADERA VERDE;0035 PRESTAMOS;0044 PROYECTO RESIDECIAL ISAIAS;0047 RESIDENCIAL EL ISLOTE;0020 SAN JOSÉ;0010 SILFRIDO;0043 URBANIZACIÓN SOL;0046 VERDOR PROYECTO RESIDENCIAL`.split(';');
for (const p of PROJECTS) {
  const code = p.slice(0, 4), name = p.slice(5);
  await prisma.project.upsert({
    where: { companyId_code: { companyId: 'bienes-raices', code } }, update: {},
    create: { id: `itms-${code}`, companyId: 'bienes-raices', code, name, legalEntity: name.endsWith('SRL') ? name : null, notes: ['0017', '0040'].includes(code) ? 'Hay dos proyectos LECHERIA en ITMS Plus. Confirmar si son el mismo.' : null },
  });
}

const doñaLucila = await prisma.project.findUnique({ where: { companyId_code: { companyId: 'bienes-raices', code: '0001' } } });
const LOTS = 'N;Q;1 G,I,T;10 J;11 B,D;12 K,O;14 F,L,O,Q;15 H,Ñ,O;16 B,M,N,O;17 B,Ñ;18 K,L;2 D,K;20 K;21 G;22 G;23 K;3 B,L,Q,S,U;4 D,I,P,U;5 N,U;6 F,I,K;7 E,P;8 E,Q;9 I,L,R'.split(';').flatMap((x) => {
  const [number, blocks] = x.split(' ');
  return blocks ? blocks.split(',').map((b) => ({ code: `${number} ${b}`, block: b })) : [{ code: x, block: x }];
});
LOTS.push({ code: '106 y 107', block: null, parcel: '1 REF. 247', cadastre: '2', price: 1296000 }, { code: '135 y 136', block: null, price: 1445796 });
for (const [i, lot] of LOTS.entries()) {
  if (await prisma.lot.findFirst({ where: { projectId: doñaLucila.id, code: lot.code } })) continue;
  await once('lot', `itms-solar-${String(i).padStart(2, '0')}`, { ...lot, companyId: 'bienes-raices', projectId: doñaLucila.id, status: 'por_confirmar' });
}

// ── Agua ── sin precio: no se pueden vender hasta que la administradora lo diga.
for (const [code, description] of [['AG-01', 'Botellón de agua'], ['AG-02', 'Botellón nuevo (con envase)'], ['AG-03', 'Fardo de botellitas'], ['AG-04', 'Funda de hielo']]) {
  await prisma.product.upsert({ where: { companyId_code: { companyId: 'agua', code } }, update: {}, create: { companyId: 'agua', code, description, category: 'Agua', price: 0, trackStock: true } });
}

// ── Lo que falta ── [id, empresa, área, qué, detalle, quién, prioridad, para cuándo]
const A = 'Administradora', K = 'Contador', V = 'Kevin';
const PENDING = [
  ['ncf-ultimo', 'agencia', 'Facturación', 'Último NCF usado el día del cambio', 'ITMS Plus iba por B01 414 y B02 2459. Confirmar el número exacto antes de activar las secuencias reales.', A, 'alta', '2026-12-29'],
  ['ncf-autorizacion', 'agencia', 'Facturación', 'Autorización de NCF de la DGII', 'Foto o PDF de la última autorización de B01, B02 y B04. Solo quedan 12 comprobantes B01.', A, 'alta', '2026-12-21'],
  ['rnc-agencia', 'agencia', 'Empresa', 'RNC, razón social, dirección, teléfono y logo de la agencia', 'Salen en todas las facturas. Se ponen en Configuración.', A, 'alta', '2026-12-19'],
  ['rnc-inmob', 'bienes-raices', 'Empresa', 'RNC y razón social de bienes raíces', '¿Factura con el RNC de la agencia o cada inmobiliaria (Doña Lucila I, II y III) tiene el suyo? Si son distintos, cada una lleva sus propias secuencias.', A, 'alta', '2026-12-29'],
  ['rnc-agua', 'agua', 'Empresa', 'RNC y datos de Agua La Castellana', 'Saber si tiene RNC propio o factura con el de la agencia.', A, 'media', '2027-01-15'],
  ['exportar-clientes', null, 'Datos', 'Exportar los clientes de ITMS Plus', 'Clientes → Exportar (unos 2,380). El archivo se sube en Importar datos.', A, 'alta', '2026-12-23'],
  ['exportar-productos', 'agencia', 'Datos', 'Exportar los productos de ITMS Plus', 'Unos 389 productos con su precio y clase.', A, 'alta', '2026-12-23'],
  ['exportar-contratos', 'bienes-raices', 'Datos', 'Exportar los clientes con saldo de bienes raíces', 'Unos 115 clientes: cuánto deben, cuota mensual y próximo vencimiento.', A, 'alta', '2026-12-28'],
  ['cxc', 'agencia', 'Datos', 'Revisar las cuentas por cobrar viejas', 'ITMS Plus muestra unas 1,547 facturas pendientes, muchas ya pagadas. Marcar cuáles se deben de verdad; solo esas se importan.', A, 'alta', '2026-12-28'],
  ['guardar-historial', null, 'Datos', 'Guardar el historial de facturas, recibos y reportes', 'Exportar todo lo posible antes de que ITMS Plus se apague. La DGII puede pedir documentos de años anteriores.', A, 'alta', '2026-12-29'],
  ['itbis', 'agencia', 'Impuestos', 'Qué lleva ITBIS y qué es exento', 'Boletos, hoteles (¿10% de ley?), seguros, excursiones, asesorías y comisiones. El sistema trae una propuesta que hay que confirmar.', K, 'alta', '2026-12-22'],
  ['itbis-agua', 'agua', 'Impuestos', 'Si el agua y el hielo llevan ITBIS', null, K, 'media', '2027-01-15'],
  ['itbis-solares', 'bienes-raices', 'Impuestos', 'Cómo se factura la venta de un solar', 'Si la venta, los intereses y la mora llevan NCF, de qué tipo y si son exentos.', K, 'alta', '2026-12-29'],
  ['formatos', null, 'Impuestos', 'Revisar los archivos 606, 607 y 608', 'Probar el primero en la herramienta de validación de la DGII antes de presentarlo.', K, 'media', '2027-01-12'],
  ['ecf', null, 'Impuestos', 'Factura electrónica: fecha, certificado y proveedor', 'Confirmar cuándo les toca, sacar el certificado digital y elegir un proveedor autorizado con API.', K, 'alta', '2027-01-15'],
  ['usuarios', null, 'Usuarios', 'Quién va a usar el sistema y qué hace cada quien', 'Nombre, correo, rol (ventas, caja, contabilidad) y empresas. Se crean en Configuración.', A, 'alta', '2026-12-21'],
  ['facturas-muestra', 'agencia', 'Facturación', 'Dos o tres facturas viejas de muestra', 'Una de hotel, una de boleto y una de seguro, para comparar los cálculos con los del sistema nuevo.', A, 'media', '2026-12-21'],
  ['planes-seguro', 'agencia', 'Seguros', 'Planes de seguro, aseguradora, precio y costo', null, A, 'media', '2027-01-08'],
  ['comision', 'agencia', 'Comisiones', 'Cómo se calculan las comisiones', 'Hoy el sistema usa un % sobre la ganancia de las facturas cobradas.', A, 'media', '2027-01-29'],
  ['visas', 'agencia', 'Visas', 'Revisar las preguntas de los formularios de visa', 'DS-160, Schengen y Canadá.', A, 'media', '2027-01-15'],
  ['precios-solares', 'bienes-raices', 'Solares', 'Precio, medidas y estado de los solares', 'Hay 54 solares de Doña Lucila I cargados «por confirmar»; solo dos tienen precio. Faltan los de los otros 44 proyectos.', A, 'alta', '2027-01-08'],
  ['mora', 'bienes-raices', 'Contratos', 'Interés, mora, días de gracia y planes A, B y C', 'Qué porcentaje se cobra y cómo son los planes de pago que ofrecen.', A, 'alta', '2027-01-08'],
  ['contrato-modelo', 'bienes-raices', 'Contratos', 'Modelo del contrato de venta', 'El Word que usa el abogado. La firma por enlace sirve de constancia; el valor legal lo confirma el abogado.', A, 'media', '2027-01-15'],
  ['accionistas', 'bienes-raices', 'Reportes', 'Qué debe llevar el informe de accionistas', 'Cada cuánto se entrega, quiénes son y qué porcentaje tiene cada uno.', A, 'baja', '2027-01-22'],
  ['precios-agua', 'agua', 'Productos', 'Precios de botellones, fardos y hielo', 'Incluir si hay precio distinto para colmados o por cantidad.', A, 'alta', '2027-01-08'],
  ['reparto-agua', 'agua', 'Reparto', 'Cómo se reparte el agua', 'Rutas, choferes, días, clientes fijos y si se cobra depósito por el envase.', A, 'media', '2027-01-15'],
  ['inventario-agua', 'agua', 'Inventario', 'Conteo inicial de inventario y botellones prestados', null, A, 'media', '2027-01-15'],
  ['hosting', null, 'Publicación', 'Dónde publicar el sistema y con qué dominio', 'El dominio, el hosting y el certificado de ditarostours.net vencen el 9 de enero de 2027. Saber a nombre de quién está el dominio.', V, 'alta', '2026-12-22'],
  ['whatsapp', null, 'Avisos', 'Cuenta de WhatsApp Business de Meta', 'Para que los avisos salgan solos. Mientras tanto se envían con un clic.', A, 'media', '2027-02-05'],
  ['correo', null, 'Avisos', 'Correo para enviar facturas y recibos', null, A, 'media', '2027-02-05'],
  ['pagos', 'agencia', 'Pagos', 'Cuenta de comercio para cobrar con tarjeta en la web', 'Azul o CardNet, con los datos de prueba para conectarlo.', A, 'media', '2027-02-12'],
  ['agt', 'agencia', 'Catálogo', 'Preguntar a Viajes AGT si tienen conexión para sus paquetes', 'API o archivo de precios. No se copian de su página sin permiso.', A, 'baja', '2027-02-12'],
];
for (const [id, companyId, area, title, detail, who, priority, due] of PENDING) await once('pendingItem', `pend-${id}`, { companyId, area, title, detail, who, priority, dueDate: day(due) });

const [lots, projects, pendings] = await Promise.all([prisma.lot.count({ where: { companyId: 'bienes-raices' } }), prisma.project.count(), prisma.pendingItem.count({ where: { status: 'pendiente' } })]);
console.log(`Listo: 3 empresas, ${projects} proyectos, ${lots} solares, secuencias NCF, productos de agua y ${pendings} datos pendientes.`);
await prisma.$disconnect();
