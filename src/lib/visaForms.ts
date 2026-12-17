export interface VisaField { key: string; label: string; type?: 'text' | 'date' | 'textarea' | 'select'; options?: string[]; required?: boolean }
export interface VisaSection { title: string; fields: VisaField[] }

const YES_NO = ['No', 'Sí'];
const personal: VisaSection = {
  title: 'Datos personales',
  fields: [
    { key: 'apellidos', label: 'Apellidos (como en el pasaporte)', required: true },
    { key: 'nombres', label: 'Nombres (como en el pasaporte)', required: true },
    { key: 'sexo', label: 'Sexo', type: 'select', options: ['Femenino', 'Masculino'], required: true },
    { key: 'estadoCivil', label: 'Estado civil', type: 'select', options: ['Soltero(a)', 'Casado(a)', 'Unión libre', 'Divorciado(a)', 'Viudo(a)'], required: true },
    { key: 'nacimiento', label: 'Fecha de nacimiento', type: 'date', required: true },
    { key: 'lugarNacimiento', label: 'Ciudad y país de nacimiento', required: true },
    { key: 'nacionalidad', label: 'Nacionalidad', required: true },
    { key: 'cedula', label: 'Cédula' },
  ],
};
const passport: VisaSection = {
  title: 'Pasaporte',
  fields: [
    { key: 'pasaporte', label: 'Número de pasaporte', required: true },
    { key: 'pasaporteEmision', label: 'Fecha de emisión', type: 'date', required: true },
    { key: 'pasaporteVence', label: 'Fecha de vencimiento', type: 'date', required: true },
    { key: 'pasaporteLugar', label: 'Lugar de emisión' },
  ],
};
const contact: VisaSection = {
  title: 'Contacto',
  fields: [
    { key: 'direccion', label: 'Dirección completa', type: 'textarea', required: true },
    { key: 'telefono', label: 'Teléfono', required: true },
    { key: 'correo', label: 'Correo electrónico', required: true },
  ],
};
const work: VisaSection = {
  title: 'Trabajo o estudios',
  fields: [
    { key: 'ocupacion', label: 'Ocupación', required: true },
    { key: 'empresa', label: 'Empresa o centro de estudios' },
    { key: 'empresaDireccion', label: 'Dirección y teléfono de la empresa', type: 'textarea' },
    { key: 'ingreso', label: 'Ingreso mensual (RD$)' },
    { key: 'desde', label: 'Trabaja allí desde', type: 'date' },
    { key: 'estudios', label: 'Estudios realizados (centro, carrera y fechas)', type: 'textarea' },
  ],
};
const trip: VisaSection = {
  title: 'Viaje',
  fields: [
    { key: 'motivo', label: 'Motivo del viaje', required: true },
    { key: 'llegada', label: 'Fecha aproximada de llegada', type: 'date' },
    { key: 'duracion', label: 'Cuánto tiempo se quedará' },
    { key: 'hospedaje', label: 'Dónde se quedará (dirección)', type: 'textarea' },
    { key: 'quienPaga', label: 'Quién paga el viaje', required: true },
    { key: 'acompanantes', label: 'Personas que viajan con usted', type: 'textarea' },
    { key: 'paises', label: 'Países visitados en los últimos 5 años', type: 'textarea' },
  ],
};
const family: VisaSection = {
  title: 'Familia',
  fields: [
    { key: 'padre', label: 'Nombre y fecha de nacimiento del padre' },
    { key: 'madre', label: 'Nombre y fecha de nacimiento de la madre' },
    { key: 'conyuge', label: 'Nombre y fecha de nacimiento del cónyuge' },
    { key: 'hijos', label: 'Hijos (nombre y fecha de nacimiento)', type: 'textarea' },
  ],
};

// Recogen los datos que la agencia necesita para llenar el formulario oficial; no lo sustituyen.
export const VISA_FORMS: Record<string, { name: string; sections: VisaSection[] }> = {
  DS160: {
    name: 'Visa de Estados Unidos (DS-160)',
    sections: [personal, passport, contact, trip, {
      title: 'Estados Unidos',
      fields: [
        { key: 'contactoEEUU', label: 'Contacto en Estados Unidos (nombre, relación, dirección y teléfono)', type: 'textarea', required: true },
        { key: 'viajesEEUU', label: '¿Ha viajado a Estados Unidos? Indique fechas', type: 'textarea' },
        { key: 'visaAnterior', label: '¿Ha tenido visa de EE. UU.? Número y fecha', type: 'textarea' },
        { key: 'visaNegada', label: '¿Le han negado una visa?', type: 'select', options: YES_NO, required: true },
        { key: 'peticion', label: '¿Alguien ha hecho una petición migratoria por usted?', type: 'select', options: YES_NO, required: true },
        { key: 'redes', label: 'Redes sociales usadas en los últimos 5 años', type: 'textarea' },
        { key: 'familiaresEEUU', label: 'Familiares directos en EE. UU. y su estatus', type: 'textarea' },
      ],
    }, family, work],
  },
  SCHENGEN: {
    name: 'Visa Schengen (Europa)',
    sections: [personal, passport, contact, trip, {
      title: 'Europa',
      fields: [
        { key: 'paisPrincipal', label: 'País de destino principal', required: true },
        { key: 'primerPais', label: 'País de primera entrada', required: true },
        { key: 'entradas', label: 'Número de entradas', type: 'select', options: ['Una', 'Dos', 'Múltiples'] },
        { key: 'visasSchengen', label: 'Visas Schengen anteriores y fechas', type: 'textarea' },
        { key: 'invitante', label: 'Persona u hotel que lo recibe (dirección y teléfono)', type: 'textarea' },
        { key: 'familiarUE', label: '¿Tiene un familiar ciudadano de la Unión Europea?', type: 'select', options: YES_NO },
      ],
    }, work],
  },
  CANADA: {
    name: 'Visa de Canadá',
    sections: [personal, passport, contact, trip, {
      title: 'Canadá',
      fields: [
        { key: 'contactoCanada', label: 'Contacto en Canadá (nombre, relación y dirección)', type: 'textarea' },
        { key: 'fondos', label: 'Fondos disponibles para el viaje', required: true },
        { key: 'visaNegada', label: '¿Le han negado una visa o entrada a algún país?', type: 'select', options: YES_NO, required: true },
        { key: 'salud', label: 'Condiciones médicas que deba declarar', type: 'textarea' },
        { key: 'idioma', label: 'Idioma materno y si habla inglés o francés' },
        { key: 'servicioMilitar', label: 'Servicio militar o policial', type: 'textarea' },
      ],
    }, family, work],
  },
};
