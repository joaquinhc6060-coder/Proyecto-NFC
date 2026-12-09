import { Webhook } from 'standardwebhooks';

export const config = { api: { bodyParser: false } };
const escape = value => String(value || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clean = value => String(value || '').trim();
export function authMessages({ user, email_data: email }, env) {
  if (!user?.email || !email) throw new Error('Invalid email payload');
  const titles = { signup: 'Confirma tu correo en Vigio', recovery: 'Restablece tu contraseña de Vigio', invite: 'Tu invitación a Vigio', magiclink: 'Ingresa a Vigio', email_change: 'Confirma el cambio de correo de Vigio', reauthentication: 'Tu código de verificación de Vigio' };
  const subject = titles[email.email_action_type];
  if (!subject) throw new Error('Unsupported email action');
  let redirect = 'https://vigio.cl/login';
  try {
    const supplied = new URL(email.redirect_to);
    if (['https://vigio.cl', 'https://www.vigio.cl'].includes(supplied.origin)) redirect = supplied.href;
  } catch { /* Use the production login. */ }
  const build = (to, hash, token, suffix) => {
    if (!to || (email.email_action_type !== 'reauthentication' && !hash)) throw new Error('Missing email recipient or token');
    const url = new URL('/auth/v1/verify', env.SUPABASE_URL || env.VITE_SUPABASE_URL);
    url.searchParams.set('token', hash || '');
    url.searchParams.set('type', email.email_action_type);
    url.searchParams.set('redirect_to', redirect);
    const text = email.email_action_type === 'reauthentication'
      ? `Tu código de verificación: ${token}`
      : `Confirma tu solicitud: ${url.href}`;
    const html = email.email_action_type === 'reauthentication'
      ? `<p>Tu código de verificación: <strong>${escape(token)}</strong></p>`
      : `<p><a href="${escape(url.href)}">Confirmar solicitud</a></p>`;
    return { suffix, from: clean(env.VIGIO_AUTH_FROM_EMAIL || env.VIGIO_CONTACT_FROM_EMAIL), to: [to], subject, text: `${subject}\n\n${text}\n\nSi no solicitaste esta acción, ignora este correo.`, html: `<h2>${escape(subject)}</h2>${html}<p>Si no solicitaste esta acción, ignora este correo.</p><p>Equipo Vigio</p>` };
  };
  if (email.email_action_type === 'email_change') {
    // Supabase's field names are reversed for compatibility: _new is the current email hash.
    if (email.token_hash_new && email.token_hash) return [build(user.email, email.token_hash_new, email.token, 'current'), build(user.new_email, email.token_hash, email.token_new, 'new')];
    return [build(user.new_email, email.token_hash, email.token_new || email.token, 'new')];
  }
  return [build(user.email, email.token_hash, email.token, 'user')];
}

export function createAuthEmailHandler({ env = process.env, request = fetch } = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Método no permitido.' }); }
    const secret = clean(env.VIGIO_AUTH_EMAIL_HOOK_SECRET);
    if (!secret || !env.RESEND_API_KEY || !(env.VIGIO_AUTH_FROM_EMAIL || env.VIGIO_CONTACT_FROM_EMAIL)) return res.status(503).json({ error: 'Correo no configurado.' });
    let raw;
    try {
      const chunks = []; let size = 0;
      for await (const chunk of req) {
        const bytes = Buffer.from(chunk); size += bytes.length;
        if (size > 65536) return res.status(413).json({ error: 'Solicitud demasiado grande.' });
        chunks.push(bytes);
      }
      raw = Buffer.concat(chunks).toString('utf8');
    } catch { return res.status(400).json({ error: 'Solicitud inválida.' }); }
    let payload;
    try { payload = new Webhook(secret.replace(/^v1,/, '')).verify(raw, req.headers); }
    catch { return res.status(401).json({ error: 'Firma inválida.' }); }
    try {
      const messages = authMessages(payload, env);
      for (const { suffix, ...message } of messages) {
        const response = await request('https://api.resend.com/emails', {
          method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': `vigio-auth/${req.headers['webhook-id']}/${suffix}` },
          body: JSON.stringify(message), signal: AbortSignal.timeout(4500),
        });
        if (!response.ok) { console.error('[vigio-auth-email] Delivery failed', { status: response.status }); return res.status(502).json({ error: 'No se pudo enviar el correo.' }); }
      }
      return res.status(200).json({});
    } catch {
      console.error('[vigio-auth-email] Unable to process email');
      return res.status(502).json({ error: 'No se pudo procesar el correo.' });
    }
  };
}
export default createAuthEmailHandler();
