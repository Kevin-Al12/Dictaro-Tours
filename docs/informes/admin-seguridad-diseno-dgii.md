# Admin: seguridad, diseño, qué ofrecer de nuevo y DGII

2 de octubre de 2026. Complementa [revision-seguridad-y-recomendaciones.md](revision-seguridad-y-recomendaciones.md).

---

## 1. ¿Es peligroso tener el admin en el mismo dominio y hosting?

**Respuesta corta:** compartir dominio no es, por sí solo, el agujero. Los riesgos reales están en el código y se pueden cerrar.

**Lo que un usuario del sitio público NO puede hacer hoy:** entrar a `/admin` ni a `/api/admin/*`. El middleware exige una cookie de admin firmada (`src/middleware.ts`), y un cliente registrado no tiene esa firma.

**Lo que SÍ se puede hacer hoy y hay que cerrar:**
- Tomar la cuenta de un cliente registrándose con su correo, porque el correo no se verifica.
- Mandar reservas con el precio que uno quiera (`api/bookings`).
- Un empleado con rol "vendedor" puede emitir facturas, registrar pagos y borrar clientes.
- Un empleado despedido mantiene su sesión hasta 7 días.
- Se pueden probar contraseñas de admin sin límite.

**Cómo aislar el admin (de más a menos importante):**
1. **Arreglar permisos y sesiones:** roles verificados en cada ruta, sesión revocable y límite de intentos.
2. **Verificación en dos pasos (2FA)** para owner y admin, con una app tipo Google Authenticator.
3. **Subdominio propio:** `admin.ditarostours.com` en vez de `/admin`. Así las cookies del admin no se comparten con el sitio público y se pueden aplicar reglas más estrictas, como no indexar en Google y usar cabeceras de seguridad más duras.
4. **Puerta delante del admin:** Cloudflare Access (gratis hasta 50 usuarios) o una lista de IPs de la oficina. Así, aunque alguien tenga la contraseña, no ve ni la pantalla de login si no está autorizado.
5. **Los números no se pueden alterar en silencio:**
   - una factura emitida nunca se edita, solo se anula con nota de crédito (eso ya está así);
   - cada acción queda en una **bitácora** (quién, qué, cuándo, valor anterior y valor nuevo);
   - cuadre de caja diario;
   - respaldos automáticos de la base de datos.
6. **Opcional, más adelante:** desplegar el admin como una app separada, con su propio hosting y conectada a la misma base de datos. Es más trabajo, y con los puntos 1 a 5 no hace falta al inicio.

---

## 2. Diseño del admin

Ahora mismo el admin es un solo archivo de página con pestañas y modales (`src/app/admin/(protected)/page.tsx` + `components/admin/*Panel.tsx`). Funciona, pero se ve como una lista de tablas.

**Propuesta:**
- **Barra lateral fija** con secciones claras: Inicio, Ventas (Cotizaciones, Facturas, Cobros), Reservas y Calendario, Clientes, Catálogo, Reportes, Impuestos y Configuración. Es parecida a la que ella ya conoce, pero más limpia.
- **Inicio con lo que importa hoy:**
  - viajes que salen esta semana;
  - pagos vencidos;
  - cotizaciones sin respuesta;
  - ventas del mes contra el mes anterior.
- **Cada cliente con su ficha completa:** viajes, facturas, saldo, documentos y vencimiento del pasaporte.
- **Buscador global** (Ctrl+K): escribes un nombre, número de factura o localizador y saltas directo.
- **Acciones en un clic:** "convertir a factura", "registrar pago", "enviar por WhatsApp", "descargar PDF".
- **Usable desde el celular,** para que ella pueda revisar cobros fuera de la oficina.

**Sugerencia:** antes de programarlo, preparo una maqueta navegable del admin nuevo para que se la enseñes a tu tía. Así ella dice qué le gusta antes de invertir tiempo.

---

## 3. Qué ofrecer de nuevo (para que no sea "lo mismo")

Ella no quiere el sistema anterior, así que copiarlo no basta. Esto es lo que el anterior no tiene:

| Novedad | Por qué le sirve |
|---|---|
| **Cotización → reserva → factura → voucher en un solo flujo** | Hoy son pantallas separadas. Aquí se hace en minutos sin volver a escribir datos. |
| **Envío por WhatsApp y correo** de cotizaciones, facturas, recibos y vouchers en PDF | Sus clientes viven en WhatsApp. |
| **Portal del cliente** (ya existe una base) | El cliente ve su itinerario, su saldo y sus documentos sin llamar a la oficina. |
| **Pago en línea del depósito** (Azul / CardNet) | Cobra el 30% al confirmar, sin transferencias que haya que verificar a mano. |
| **Recordatorios automáticos** | Saldo pendiente antes del viaje, pasaporte por vencer, cumpleaños y aniversarios para ofrecer viajes. |
| **Margen por venta** | Precio al cliente menos costo del proveedor: sabe cuánto gana de verdad en cada paquete. |
| **Reportes 606/607 listos para la DGII** | Su contador se los agradecerá. |
| **Asistente con IA en el admin** | "¿Cuánto vendí en Punta Cana este trimestre?" o "redacta la cotización para la familia Pérez". |
| **Web pública conectada al admin** | Las reservas y cotizaciones de la web llegan directo, sin copiar nada. |

**Lo que no recomiendo:** meter aquí Seguros, Agua La Castellana, Bienes Raíces y Contabilidad. Son otros negocios. Mejor hacer **excelente** la parte de la agencia.

---

## 4. Facturación y DGII: qué obligaciones hay

> ⚠️ Esto es información general, **no asesoría legal ni fiscal**. Confírmalo con el contador de tu tía antes de decidir.

**La ley:** la **Ley 32-23 de Facturación Electrónica** obliga a todos los contribuyentes a emitir **e-CF** (comprobantes fiscales electrónicos).
- **Fecha límite para pequeños, micro y no clasificados:** **15 de noviembre de 2026**. La DGII la prorrogó desde el 15 de mayo de 2026.
- **Medianos:** según el documento de requisitos del proyecto, el plazo es el 1 de noviembre de 2026.
- **Después de esas fechas:** los NCF en papel ya no sirven. El incumplimiento se sanciona con multas de **5 a 30 salarios mínimos** (art. 27 de la ley).

**Requisitos para emitir e-CF:**
1. RNC activo.
2. Certificado digital emitido por una entidad autorizada por INDOTEL.
3. Solicitar la habilitación como emisor electrónico en la Oficina Virtual de la DGII (formulario FI-GDF-016).
4. Pasar las pruebas técnicas de la DGII con el sistema que se vaya a usar.

**Las 3 formas de emitir:**

| Opción | Ventajas | Desventajas |
|---|---|---|
| **Facturador Gratuito de la DGII** | Gratis, disponible ya | Máximo 150 facturas al mes; no se conecta con nuestro sistema |
| **Proveedor certificado** (Alegra, Edicom u otros) | Ellos se encargan de la firma, el envío y la certificación; nuestro sistema les manda la factura por API | Cuesta una mensualidad |
| **Sistema propio certificado ante la DGII** | Control total | Firmar XML, enviar a la DGII, manejar rechazos y certificarse: mucho trabajo y mucha responsabilidad |

**Mi recomendación:**
1. **Ya:** que tu tía, con su contador, confirme su clasificación (pequeña, micro o mediana) y si ya está habilitada como emisora electrónica. Si no lo está, que empiece el trámite **ahora**, porque el plazo es en 4 a 6 semanas. Mientras tanto, puede usar el **Facturador Gratuito** si emite menos de 150 facturas al mes.
2. **Nuestro sistema:** conectarlo a un **proveedor certificado** por API. Nuestro sistema arma la factura, el proveedor la firma y la envía a la DGII, y nosotros guardamos el número e-NCF, el código de seguridad y el QR que devuelve. **No** recomiendo certificar un sistema propio.
3. **Hasta que esa integración esté lista:** que el sistema nuevo **no emita facturas fiscales**. Las cotizaciones, reservas y cobros internos sí puede manejarlos, y la factura fiscal se emite en el proveedor o en el facturador de la DGII.

**Otras obligaciones a revisar con el contador:**
- **ITBIS en agencias de viaje:** muchas agencias facturan su comisión aparte del monto de terceros (hotel, aerolínea). Cómo se factura eso cambia el ITBIS y los reportes 606/607.
- **Reportes mensuales** 606 (compras), 607 (ventas) y 608 (anulaciones).
- **Conservar los comprobantes** durante el plazo que exige la ley.
- **Datos personales (Ley 172-13):** el sistema guarda pasaportes, teléfonos y pagos. Hace falta una política de privacidad en la web, acceso solo para quien lo necesita y nunca guardar números de tarjeta.

**Fuentes:**
- [DGII prorrogó el e-CF para pequeños, micros y no clasificados (Siempre al Día, mayo 2026)](https://siemprealdia.co/republica-dominicana/impuestos/dgii-prorrogo-el-e-cf-para-pequenos-micros-y-no-clasificados/)
- [Prórroga e-CF para pymes (Alegra)](https://blog.alegra.com/republica-dominicana/prorroga-ecf-pymes/)
- [Cómo habilitarse como emisor electrónico ante la DGII, guía 2026](https://siemprealdia.co/republica-dominicana/contabilidad/emisor-electronico-en-la-dgii/)
- [Claves para emitir e-CF según la DGII (Edicom)](https://edicomgroup.com/es/blog/como-facturar-de-forma-electronica-en-republica-dominicana)
