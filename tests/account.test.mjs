import test from 'node:test';
import assert from 'node:assert/strict';
import {safeAccountReturn,plateActivationPath,profilePayload,productCategory,loadOwnedProducts} from '../src/lib/accountData.js';
import {loadPublicPlate,whatsappNumber} from '../src/lib/scanData.js';
import {normalizeProfile,toStoragePayload} from '../src/lib/profileSchema.js';
test('login only returns to internal account and plate routes',()=>{
 assert.equal(safeAccountReturn('/panel?producto=123'),'/panel?producto=123');
 assert.equal(safeAccountReturn('/activar/vgAb123xyz'),'/activar/vgAb123xyz');
 assert.equal(safeAccountReturn('/activar/invalid/token'),'/panel');
 for(const value of ['https://evil.test','//evil.test','/\\evil.test','javascript:alert(1)','/admin-master'])assert.equal(safeAccountReturn(value),'/panel');
});
test('portal activation opens the same PIN-protected plate flow without changing token case',()=>{
 assert.equal(plateActivationPath('vgAb123xyz'),'/p/vgAb123xyz');
 assert.equal(plateActivationPath('https://vigio.cl/p/vgAb123xyz'),'/p/vgAb123xyz');
 assert.throws(()=>plateActivationPath('https://evil.test/p/vgAb123xyz'));
 assert.throws(()=>plateActivationPath('bad input'));
});
test('profile updates exclude ownership, category, token and injected fields',()=>{
 const data=profilePayload({tipo:'mascota',nombre:' Luna ',contacto_principal_nombre:'Owner',contacto_principal_telefono:'+56 9 8345 6250',estado_alerta:'safe',owner_id:'other',token:'stolen',categoria:'admin'});
 assert.equal(data.nombre,'Luna');assert.ok(!('owner_id'in data));assert.ok(!('token'in data));assert.ok(!('categoria'in data));
 assert.throws(()=>profilePayload({...data,nombre:''}));assert.throws(()=>profilePayload({...data,estado_alerta:'admin'}));
});
test('all real product types appear in the account without roles guessed from email',()=>{
 assert.equal(productCategory({tipo_producto:'kids'}),'personas');assert.equal(productCategory({perfil:{categoria:'persona'}}),'personas');assert.equal(productCategory({perfil:{categoria:'objeto'}}),'objetos');assert.equal(productCategory({tipo_producto:'mascota_circular'}),'mascotas');
});
test('failed account query stays an error instead of falling back to demo data',async()=>{
 await assert.rejects(loadOwnedProducts({rpc:async()=>({error:{message:'offline'}})}));
});
test('unknown public tokens never produce sample profiles or activation forms',async()=>{
 const query={select(){return this;},eq(){return this;},async maybeSingle(){return {data:null,error:null};}};
 await assert.rejects(loadPublicPlate({from:()=>query},'unknown123'));
});
test('Chilean mobile WhatsApp contacts include the country prefix',()=>{
 assert.equal(whatsappNumber('9 8345 6250'),'56983456250');assert.equal(whatsappNumber('+56 9 8345 6250'),'56983456250');
});
test('unified profile keeps both emergency contacts and voice audio through storage',()=>{
 const profile=normalizeProfile({tipo:'persona',nombre:'Ana',contacto_principal_nombre:'Madre',contacto_principal_telefono:'9 8345 6250',contacto_alternativo_nombre:'Padre',contacto_alternativo_telefono:'+56 9 7462 8742',audio_url:'https://cdn.test/audio.webm',nota:'Llamar primero'});
 const saved=toStoragePayload(profile);
 assert.equal(saved.contacto_principal_telefono,'+56983456250');assert.equal(saved.contacto_alternativo_telefono,'+56974628742');assert.equal(saved.audio_url,'https://cdn.test/audio.webm');assert.equal(saved.nota,'Llamar primero');
});
