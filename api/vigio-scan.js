import { createClient } from '@supabase/supabase-js';
import { loadPublicPlate } from '../src/lib/publicScanProjection.js';

const clean = value => String(value || '').replace(/^\uFEFF/, '').trim();

export function createScanHandler({ makeClient = createClient, env = process.env } = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      return res.status(405).json({ error: 'Método no permitido.' });
    }
    const token = req.query?.token;
    if (typeof token !== 'string' || !/^[a-zA-Z0-9_-]{6,50}$/.test(token)) {
      return res.status(400).json({ error: 'El código de la placa no es válido.' });
    }
    const url = clean(env.SUPABASE_URL || env.VITE_SUPABASE_URL);
    const key = clean(env.SUPABASE_SERVICE_ROLE_KEY);
    if (!url || !key) return res.status(503).json({ error: 'El servicio de fichas no está disponible.' });
    try {
      const client = makeClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
      const { device, profile } = await loadPublicPlate(client, token);
      // Return only the public projection. Never return raw JSON, PINs or owners.
      return res.status(200).json({ device: { id: device.id, estado: device.estado, tipo_producto: device.tipo_producto }, profile });
    } catch (error) {
      const message = String(error.message || '');
      if (message.startsWith('No encontramos')) return res.status(404).json({ error: message });
      if (message.includes('bloqueada') || message.includes('pendientes de revisión')) return res.status(403).json({ error: message });
      return res.status(503).json({ error: 'No se pudo cargar la ficha. Vuelve a intentar.' });
    }
  };
}

export default createScanHandler();
