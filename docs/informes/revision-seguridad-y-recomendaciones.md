# D'Itaros Tours: seguridad, lo que falta y recomendaciones

Revisión del repo `Dictaro-Tours` (commit `24a34be`) y del PDF "Interfaz de dctaro tours" (sistema anterior). Fecha: 2 de octubre de 2026.

---

## 1. Problemas de seguridad

Están ordenados del más grave al menos grave.

### 🔴 1.1 Cualquiera puede apoderarse de la cuenta de un cliente existente
**Dónde:** `src/app/api/cliente/registro/route.ts` (líneas 19-29) y `src/lib/clientLink.ts`.

Cuando alguien se registra con un correo que ya existe pero que **no tiene contraseña**, el sistema le pone la contraseña nueva a esa cuenta y le da acceso a todo su historial. Las cuentas sin contraseña son la mayoría: todos los clientes que crea el admin y todos los que reservaron como invitados.

**Cómo se explota:** el atacante se registra con `cliente@ejemplo.com` sin demostrar que ese correo es suyo. Luego entra a `/cliente` y ve las reservas, cotizaciones, facturas y pagos de esa persona, además de su teléfono (`src/app/api/cliente/bookings/route.ts`).

**Arreglo:** exigir verificación del correo. Se puede enviar un enlace o código por email antes de vincular una cuenta existente, o al menos antes de mostrar el historial.

### 🔴 1.2 Las dependencias tienen vulnerabilidades conocidas (1 crítica, 6 altas)
`npm audit` reporta problemas en **Next.js 14.2.35**: varios DoS en Server Components y en el optimizador de imágenes, un SSRF, cache poisoning y XSS en casos específicos. También en **Prisma 6.19** (`@prisma/config`, `deepmerge-ts`), `d3-color` y `nanoid`.

**Arreglo:** subir Next.js a la versión parcheada más reciente (es un cambio mayor, así que hay que probarlo) y correr `npm audit fix` para lo que no rompe nada.

### 🟠 1.3 El rol "vendedor" puede hacer casi todo
**Dónde:** solo 3 rutas de `src/app/api/admin/` verifican el rol: anular facturas, cuentas por cobrar y configuración de la empresa. Las otras 18 solo comprueban que haya una sesión iniciada.

Un vendedor puede, sin restricción:
- crear y emitir facturas y registrar pagos (`invoices/route.ts`, `invoices/[id]/emit`, `invoices/[id]/payments`);
- borrar clientes, productos, destinos y reservas;
- ver en el dashboard el total de dinero cotizado (`dashboard/route.ts`).

**Arreglo:** decidir con la dueña qué puede hacer cada rol y aplicar `requireRole(...)` en cada ruta. Ocultar los botones en la pantalla no basta.

### 🟠 1.4 Las sesiones de admin no se pueden revocar
**Dónde:** `src/lib/adminAuth.ts`. El token firmado dura 7 días y lleva el rol adentro. Si despides a un empleado, le cambias el rol o le borras la cuenta, su sesión sigue funcionando con los permisos viejos hasta que caduque, porque el middleware no consulta la base de datos.

**Arreglo:** en `requireRole`, confirmar contra la base de datos que el usuario existe y tiene ese rol. También conviene agregar un campo `active` a `AdminUser` y una "versión de sesión" para poder cerrar sesiones a la fuerza.

### 🟠 1.5 No hay límite de intentos (fuerza bruta y abuso)
No existe ningún rate limiting en:
- `/api/admin/login` y `/api/cliente/login`, donde se pueden probar contraseñas sin límite;
- `/api/chat`, que acepta cualquier cantidad y longitud de mensajes y los envía a la API de Anthropic. Alguien podría generar una factura alta de la API;
- `/api/bookings`, que permite crear reservas y clientes basura en masa.

**Arreglo:** limitar por IP y por cuenta (por ejemplo con Upstash Ratelimit o un middleware propio), y poner topes al chat de unos 20 mensajes y 2 000 caracteres por mensaje. Agregar CAPTCHA (Turnstile) a reservas y registro.

### 🟡 1.6 El público decide el precio de la reserva
**Dónde:** `src/app/api/bookings/route.ts`. El `total` viene del navegador y se guarda tal cual. Si `type = 'quote'`, además se crea una cotización con ese monto. Alguien puede mandar una reserva de Punta Cana por RD$1.

**Arreglo:** calcular el total en el servidor a partir del producto, hotel o excursión y los pasajeros, o guardarlo marcado como "precio referencial sin confirmar".

### 🟡 1.7 Otros detalles menores
- **Pagos duplicados por carrera:** `invoices/[id]/payments/route.ts` lee el saldo y luego escribe, sin transacción. Dos pagos simultáneos pueden pasar del total. La solución es usar `prisma.$transaction` con la verificación adentro.
- **Faltan cabeceras de seguridad** en `next.config.mjs`: CSP, `X-Frame-Options`, `Strict-Transport-Security` y `Referrer-Policy`.
- **Validación de entradas:** ninguna ruta valida formato ni tamaño (emails, longitudes, números negativos en cantidades). Lo recomendable es usar `zod` en todas.
- **Contraseñas:** mínimo de 8 caracteres y nada más. Faltan "olvidé mi contraseña" y la verificación en dos pasos (2FA) para la cuenta owner.
- **No hay bitácora de auditoría:** no queda registro de quién emitió, anuló o cobró una factura. En un sistema contable esto es necesario.
- **SQLite en producción:** el archivo `dev.db` no sirve en hosting serverless (Vercel/Render) y no tiene respaldos.

### ✅ Lo que ya está bien hecho
- Las contraseñas se guardan con bcrypt.
- Las cookies son `httpOnly` y `secure`.
- Las firmas HMAC se comparan en tiempo constante.
- El login usa el mismo mensaje de error exista o no la cuenta.
- Los tokens de cliente y de admin no se pueden intercambiar.
- No hay secretos en el repo, porque `.env` está ignorado.
- Las facturas emitidas no se pueden editar ni borrar, solo anular.
- El pago con tarjeta es simulado y **no guarda números de tarjeta**. Esto es correcto y debe seguir así: cuando se cobre de verdad, que lo maneje una pasarela como Azul, CardNet o Stripe y que la tarjeta nunca pase por el servidor.

---

## 2. Comparación con el sistema anterior (PDF)

El sistema anterior es una plataforma de varios negocios: D'Itaros Tours, Calendario, Seguros, Agua La Castellana, Bienes Raíces, Impuestos, Contabilidad y Configuración. Para la agencia, su menú tiene lo siguiente:

| Sistema anterior | Proyecto nuevo | Estado |
|---|---|---|
| Productos y Servicios (código, descripción, precio, exportar/imprimir) | Productos | ✅ Existe. Falta exportar a Excel/PDF |
| Clientes | Clientes | ✅ |
| Clases | (categoría de producto) | ⚠️ Parcial |
| Asesoría Migratoria | No existe | ❌ Es un servicio real del negocio (visas, cambios de estatus, citas consulares) |
| Administración de Formularios / Documentos | No existe | ❌ Expedientes y documentos por cliente (pasaportes, formularios de visa) |
| Administración de NCF | Campos `ncfType`/`ncfNumber` vacíos | ❌ Pendiente: va a e-CF (ver sección 4) |
| Reservaciones | Reservas (las que entran desde la web) | ⚠️ Faltan reservas creadas por el admin, con proveedor, localizador y costo |
| Facturación | Facturas | ✅ Borrador → emitida → pagada/anulada |
| Cotizaciones | Cotizaciones | ✅ Con conversión a factura |
| Entrada de Facturas (de proveedores) | No existe | ❌ Facturas de compra: hoteles, aerolíneas, operadores |
| Cuentas por Cobrar | Cuentas por cobrar | ✅ |
| Recibos de Ingreso | Pagos (sin recibo imprimible) | ⚠️ Falta generar e imprimir el recibo |
| Vouchers de Hotel | No existe | ❌ Muy usado en una agencia |
| Re-imprimir / Anular Facturas | Anular ✅, imprimir/PDF ❌ | ⚠️ No hay PDF de factura |
| Diario de Informes Auxiliares / Informes Generales | Dashboard básico | ⚠️ Faltan reportes de ventas por período, por vendedor y por producto |
| Calendario (estados: Pagado, En Agenda, Realizado, En Revisión, No Programado, Cancelado, Confirmado) | `/calendario` es público, de salidas | ❌ Falta un calendario interno de servicios con esos estados |
| Impuestos DGII-606 / 607 / 608 | No existe | ❌ Reportes fiscales mensuales (compras, ventas, anulaciones) |
| Seguros (planes, cotizaciones, facturación, CxC) | No existe | ❓ ¿Va en este sistema? |
| Agua, Bienes Raíces, Contabilidad | No existe | ❓ Son otros negocios; ¿entran en este proyecto? |

---

## 3. Qué le falta (priorizado)

**Antes de abrir al público:**
1. Corregir los puntos 1.1 a 1.5.
2. Pasar a Postgres (Neon, por ejemplo) con migraciones (`prisma migrate`) y respaldos automáticos.
3. Generar PDF de facturas, cotizaciones y recibos con el logo y los datos de la empresa.
4. Enviar correos (confirmación de reserva, cotización, factura, verificación de cuenta), por ejemplo con Resend.
5. Cambiar el número de WhatsApp de ejemplo (`+1 (809) 555-1234`) en el chat y en el sitio.

**Para reemplazar el sistema anterior:**
6. Facturación electrónica e-CF mediante un proveedor certificado (ver sección 4).
7. Reportes 606 / 607 / 608 exportables en el formato de la DGII.
8. Vouchers de hotel.
9. Facturas de proveedores y costo de cada venta, para conocer el margen.
10. Reservas internas y un calendario de servicios con estados.
11. Exportar listados a Excel.
12. Bitácora de auditoría.

**Después:**
13. Expedientes de asesoría migratoria con carga de documentos.
14. Pagos reales en línea (depósito del 30%) con una pasarela local.
15. Pruebas automáticas e integración continua (GitHub Actions) para que cada cambio se valide antes de publicarse.

---

## 4. Recomendaciones generales

1. **La e-CF es lo más urgente del negocio.** Según `REQUISITOS-FACTURACION-ADMIN.md`, los comprobantes NCF tipo B en papel dejan de valer el **1 o el 15 de noviembre de 2026**, según el tamaño del contribuyente. Eso es dentro de 4 a 6 semanas. El sistema anterior ("Administración de NCF") quedará obsoleto para facturar. Hay que decidir **esta semana** con tu tía qué proveedor de e-CF usar y si el sistema anterior ya lo resuelve. Si el anterior se pone al día, se puede seguir facturando ahí mientras el nuevo madura.
2. **No hay que replicar todo el sistema anterior.** Recomiendo que este proyecto cubra **solo la agencia**: web pública, reservas, cotizaciones, facturas, vouchers y reportes. Seguros, agua, bienes raíces y contabilidad general pueden quedarse en el sistema actual o en un software contable aparte.
3. **Primero la seguridad, después las funciones nuevas.** El punto 1.1 expone datos personales y financieros de los clientes. Se arregla en poco tiempo.
4. **Trabajar con PRs pequeños** en lugar de commits grandes, para poder revisar y revertir cada cambio.
5. **Migrar los datos del sistema anterior** (productos, clientes y saldos pendientes) con un script de importación desde Excel/CSV cuando el nuevo esté listo.

### Siguiente paso sugerido
Un PR que corrija los puntos 1.1, 1.3, 1.4 y 1.5 (verificación de correo, roles en todas las rutas, sesiones revocables y rate limiting) y actualice las dependencias.
