import { normalizeProfile } from './profileSchema.js';

export async function fetchPublicProfile(token, request = fetch) {
  const response = await request(`/api/vigio-scan?token=${encodeURIComponent(token)}`, { cache: 'no-store' });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result || !result.device || !Object.hasOwn(result, 'profile')) throw new Error(result?.error || 'No se pudo cargar la ficha. Vuelve a intentar.');
  return { ...result, profile: result.profile ? normalizeProfile({ ...result.profile, tipo: result.profile.type, estado_alerta: result.profile.alerta }, result.profile.type === 'kids' ? 'persona' : result.profile.type) : null };
}

export function whatsappNumber(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return /^9\d{8}$/.test(digits) ? `56${digits}` : digits;
}

export async function loadPublicPlate(client, token) {
  const { data: device, error } = await client
    .from('placas_vigio')
    .select('id,token,estado,tipo_producto,owner_id,fecha_activacion,datos_perfil')
    .eq('token', token)
    .maybeSingle();
  if (error) throw new Error('No se pudo consultar la placa. Comprueba tu conexión.');
  if (!device) throw new Error('No encontramos esta placa. Revisa el código o contacta a Vigio.');
  if (device.estado === 'bloqueada') throw new Error('Esta placa está bloqueada. Contacta a Vigio.');
  const { data: row, error: profileError } = await client.from('perfiles_vigio').select('*').eq('placa_id', device.id).maybeSingle();
  if (profileError) throw new Error('No se pudo cargar la ficha. Vuelve a intentar.');
  if (!row && (device.estado === 'fabricada' || device.estado === 'sin_datos')) return { device, profile: null };
  if (!row || device.estado !== 'activada') throw new Error('Esta placa tiene datos pendientes de revisión. Contacta a Vigio.');

  const type = row.categoria === 'nino' || row.categoria === 'kids' || device.tipo_producto === 'kids'
    ? 'persona'
    : row.categoria === 'equipaje' ? 'objeto' : row.categoria;
  const profile = normalizeProfile({ ...row, ...(device.datos_perfil || {}), tipo: (device.datos_perfil || {}).tipo || type }, type);

  // Adaptadores de lectura para las fichas antiguas de restaurante/kids que
  // continúan coexistiendo. Los perfiles Vigio actuales consumen `perfil.tipo`.
  return {
    device,
    profile: {
      ...profile,
      type: profile.tipo,
      producto: device.tipo_producto,
      placa_id: device.id,
      owner_nombre: profile.contacto_principal_nombre,
      owner_telefono: profile.contacto_principal_telefono,
      owner_whatsapp: whatsappNumber(profile.contacto_principal_telefono),
      owner_alt_nombre: profile.contacto_alternativo_nombre,
      owner_alt_telefono: profile.contacto_alternativo_telefono,
      owner_alt_whatsapp: whatsappNumber(profile.contacto_alternativo_telefono),
    },
  };
}
