# Informe completo del sistema D'Itaros Tours

Dec 16, 2026 · @Kevin Alcantara

## Resumen

El sistema no está completo. Cubre unos dos tercios del módulo de agencia del sistema viejo y ya trae mejoras reales, pero le faltan tres bloques: el comprobante fiscal (NCF o e-CF), los permisos y la seguridad, y las conexiones reales (pagos, correo y formularios). El diseño está bien; lo que falta es contenido y automatización.

Para el 30 de diciembre de 2026 hay cuatro cosas indispensables: secuencias NCF en la factura, importar los datos del sistema viejo, cerrar los permisos y publicarlo con una base de datos de verdad y respaldos.

| Área | Estado | Lo más importante que falta |
| --- | --- | --- |
| Facturación | Parcial | NCF y tipo de comprobante, tasa de cambio, comisiones, nota de crédito |
| Cobros y cuentas por cobrar | Parcial | Anular un recibo, numeración de recibos, recordatorios de cobro |
| Clientes | Parcial | Validar cédula o RNC, detectar duplicados, tipo de cliente |
| Catálogo | Parcial | Hoteles y excursiones no se administran desde el admin |
| Cotizaciones | Completo | Envío por WhatsApp o correo y fecha de vencimiento |
| Reservas, calendario y vouchers | Completo | Pasajeros por reserva y documentos del viaje |
| Reportes y DGII | Parcial | 606 (no hay registro de compras) |
| Asesorías migratorias y formularios | Falta | Todo el módulo |
| Página pública | Parcial | Pago real; contacto, boletín y reseñas no envían nada |
| Portal del cliente | Parcial | Verificar el correo; descargar facturas y recibos |
| Seguridad | Parcial | 18 rutas del admin no revisan el rol; sesión no revocable |
| Automatización | Falta | No hay correo ni tareas programadas |
| Infraestructura | Falta | SQLite, sin respaldos y sin publicar |

## Qué se revisó

- **El código del sistema nuevo**, rama del rediseño del admin ([PR 2](https://github.com/Kevin-Al12/Dictaro-Tours/pull/2)): las 31 rutas del admin, las rutas públicas, el modelo de datos y cada pantalla.
- **El sistema viejo ITMS Plus** (ditarostours.net), recorrido el 15 de diciembre de 2026 con la sesión de la señorita Alcántara, solo mirando.
- **Las reglas de la DGII** vigentes a diciembre de 2026 (fuentes al final).

No se cambió nada en ninguno de los dos sistemas. Esto no es asesoría legal ni fiscal: lo de la DGII debe confirmarlo su contador.

## Comparación con el sistema viejo (ITMS Plus)

De los 18 apartados de la agencia en el sistema viejo, el nuevo tiene completos 8, a medias 6 y le faltan 4. Planes y la segunda pantalla de Facturación, Cotizaciones y Cuentas por Cobrar son del módulo de seguros, no de la agencia, así que no hace falta copiarlos.

| Apartado del sistema viejo | Qué tiene el sistema nuevo | Estado |
| --- | --- | --- |
| Productos y Servicios (unos 390) | Productos con código, precio, costo y categoría | Completo |
| Clases | Categoría del producto | Completo |
| Clientes | Ficha con viajes, facturas, saldo y pasaporte. Falta tipo (agencia o personal), validar cédula o RNC y detectar duplicados | Parcial |
| Asesorías Migratorias (unas 280 citas) | No existe | Falta |
| Administración de Formularios (DS-160, Schengen, Canadá: 140 solicitudes) | No existe | Falta |
| Administración de Documentos | Solo el pasaporte en la ficha; no se suben archivos | Parcial |
| Administración de NCF (B01, B02, B04, recibos PG) | No existe; la factura solo lleva un número interno | Falta |
| Reservaciones | Reservas con estado, proveedor y localizador | Completo |
| Facturación | Líneas, ITBIS por línea, borrador, emitir y PDF. Faltan tipo de comprobante, tasa de cambio y comisiones | Parcial |
| Cotizaciones | Estados y conversión a factura | Completo |
| Entrada de Facturas (es la factura de hotel: tarifa / 1.28 con ITBIS y 10% de servicio) | No existe | Falta |
| Cuentas por Cobrar | Saldos por antigüedad y cobro por WhatsApp | Completo |
| Recibos de Ingreso | Pagos parciales que bajan el saldo solos. Falta número de recibo y anular un recibo | Parcial |
| Vouchers de Hotel | Vouchers desde la reserva, con envío por WhatsApp | Completo |
| Re-Imprimir Facturas (da error en el viejo) | Cualquier factura se abre e imprime | Completo |
| Anular Facturas | Anular con motivo y bitácora. Falta nota de crédito B04 | Parcial |
| Diario de Informes Auxiliares | Bitácora de cambios e Inicio con lo del día | Completo |
| Informes Generales (clientes, precios, facturas, crédito fiscal, abonos, comisiones) | Reportes de ventas y margen con CSV, 607 y 608. Falta comisiones y abonos | Parcial |

**Lo que el nuevo ya hace mejor que el viejo:** cotización a factura sin reescribir, margen de ganancia por venta, saldos que se cierran solos con cada pago, antigüedad de deudas, buscador global, calendario, vouchers por WhatsApp, usuarios con roles, bitácora y versión para celular.

## El admin, apartado por apartado

Cada apartado funciona, pero casi todos tienen huecos que el uso diario va a notar. Lo que falta está ordenado de más a menos importante.

### Inicio

- **Tiene:** viajes de la semana, pagos vencidos, cotizaciones sin respuesta, ventas del mes contra el anterior y accesos rápidos.
- **Falta:** avisos de secuencias NCF por agotarse, pasaportes por vencer antes del viaje y citas de asesoría del día.

### Clientes

- **Tiene:** ficha completa con viajes, facturas, saldo, pasaporte, notas y botón de WhatsApp. No deja borrar un cliente con cotizaciones o facturas.
- **Falta:**
  - tipo de documento (cédula, RNC o pasaporte) con validación del formato;
  - buscar el nombre por RNC en la DGII para clientes con crédito fiscal;
  - aviso de cliente repetido por documento o teléfono, y opción de unir dos fichas;
  - grupo del cliente (agencia, personal, corporativo), como en el viejo;
  - documentos adjuntos (pasaporte escaneado, visas, fotos);
  - fecha de nacimiento, para cumpleaños y para los formularios de visa.

### Productos y paquetes

- **Tiene:** productos con costo para la ganancia, y paquetes o destinos que salen en la web.
- **Falta:**
  - administrar **hoteles y excursiones** desde el admin: hoy solo se cargan con el script de datos;
  - marcar cada producto como gravado o exento de ITBIS, en vez de escribirlo en cada factura;
  - precio en dólares y precio por temporada;
  - desactivar un producto sin borrarlo.

### Cotizaciones

- **Tiene:** líneas con costo, estados, conversión a factura y llegada automática de las cotizaciones de la web.
- **Falta:** fecha de validez, envío por WhatsApp o correo con el PDF, y que el cliente la acepte desde un enlace.

### Reservas, calendario y vouchers

- **Tiene:** estados, proveedor, localizador, calendario mensual y voucher con envío por WhatsApp.
- **Falta:** nombres de cada pasajero (solo guarda la cantidad), hora de salida, vuelo o traslado, y adjuntar boletos o confirmaciones.

### Facturación

- **Tiene:** borrador editable, emitir con número propio, factura bloqueada al emitirse, ITBIS por línea (0% cuenta como exento), anulación con motivo y PDF por impresión.
- **Falta:**
  - **tipo de comprobante y secuencia NCF** (B01 crédito fiscal, B02 consumo, B14 regímenes especiales, B15 gubernamental) con fecha de vencimiento de la secuencia;
  - **nota de crédito B04** al anular o devolver, en vez de solo cambiar el estado;
  - **tasa de cambio** guardada en cada factura en dólares;
  - columnas separadas de gravado, exento, ITBIS, otros cargos y descuento, como en el viejo;
  - **comisiones** de hasta 5 vendedores por factura;
  - envío de la factura por WhatsApp o correo con el PDF;
  - anular una factura que ya tiene pagos deja esos pagos sin resolver: falta decidir si se devuelven o pasan a otra factura.

### Cobros y cuentas por cobrar

- **Tiene:** pagos parciales que cierran la factura solos, control de que no se pague de más, antigüedad de deudas y cobro por WhatsApp.
- **Falta:**
  - número de recibo propio (el viejo usa la serie PG) y recibo en PDF;
  - anular un recibo mal registrado: hoy no se puede;
  - un pago que cubra varias facturas a la vez;
  - cuadre de caja diario por forma de pago.

### Reportes y DGII

- **Tiene:** ventas y margen por mes con descarga CSV, y archivos .txt del 607 y 608.
- **Falta:** 606 (necesita registrar las compras), reporte de comisiones, reporte de abonos y listado de facturas de crédito fiscal.

### Usuarios y configuración

- **Tiene:** roles dueña, admin y vendedor; datos de la empresa, RNC, ITBIS y logo; tema claro u oscuro.
- **Falta:** crear, cambiar de rol o desactivar usuarios desde el admin (hoy solo se ven; se crean con un script), y cerrar la sesión de un empleado que se va.

### Lo que no existe todavía (el detalle de los tres negocios está en el reporte aparte del sistema viejo)

- **Asesorías migratorias:** citas con fecha, hora, cliente, servicio y precio.
- **Formularios de visa:** DS-160, Schengen y Canadá, con enlace para el cliente.
- **Entrada de facturas de compra:** proveedor, NCF del proveedor, ITBIS pagado; hace falta para el 606 y para el margen real.

## Página pública y portal del cliente

La página pública se ve terminada, pero varias partes son de muestra: el pago no cobra, y el contacto, el boletín y las reseñas no le llegan a nadie. Para que se pueda facturar desde la web falta el cobro real y la factura automática.

### Lo que ya funciona

- Destinos, hoteles y excursiones salen de la base de datos, con su página de detalle.
- Las reservas y solicitudes de cotización llegan solas al admin y crean o enlazan al cliente.
- Calendario público de salidas, buscador y botón de WhatsApp.
- Portal del cliente con sus reservas, cotizaciones, facturas y pagos.

### Lo que hay que corregir antes de publicar

1. **El teléfono y el WhatsApp son de ejemplo:** +1 (809) 555-1234 en el pie de página, en el botón de WhatsApp y en Contacto. Lo mismo el correo y la dirección: hay que poner los reales.
2. **El formulario de Contacto no envía nada:** espera un segundo y muestra "Mensaje enviado". Los mensajes se pierden.
3. **El boletín no guarda los correos** y **las reseñas se guardan solo en el navegador** de quien la escribe: nadie más las ve.
4. **El paso de pago es de muestra** y aun así pide número de tarjeta y CVV. Eso confunde al cliente y da mala imagen. Mientras no haya cobro real, ese paso debe decir "te contactamos para el pago" y no pedir la tarjeta.
5. **El precio lo manda el navegador:** alguien con conocimientos puede reservar con el precio que quiera. El servidor debe calcularlo.
6. **El blog, las promociones y los testimonios** están escritos en el código; no se cambian desde el admin.
7. **No hay política de privacidad ni términos y condiciones.** La Ley 172-13 lo exige porque la web pide datos personales.

### Lo que falta para facturar desde la web

1. **Cobro real** con Azul o CardNet (pasarelas dominicanas). La tarjeta la escribe el cliente en la página del banco; el sistema nunca la ve ni la guarda.
2. **Pedir el RNC** cuando el cliente quiere crédito fiscal; si no, factura de consumo.
3. **Al confirmarse el pago:** la reserva pasa a confirmada, se crea la factura con su NCF, se registra el pago y el cliente recibe la factura y el voucher por correo y WhatsApp.
4. **Depósito y resto:** cobrar el depósito al reservar y enviar el enlace del resto antes del viaje. Cuándo se emite la factura (con el depósito o con el total) lo decide el contador.

### Portal del cliente

- **Falta verificar el correo al registrarse.** Hoy alguien puede registrarse con el correo de otro cliente que reservó como invitado y ver su historial, facturas y pagos.
- **Falta recuperar contraseña.**
- **Falta** descargar facturas, recibos y vouchers en PDF, pagar el saldo en línea y llenar los formularios de visa desde ahí.

## Facturación fiscal y DGII

Hoy el sistema nuevo no emite ningún comprobante válido ante la DGII: "Emitir" solo da un número interno. Es lo único que impide usarlo para facturar el 30 de diciembre.

### Cómo está la agencia

- El sistema viejo todavía emite **NCF en papel, serie B**: B02 (consumo) va por el 2459 y a B01 (crédito fiscal) le quedan unos 12, con vencimiento el 31-12-2027.
- Eso indica que es **contribuyente pequeña o micro**. Para ese grupo el plazo del e-CF venció el 15-nov-2026; el 30-nov la DGII dijo que anunciará fechas nuevas en el primer trimestre de 2027 y que por ahora no sanciona ([Alegra](https://blog.alegra.com/republica-dominicana/fechas-limite-facturacion-electronica-dgii/), [Revista Mercado](https://revistamercado.do/market-brief/finanzas/te-toca-la-nueva-prorroga-de-la-factura-electronica-la-dgii-da-mas-plazo-a-los-pequenos-negocios/)).
- Si en realidad es mediana, desde el 1-nov-2026 solo puede emitir e-CF. **El contador debe confirmar la clasificación.**

### Paso 1, antes del 30 de diciembre: NCF serie B en el sistema nuevo

- Cargar las secuencias que quedan en el viejo (B01, B02, B04, B14, B15) con su rango y vencimiento.
- Al emitir, tomar el siguiente NCF del tipo elegido, sin saltos ni repetidos.
- B01 exige el RNC del cliente; B02 no.
- La factura impresa debe mostrar RNC de la agencia, NCF, tipo, vencimiento de la secuencia, RNC del cliente cuando aplica, y gravado, exento e ITBIS por separado.
- Anular o devolver genera una nota de crédito B04 que apunta a la factura original, y aparece en el 608.
- Aviso cuando a una secuencia le queden pocos números o esté por vencer.

### Paso 2, en 2027: e-CF con un proveedor certificado

- La agencia saca el certificado digital, se habilita como emisora en la Oficina Virtual y elige proveedor.
- El sistema manda cada factura al proveedor; él la firma y la envía a la DGII.
- Se guarda lo que devuelve: e-NCF, código de seguridad, QR y fecha de firma, y todo eso sale en la factura.
- Tipos a manejar: 31 crédito fiscal, 32 consumo, 34 nota de crédito, y 44 o 45 si hay regímenes especiales o gobierno.
- Modo contingencia cuando la DGII o el proveedor no responden.

### Reportes mensuales

- **607 (ventas) y 608 (anulaciones):** ya se generan. Antes de enviar el primero, hay que pasarlo por la herramienta de validación de la DGII y que el contador lo revise.
- **606 (compras):** falta. Necesita la pantalla de compras a proveedores con su NCF e ITBIS.
- **ITBIS en agencias:** muchas agencias facturan aparte su comisión (gravada) y lo que cobran por cuenta de terceros, como hotel o boleto. Cómo lo hace la agencia lo define el contador, y la factura debe permitirlo.

## Seguridad y protección de datos

Nadie de afuera puede entrar al admin sin usuario y contraseña, y las contraseñas se guardan cifradas. El riesgo está adentro: un vendedor puede hacer casi lo mismo que la dueña, y no todo queda registrado.

| Problema | Qué permite hoy | Arreglo |
| --- | --- | --- |
| 18 de las 28 rutas del admin no revisan el rol | Un vendedor puede emitir facturas, registrar pagos, cambiar precios y borrar reservas, cotizaciones, productos o clientes | Revisar el rol en el servidor en cada ruta |
| Sesión de 7 días que no se puede cerrar desde el admin | Un empleado que se va o un usuario borrado sigue entrando hasta 7 días | Sesiones guardadas en la base de datos, revocables, y cierre a las 12 horas sin uso |
| Sin límite de intentos de contraseña | Probar contraseñas sin parar, en el admin y en el portal | Bloqueo temporal tras 5 intentos fallidos |
| Sin verificación en dos pasos | Con la contraseña basta para entrar | Código de una app tipo Google Authenticator para dueña y admin |
| Registro sin verificar el correo | Ver el historial y las facturas de otro cliente | Enlace de verificación por correo |
| Precio enviado por el navegador | Reservar con un precio inventado | Calcular el precio en el servidor |
| La bitácora solo registra 6 acciones | No queda rastro de cambios de precios, clientes, usuarios ni configuración | Registrar toda creación, cambio y borrado, con valor anterior y nuevo |
| Sin cabeceras de seguridad | Más exposición a ataques desde otras páginas | Cabeceras estándar y admin fuera de los buscadores |
| Dependencias con fallos conocidos | Next.js tuvo un fallo crítico en la revisión de octubre | Actualizar y revisar cada mes |

**Datos personales (Ley 172-13).** El sistema guarda pasaportes, teléfonos y, con los formularios, datos familiares y fotos. Hace falta:

- política de privacidad en la web y consentimiento en cada formulario;
- archivos de documentos guardados en privado, abiertos solo con permiso;
- respaldos cifrados;
- nunca guardar números de tarjeta: el cobro lo hace la pasarela del banco.

## Automatización

Hoy hay una sola automatización: la reserva o cotización de la web llega sola al admin. El sistema no puede mandar correos ni hacer tareas programadas, y el WhatsApp se envía a mano con un clic. Esas dos piezas (correo y tareas diarias) son la base de todo lo demás.

| Automatización | Cuándo pasa | Qué hace |
| --- | --- | --- |
| Pago en la web | Al confirmarse el cobro | Confirma la reserva, crea la factura con NCF, registra el pago y envía factura y voucher |
| Saldo antes del viaje | 15 y 7 días antes de la salida | Envía al cliente su saldo y el enlace de pago |
| Pagos vencidos | Cada lunes | Lista para la señorita Alcántara con lo vencido por cliente |
| Cotización sin respuesta | 3 días después de enviada | Recordatorio al cliente y aviso en Inicio |
| Pasaporte por vencer | Menos de 6 meses antes del viaje | Aviso al cliente y en su ficha |
| Cita de asesoría | 24 horas antes | Recordatorio por WhatsApp o correo |
| Secuencia NCF | Quedan 10 o menos, o vence en 30 días | Aviso en Inicio |
| Tasa del dólar | Cada mañana | Toma la tasa del día y la sugiere en las facturas |
| Cumpleaños de clientes | El día | Lista en Inicio para felicitar u ofrecer un viaje |
| Reportes DGII | El día 1 de cada mes | Deja listos el 606, 607 y 608 del mes anterior |
| Respaldo | Cada noche | Copia cifrada de la base de datos y los documentos |
| Paquetes de Viajes AGT | Cada día | Actualiza los paquetes en la web, si AGT ofrece un listado automático (falta que respondan) |

**WhatsApp automático de verdad** (sin que nadie dé clic) necesita la API de WhatsApp Business de Meta, que cobra por mensaje. Al inicio basta con correo automático y WhatsApp con un clic.

## Flujo automático por WhatsApp: de la solicitud al voucher

La web ya alimenta el admin y el portal del cliente, así que la base está. Lo que falta es que cada paso avise solo por WhatsApp y que el pago sea un enlace real. En el flujo propuesto, la secretaria solo hace dos cosas: armar la cotización y reservar con el proveedor. Todo lo demás pasa solo.

### Cómo funciona hoy en la web

1. El cliente llena el formulario de un paquete, hotel o excursión y elige "Reservar" o "Cotizar".
2. Se crea la reserva y el cliente en el admin. Si eligió cotizar, también se crea una cotización en borrador.
3. Si eligió reservar, la web muestra un pago de muestra que no cobra.
4. Nadie recibe aviso: ni el cliente ni la secretaria. Hay que entrar al admin para verlo.
5. La secretaria arma la cotización, la convierte en factura y envía el voucher con un clic de WhatsApp.

### Lo que no cuadra y cómo corregirlo

- **Se paga antes de confirmar disponibilidad.** Si el hotel o el cupo de Viajes AGT no está, hay que devolver dinero. Lo correcto: primero se confirma y se cotiza, después se cobra. Solo los paquetes con cupo y precio fijo pueden pagarse directo.
- **El precio de la solicitud lo pone el navegador.** El precio real debe salir de la cotización que arma la secretaria.
- **No se guardan los pasajeros,** solo cuántos son. Para el voucher y el proveedor hacen falta nombre y pasaporte de cada uno.
- **El cliente no recibe confirmación** de que su solicitud llegó, y la secretaria no se entera hasta que abre el admin.
- **El portal del cliente se alimenta de la web, pero no verifica el correo.** Con WhatsApp, la verificación puede ser un código al teléfono.

### Flujo propuesto

| Paso | Quién | Qué pasa | Mensaje automático |
| --- | --- | --- | --- |
| 1. Solicitud | Cliente | Pide el paquete en la web o escribe al WhatsApp; se crea la solicitud con fechas y pasajeros | Al cliente: "Recibimos tu solicitud, te cotizamos en breve" |
| 2. Aviso | Sistema | La solicitud entra en Inicio como pendiente | A la secretaria: cliente, paquete, fechas y enlace al admin |
| 3. Cotizar | Secretaria | Confirma disponibilidad con el proveedor y arma la cotización; le da a "Enviar" | Al cliente: cotización en PDF, enlace para aceptarla y enlace de pago del depósito |
| 4. Seguimiento | Sistema | Si no responde en 3 días | Al cliente: recordatorio; a la secretaria: aviso |
| 5. Pago | Cliente | Acepta y paga con tarjeta en la página del banco | Al cliente: confirmación, factura con NCF y recibo; a la secretaria: "pagó, reserva con el proveedor" |
| 6. Reservar | Secretaria | Reserva con el proveedor y escribe el localizador | Al cliente: voucher en PDF |
| 7. Saldo | Sistema | 15 y 7 días antes del viaje, si queda saldo | Al cliente: saldo y enlace de pago; al pagar, recibo |
| 8. Viaje | Sistema | 2 días antes | Al cliente: itinerario, voucher y contacto de emergencia |
| 9. Regreso | Sistema | 2 días después | Al cliente: enlace para dejar una reseña |

Cada paso queda en el portal del cliente: ve su cotización, paga, descarga factura, recibo y voucher. Si un cliente no quiere WhatsApp, los mismos mensajes van por correo.

### Qué se necesita para el WhatsApp automático

- **La API de WhatsApp Business de Meta** con el número de la agencia y la empresa verificada.
- **Plantillas aprobadas por Meta** para cada mensaje que sale sin que el cliente haya escrito antes (cotización, recordatorios, voucher). Meta cobra por esos mensajes.
- **Una pasarela de pago** (Azul o CardNet) que genere enlaces de pago y avise al sistema cuando se paga.
- **Correo automático** como respaldo.

### Preguntas para la agencia

- ¿Quién recibe las solicitudes: la secretaria, la señorita Alcántara o varias personas?
- ¿Confirman siempre disponibilidad antes de cobrar? ¿Qué paquetes tienen precio fijo?
- ¿Cuánto es el depósito (hoy la web dice 30%) y cuántos días antes del viaje se paga el resto?
- ¿El voucher lo hace la agencia o lo manda Viajes AGT?
- ¿Qué número de WhatsApp usan y en qué aplicación (WhatsApp normal o Business)?
- ¿La factura se emite al pagar el depósito o al pagar el total?

## Infraestructura, datos y migración

El sistema nuevo todavía no está publicado para uso real. Corre con SQLite (un solo archivo), tiene datos de ejemplo y el rediseño no se ha unido a la rama principal.

### Para ponerlo en línea

- **Base de datos:** pasar de SQLite a Postgres administrado, que aguanta varios usuarios a la vez y hace respaldos solo.
- **Hosting** para la web y el admin, con el admin en su propio subdominio (por ejemplo admin.ditarostours.com).
- **Archivos:** un almacenamiento privado para pasaportes, fotos y documentos de visa.
- **Correo:** un servicio de envío para facturas, recordatorios y verificación de cuentas.
- **Respaldos** diarios y una prueba de restauración antes de empezar.
- **Unir el rediseño** ([PR 2](https://github.com/Kevin-Al12/Dictaro-Tours/pull/2)) y borrar los datos de ejemplo con `node scripts/seed-demo.mjs --borrar`.

### El dominio

- El sistema viejo vive en **ditarostours.net**, y la web nueva usa el correo info@ditarostours.com. Hay que confirmar **quién es dueño de cada dominio**. Si ditarostours.net está a nombre de ITMSRD, la agencia puede perderlo el 30.

### Migración desde ITMS Plus

1. **Pedir a ITMSRD por escrito un respaldo completo** de los datos de la agencia, antes del 30.
2. **Exportar desde las pantallas** que tienen botón Exportar: Clientes, Productos y Servicios, Formularios y Administración de NCF.
3. **Sacar de Informes Generales:** listado de facturas, facturas de crédito fiscal, abonos y comisiones.
4. **Guardar un archivo** en PDF o Excel de las facturas históricas: la ley pide conservarlas aunque no se importen.
5. **Limpiar antes de importar:**
   - clientes repetidos o con código "0";
   - productos con precio 0;
   - **cuentas por cobrar:** aparecen unas 1.547 facturas pendientes desde 2022, por unos RD$50 millones. Casi seguro son pagos no aplicados. Solo se importan las que la señorita Alcántara confirme.
6. **Cargar las secuencias NCF** con el último número usado en el viejo, para que no se repita ninguno.
7. **Un día de corte:** se deja de facturar en el viejo y se empieza en el nuevo el mismo día.

## Plan de trabajo por prioridad

La fase 1 es lo mínimo para facturar en el sistema nuevo el 30 de diciembre. Son unos 14 días con fiestas en medio, así que no se le agrega nada más.

### Fase 1: antes del 30 de diciembre

- [ ] Unir el rediseño del admin y borrar los datos de ejemplo
- [ ] Secuencias NCF B01, B02, B04, B14 y B15, con tipo de comprobante en la factura
- [ ] Tasa de cambio y columnas de gravado, exento e ITBIS en la factura
- [ ] Revisar el rol en todas las rutas, sesiones revocables y límite de intentos
- [ ] Crear, cambiar de rol y desactivar usuarios desde el admin
- [ ] Importar clientes, productos, NCF y cuentas por cobrar ya revisadas
- [ ] Postgres, hosting, subdominio del admin y respaldos diarios
- [ ] Teléfono, WhatsApp, correo y dirección reales en la web
- [ ] Quitar la tarjeta del paso de pago y hacer que Contacto envíe de verdad

### Fase 2: enero de 2027

- [ ] Nota de crédito B04 al anular y qué hacer con los pagos de una factura anulada
- [ ] Recibos numerados en PDF, anular recibo y cuadre de caja
- [ ] Comisiones por vendedor y su reporte
- [ ] Asesorías migratorias con citas y recordatorios
- [ ] Formularios de visa DS-160, Schengen y Canadá, con documentos adjuntos
- [ ] Compras a proveedores y 606
- [ ] Correo automático y tareas diarias (recordatorios de la sección de automatización)
- [ ] Verificar correo y recuperar contraseña en el portal
- [ ] Administrar hoteles y excursiones desde el admin
- [ ] Política de privacidad y términos

### Fase 3: febrero y marzo de 2027

- [ ] e-CF con un proveedor certificado, antes de la fecha nueva de la DGII
- [ ] Cobro en línea con Azul o CardNet, factura automática desde la web y el flujo automático por WhatsApp de solicitud a voucher
- [ ] Portal: descargar facturas y vouchers, y pagar el saldo
- [ ] Verificación en dos pasos para dueña y admin
- [ ] Paquetes de Viajes AGT en la web
- [ ] Blog, promociones y reseñas administrados desde el admin

### Decisiones de la señorita Alcántara y su contador

- Clasificación ante la DGII: pequeña, micro o mediana.
- Cómo se factura: comisión aparte o el total del viaje, y qué líneas llevan ITBIS.
- Si la factura se emite con el depósito o con el pago total.
- Quién es dueño de ditarostours.net y ditarostours.com.
- Qué cuentas por cobrar del viejo son reales.
- Proveedor de e-CF y banco para el cobro en línea.

## Fuentes

- [Fechas límite de facturación electrónica DGII, Alegra (actualizado el 7-dic-2026)](https://blog.alegra.com/republica-dominicana/fechas-limite-facturacion-electronica-dgii/)
- [Nueva prórroga de la factura electrónica, Revista Mercado (17-nov-2026)](https://revistamercado.do/market-brief/finanzas/te-toca-la-nueva-prorroga-de-la-factura-electronica-la-dgii-da-mas-plazo-a-los-pequenos-negocios/)
- Sistema viejo ITMS Plus, revisado el 15-dic-2026
- Código del sistema nuevo, [PR 2](https://github.com/Kevin-Al12/Dictaro-Tours/pull/2)
