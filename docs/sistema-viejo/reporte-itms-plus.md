# Reporte del sistema viejo ITMS Plus y cómo llevarlo completo al sistema nuevo

Dec 16, 2026 · @Kevin Alcantara

## Resumen

ITMS Plus no es solo el sistema de la agencia. Son **tres negocios en una sola plataforma**: la agencia de viajes (con seguros de viaje y asesorías migratorias), los **bienes raíces** (45 proyectos de solares, unos 67 contratos y 115 clientes con saldo) y el **Agua La Castellana**. Además tiene calendario, archivo de reportes de la DGII, configuración y un módulo de contabilidad que no abre.

Si todo eso tiene que pasar al sistema nuevo, el sistema nuevo tiene que volverse **multiempresa**. Hoy cubre unos dos tercios de la agencia y **nada de bienes raíces ni de agua**.

**Recomendación:**

1. **Pedirle a ITMSRD ya** que extienda el servicio de 60 a 90 días, o al menos que deje acceso de solo lectura y entregue un respaldo completo. Construir todo bien en 14 días, con fiestas en medio, no es realista.
2. **Construir por partes, en este orden:** agencia (factura todos los días), luego bienes raíces (cobra cuotas todos los meses), luego agua.
3. **Una sola plataforma con partes compartidas:** usuarios, clientes, NCF por empresa, recibos, caja, cuentas por cobrar, DGII, calendario y WhatsApp. Encima, un módulo propio para cada negocio.

**Problemas más graves encontrados:**

- Los cobros no se aplican a las facturas. Por eso aparecen RD$51 millones "pendientes" en la agencia y en seguros.
- Bienes raíces muestra RD$50.1 millones por cobrar y **RD$0 en atraso para los 115 clientes**: el atraso no se está calculando.
- Al menos una venta aparece facturada dos veces, con B02 y con B01.
- Reservas, vouchers, cotizaciones y "Negocios" casi no se usan. Ese trabajo se hace fuera del sistema.

## Mapa del sistema viejo

ITMS Plus tiene 8 módulos y unas 50 pantallas. La columna "Uso real" dice qué datos hay de verdad: varias pantallas existen pero están vacías. Revisado el 15 de diciembre de 2026.

| Módulo | Pantallas | Uso real |
| --- | --- | --- |
| **Agencia: maestros** | Productos y Servicios, Clases, Clientes, Asesorías Migratorias, Formularios, Documentos, NCF | Unos 390 productos; 6 clases (boletos, hotelería, seguros, transporte, excursiones, viajes internacionales); varios cientos de clientes; unas 280 asesorías; 3 formularios con 140 solicitudes |
| **Agencia: transacciones** | Reservaciones, Facturación, Facturación de hotel ("Entrada de Facturas"), Cotizaciones, Cuentas por Cobrar, Recibos de Ingreso, Vouchers, Re-imprimir, Anular | Facturación en uso diario: 11 facturas del 1 al 15 de diciembre, por RD$749,503, con RD$113,051 de beneficio. Reservas, cotizaciones y vouchers casi vacíos |
| **Agencia: consultas y reportes** | Diario de Informes Auxiliares, Informes Generales | Listados de facturas, crédito fiscal, abonos, clientes, precios y comisiones por fechas |
| **Seguros** (dentro de la agencia) | Planes, Cotizaciones de seguro, Facturación de seguro, Cuentas por Cobrar | Planes y pólizas vacíos, pero 297 facturas de seguro pendientes por RD$1.08 millones |
| **Calendario** | Agenda por día, semana y mes | Citas de asesoría con estados: en agenda, realizada, no realizada, reprogramada, cancelada, confirmada |
| **Bienes Raíces** | Proyectos, Solares, Clientes, Vendedores, Cotizaciones, Contratos, Cuentas por Cobrar, Recibos de Ingreso y de Egreso, Mensajes, Caja Chica, Negocios, Cuadre de Caja, KPI, Disponibilidad, Estados de Cuenta, Transacciones de Caja, Informe para Accionistas | 45 proyectos; unos 67 contratos; 115 clientes con RD$50.1 millones por cobrar; cuadre de caja con conteo de billetes. Negocios vacío |
| **Agua La Castellana** | Reporte de ventas por tipo de producto, consulta de inventario | Productos: botellones, botellones nuevos, fardos de botellitas y fundas de hielo. No se ven pantallas para vender |
| **Impuestos** | DGII-606, 607 y 608 por empresa, año y mes | Es un archivo donde se suben los reportes; no los genera |
| **Contabilidad** | No abre | Da error del servidor |
| **Configuración** | Secuencias NCF, Prima del Dólar | B01 con unos 12 disponibles (vence 31-12-2027), B02 en 2459, recibos en 1777. Tasa del dólar escrita a mano: 62.00 desde el 20 de mayo de 2026 |
| **Extras de ITMSRD** | Correo, Help Desk, Directorio | Servicios del proveedor; no hace falta copiarlos |

## Problemas y soluciones, módulo por módulo

Los problemas más caros están en el cobro: el sistema viejo no amarra el dinero que entra a lo que se debe. El sistema nuevo tiene que resolver eso desde el principio en los tres negocios.

### Agencia de viajes

| Problema encontrado | Por qué importa | Solución en el sistema nuevo |
| --- | --- | --- |
| El recibo de ingreso se hace por "concepto" y no queda pegado a la factura. Hay que aplicarlo aparte en Cuentas por Cobrar | Unas 1,547 facturas "pendientes" desde 2022 por unos RD$50 millones, que casi seguro ya se cobraron | Cada recibo se aplica a una o varias facturas; el saldo baja solo. Esto ya funciona en el sistema nuevo |
| Una misma venta del 9 de diciembre aparece con B02 y con B01, por el mismo monto | Puede reportarse doble en el 607 | Para cambiar consumo por crédito fiscal: nota de crédito B04 a la primera y después la B01, con aviso si se repite cliente, servicio y monto |
| "Entrada de Facturas" es la factura de hotel. Calcula fijo: gravado = tarifa / 1.28; ITBIS 18% y 10% de servicio | Si un hotel no cobra el 10%, o el servicio es otro, el cálculo sale mal | Líneas con su propio desglose: tarifa, ITBIS, 10% de ley, exento y otros cargos, con la fórmula 1.28 como opción por defecto en hoteles |
| Hasta 5 comisionables escritos a mano en cada factura | Errores y nada de control | Comisión por vendedor o proveedor calculada sola, con reporte mensual |
| Reservaciones, Vouchers y Cotizaciones casi vacíos | El trabajo se hace por WhatsApp o en papel, sin historial | El flujo solicitud → cotización → pago → voucher del sistema nuevo, con avisos por WhatsApp |
| Seguros: planes y pólizas vacíos, pero 297 facturas de seguro pendientes por RD$1.08 millones | No se sabe qué póliza tiene cada viajero ni cuándo vence | Módulo de seguros de viaje: plan, aseguradora, desde, hasta, viajeros, número de póliza y factura |
| Asesorías: la cita y la factura van por separado | Una cita cobrada no queda marcada | Asesoría con estado, cita en el calendario, cobro y factura desde la misma ficha |
| Formularios: solo cuentan solicitudes | No hay seguimiento del trámite | Formulario web con estados, documentos adjuntos y recordatorio de cita |
| Tasa del dólar escrita a mano, sin cambiar desde mayo | Facturas en dólares con una tasa vieja | Tasa del día sugerida y guardada en cada factura |
| Códigos de cliente mezclados (cédula, número, "0") | Duplicados y reportes DGII con datos malos | Tipo y número de documento validados, aviso de duplicado |
| Re-imprimir Facturas da error del servidor y muestra detalles técnicos | Fallo de seguridad y de servicio | Cada factura se abre en PDF desde su ficha |

### Bienes raíces

| Problema encontrado | Por qué importa | Solución en el sistema nuevo |
| --- | --- | --- |
| 115 clientes con RD$50.1 millones por cobrar y RD$0 en atraso y en "balance del mes" para todos | O el plan de cuotas no está cargado o el cálculo no funciona: no se sabe quién está atrasado | Contrato con plan de pagos (inicial, cuotas, fechas, interés o mora); el atraso sale solo cada día |
| Contratos con columnas de solar liberado, WhatsApp, firma y formulario casi vacías | El proceso existe en pantalla pero no se usa | Contrato digital: datos del cliente, firma por enlace y documento en PDF |
| "Negocios" (ventas en proceso) con 0 registros | No hay seguimiento de prospectos | Embudo simple: interesado → visita → reserva del solar → contrato |
| Proyectos de tres empresas distintas (Inmobiliaria Doña Lucila I, II y III, SRL) | Cada una puede tener su RNC, sus NCF y su 606/607 | Cada empresa con su RNC, secuencias, caja y reportes |
| Cuadre de caja con conteo de billetes en RD$ y US$ | Función útil que hay que conservar | Cuadre de caja compartido por los tres negocios |
| Recibos de egreso y caja chica dentro de bienes raíces | Gastos sin categoría ni NCF del proveedor | Registro de gastos y compras con NCF, que alimenta el 606 |
| Envío de mensajes a una lista fija de unos 20 contactos | Mensajes manuales | Avisos automáticos de cuota por vencer y vencida, con enlace de pago |

### Agua La Castellana

| Problema encontrado | Por qué importa | Solución en el sistema nuevo |
| --- | --- | --- |
| Solo hay un reporte de ventas y una consulta de inventario; no se ve dónde se vende | Puede que las ventas se hagan en otro programa o en papel | Preguntar cómo venden. Si es en el sistema: punto de venta sencillo, rutas y clientes fijos, inventario de botellones prestados y devueltos |

### Impuestos, contabilidad y configuración

| Problema encontrado | Por qué importa | Solución en el sistema nuevo |
| --- | --- | --- |
| 606, 607 y 608 son un archivo de documentos subidos a mano | Alguien los arma fuera del sistema | El sistema los genera por empresa y por mes, y guarda el enviado |
| Contabilidad da error del servidor | No se puede usar | Exportar los movimientos para el contador. Contabilidad completa (catálogo de cuentas y asientos) solo si el contador la usa |
| B01 con unos 12 disponibles | Se acaban en pocos días de crédito fiscal | Pedir más a la DGII ya, y aviso cuando queden pocos |
| Botón Eliminar al lado de cada registro | Un clic equivocado borra un cliente | Desactivar en vez de borrar; borrar solo la dueña, y queda en la bitácora |

## Cómo dividirlo en el sistema nuevo

Una sola plataforma, un solo inicio de sesión y un selector de empresa arriba: **D'Itaros Tours**, **Bienes Raíces** (con sus SRL) y **Agua La Castellana**. Lo que se repite en los tres negocios se hace una sola vez en el núcleo; lo propio de cada uno va en su módulo. Así el menú de cada negocio queda corto y no se repite nada.

### Núcleo compartido (se construye una vez)

| Parte | Qué incluye | Reemplaza en el viejo |
| --- | --- | --- |
| Empresas | Nombre, RNC, logo, ITBIS y moneda de cada empresa | Configuración |
| Usuarios y permisos | Roles por empresa: dueña, administración, ventas, caja, contador | Cuenta de la aplicación |
| Clientes | Una ficha por persona o empresa, con documento validado, y lo que tiene en cada negocio | Clientes de cada módulo |
| Comprobantes fiscales | Secuencias NCF por empresa y tipo; después e-CF | Administración de NCF |
| Facturas, recibos y notas de crédito | El mismo motor para los tres negocios; cada recibo se aplica a lo que se debe | Facturación, Recibos, Anular, Re-imprimir |
| Cuentas por cobrar | Antigüedad, atraso y estado de cuenta por cliente | Las 3 pantallas de Cuentas por Cobrar |
| Caja y gastos | Cuadre diario con conteo de billetes, caja chica, gastos y compras con NCF | Cuadre de Caja, Caja Chica, Recibos de Egreso |
| Impuestos | 606, 607 y 608 generados por empresa y mes | DGII-606, 607 y 608 |
| Calendario | Citas, salidas de viaje, cuotas que vencen | Calendario |
| Mensajes | WhatsApp y correo automáticos con plantillas | Envío de Mensajes |
| Reportes y bitácora | Ventas, cobros, comisiones, KPI y quién hizo qué | Informes Generales, Diario, KPI |
| Tasa del dólar | Tasa diaria guardada en cada documento | Prima del Dólar |

### Módulos de cada negocio

| Módulo | Negocio | Qué incluye | Estado en el sistema nuevo |
| --- | --- | --- | --- |
| Viajes | Agencia | Catálogo, paquetes, hoteles, excursiones, cotizaciones, reservas, vouchers, factura de hotel con 1.28 | Tiene la mayor parte |
| Seguros de viaje | Agencia | Planes, aseguradoras, pólizas con vigencia y viajeros | Falta |
| Migración y visas | Agencia | Asesorías con cita, formularios DS-160, Schengen y Canadá, documentos | Falta |
| Web y portal | Agencia | Página pública, solicitudes, pago en línea, portal del cliente | Tiene la mayor parte |
| Proyectos y solares | Bienes raíces | Proyectos por SRL, manzanas, solares con catastro y parcela, precio y disponibilidad | Falta |
| Contratos y cuotas | Bienes raíces | Contrato, inicial, plan de cuotas, mora, firma por enlace, liberación del solar | Falta |
| Prospectos | Bienes raíces | Interesados, visitas y reservas de solar | Falta |
| Accionistas | Bienes raíces | Informe por proyecto: vendido, cobrado y por cobrar | Falta |
| Ventas e inventario | Agua | Productos, ventas, clientes de ruta, botellones prestados | Falta; depende de cómo vendan hoy |

### Menú propuesto

- **Arriba:** selector de empresa y buscador global.
- **Común:** Inicio, Clientes, Ventas (cotizaciones, facturas y cobros), Caja, Calendario, Reportes, Impuestos, Configuración.
- **Agencia:** Viajes, Seguros, Visas, Web.
- **Bienes raíces:** Proyectos, Contratos, Prospectos.
- **Agua:** Ventas, Inventario.

El diseño actual del admin se mantiene; solo se agregan el selector de empresa y los módulos nuevos con el mismo estilo.

## Qué hacer y cómo

Lo primero no es programar: es asegurar los datos y ganar tiempo con ITMSRD. Después se construye el núcleo y se migra un negocio a la vez, empezando por el que factura todos los días.

### Esta semana (sin programar)

- [ ] La dueña escribe a ITMSRD: pedir 60 a 90 días más, o acceso de solo lectura, y un **respaldo completo** de las tres empresas
- [ ] Exportar todo lo que tiene botón Exportar (tabla de abajo)
- [ ] Pedir a la DGII más secuencias B01: quedan unas 12
- [ ] Confirmar con el contador el RNC de cada empresa y su clasificación ante la DGII
- [ ] Confirmar quién es dueño del dominio ditarostours.net

### Fase 1: núcleo y agencia (antes del 30 de diciembre)

- [ ] Empresas y selector de empresa; NCF por empresa
- [ ] Factura de la agencia con tipo, NCF, tasa, gravado, exento y 10% de ley
- [ ] Recibos aplicados a facturas, caja diaria
- [ ] Permisos por rol y bitácora completa
- [ ] Importar clientes, productos y saldos revisados de la agencia y de seguros
- [ ] **Mínimo de bienes raíces:** importar los saldos de los 115 clientes y poder cobrarles con recibo, aunque el plan de cuotas llegue en la fase 2
- [ ] Publicar con Postgres, respaldos diarios y el admin en su subdominio

### Fase 2: enero de 2027

- [ ] Bienes raíces completo: proyectos, solares, contratos, plan de cuotas, mora y estado de cuenta
- [ ] Seguros de viaje y asesorías con formularios de visa
- [ ] Gastos, compras y 606 generado; 607 y 608 por empresa
- [ ] Comisiones y reportes de la dueña (KPI, accionistas)
- [ ] Avisos por WhatsApp y correo: cuotas, saldos, citas

### Fase 3: febrero y marzo de 2027

- [ ] Agua La Castellana, según cómo venden hoy
- [ ] Flujo automático de la web: solicitud, cotización, pago en línea y voucher
- [ ] e-CF con proveedor certificado, antes de la fecha nueva de la DGII
- [ ] Contrato digital con firma por enlace

### Datos a sacar del sistema viejo

| Dato | Dónde está | Cómo sacarlo | Tamaño aproximado |
| --- | --- | --- | --- |
| Clientes de la agencia | Clientes | Botón Exportar | Varios cientos |
| Productos y clases | Productos y Servicios, Clases | Botón Exportar | Unos 390 productos, 6 clases |
| Secuencias NCF | Administración de NCF | Botón Exportar | 11 secuencias |
| Formularios y solicitudes | Administración de Formularios | Botón Exportar | 3 formularios, 140 solicitudes |
| Facturas históricas y abonos | Diario de Informes Auxiliares, Informes Generales | Reporte por fechas, guardado en PDF o Excel | Varios años (las pendientes empiezan en 2022) |
| Cuentas por cobrar de la agencia y seguros | Cuentas por Cobrar (2 pantallas) | Respaldo de ITMSRD; revisar con la dueña | 1,547 + 297 facturas |
| Asesorías y citas | Asesorías Migratorias, Calendario | Botón Exportar del calendario | Unas 280 |
| Proyectos, solares y contratos | Bienes Raíces | Botón Exportar en cada pantalla | 45 proyectos, unos 67 contratos |
| Saldos de bienes raíces | Cuentas por Cobrar y Estados de Cuenta | Reporte por cliente y respaldo de ITMSRD | 115 clientes, RD$50.1 millones |
| Recibos y caja | Recibos de Ingreso y Egreso, Transacciones de Caja | Reporte por fechas | Varios años |

### Decisiones de la dueña y del contador

- ¿Cuántos RNC hay: uno por negocio, o uno por cada SRL de bienes raíces?
- ¿Cómo se vende el agua hoy y quién la vende?
- ¿Qué plan de cuotas, interés y mora tienen los contratos de solares?
- ¿Qué cuentas por cobrar del viejo son reales en cada negocio?
- ¿El contador usa la contabilidad del sistema o lleva la suya?
- ¿Quién usará el sistema en cada negocio y con qué permisos?

**Nota:** esto se revisó solo mirando, sin cambiar nada en ITMS Plus. Lo de la DGII y los impuestos debe confirmarlo el contador.
