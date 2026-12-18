export type VisaFieldType = 'text' | 'date' | 'textarea' | 'select' | 'yesno';
export interface VisaField { key: string; label: string; type?: VisaFieldType; options?: string[]; required?: boolean }
export interface VisaSection { title: string; fields: VisaField[] }
export interface VisaFormSpec { name: string; code?: string; flag?: string | null; sections: VisaSection[]; bring?: string[] }

export const FIELD_TYPES: { value: VisaFieldType; label: string }[] = [
  { value: 'text', label: 'Texto' }, { value: 'textarea', label: 'Texto largo' }, { value: 'date', label: 'Fecha' },
  { value: 'yesno', label: 'Sí / No' }, { value: 'select', label: 'Lista de opciones' },
];
export const YES_NO_OPTIONS = ['No', 'Sí'];

// Formularios con los que arranca el sistema. Las preguntas son las mismas de ITMS Plus
// (Administración de Formularios), ordenadas por pasos para llenarlas desde el celular.
// Después se guardan en la base (FormTemplate) y se editan desde el panel.
// Recogen los datos que la agencia necesita para llenar el formulario oficial; no lo sustituyen.

const SEXO = ['Femenino', 'Masculino'];
const ESTADO_CIVIL = ['Soltero(a)', 'Casado(a)', 'Unión libre', 'Divorciado(a)', 'Viudo(a)'];
const t = (key: string, label: string, required = false): VisaField => ({ key, label, required });
const d = (key: string, label: string, required = false): VisaField => ({ key, label, type: 'date', required });
const a = (key: string, label: string, required = false): VisaField => ({ key, label, type: 'textarea', required });
const s = (key: string, label: string, options: string[], required = false): VisaField => ({ key, label, type: 'select', options, required });
const yn = (key: string, label: string): VisaField => ({ key, label, type: 'yesno', required: true });

// ── DS-160 (Estados Unidos) ──
const DS160_SEGURIDAD = [
  '¿Tiene una enfermedad contagiosa de importancia para la salud pública? (incluye el chancroide, la gonorrea, el granuloma inguinal, la lepra infecciosa, el linfogranuloma venéreo, la sífilis infecciosa, la tuberculosis activa y otras que determine el Departamento de Salud y Servicios Humanos)',
  '¿Tiene un trastorno mental o físico que represente o pueda representar una amenaza para la seguridad o el bienestar de usted o de los demás?',
  '¿Es usted o ha sido alguna vez drogadicto o adicto?',
  '¿Alguna vez ha sido arrestado o condenado por algún delito o crimen, aunque esté sujeto a un perdón, amnistía u otra acción similar?',
  '¿Alguna vez ha violado o participado en una conspiración para violar cualquier ley relacionada con sustancias controladas?',
  '¿Viene a los Estados Unidos para dedicarse a la prostitución o al vicio comercializado ilegalmente, o ha estado en la prostitución o procurado prostitutas en los últimos 10 años?',
  '¿Alguna vez ha estado involucrado en el lavado de dinero o está tratando de hacerlo?',
  '¿Alguna vez cometió o conspiró para cometer un delito de trata de personas en los Estados Unidos o fuera de ellos?',
  '¿Es usted el cónyuge, hijo o hija de una persona que ha cometido o conspirado para cometer un delito de trata de personas, dentro o fuera de los Estados Unidos, y se ha beneficiado a sabiendas de esas actividades en los últimos cinco años?',
  '¿Ha ayudado, apoyado o colaborado a sabiendas con una persona que ha cometido o conspirado para cometer un delito grave de trata de personas, dentro o fuera de los Estados Unidos?',
  '¿Intenta participar en actividades de espionaje, sabotaje, violaciones al control de las exportaciones o cualquier otra actividad ilegal mientras esté en los Estados Unidos?',
  '¿Intenta participar en actividades terroristas mientras está en los Estados Unidos o ha participado alguna vez en actividades terroristas?',
  '¿Alguna vez ha planeado proporcionar asistencia financiera u otro tipo de apoyo a terroristas u organizaciones terroristas?',
  '¿Es usted miembro o representante de una organización terrorista?',
  '¿Alguna vez ha ordenado, incitado, cometido, asistido o participado de alguna otra forma en un genocidio?',
  '¿Alguna vez ha cometido, ordenado, incitado, asistido o participado en tortura?',
  '¿Ha cometido, ordenado, incitado, asistido o participado de alguna otra forma en ejecuciones extrajudiciales, asesinatos políticos u otros actos de violencia?',
  '¿Alguna vez ha participado en el reclutamiento o el uso de niños soldados?',
  '¿Ha sido usted, como funcionario del gobierno, responsable o ejecutor directo, en cualquier momento, de violaciones particularmente graves de la libertad religiosa?',
  '¿Alguna vez ha participado directamente en el establecimiento o la aplicación de controles de población que obliguen a una mujer a someterse a un aborto, o a un hombre o una mujer a someterse a la esterilización, contra su libre voluntad?',
  '¿Alguna vez ha participado directamente en el trasplante forzado de órganos humanos o tejido corporal?',
  '¿Ha buscado alguna vez obtener, o ayudar a otros a obtener, una visa, la entrada a los Estados Unidos o cualquier otro beneficio migratorio por fraude, declaración falsa deliberada u otros medios ilegales?',
  '¿Alguna vez ha retenido fuera de los Estados Unidos la custodia de un niño ciudadano estadounidense, negándosela a una persona a quien un tribunal de EE. UU. otorgó la custodia legal?',
  '¿Ha votado en los Estados Unidos en violación de cualquier ley o reglamento?',
  '¿Alguna vez ha renunciado a la ciudadanía de los Estados Unidos con el propósito de evitar impuestos?',
];

const DS160: VisaFormSpec = {
  name: 'Visa de Estados Unidos (DS-160)',
  code: 'DITAROSTOURS-DS-160',
  flag: 'us',
  sections: [
    {
      title: 'Datos personales',
      fields: [
        t('nombres', 'Nombres', true), t('apellidos', 'Apellidos', true), s('sexo', 'Sexo', SEXO, true),
        s('estadoCivil', 'Estado civil', ESTADO_CIVIL, true), d('nacimiento', 'Fecha de nacimiento', true),
        t('lugarNacimiento', 'Lugar de nacimiento', true), t('nacionalidad', 'Nacionalidad', true), t('cedula', 'Número de cédula', true),
      ],
    },
    {
      title: 'Contacto y redes sociales',
      fields: [
        a('direccion', 'Dirección', true), t('telefono', 'Teléfono'), t('celular', 'Celular', true),
        a('otrosTelefonos', 'Otros teléfonos diferentes en los últimos 5 años'),
        a('otrosTelefonosNombre', 'Otros teléfonos a tu nombre en los últimos 5 años'),
        t('paisResidencia', 'País de residencia', true), t('provincia', 'Provincia', true), t('codigoPostal', 'Código postal'),
        t('telefonoTrabajo', 'Teléfono del trabajo'), t('correo', 'Correo electrónico', true),
        a('otrosCorreos', 'Otros correos en los últimos 5 años'),
        t('facebook', 'Nombre en Facebook'), t('instagram', 'Nombre en Instagram'), t('twitter', 'Nombre en Twitter (X)'),
        a('otrasRedes', 'Otras redes sociales'),
      ],
    },
    {
      title: 'Pasaporte',
      fields: [
        t('pasaporte', 'Número de pasaporte', true), t('pasaporteLibro', 'Número de libro'),
        t('pasaporteLugar', 'Lugar de expedición del pasaporte', true), t('pasaportePais', 'País de expedición del pasaporte', true),
        d('pasaporteEmision', 'Fecha de emisión', true), d('pasaporteVence', 'Fecha de vencimiento', true),
        a('pasaportePerdido', '¿Ha perdido o le han robado un pasaporte? Si es así, explique cómo fue'),
      ],
    },
    {
      title: 'Viaje a Estados Unidos',
      fields: [
        yn('aplicantePrincipal', '¿Es usted el aplicante principal?'), d('llegada', 'Fecha de viaje a los EE. UU.'),
        t('hospedajeNombre', 'Nombre de la persona donde se hospedará'), t('hospedajeTelefono', 'Teléfono de la persona donde se ubicará'),
        t('hospedajeVinculo', 'Vínculo con esa persona'), t('duracion', 'Tiempo que piensa durar en los EE. UU.', true),
        a('hospedajeDireccion', 'Dirección donde se quedará en los EE. UU.'), t('hospedajeEstado', 'Estado'), t('hospedajeCodigo', 'Código postal'),
        t('hospedajeTelefono2', 'Teléfono de la persona'), t('quienPaga', 'Persona o institución que cubrirá su viaje', true),
        a('acompanantes', '¿Hay otra persona viajando con usted? Nombres y parentesco'),
      ],
    },
    {
      title: 'Viajes y visas anteriores',
      fields: [
        yn('estuvoEEUU', '¿Ha estado en los EE. UU.?'),
        a('visaAnterior', '¿Le han dado visa alguna vez? Si es así, fecha de expedición, vencimiento y número de la visa (8 dígitos)'),
        a('visaNegada', '¿Le han negado o retirado la visa alguna vez? Si es así, explique por qué'),
        yn('renovando', '¿Está renovando la visa?'),
        a('viajesEEUU', 'Últimos 5 viajes a EE. UU.: fecha de entrada y salida y cantidad de días'),
        a('paises', 'Países visitados antes y fechas de viaje'),
      ],
    },
    {
      title: 'Estudios',
      fields: [
        a('estudios', 'Estudios académicos (universidad, maestría y posgrado): carrera cursada y nombre del centro'),
        t('estudiosFechas', 'Fecha de inicio y término de los estudios'),
        a('estudiosContacto', 'Teléfono y dirección del centro de estudios'),
      ],
    },
    {
      title: 'Familia',
      fields: [
        t('padre', 'Nombre del padre'), d('padreNacimiento', 'Fecha de nacimiento del padre'), ({ key: 'padreEEUU', label: '¿Está su padre en los EE. UU.?', type: 'yesno' }),
        t('madre', 'Nombre de la madre'), d('madreNacimiento', 'Fecha de nacimiento de la madre'), ({ key: 'madreEEUU', label: '¿Está su madre en los EE. UU.?', type: 'yesno' }),
        a('conyuge', 'Si está casado(a), divorciado(a), en unión libre o viudo(a): nombres, apellidos, cédula, fecha y lugar de nacimiento de su pareja'),
        a('familiaresEEUU', '¿Tiene padre, hijo(a), hermano(a), esposo(a) o prometido(a) en los EE. UU.? Nombre, dirección, teléfono y si es ciudadano o residente'),
        a('otrosParientesEEUU', '¿Tiene algún otro pariente en los EE. UU.? (tío, primo, etc.)'),
      ],
    },
    {
      title: 'Trabajo',
      fields: [
        t('ocupacion', 'Ocupación', true), d('desde', 'Fecha de inicio'), t('empresa', 'Lugar de trabajo'),
        a('empresaDireccion', 'Dirección del trabajo'), t('empresaCiudad', 'Ciudad'), t('empresaPais', 'País y provincia'),
        t('empresaTelefono', 'Teléfono'), t('ingreso', 'Salario mensual'), a('funciones', 'Describa sus funciones en el trabajo'),
      ],
    },
    {
      title: 'Trabajos anteriores y estudiantes',
      fields: [
        ({ key: 'otroTrabajo', label: 'En los últimos 5 años, ¿trabajó en un lugar diferente al actual?', type: 'yesno' }),
        t('trabajoAnteriorFechas', 'Fecha de inicio y salida'), t('trabajoAnteriorCargo', 'Cargo que desempeñaba'),
        t('trabajoAnteriorEmpresa', 'Nombre de la empresa'), a('trabajoAnteriorDescripcion', 'Describa el cargo'),
        t('trabajoAnteriorSueldo', 'Sueldo'), t('trabajoAnteriorJefe', 'Nombre del jefe inmediato'),
        t('estudianteNivel', 'Si es estudiante, nivel de estudios: escuela, grado o máster'),
        t('estudianteCarrera', 'Carrera o estudios cursados, año de inicio y término'),
        t('estudianteCentro', 'Nombre del centro educativo'), a('estudianteContacto', 'Dirección y teléfono del centro'),
      ],
    },
    {
      title: 'Preguntas de seguridad',
      fields: [
        ...DS160_SEGURIDAD.map((q, i) => yn(`seguridad${i + 1}`, q)),
        a('seguridadExplicacion', 'Si respondió "Sí" a alguna pregunta, explique'),
      ],
    },
  ],
};

// ── Schengen (Europa) ──
const SCHENGEN: VisaFormSpec = {
  name: 'Visa Schengen (Europa)',
  code: 'DITAROSTOURS-PASAPORTE-EUROPEO',
  flag: 'eu',
  sections: [
    {
      title: 'Información del aplicante',
      fields: [
        t('apellidos', 'Apellido(s)', true), t('apellidosNacimiento', 'Apellido(s) de nacimiento (apellidos anteriores)'),
        t('nombres', 'Nombre(s)', true), d('nacimiento', 'Fecha de nacimiento', true), t('lugarNacimiento', 'Lugar de nacimiento', true),
        t('paisNacimiento', 'País de nacimiento', true), t('nacionalidad', 'Nacionalidad actual', true),
        t('nacionalidadNacimiento', 'Nacionalidad de nacimiento, si difiere de la actual'), t('otrasNacionalidades', 'Otras nacionalidades'),
        s('sexo', 'Sexo', ['Mujer', 'Varón'], true), s('estadoCivil', 'Estado civil', ESTADO_CIVIL),
        a('tutor', 'Si es menor de edad: persona que ejerce la patria potestad o tutor legal (apellidos, nombre, dirección si difiere, teléfono, correo y nacionalidad)'),
        t('cedula', 'Número de documento nacional de identidad, si procede'),
      ],
    },
    {
      title: 'Documento de viaje',
      fields: [
        s('documentoTipo', 'Tipo de documento de viaje', ['Pasaporte ordinario', 'Pasaporte diplomático', 'Pasaporte de servicio', 'Otro'], true),
        t('pasaporte', 'Número del documento de viaje', true), d('pasaporteEmision', 'Fecha de expedición', true),
        d('pasaporteVence', 'Válido hasta', true), t('pasaportePais', 'Expedido por (país)', true),
      ],
    },
    {
      title: 'Familiar de la UE, del EEE o de Suiza (si procede)',
      fields: [
        t('familiarUEApellidos', 'Apellido(s)'), t('familiarUENombres', 'Nombre(s)'), d('familiarUENacimiento', 'Fecha de nacimiento'),
        t('familiarUENacionalidad', 'Nacionalidad'), t('familiarUEDocumento', 'Número de documento de viaje o de identidad'),
        t('familiarUEParentesco', 'Relación de parentesco con el nacional de la UE, del EEE o de Suiza'),
      ],
    },
    {
      title: 'Contacto y trabajo',
      fields: [
        a('direccion', 'Domicilio postal del solicitante', true), t('correo', 'Correo electrónico', true), t('telefono', 'Número(s) de teléfono', true),
        a('residenciaOtroPais', 'Si reside en un país distinto al de su nacionalidad: documento de residencia y validez'),
        t('ocupacion', 'Profesión actual', true),
        a('empresa', 'Nombre, dirección y teléfono del empleador. Para estudiantes, nombre y dirección del centro de enseñanza', true),
      ],
    },
    {
      title: 'Viaje',
      fields: [
        t('motivo', 'Motivo(s) del viaje', true), a('motivoDetalle', 'Información adicional sobre el motivo de la estancia'),
        t('paisPrincipal', 'Estado miembro de destino principal (y otros, si procede)', true), t('primerPais', 'Estado miembro de primera entrada', true),
        s('entradas', 'Número de entradas que solicita', ['Una', 'Dos', 'Múltiples'], true),
        d('llegada', 'Fecha prevista de llegada al espacio Schengen', true), d('salida', 'Fecha prevista de salida del espacio Schengen', true),
        yn('huellas', '¿Le tomaron huellas dactilares antes para una visa Schengen?'),
        t('permisoDestinoFinal', 'Permiso de entrada al país de destino final, si ha lugar'),
      ],
    },
    {
      title: 'Invitación u hospedaje',
      fields: [
        a('invitante', 'Apellido(s) y nombre(s) de la persona o personas que lo invitan. Si no procede, nombre del hotel u hoteles o del lugar de alojamiento', true),
        a('invitanteDireccion', 'Domicilio postal y correo de quien invita, del hotel o del lugar de alojamiento'),
        t('invitanteTelefono', 'Número(s) de teléfono'),
        a('empresaInvitante', 'Nombre y dirección de la empresa u organización que lo invita'),
        a('empresaInvitanteContacto', 'Apellido(s), nombre(s), dirección y correo de la persona de contacto en la empresa u organización'),
        t('empresaInvitanteTelefono', 'Número(s) de teléfono de la empresa u organización'),
        a('quienPaga', 'Los gastos de viaje y estancia están cubiertos por (usted mismo, quien invita u otro; y con qué medios)', true),
      ],
    },
  ],
};

// ── Canadá ──
const CANADA: VisaFormSpec = {
  name: 'Visa de Canadá',
  code: 'DITAROSTOURS-VISA-CANADA',
  flag: 'ca',
  sections: [
    {
      title: 'Datos generales',
      fields: [
        t('nombres', 'Nombre y apellidos', true), d('nacimiento', 'Fecha de nacimiento', true), t('lugarNacimiento', 'Lugar de nacimiento', true),
        t('pasaporte', 'Número de pasaporte', true),
        a('direccion', 'Dirección actual donde vive', true), t('telefono', 'Teléfonos de casa y celular', true), t('correo', 'Correo electrónico', true),
        a('estudios', 'Estudios universitarios (nombre de la universidad y de la carrera)'), t('estudiosFechas', 'Fecha de los estudios (inicio y final)'),
        a('viajePlan', 'Fecha de viaje y lugares a visitar', true),
      ],
    },
    {
      title: 'Trabajo y dinero',
      fields: [
        t('empresa', 'Lugar de trabajo actual'), d('desde', 'Fecha de inicio en el trabajo'), a('empresaDireccion', 'Dirección del trabajo'),
        t('empresaTelefono', 'Teléfono del trabajo'), t('ingreso', 'Sueldo actual'),
        a('trabajosAnteriores', 'Últimos 3 trabajos en los últimos 10 años: fecha de inicio y término, dirección y teléfono de cada uno'),
        t('fondos', 'Dinero disponible para gastar en el viaje', true),
      ],
    },
    {
      title: 'Pareja e hijos',
      fields: [
        t('conyuge', 'Nombre de su pareja actual'), d('conyugeNacimiento', 'Fecha de nacimiento de su pareja'),
        t('conyugeLugar', 'Lugar de nacimiento de su pareja'), a('conyugeDireccion', 'Dirección de su pareja, si es diferente a la suya'),
        d('matrimonio', 'Fecha de matrimonio o unión libre'), d('separacion', 'Fecha de separación, si están divorciados'),
        t('divorcios', 'En caso de divorcio, ¿cuántos divorcios tiene?'),
        a('exParejas', 'Ex parejas: nombre, lugar de nacimiento, fecha de matrimonio, fecha de divorcio y dirección donde vive cada una'),
        a('hijos', 'Hijos: nombre y apellido, fecha y lugar de nacimiento, ocupación y dirección de cada uno'),
      ],
    },
    {
      title: 'Padres',
      fields: [
        a('padres', 'Nombres y apellidos de sus padres'), a('padresNacimiento', 'Fecha y lugar de nacimiento de ambos padres'),
        a('padresDireccion', 'Dirección de la casa de sus padres'), t('padresOcupacion', 'Ocupación de sus padres'),
        a('padresFallecidos', 'Si han fallecido: fecha y lugar de la muerte'),
      ],
    },
    {
      title: 'Servicio militar y gobierno',
      fields: [
        yn('servicioMilitar', '¿Es o ha sido militar, o ha estado en un servicio de seguridad, la policía o la defensa civil?'),
        t('servicioLugar', 'Lugar (provincia) donde estuvo en esos servicios'), t('servicioFechas', 'Fecha de inicio y de término'),
        a('cargoGobierno', '¿Tiene un cargo en el gobierno? Cargo, fechas, departamento y actividad'),
      ],
    },
    {
      title: 'Viajes y visas',
      fields: [
        a('viajes', 'Últimos 5 viajes en los últimos 8 años: países, fecha de entrada y salida, y motivo de cada viaje'),
        yn('visaEEUU', '¿Tiene visa americana?'), yn('visaNegadaEEUU', '¿Le han negado la visa de EE. UU.?'),
        yn('visaCanadaAntes', '¿Ha tenido visa de Canadá?'), t('visaCanadaFechas', 'Fecha de inicio y vencimiento de esa visa'),
        t('canadaEntradas', 'Fechas de entrada y salida de Canadá'),
        t('motivo', 'Motivo de esta visa a Canadá', true), t('hospedaje', 'Nombre de la persona u hotel que va a visitar', true),
        a('hospedajeDireccion', 'Dirección y teléfono del lugar que va a visitar', true),
      ],
    },
  ],
  bring: [
    'Pasaporte',
    'Cédula',
    'Fotos para pasaporte',
    'Carta de trabajo',
    'Carta del banco',
    'Acta de matrimonio o de divorcio',
    'Matrícula de vehículos, títulos de propiedad o títulos académicos',
    'Si va por invitación, la carta de invitación; si es turismo, la reserva del hotel',
    'Si tiene negocio: RNC, registro mercantil y pagos de impuestos al día',
  ],
};

export const DEFAULT_FORMS: Record<string, VisaFormSpec> = { DS160, SCHENGEN, CANADA };

const KEY = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;
const text = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/**
 * Limpia lo que llega del editor: solo pasan secciones y preguntas bien formadas.
 * Cada pregunta conserva su clave para no perder las respuestas ya guardadas.
 */
export function normalizeSections(input: unknown, newKey: () => string): VisaSection[] {
  if (!Array.isArray(input)) throw new Error('El formulario no tiene secciones');
  if (input.length > 40) throw new Error('Máximo 40 secciones');
  const used = new Set<string>();
  let total = 0;
  const sections = input.map((raw, i) => {
    const sec = (raw ?? {}) as { title?: unknown; fields?: unknown };
    const title = text(sec.title, 150);
    if (!title) throw new Error(`La sección ${i + 1} no tiene título`);
    const fields = (Array.isArray(sec.fields) ? sec.fields : []).map((rf, j) => {
      const f = (rf ?? {}) as Record<string, unknown>;
      const label = String(f.label ?? '').trim().slice(0, 1000);
      if (!label) throw new Error(`La pregunta ${j + 1} de "${title}" está vacía`);
      const type = (FIELD_TYPES.some((t) => t.value === f.type) ? f.type : 'text') as VisaFieldType;
      let key = typeof f.key === 'string' && KEY.test(f.key) ? f.key : newKey();
      while (used.has(key)) key = newKey();
      used.add(key);
      const field: VisaField = { key, label, type };
      if (f.required === true) field.required = true;
      if (type === 'select') {
        const options = (Array.isArray(f.options) ? f.options : []).map((o) => text(o, 150)).filter(Boolean).slice(0, 50);
        if (!options.length) throw new Error(`La pregunta "${label.slice(0, 40)}" necesita opciones`);
        field.options = Array.from(new Set(options));
      }
      return field;
    });
    total += fields.length;
    return { title, fields };
  });
  if (total > 600) throw new Error('Máximo 600 preguntas por formulario');
  return sections;
}

export function normalizeBring(input: unknown): string[] {
  return (Array.isArray(input) ? input : []).map((x) => text(x, 300)).filter(Boolean).slice(0, 50);
}

/** Opciones que se muestran para una pregunta de lista o de sí/no. */
export const optionsOf = (f: VisaField) => (f.type === 'yesno' ? YES_NO_OPTIONS : f.options ?? []);
