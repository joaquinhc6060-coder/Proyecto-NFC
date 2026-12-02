import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchPublicProfile } from '../src/lib/scanData.js';
import { createScanHandler } from '../api/vigio-scan.js';
import { uploadVoiceAudio, validateAudio } from '../src/lib/activationUtils.js';
import { lostProfileMessage, toStoragePayload, emergencyContactLabel, validateProfile, emptyProfile, fieldsForProfile, formatAge } from '../src/lib/profileSchema.js';

test('empty voice files fail before uploading', () => {
  assert.match(validateAudio(new File([], 'empty.webm', {type:'audio/webm'})), /vacío/);
});

test('profile validation requires an emergency name and a usable optional contact', () => {
  const valid={...emptyProfile('persona'),nombre:'Prueba',contacto_principal_nombre:'Responsable',contacto_principal_telefono:'+56911111111',edad:'6'};
  assert.equal(validateProfile(valid),'');
  assert.match(validateProfile({...valid,contacto_principal_nombre:''}),/contacto de emergencia/);
  for(const age of['-1','abc','121','6.5'])assert.match(validateProfile({...valid,edad:age}),/edad válida/);
  for(const age of['0','1','6','120',''])assert.equal(validateProfile({...valid,edad:age}),'');
  assert.match(validateProfile({...valid,contacto_alternativo_nombre:'Otro'}),/teléfono del contacto alternativo/);
});

test('temporarily hidden blood group survives saving while age uses years', () => {
  assert.ok(!fieldsForProfile('persona').some(([key])=>key==='grupo_sanguineo'));
  assert.equal(fieldsForProfile('persona').find(([key])=>key==='edad')[1],'Edad');
  assert.equal(toStoragePayload({...emptyProfile('persona'),grupo_sanguineo:'O+'}).grupo_sanguineo,'O+');
  assert.equal(formatAge('1'),'1 año');assert.equal(formatAge('6'),'6 años');
});

test('public reader handles invalid JSON and malformed server output without exposing parser errors', async () => {
  await assert.rejects(fetchPublicProfile('test-token',async()=>({ok:true,json:async()=>{throw new SyntaxError('Unexpected token');}})),/No se pudo cargar la ficha/);
  await assert.rejects(fetchPublicProfile('test-token',async()=>({ok:true,json:async()=>({})})),/No se pudo cargar la ficha/);
});

test('lost message follows the main emergency contact and disappears when safe', () => {
  const profile={tipo:'persona',estado_alerta:'lost',contacto_principal_nombre:'Paula Gomez',contacto_principal_relacion:'abuela',nota:'Mensaje antiguo'};
  assert.equal(lostProfileMessage(profile),'Hola, me he perdido. Por favor, contacta a Paula Gomez (Abuela).');
  assert.equal(lostProfileMessage({...profile,contacto_principal_nombre:'Ana',contacto_principal_relacion:'mamá'}),'Hola, me he perdido. Por favor, contacta a Ana (Mamá).');
  assert.equal(lostProfileMessage({...profile,estado_alerta:'safe'}),'');
  assert.equal(toStoragePayload({...profile,estado_alerta:'safe'}).mensaje_auxilio,'');
  assert.equal(toStoragePayload(profile).mensaje_auxilio,lostProfileMessage(profile));
  assert.equal(emergencyContactLabel({contacto_principal_nombre:'Paula Gomez(abuela)',contacto_principal_relacion:'Contacto principal'}),'Paula Gomez (Abuela)');
});

test('public profile adapts historical fields without losing medical data, audio or contacts', async () => {
  const { profile } = await fetchPublicProfile('test-token', async () => ({ ok: true, json: async () => ({ device: {}, profile: { type: 'kids', nombre: 'Prueba', grupo_sanguineo: 'O+', condiciones: 'Condición de prueba', instrucciones: 'Instrucción', audio_url: 'https://example.test/voice.webm', foto: '/test.png', owner_nombre: 'Responsable', owner_telefono: '+56911111111', alerta: 'lost' } }) }));
  assert.equal(profile.tipo, 'persona');
  assert.equal(profile.grupo_sanguineo, 'O+');
  assert.equal(profile.condiciones, 'Condición de prueba');
  assert.equal(profile.audio_url, 'https://example.test/voice.webm');
  assert.equal(profile.foto_url, '/test.png');
  assert.equal(profile.contacto_principal_telefono, '+56911111111');
  assert.equal(profile.estado_alerta, 'lost');
});

test('public profile surfaces server failures rather than rendering an empty rescue card', async () => {
  await assert.rejects(fetchPublicProfile('test-token', async () => ({ok:false,json:async()=>({error:'Ficha bloqueada'})})),/Ficha bloqueada/);
});

test('public server only returns its explicit projection, never raw JSON or PINs', async () => {
  const makeClient = () => ({ from(table) { return { select(){return this;},eq(){return this;}, async maybeSingle(){return {data:table==='placas_vigio'?{id:'test-device',estado:'activada',tipo_producto:'kids',datos_perfil:{grupo_sanguineo:'O+',audio_url:'https://example.test/a.mp4',pin_activacion:'private-pin',owner_id:'private-owner'}}:{categoria:'persona',nombre:'Prueba'},error:null};} }; } });
  const handler=createScanHandler({makeClient,env:{SUPABASE_URL:'https://example.test',SUPABASE_SERVICE_ROLE_KEY:'server-only'}});
  const res={setHeader(){},status(code){this.code=code;return this;},json(body){this.body=body;}};
  await handler({method:'GET',query:{token:'test-token'}},res);
  assert.equal(res.code,200);
  assert.equal(res.body.profile.grupo_sanguineo,'O+');
  assert.ok(!JSON.stringify(res.body).includes('private-'));
  assert.ok(!('datos_perfil' in res.body.device));
});

test('recorded audio codec parameters do not break storage MIME allowlists', async () => {
  let uploaded;
  const client={storage:{from(){return {async upload(path,file,options){uploaded=options;return {error:null};},getPublicUrl(path){return {data:{publicUrl:'https://example.test/'+path}};}};}}};
  const file=new File(['test'],'voice.m4a',{type:'audio/mp4;codecs=mp4a.40.2'});
  await uploadVoiceAudio(client,'test-owner',file);
  assert.equal(uploaded.contentType,'audio/mp4');
});
