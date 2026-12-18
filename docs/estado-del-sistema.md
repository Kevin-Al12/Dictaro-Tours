# Estado del sistema multiempresa

Rama local `sistema-multiempresa`, 16-dic-2026.

## Cómo probarlo

```bash
git switch sistema-multiempresa
npm install
npx prisma db push          # crea las tablas nuevas
npm run datos:base          # empresas, NCF, proyectos, solares, pendientes
npm run datos:ejemplo       # clientes y ventas inventados
npm run dev                 # http://localhost:3000/admin
```

Se entra con el usuario de siempre. `npm run build && npm run probar` revisa los flujos contra una copia de la base. `npm run datos:borrar-ejemplo` quita lo inventado antes de cargar datos reales.

## Qué hay

| Parte | Pantallas |
| --- | --- |
| Común a las tres | Clientes y documentos, facturas con NCF, notas de crédito, recibos aplicados, cobros, caja, gastos, 606/607/608, secuencias, tasa, calendario, avisos por WhatsApp, reportes, usuarios y roles, bitácora, importador |
| D'Itaros Tours | Ventas, reservas, destinos, cotizaciones, vouchers, seguros, asesorías, formularios de visa (las preguntas se editan en "Administrar formularios"), comisiones |
| Bienes Raíces | Proyectos, solares, prospectos, contratos y cuotas, mora, estado de cuenta, firma por enlace, informe de accionistas |
| Agua La Castellana | Venta rápida, inventario, botellones prestados, rutas, clientes por ruta |

Las tres empresas están en **modo prueba**: los NCF son de ensayo y las facturas salen marcadas «sin valor fiscal».

## Qué falta

- **Datos:** la lista completa, con responsable y fecha, está en el sistema: Control → Datos pendientes.
- **Sin conectar, dependen de una cuenta o proveedor:** e-CF, pago con tarjeta, WhatsApp automático y correo.
- **Antes de publicarlo:** base de datos en un servidor (hoy es SQLite local), respaldos, dominio, verificación en dos pasos. La reserva de la web pública todavía pide tarjeta y toma el precio del navegador: no se puede abrir al público así.
- **Por confirmar con el contador:** qué lleva ITBIS, cómo se factura un solar, y los archivos 606/607/608 en la herramienta de la DGII.

## Cómo está organizado

- `src/components/admin/base`: piezas comunes. `nucleo`: pantallas compartidas. `agencia`, `bienes-raices` y `agua`: lo de cada negocio. `nav.ts`: el menú.
- `src/styles/admin`: los estilos, separados por tema.
- Formularios de visa: las preguntas viven en la base (`FormTemplate`); DS-160, Schengen y Canadá se crean solos la primera vez desde `src/lib/visaForms.ts`. Enlace general: `/formularios/inicio/<id>`.
- `src/lib/services`: reglas de facturas, recibos y contratos. `src/lib/resources.ts`: secciones simples de lista y formulario.
- Dirección de cada pantalla: `/admin/<empresa>/<sección>`. La API recibe la empresa en la cabecera `x-empresa` y revisa empresa y rol en el servidor.
