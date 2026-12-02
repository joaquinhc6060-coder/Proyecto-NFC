// Contrato único de perfiles Vigio. La interfaz solo trabaja con estas claves;
// los adaptadores de abajo mantienen compatibilidad con las columnas históricas.
export const PROFILE_TYPES = {
  mascota: 'Animal',
  persona: 'Persona',
  objeto: 'Objeto o equipaje',
};

const text = value => String(value ?? '').trim();
export const SHOW_BLOOD_GROUP = false;

function normalizeContact(name, relationship) {
  let cleanName = text(name);
  let cleanRelationship = text(relationship);
  if (['Contacto principal', 'Contacto alternativo'].includes(cleanRelationship)) cleanRelationship = '';
  const match = cleanName.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (match && (!cleanRelationship || cleanRelationship.toLowerCase() === match[2].trim().toLowerCase())) {
    cleanName = match[1].trim();
    cleanRelationship ||= match[2].trim();
  }
  if (cleanRelationship) cleanRelationship = cleanRelationship.charAt(0).toUpperCase() + cleanRelationship.slice(1);
  return { name: cleanName, relationship: cleanRelationship };
}

export function formatAge(value) {
  const age = text(value);
  if (!/^\d+$/.test(age)) return age;
  return `${Number(age)} ${Number(age) === 1 ? 'año' : 'años'}`;
}

export function emergencyContactLabel(profile = {}) {
  const contact = normalizeContact(profile.contacto_principal_nombre || profile.nombre_contacto || profile.owner_nombre, profile.contacto_principal_relacion || profile.relacion_contacto_principal);
  return contact.name ? `${contact.name}${contact.relationship ? ` (${contact.relationship})` : ''}` : '';
}

export function lostProfileMessage(profile = {}) {
  if (profile.estado_alerta !== 'lost') return '';
  return `Hola, me he perdido. Por favor, contacta a ${emergencyContactLabel(profile) || 'mi contacto de emergencia'}.`;
}

export const normalizePhone = value => {
  const digits = String(value || '').replace(/\D/g, '');
  const local = digits.startsWith('56') ? digits.slice(2) : digits;
  return /^9\d{8}$/.test(local) ? `+56${local}` : text(value);
};

export function emptyProfile(tipo = 'mascota') {
  return {
    tipo, nombre: '', foto_url: '', audio_url: '',
    contacto_principal_nombre: '', contacto_principal_telefono: '', contacto_principal_relacion: '',
    contacto_alternativo_nombre: '', contacto_alternativo_telefono: '', contacto_alternativo_relacion: '',
    direccion: '', nota: '', estado_alerta: 'safe',
    raza: '', color: '', descripcion: '', temperamento: '', ubicacion: '', alergias: '', cuidados: '',
    edad: '', grupo_sanguineo: '', condiciones: '', instrucciones: '',
    identificador: '', mensaje_retorno: '', ciudad_origen: '',
  };
}

export function normalizeProfile(raw = {}, fallbackType = 'mascota') {
  const primary = normalizeContact(raw.contacto_principal_nombre || raw.nombre_contacto || raw.owner_nombre, raw.contacto_principal_relacion || raw.relacion_contacto_principal);
  const alternate = normalizeContact(raw.contacto_alternativo_nombre || raw.segundo_contacto_nombre || raw.owner_alt_nombre, raw.contacto_alternativo_relacion || raw.relacion_contacto_alternativo);
  const tipoRaw = raw.tipo || raw.categoria || fallbackType;
  const tipo = ['nino', 'kids', 'persona', 'personas'].includes(tipoRaw)
    ? 'persona'
    : ['equipaje', 'objeto', 'objetos'].includes(tipoRaw)
      ? 'objeto'
      : ['mascota', 'mascotas', 'mascota_circular'].includes(tipoRaw)
        ? 'mascota'
        : PROFILE_TYPES[fallbackType] ? fallbackType : 'mascota';
  return {
    ...emptyProfile(tipo), ...raw, tipo,
    nombre: text(raw.nombre || raw.identificador),
    foto_url: text(raw.foto_url || raw.foto),
    audio_url: text(raw.audio_url || raw.mensaje_voz_url),
    contacto_principal_nombre: primary.name,
    contacto_principal_telefono: normalizePhone(raw.contacto_principal_telefono || raw.telefono_principal || raw.telefono_contacto || raw.owner_telefono),
    contacto_principal_relacion: primary.relationship,
    contacto_alternativo_nombre: alternate.name,
    contacto_alternativo_telefono: normalizePhone(raw.contacto_alternativo_telefono || raw.telefono_alternativo || raw.segundo_contacto_telefono || raw.owner_alt_telefono),
    contacto_alternativo_relacion: alternate.relationship,
    direccion: text(raw.direccion || raw.ciudad || raw.ciudad_origen),
    nota: text(raw.nota || raw.comentario || raw.comentarios_adicionales || raw.mensaje_auxilio),
    raza: text(raw.raza || raw.raza_o_modelo),
    cuidados: text(raw.cuidados || raw.cuidados_especiales),
    grupo_sanguineo: text(raw.grupo_sanguineo || raw.tipo_sanguineo),
    condiciones: text(raw.condiciones || raw.enfermedades_condicion),
    mensaje_retorno: text(raw.mensaje_retorno || raw.mensaje_auxilio),
    estado_alerta: raw.estado_alerta === 'lost' ? 'lost' : 'safe',
  };
}

export const fieldsForProfile = tipo => {
  const common = [
    ['nombre', tipo === 'mascota' ? 'Nombre del animal' : tipo === 'persona' ? 'Nombre completo' : 'Identificador', 'text'],
  ];
  const specific = tipo === 'mascota'
    ? [['raza', 'Raza o tipo', 'text'], ['color', 'Color', 'text'], ['descripcion', 'Descripción física', 'textarea'], ['temperamento', 'Temperamento o conducta', 'textarea'], ['ubicacion', 'Ubicación habitual', 'text'], ['alergias', 'Necesidades médicas o alergias', 'textarea'], ['cuidados', 'Cuidados o instrucciones', 'textarea']]
    : tipo === 'persona'
      ? [['edad', 'Edad', 'text'], ...(SHOW_BLOOD_GROUP ? [['grupo_sanguineo', 'Grupo sanguíneo', 'text']] : []), ['alergias', 'Alergias críticas', 'textarea'], ['condiciones', 'Condiciones médicas', 'textarea'], ['instrucciones', 'Instrucciones especiales', 'textarea']]
      : [['mensaje_retorno', 'Mensaje de retorno', 'textarea'], ['ciudad_origen', 'Ciudad o dirección de origen', 'text']];
  return [...common, ...specific];
};

export const visibleProfileFields = profile => fieldsForProfile(profile.tipo)
  .filter(([key]) => text(profile[key]))
  .map(([key, label]) => [key, label, key === 'edad' ? formatAge(profile[key]) : text(profile[key])]);

// Mantiene a la vez el nuevo esquema y las claves de las funciones SQL
// anteriores. Ningún dato se descarta antes de llegar a datos_perfil.
export function toStoragePayload(value) {
  const p = normalizeProfile(value, value?.tipo);
  return {
    tipo: p.tipo,
    nombre: p.nombre,
    foto_url: p.foto_url,
    audio_url: p.audio_url,
    contacto_principal_nombre: p.contacto_principal_nombre,
    contacto_principal_telefono: p.contacto_principal_telefono,
    contacto_principal_relacion: p.contacto_principal_relacion,
    contacto_alternativo_nombre: p.contacto_alternativo_nombre,
    contacto_alternativo_telefono: p.contacto_alternativo_telefono,
    contacto_alternativo_relacion: p.contacto_alternativo_relacion,
    direccion: p.direccion,
    nota: p.nota,
    estado_alerta: p.estado_alerta,
    raza: p.raza,
    color: p.color,
    descripcion: p.descripcion,
    temperamento: p.temperamento,
    ubicacion: p.ubicacion,
    alergias: p.alergias,
    cuidados: p.cuidados,
    edad: p.edad,
    grupo_sanguineo: p.grupo_sanguineo,
    condiciones: p.condiciones,
    instrucciones: p.instrucciones,
    identificador: p.identificador,
    mensaje_retorno: p.mensaje_retorno,
    ciudad_origen: p.ciudad_origen,
    telefono_principal: p.contacto_principal_telefono,
    telefono_alternativo: p.contacto_alternativo_telefono,
    nombre_contacto: p.contacto_principal_nombre,
    telefono_contacto: p.contacto_principal_telefono,
    whatsapp_contacto: p.contacto_principal_telefono,
    segundo_contacto_nombre: p.contacto_alternativo_nombre,
    segundo_contacto_telefono: p.contacto_alternativo_telefono,
    ciudad: p.direccion,
    ciudad_origen: p.ciudad_origen || p.direccion,
    raza_o_modelo: p.raza,
    comentarios_adicionales: p.nota,
    mensaje_auxilio: lostProfileMessage(p),
    cuidados_especiales: p.cuidados || p.instrucciones,
    enfermedades_condicion: p.condiciones,
  };
}

export function validateProfile(value) {
  const p = normalizeProfile(value, value?.tipo);
  if (!PROFILE_TYPES[p.tipo]) return 'Selecciona el tipo de perfil.';
  if (!p.nombre) return 'Completa el nombre o identificador.';
  if (!p.contacto_principal_nombre) return 'Completa el nombre del contacto de emergencia.';
  if (p.edad && (!/^\d{1,3}$/.test(text(p.edad)) || Number(p.edad) > 120)) return 'Ingresa una edad válida en años (de 0 a 120).';
  if (!/^\+569\d{8}$/.test(p.contacto_principal_telefono)) return 'Ingresa un teléfono principal chileno válido.';
  if (p.contacto_alternativo_telefono && !/^\+569\d{8}$/.test(p.contacto_alternativo_telefono)) return 'El teléfono alternativo debe ser chileno y válido.';
  if ((p.contacto_alternativo_nombre || p.contacto_alternativo_relacion) && !p.contacto_alternativo_telefono) return 'Agrega el teléfono del contacto alternativo o deja ese contacto vacío.';
  return '';
}
