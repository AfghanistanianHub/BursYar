import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from './helpers/server.js';
import {
 cleanSavedIds,
 clearSavedSyncMeta,
 loadSavedSyncMeta,
 markSavedDirty,
 mergeSavedIds,
 syncSavedScholarships
} from '../src/saved-sync.js';

function memoryStorage() {
 const map = new Map();
 return {
  getItem: k => (map.has(k) ? map.get(k) : null),
  setItem: (k, v) => map.set(k, String(v)),
  removeItem: k => map.delete(k)
 };
}

test('HTTP /api/saved-scholarships enforces pilot auth, CAS, idempotency, isolation, export, and erase', async () => {
 const dir = mkdtempSync(join(tmpdir(), 'bursyar-saved-'));
 const documents = new DocumentStore(join(dir, 'docs.sqlite'));
 const projectId = 'demo-bursyar';
 const server = createInferenceServer({
  documents,
  projectId,
  origin: 'http://localhost:5173',
  verify: async token => ({
   uid: token,
   aud: projectId,
   iss: `https://securetoken.google.com/${projectId}`,
   bursyarDemo: true,
   email_verified: true, firebase: {sign_in_provider: 'google.com'}
  }),
  quota: {reserve() {}},
  infer: async () => '{}'
 });
 await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
 const baseUrl = `http://127.0.0.1:${server.address().port}`;
 const api = (uid, path, method = 'GET', body) => fetch(baseUrl + path, {
  method,
  headers: {authorization: `Bearer ${uid}`, 'content-type': 'application/json'},
  ...(body !== undefined ? {body: JSON.stringify(body)} : {})
 });

 try {
  // Initial empty state
  const empty = await (await api('alice', '/api/saved-scholarships')).json();
  assert.deepEqual(empty, {ids: [], version: 0, updatedAt: null});

  // Invalid version on create conflicts
  const stale = await api('alice', '/api/saved-scholarships', 'PUT', {
   version: 2, requestId: '11111111-1111-4111-8111-111111111111', ids: ['chevening-2027']
  });
  assert.equal(stale.status, 409);

  // Valid create + idempotent replay
  const reqId = '22222222-2222-4222-8222-222222222222';
  const created = await api('alice', '/api/saved-scholarships', 'PUT', {
   version: 0, requestId: reqId, ids: ['chevening-2027', 'kaust-2027', 'chevening-2027']
  });
  assert.equal(created.status, 200);
  const createdBody = await created.json();
  assert.equal(createdBody.version, 1);
  assert.deepEqual(createdBody.ids, ['chevening-2027', 'kaust-2027']);

  const replayed = await api('alice', '/api/saved-scholarships', 'PUT', {
   version: 0, requestId: reqId, ids: ['chevening-2027','kaust-2027']
  });
  assert.equal(replayed.status, 200);
  const replayedBody = await replayed.json();
  assert.equal(replayedBody.replayed, true);
  assert.equal(replayedBody.version, 1);

  // Cross-account isolation: Bob sees empty
  assert.deepEqual((await (await api('bob', '/api/saved-scholarships')).json()).ids, []);

  // Family route rejected
  const familyRes = await api('alice', '/api/family/minor-1/saved-scholarships');
  assert.equal(familyRes.status, 403);

  // Invalid scholarship ID rejected
  const bad = await api('alice', '/api/saved-scholarships', 'PUT', {
   version: 1, requestId: '33333333-3333-4333-8333-333333333333', ids: ['../bad']
  });
  assert.equal(bad.status, 400);

  // Export includes savedScholarships
  const exported = await (await api('alice', '/api/export')).json();
  assert.deepEqual(exported.savedScholarships, ['chevening-2027', 'kaust-2027']);

  // Snapshot + restore preserves savedScholarships
  const snap = documents.snapshot('alice');
  const working = DocumentStore.memory();
  try {
   working.restore('alice', snap);
   assert.deepEqual(working.savedScholarships('alice').ids, ['chevening-2027', 'kaust-2027']);
  } finally {
   working.close();
  }

  // Erase wipes savedScholarships
  assert.equal((await api('alice', '/api/erase', 'DELETE')).status, 200);
  assert.deepEqual((await (await api('alice', '/api/saved-scholarships')).json()).ids, []);
 } finally {
  await new Promise(resolve => server.close(resolve));
  documents.close();
  rmSync(dir, {recursive: true, force: true});
 }
});
