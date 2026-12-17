# CLAUDE.md — Sistema D'Itaros

Guía para Claude Code en este repositorio. Responde a Kevin **siempre en español**.

## Qué es esto

Sistema de la agencia de viajes **D'Itaros Tours** (República Dominicana), hecho por Kevin para su tía. Tiene:

- **Página pública** (destinos, hoteles, excursiones, reservas) y **portal del cliente**. Se considera terminada.
- **Panel de administración** (`src/app/admin`): clientes, productos, cotizaciones, reservas, vouchers, facturas, cobros, reportes, usuarios con roles y bitácora.

Stack: Next.js 14 (App Router) + Prisma + SQLite (`prisma/schema.prisma`), Tailwind. Lógica del admin en `src/lib` (`adminActions.ts`, `adminRoles.ts`, `invoiceMath.ts`, etc.).

```bash
npm run dev                        # servidor local
node scripts/create-admin.mjs      # crear usuario admin
npm run datos:base                 # empresas, NCF, proyectos, solares y pendientes (correr primero)
node scripts/seed-demo.mjs         # datos de ejemplo
node scripts/seed-demo.mjs --borrar  # borrar datos de ejemplo ANTES de cargar datos reales
```

```bash
npm run build && npm run probar    # prueba los flujos contra una copia de la base
```

El sistema multiempresa ya está construido en la rama `sistema-multiempresa`: qué hay, qué falta y cómo está organizado en [`docs/estado-del-sistema.md`](docs/estado-del-sistema.md).

## El objetivo ahora

El sistema viejo de la agencia, **ITMS Plus** (ditarostours.net, de ITMSRD), **se apaga el 30-dic-2026**. La administradora quiere **todo** lo de ITMS Plus en el sistema nuevo, así que el sistema pasa a ser **multiempresa**: un solo login con selector de empresa para **D'Itaros Tours** (agencia, seguros de viaje, visas), **Bienes Raíces** (proyectos, solares, contratos y cuotas) y **Agua La Castellana**. Lo común (empresas, usuarios, clientes, NCF, facturas, recibos, cuentas por cobrar, caja, impuestos, calendario, mensajes, reportes, tasa del dólar) se construye una sola vez en un núcleo compartido.

Se trabaja con **Scrum de sprints semanales** (sprint 0 a 13, del 16-dic-2026 al 19-mar-2027) y demo cada viernes con la administradora:

- **Diciembre:** que la agencia facture: empresas y selector, secuencias NCF serie B (B01, B02, B04), factura con tipo, tasa, gravado/exento y 10% de ley; recibos aplicados a facturas, caja diaria, permisos, importar clientes y saldos, publicar en línea. **Corte: 30-dic.**
- **Enero:** bienes raíces (contratos, cuotas, mora, estado de cuenta), seguros, asesorías y calendario, formularios de visa (DS-160, Schengen, Canadá).
- **Febrero–marzo:** compras y 606/607/608, comisiones, WhatsApp y correo automáticos, agua, flujo web con pago en línea (Azul/CardNet), e-CF con proveedor certificado, firma de contratos, 2FA.

El calendario exacto, los pedidos a la administradora y la definición de "terminado" están en el plan.

## Documentación (leer antes de programar)

Todo está en [`docs/`](docs/README.md):

- [`docs/plan/plan-trabajo-y-calendario.md`](docs/plan/plan-trabajo-y-calendario.md) — plan Scrum, calendario por sprint y "Cuánto cobrar".
- [`docs/informes/informe-completo-sistema.md`](docs/informes/informe-completo-sistema.md) — qué tiene y qué le falta al sistema actual, apartado por apartado; seguridad, DGII, flujo de WhatsApp, plan por fases.
- [`docs/sistema-viejo/reporte-itms-plus.md`](docs/sistema-viejo/reporte-itms-plus.md) — ITMS Plus módulo por módulo y **cómo dividirlo en módulos del sistema nuevo** (núcleo + módulos por negocio, menú propuesto).
- [`docs/sistema-viejo/notas-itms-plus.md`](docs/sistema-viejo/notas-itms-plus.md) — datos clave del sistema viejo en corto.
- [`docs/informes/`](docs/informes/) — revisiones de seguridad y requisitos de facturación anteriores.
- [`docs/maqueta/`](docs/maqueta/) — maqueta HTML del admin y capturas de cada pantalla (claro, oscuro, celular). **Es la referencia visual: las pantallas nuevas siguen ese mismo estilo.**

## Reglas del proyecto

- **No cambiar el diseño del admin.** Solo se agregan el selector de empresa, pantallas y campos con el mismo estilo de la maqueta.
- A la tía se le llama **"señorita Alcántara" / "Srta. Alcántara"**, rol **"Administradora"**. Nunca "Doña" ni "Dueña" en pantallas o textos.
- **Facturación fiscal:** hoy "Emitir" solo da un número interno, no un NCF. Primero NCF serie B en el sistema; el e-CF va después con un proveedor certificado por API. Siempre aclarar que lo fiscal lo confirma el contador (no es asesoría legal).
- **Permisos:** toda acción sensible (emitir, anular, registrar pagos, cambiar precios) debe revisar el rol en el servidor. Los montos los calcula el servidor, nunca el navegador.
- **Cobros:** cada recibo se aplica a una o varias facturas y el saldo baja solo (el gran fallo de ITMS Plus).
- **Datos:** todo lo que hay en la base es de ejemplo. Las cuentas por cobrar del sistema viejo (~1.547 facturas "pendientes") **no se migran sin revisarlas con la administradora**.
- Contraseñas siempre con hash (bcrypt). No subir `.env` ni bases de datos.
- Una sola carpeta del proyecto en la PC de Kevin (`C:\Users\User\ditaros-tours`); no proponer copias.
- Paquetes de **Viajes AGT** (mayorista): pendiente saber si tienen API o feed; no hacer scraping sin permiso.
