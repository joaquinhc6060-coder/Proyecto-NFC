import { loadEnv } from 'vite';
import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Run independently of the scheduler's working directory. Never log customer data.
const root = fileURLToPath(new URL('../', import.meta.url));
const env = { ...loadEnv('development', root, ''), ...process.env };
const folder = path.join(root, 'backups.local');
await mkdir(folder, { recursive: true });
function protect(value, decrypt = false) {
  if (process.platform !== 'win32') throw new Error('This backup uses Windows DPAPI for its encryption key.');
  const method = decrypt ? 'Unprotect' : 'Protect';
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    `Add-Type -AssemblyName System.Security; $inputBytes=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim()); [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::${method}($inputBytes,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser))`],
  { input: value.toString('base64'), encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) throw new Error('Windows could not protect/unprotect the backup key.');
  return Buffer.from(result.stdout.trim(), 'base64');
}
const keyPath = path.join(folder, 'key.dpapi');
let key;
try { key = protect(await readFile(keyPath), true); }
catch (error) {
  if (error.code !== 'ENOENT') throw error;
  key = randomBytes(32);
  await writeFile(keyPath, protect(key), { flag: 'wx' });
}
function decode(bytes) {
  if (bytes.subarray(0, 8).toString() !== 'VIGIOBK1') throw new Error('Unknown backup format.');
  const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(8, 20));
  decipher.setAuthTag(bytes.subarray(20, 36));
  return JSON.parse(gunzipSync(Buffer.concat([decipher.update(bytes.subarray(36)), decipher.final()])));
}
if (process.argv.includes('--verify')) {
  const file = (await readdir(folder)).filter(n => n.endsWith('.vigio')).sort().at(-1);
  if (!file) throw new Error('No backup found.');
  const backup = decode(await readFile(path.join(folder, file)));
  for (const object of backup.files) {
    if (createHash('sha256').update(Buffer.from(object.data, 'base64')).digest('hex') !== object.sha256) throw new Error('File checksum failed.');
  }
  console.log(JSON.stringify({ verified: true, file, createdAt: backup.createdAt, tables: Object.keys(backup.database.tables).length, files: backup.files.length }));
  process.exit(0);
}
const base = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const ref = new URL(base).hostname.split('.')[0];
if (!env.SUPABASE_ACCESS_TOKEN || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Missing backup credentials.');
async function query(sql) {
  const response = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql, read_only: true }), signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error(`Backup query failed: HTTP ${response.status}`);
  return response.json();
}
const tables = await query("select tablename from pg_tables where schemaname='public' order by tablename");
const quote = name => '"' + name.replaceAll('"', '""') + '"';
const entries = [...tables.map(t => ['public', t.tablename]), ['auth', 'users'], ['auth', 'identities'], ['storage', 'buckets'], ['storage', 'objects']];
const tableSql = entries.map(([schema, name]) => `'${schema}.${name.replaceAll("'", "''")}', coalesce((select jsonb_agg(to_jsonb(t)) from ${quote(schema)}.${quote(name)} t),'[]'::jsonb)`).join(',');
const [result] = await query(`select jsonb_build_object(
 'tables', jsonb_build_object(${tableSql}),
 'columns',(select jsonb_agg(to_jsonb(c)) from information_schema.columns c where table_schema in ('public','auth','storage')),
 'policies',(select jsonb_agg(to_jsonb(p)) from pg_policies p where schemaname in ('public','storage')),
 'functions',(select jsonb_agg(jsonb_build_object('definition',pg_get_functiondef(p.oid),'acl',p.proacl::text)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind='f'),
 'constraints',(select jsonb_agg(jsonb_build_object('table',conrelid::regclass::text,'name',conname,'definition',pg_get_constraintdef(oid))) from pg_constraint where connamespace='public'::regnamespace),
 'indexes',(select jsonb_agg(to_jsonb(i)) from pg_indexes i where schemaname='public'),
 'grants',(select jsonb_agg(jsonb_build_object('table',relname,'acl',relacl::text)) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r')
 ) as snapshot`);
const database = result.snapshot;
const files = [];
for (const object of database.tables['storage.objects']) {
  const resource = [object.bucket_id, ...object.name.split('/')].map(encodeURIComponent).join('/');
  const response = await fetch(`${base}/storage/v1/object/authenticated/${resource}`, { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` }, signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`Storage backup failed: HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  files.push({ bucket: object.bucket_id, name: object.name, sha256: createHash('sha256').update(bytes).digest('hex'), data: bytes.toString('base64') });
}
const backup = { version: 1, project: ref, createdAt: new Date().toISOString(), database, files };
const iv = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm', key, iv);
const encrypted = Buffer.concat([cipher.update(gzipSync(JSON.stringify(backup))), cipher.final()]);
const output = Buffer.concat([Buffer.from('VIGIOBK1'), iv, cipher.getAuthTag(), encrypted]);
const file = `vigio-${backup.createdAt.replaceAll(':', '-')}.vigio`;
const restored = decode(output);
if (JSON.stringify(restored) !== JSON.stringify(backup)) throw new Error('Backup round-trip failed.');
await writeFile(path.join(folder, file), output, { flag: 'wx' });
console.log(JSON.stringify({ saved: true, file, bytes: output.length, tables: entries.length, storageFiles: files.length, plates: database.tables['public.placas_vigio'].length, profiles: database.tables['public.perfiles_vigio'].length }));
