import test from 'node:test';
import assert from 'node:assert/strict';
import {authenticate, identify, AuthError} from '../engine/auth.js';
import {createInferenceServer} from './helpers/server.js';

const project = 'demo-bursyar';
const base = {aud: project, iss: `https://securetoken.google.com/${project}`};
const password = (extra = {}) => ({...base, uid: 'password-user', firebase: {sign_in_provider: 'password'}, ...extra});

test('an unverified email/password session is never enrolled, even with the pilot claim', async () => {
 const claims = password({bursyarDemo: true, email_verified: false});
 assert.deepEqual(await identify('Bearer t', async () => claims, project), {uid: 'password-user', enrolled: false, emailUnverified: true});
 await assert.rejects(authenticate('Bearer t', async () => claims, project), error => error instanceof AuthError && error.status === 403 && error.code === 'email_not_verified');
 // A missing claim is not a verified address.
 await assert.rejects(authenticate('Bearer t', async () => password({bursyarDemo: true}), project), {code: 'email_not_verified'});
});

test('a verified email/password session still needs the server-granted pilot claim', async () => {
 await assert.rejects(authenticate('Bearer t', async () => password({email_verified: true}), project), {code: 'account_not_enrolled'});
 assert.equal(await authenticate('Bearer t', async () => password({email_verified: true, bursyarDemo: true}), project), 'password-user');
});

test('Google sessions keep their existing enrolment rule', async () => {
 const google = {...base, uid: 'google-user', firebase: {sign_in_provider: 'google.com'}, email_verified: true};
 await assert.rejects(authenticate('Bearer t', async () => google, project), {code: 'account_not_enrolled'});
 assert.equal(await authenticate('Bearer t', async () => ({...google, bursyarDemo: true}), project), 'google-user');
});

test('the capability probe reports an unverified address without granting a private route', async () => {
 const server = createInferenceServer({projectId: project, origin: 'http://localhost', quota: {reserve() { throw Error('no quota'); }}, infer: async () => { throw Error('no model'); }, diagnose() {},
  verify: async token => token === 'unverified' ? password({bursyarDemo: true, email_verified: false}) : password({bursyarDemo: true, email_verified: true})});
 await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
 const url = path => `http://127.0.0.1:${server.address().port}${path}`;
 try {
  const me = await fetch(url('/api/me'), {headers: {authorization: 'Bearer unverified'}});
  assert.equal(me.status, 200);
  const body = await me.json();
  assert.equal(body.enrolled, false);
  assert.equal(body.enrollment, 'email_unverified');
  assert.equal(Object.values(body.capabilities).some(Boolean), false);
  const profile = await fetch(url('/api/profile'), {headers: {authorization: 'Bearer unverified'}});
  assert.equal(profile.status, 403);
  assert.equal((await profile.json()).code, 'email_not_verified');
  const verified = await (await fetch(url('/api/me'), {headers: {authorization: 'Bearer verified'}})).json();
  assert.equal(verified.enrolled, true);
  assert.equal(verified.enrollment, 'closed_pilot');
 } finally { await new Promise(resolve => server.close(resolve)); }
});
