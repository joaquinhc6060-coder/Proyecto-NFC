import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { Webhook } from 'standardwebhooks';
import { authMessages, createAuthEmailHandler } from '../api/vigio-auth-email.js';
const secret = 'whsec_' + Buffer.alloc(32, 8).toString('base64');
const env = { VIGIO_AUTH_EMAIL_HOOK_SECRET: secret, RESEND_API_KEY: 'test', VIGIO_CONTACT_FROM_EMAIL: 'Vigio <test@example.com>', SUPABASE_URL: 'https://project.supabase.co' };
const payload = { user: { email: 'old@example.com', new_email: 'new@example.com' }, email_data: { email_action_type: 'email_change', token_hash: 'new-email-hash', token_hash_new: 'old-email-hash', token: '111111', token_new: '222222', redirect_to: 'https://evil.example/steal' } };
test('secure email changes send the correct token to each address and reject external redirects', () => {
  const messages = authMessages(payload, env);
  assert.deepEqual(messages.map(m => m.to[0]), ['old@example.com', 'new@example.com']);
  assert.ok(messages[0].text.includes('token=old-email-hash'));
  assert.ok(messages[1].text.includes('token=new-email-hash'));
  assert.ok(!messages[0].text.includes('evil.example'));
});
async function invoke({ signed = true, date = new Date(), responseOk = true } = {}) {
  const raw = JSON.stringify(payload); const id = 'test-message';
  const headers = { 'webhook-id': id, 'webhook-timestamp': String(Math.floor(date.getTime()/1000)), 'webhook-signature': signed ? new Webhook(secret).sign(id, date, raw) : 'v1,bad' };
  const req = Object.assign(Readable.from([raw]), { method: 'POST', headers });
  const res = { setHeader(){}, status(s){this.statusCode=s;return this;}, json(body){this.body=body;return this;} };
  const calls = [];
  await createAuthEmailHandler({ env, request: async (_url, options) => { calls.push(options); return { ok: responseOk, status: responseOk ? 200 : 429 }; } })(req,res);
  return { res, calls };
}
test('only signed, recent auth webhooks can send email', async () => {
  for(const options of [{signed:false},{date:new Date(Date.now()-600000)}]) { const {res,calls}=await invoke(options); assert.equal(res.statusCode,401); assert.equal(calls.length,0); }
  const {res,calls}=await invoke(); assert.equal(res.statusCode,200); assert.equal(calls.length,2); assert.notEqual(calls[0].headers['Idempotency-Key'],calls[1].headers['Idempotency-Key']);
});
test('mail delivery failures are returned for Supabase to retry', async () => {
  const {res,calls}=await invoke({responseOk:false}); assert.equal(res.statusCode,502); assert.equal(calls.length,1);
});
