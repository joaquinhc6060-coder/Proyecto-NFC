export function whatsappNumber(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return /^9\d{8}$/.test(digits) ? '56' + digits : digits;
}
export const KIDS_RESCUE_MESSAGE = 'Hola, me he perdido. Por favor, llamar a mis papás.';
export function kidsRescueMessage(value) {
  const message = String(value || '').trim();
  return !message || /contacta a mi dueñ[oa]/i.test(message) ? KIDS_RESCUE_MESSAGE : message;
}
export async function fetchPublicPlate(token, request = fetch) {
  const response = await request(`/api/vigio-scan?token=${encodeURIComponent(token)}`, { cache: 'no-store' });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'No se pudo consultar la ficha. Vuelve a intentar.');
  return result;
}
export async function loadPublicPlate(client, token) {
  const { data: device, error } = await client.from('placas_vigio').select('id,token,estado,tipo_producto,owner_id,fecha_activacion,datos_perfil').eq('token',token).maybeSingle();
  if (error) throw new Error('No se pudo consultar la placa. Comprueba tu conexión.');
  if (!device) throw new Error('No encontramos esta placa. Revisa el código o contacta a Vigio.');
  if (device.estado === 'bloqueada') throw new Error('Esta placa está bloqueada. Contacta a Vigio.');
  const { data: row, error: profileError } = await client.from('perfiles_vigio').select('*').eq('placa_id', device.id).maybeSingle();
  if (profileError) throw new Error('No se pudo cargar la ficha. Vuelve a intentar.');
  if (!row && (device.estado === 'fabricada' || device.estado === 'sin_datos')) return { device, profile: null };
  if (!row || device.estado !== 'activada') throw new Error('Esta placa tiene datos pendientes de revisión. Contacta a Vigio.');
  // Activation stores the full form in JSON; historical columns hold a subset.
  // Honor explicit empty values so deleted audio and fields stay deleted.
  const stored = device.datos_perfil && typeof device.datos_perfil === 'object' ? device.datos_perfil : {};
  const read = (...keys) => {
    for (const source of [stored, row]) for (const key of keys) {
      if (Object.hasOwn(source, key) && source[key] != null) return String(source[key]).trim();
    }
    return '';
  };
  const p = {
    ...row,
    categoria: read('tipo', 'categoria'), nombre: read('nombre', 'identificador'),
    raza_o_modelo: read('raza', 'raza_o_modelo'), foto_url: read('foto_url'),
    audio_url: read('audio_url', 'mensaje_voz_url'), mensaje_voz_url: '',
    mensaje_auxilio: read('mensaje_auxilio', 'mensaje_retorno'),
    cuidados_especiales: read('cuidados', 'cuidados_especiales'),
    comentarios_adicionales: read('nota', 'comentario', 'comentarios_adicionales'),
    edad: read('edad'), alergias: read('alergias'),
    tipo_sanguineo: read('grupo_sanguineo', 'tipo_sanguineo'),
    condiciones: read('condiciones', 'enfermedades_condicion'), instrucciones: read('instrucciones'),
    nombre_contacto: read('contacto_principal_nombre', 'nombre_contacto'),
    telefono_contacto: read('contacto_principal_telefono', 'telefono_principal', 'telefono_contacto'),
    whatsapp_contacto: read('whatsapp_contacto') || read('contacto_principal_telefono', 'telefono_principal', 'telefono_contacto'),
    segundo_contacto_nombre: read('contacto_alternativo_nombre', 'segundo_contacto_nombre'),
    segundo_contacto_telefono: read('contacto_alternativo_telefono', 'telefono_alternativo', 'segundo_contacto_telefono'),
    ciudad: read('direccion', 'ciudad', 'ciudad_origen'), estado_alerta: read('estado_alerta'),
  };
  return { device, profile: {
    type: p.categoria === 'persona' || p.categoria === 'nino' || device.tipo_producto === 'kids' ? 'kids' : p.categoria === 'objeto' ? 'objeto' : p.categoria === 'mascota' ? 'mascota' : 'neutro',
    producto: device.tipo_producto, placa_id: device.id, nombre: p.nombre,
    especie: p.raza_o_modelo || 'Perfil protegido', foto: p.foto_url || '/images/vigio-logo.jpg',
    alerta: p.estado_alerta, mensaje_auxilio: p.mensaje_auxilio, acerca_de: p.cuidados_especiales || p.mensaje_auxilio || '',
    audio_url: p.audio_url || p.mensaje_voz_url || '', comentarios_adicionales: p.comentarios_adicionales || '', edad: p.edad || '',
    alergias: p.alergias ? [p.alergias] : [], medicamentos: p.cuidados_especiales ? [p.cuidados_especiales] : [],
    owner_nombre: p.nombre_contacto, owner_telefono: p.telefono_contacto, owner_whatsapp: whatsappNumber(p.whatsapp_contacto || p.telefono_contacto), owner_alt_nombre: p.segundo_contacto_nombre || '', owner_alt_telefono: p.segundo_contacto_telefono || '', owner_alt_whatsapp: whatsappNumber(p.segundo_contacto_telefono || ''), owner_ciudad: p.ciudad,
    condiciones: p.condiciones, instrucciones: p.instrucciones,
    color: read('color'), descripcion: read('descripcion'), temperamento: read('temperamento'), ubicacion: read('ubicacion'),
    cuidados: read('cuidados', 'cuidados_especiales'), raza: read('raza', 'raza_o_modelo'),
    identificador: read('identificador'), mensaje_retorno: read('mensaje_retorno', 'mensaje_auxilio'), ciudad_origen: read('ciudad_origen'),
    contacto_principal_relacion: read('contacto_principal_relacion', 'relacion_contacto_principal'),
    contacto_alternativo_relacion: read('contacto_alternativo_relacion', 'relacion_contacto_alternativo'),
    ciudad: p.ciudad, grupo_sanguineo: p.tipo_sanguineo || 'No informado', alergia_severa: p.alergias || 'Sin información registrada', mensaje_padres: kidsRescueMessage(p.mensaje_auxilio),
    mama_telefono: p.telefono_contacto, papa_telefono: p.whatsapp_contacto || p.telefono_contacto,
  } };
}
