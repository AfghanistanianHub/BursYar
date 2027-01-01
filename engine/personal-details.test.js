import test from 'node:test';
import assert from 'node:assert/strict';
import {DocumentStore} from './documents.js';
import {createInferenceServer} from './http.js';

test('personal details require consent and stay private through saves, snapshots and erasure', async t => {
 const documents = DocumentStore.memory();
 const projectId = 'bursyar-test';
 const server = createInferenceServer({
  projectId, origin: 'http://localhost', documents, quota: {},
  infer: async () => {throw Error('No inference expected');},
  verify: async uid => ({uid, aud: projectId, iss: 'https://securetoken.google.com/' + projectId, bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}}),
  diagnose() {},
 });
 await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
 t.after(async () => {
  await new Promise(resolve => server.close(resolve));
  documents.close();
 });
 const call = (uid, route = '/api/profile/personal', method = 'GET', body) => fetch(
  'http://127.0.0.1:' + server.address().port + route,
  {method, headers: {...(uid ? {authorization: 'Bearer ' + uid} : {}), 'content-type': 'application/json'}, body: JSON.stringify(body)},
 );

 assert.equal((await call(null)).status, 401);
 assert.equal((await call('student', '/api/family/subject/profile/personal')).status, 403);
 assert.equal((await call('student', undefined, 'PUT', {values: {givenName: 'نمونه'}})).status, 400);
 assert.equal((await call('student', undefined, 'PUT', {consent: true, values: {age: 25}})).status, 400);
 const values = {givenName: 'نمونه', familyName: 'Test', nationality: 'Example', residenceCountry: 'Example'};
 assert.deepEqual(await (await call('student', undefined, 'PUT', {consent: true, values})).json(), values);
 assert.deepEqual(await (await call('student')).json(), values);
 assert.deepEqual(await (await call('other')).json(), {});
 assert.deepEqual(await (await call('student', '/api/profile')).json(), {});
 assert.deepEqual((await (await call('student','/api/export')).json()).personalDetails, values);
 assert.equal(Object.hasOwn(documents.export('student',{includePersonalDetails: false}), 'personalDetails'), false);

 const restored = DocumentStore.memory();
 t.after(() => restored.close());
 restored.restore('student', documents.snapshot('student'));
 assert.deepEqual(restored.personalDetails('student'), values);
 assert.equal(Object.hasOwn(restored.snapshot('other'), 'personalDetails'), false);
 assert.equal(Object.hasOwn(await (await call('student', undefined, 'PUT', {consent: true, values: {givenName: null}})).json(), 'givenName'), false);
 assert.equal((await call('student','/api/erase','DELETE')).status, 200);
 assert.deepEqual(await (await call('student')).json(), {});
});
