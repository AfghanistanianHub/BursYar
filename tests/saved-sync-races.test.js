import test from 'node:test';
import assert from 'node:assert/strict';
import {
 cleanSavedIds,
 clearSavedSyncMeta,
 loadSavedSyncMeta,
 markSavedDirty,
 mergeSavedIds,
 recordSavedLocalChange,
 syncSavedScholarships
} from '../src/saved-sync.js';

const SYNC_KEY = accountId => 'bursyar:research-saved-sync:v1:account:' + encodeURIComponent(accountId);
const ERASE_1 = '2026-12-18T00:05:00.000Z';
const ERASE_2 = '2026-12-18T00:06:00.000Z';

function memoryStorage() {
 const map = new Map();
 return {
  getItem: k => (map.has(k) ? map.get(k) : null),
  setItem: (k, v) => map.set(k, String(v)),
  removeItem: k => map.delete(k),
  raw: map
 };
}

function listIo(storage, accountId, list, request, extra = {}) {
 return {
  storage,
  accountId,
  request,
  readLocal: () => [...list],
  writeLocal: ids => { list.splice(0, list.length, ...ids); },
  ...extra
 };
}

// A tiny server double that applies the same saved-scholarship contract as the
// engine: GET returns ids/version/erasedAt; PUT requires the current version and
// the exact current erasure watermark, otherwise it answers conflictError.
function savedServer(initial = {}) {
 let state = {ids: [], version: 0, erasedAt: null, ...structuredClone(initial)};
 const puts = [];
 const request = async (path, {method = 'GET', body} = {}) => {
  assert.equal(path, '/api/saved-scholarships');
  if (method === 'GET') return structuredClone(state);
  if (method === 'PUT') {
   puts.push(structuredClone(body));
   if ((body.erasedAt ?? null) !== (state.erasedAt ?? null) || body.version !== state.version) {
    throw Object.assign(Error('conflict'), {code: 'conflictError'});
   }
   state = {ids: [...body.ids], version: state.version + 1, updatedAt: '2026-12-18T00:10:00.000Z', erasedAt: state.erasedAt};
   return {ok: true, ids: [...state.ids], version: state.version, updatedAt: state.updatedAt};
  }
  throw Error('Unexpected method');
 };
 return {
  request,
  puts,
  get state() { return structuredClone(state); },
  erase(erasedAt) { state = {ids: [], version: 0, erasedAt}; },
  set(next) { state = {...state, ...next}; }
 };
}

test('mergeSavedIds unions on first sync and respects three-way additions and removals', () => {
 assert.deepEqual(mergeSavedIds(null, ['a', 'b'], ['b', 'c']), ['b', 'c', 'a']);
 assert.deepEqual(mergeSavedIds(['a', 'b'], ['b'], ['a', 'b', 'd']), ['b', 'd']);
 assert.deepEqual(mergeSavedIds(['a', 'b'], ['a', 'b', 'e'], ['b']), ['b', 'e']);
 assert.deepEqual(cleanSavedIds(['chevening-2027', '../evil', 'UPPER', 'chevening-2027'], ['chevening-2027']), ['chevening-2027']);
});

test('syncSavedScholarships pulls, merges, retries 409 conflicts, and isolates accounts', async () => {
 const storage = memoryStorage();
 const aliceLocal = ['chevening-2027'];
 const bobLocal = ['kaust-2027'];
 let serverState = {ids: ['gates-cambridge-2027'], version: 1, updatedAt: '2026-12-18T00:00:00.000Z'};
 let putCount = 0;
 const request = async (path, {method, body} = {}) => {
  assert.equal(path, '/api/saved-scholarships');
  if (method === 'GET') return structuredClone(serverState);
  if (method === 'PUT') {
   putCount++;
   if (putCount === 1) {
    serverState = {ids: ['gates-cambridge-2027', 'nyuad-2027'], version: 2, updatedAt: '2026-12-18T00:01:00.000Z'};
    throw Object.assign(Error('conflict'), {code: 'conflictError'});
   }
   assert.equal(body.version, 2);
   serverState = {ids: body.ids, version: 3, updatedAt: '2026-12-18T00:02:00.000Z'};
   return {ok: true, ...serverState};
  }
  throw Error('Unexpected method');
 };
 let writtenAlice = null;
 const res = await syncSavedScholarships({
  storage,
  accountId: 'alice-uid',
  request,
  readLocal: () => aliceLocal,
  writeLocal: ids => { writtenAlice = ids; }
 });
 assert.equal(res.status, 'synced');
 assert.equal(res.pushed, true);
 assert.deepEqual(writtenAlice, ['gates-cambridge-2027', 'nyuad-2027', 'chevening-2027']);
 assert.equal(loadSavedSyncMeta(storage, 'alice-uid').dirty, false);
 assert.equal(loadSavedSyncMeta(storage, 'alice-uid').version, 3);
 assert.equal(loadSavedSyncMeta(storage, 'bob-uid').base, null);
 assert.deepEqual(bobLocal, ['kaust-2027']);

 markSavedDirty(storage, 'alice-uid');
 assert.equal(loadSavedSyncMeta(storage, 'alice-uid').dirty, true);
 const offline = await syncSavedScholarships({
  storage,
  accountId: 'alice-uid',
  request: async () => { throw Object.assign(Error('offline'), {code: 'requestNetworkError'}); },
  readLocal: () => ['chevening-2027']
 });
 assert.equal(offline.status, 'offline');
 assert.equal(loadSavedSyncMeta(storage, 'alice-uid').dirty, true);
 clearSavedSyncMeta(storage, 'alice-uid');
 assert.equal(loadSavedSyncMeta(storage, 'alice-uid').dirty, false);
});

test('edit while GET is pending survives and is committed', async () => {
 const storage = memoryStorage();
 let list = ['alpha'];
 const remote = {ids: ['alpha'], version: 1};
 let resume, started;
 const entered = new Promise(r => { started = r; });
 const wait = new Promise(r => { resume = r; });
 const io = {
  storage, accountId: 'a', readLocal: () => [...list], writeLocal: next => { list = next; },
  request: async (_, {method, body}) => {
   if (method === 'GET') return remote;
   remote.ids = body.ids; remote.version += 1;
   return {ok: true, ...remote};
  }
 };
 await syncSavedScholarships(io);
 const task = syncSavedScholarships({...io, request: async (p, opts) => {
  if (opts.method === 'GET') { started(); await wait; }
  return io.request(p, opts);
 }});
 await entered;
 list.push('beta');
 markSavedDirty(storage, 'a');
 resume();
 await task;
 assert.deepEqual(remote.ids, ['alpha', 'beta']);
 assert.deepEqual(list, ['alpha', 'beta']);
 assert.equal(loadSavedSyncMeta(storage, 'a').dirty, false);
});

test('switching account during GET aborts without writing data or metadata', async () => {
 const storage = memoryStorage();
 let active = true, resume, started, puts = 0, writes = 0;
 const entered = new Promise(r => { started = r; });
 const wait = new Promise(r => { resume = r; });
 const pending = syncSavedScholarships({
  storage, accountId: 'a', isCurrent: () => active,
  readLocal: () => ['alpha'], writeLocal: () => { writes++; }, request: async (_, {method}) => {
   if (method === 'PUT') puts++;
   started();
   await wait;
   return {ids: [], version: 0};
  }
 });
 await entered;
 active = false;
 resume();
 assert.equal((await pending).status, 'signedOut');
 assert.equal(puts, 0);
 assert.equal(writes, 0);
 assert.equal(loadSavedSyncMeta(storage, 'a').base, null);
});

test('unacknowledged erasure pauses automatic sync and never resurrects stale local edits', async () => {
 const storage = memoryStorage();
 const list = ['alpha'];
 markSavedDirty(storage, 'a');
 let puts = 0;
 const request = async (_, {method}) => {
  if (method === 'PUT') puts++;
  return {ids: [], version: 0, erasedAt: ERASE_1};
 };
 let result = await syncSavedScholarships({storage, accountId: 'a', readLocal: () => [...list], writeLocal: ids => { list.splice(0, list.length, ...ids); }, request});
 assert.equal(result.status, 'needsConfirmation');
 assert.equal(result.reason, 'erasure');
 assert.equal(result.erasedAt, ERASE_1);
 assert.deepEqual(result.ids, ['alpha']);
 assert.deepEqual(result.remoteIds, []);
 assert.equal(puts, 0);
 assert.deepEqual(list, ['alpha'], 'local list is not deleted before the student chooses');
 assert.equal(loadSavedSyncMeta(storage, 'a').erasedAt, null);
 assert.equal(loadSavedSyncMeta(storage, 'a').reconcile, null);

 // Another automatic pass still asks and makes no write.
 result = await syncSavedScholarships({storage, accountId: 'a', readLocal: () => [...list], writeLocal: ids => { list.splice(0, list.length, ...ids); }, request});
 assert.equal(result.status, 'needsConfirmation');
 assert.equal(puts, 0);

 // A choice for a different erasure watermark is not reused.
 result = await syncSavedScholarships({
  storage, accountId: 'a', readLocal: () => [...list], writeLocal: ids => { list.splice(0, list.length, ...ids); }, request,
  reconcile: {choice: 'discard', erasedAt: ERASE_2, ids: ['alpha']}
 });
 assert.equal(result.status, 'needsConfirmation');
 assert.equal(result.erasedAt, ERASE_1);
 assert.deepEqual(list, ['alpha']);
 assert.equal(puts, 0);

 // Explicit discard for the server watermark clears local state without any write.
 result = await syncSavedScholarships({
  storage, accountId: 'a', readLocal: () => [...list], writeLocal: ids => { list.splice(0, list.length, ...ids); }, request,
  reconcile: {choice: 'discard', erasedAt: ERASE_1, ids: ['alpha']}
 });
 assert.equal(result.status, 'synced');
 assert.deepEqual(list, []);
 assert.equal(puts, 0);
 assert.equal(loadSavedSyncMeta(storage, 'a').erasedAt, ERASE_1);
 assert.equal(loadSavedSyncMeta(storage, 'a').reconcile, null);
});

test('device clocks ahead and behind server time never decide the erasure generation', async () => {
 // Legacy metadata with a future device timestamp must not auto-keep alpha.
 const aheadStorage = memoryStorage();
 aheadStorage.setItem(SYNC_KEY('ahead'), JSON.stringify({
  base: ['alpha'], version: 0, updatedAt: null, dirty: true, erasedAt: null, requestId: 'legacy-request',
  addedAt: {alpha: '2099-01-01T00:00:00.000Z'}
 }));
 const aheadList = ['alpha'];
 const server = savedServer({ids: [], version: 0, erasedAt: ERASE_1});
 let result = await syncSavedScholarships(listIo(aheadStorage, 'ahead', aheadList, server.request));
 assert.equal(result.status, 'needsConfirmation');
 assert.equal(server.puts.length, 0);
 assert.deepEqual(aheadList, ['alpha']);
 const loadedAhead = loadSavedSyncMeta(aheadStorage, 'ahead');
 assert.equal(Object.hasOwn(loadedAhead, 'addedAt'), false, 'legacy clock metadata is ignored and not carried forward');
 assert.equal(loadedAhead.reconcile, null);

 // Legacy metadata with a past timestamp must not auto-discard beta either.
 const behindStorage = memoryStorage();
 behindStorage.setItem(SYNC_KEY('behind'), JSON.stringify({
  dirty: true, erasedAt: null, addedAt: {beta: '1999-01-01T00:00:00.000Z'}
 }));
 const behindList = ['beta'];
 result = await syncSavedScholarships(listIo(behindStorage, 'behind', behindList, server.request));
 assert.equal(result.status, 'needsConfirmation');
 assert.equal(server.puts.length, 0);
 assert.deepEqual(behindList, ['beta']);

 // Once this device acknowledged the server erasure, a local save syncs even
 // when its supplied clock value is far behind the server watermark.
 const storage = memoryStorage();
 const list = [];
 const acknowledged = savedServer({ids: [], version: 0, erasedAt: ERASE_1});
 result = await syncSavedScholarships(listIo(storage, 'acked', list, acknowledged.request));
 assert.equal(result.status, 'synced');
 recordSavedLocalChange(storage, 'acked', {added: ['gamma'], now: '1999-01-01T00:00:00.000Z'});
 list.push('gamma');
 result = await syncSavedScholarships(listIo(storage, 'acked', list, acknowledged.request));
 assert.equal(result.status, 'synced');
 assert.deepEqual(acknowledged.state.ids, ['gamma']);
 assert.equal(acknowledged.puts.length, 1);
 assert.equal(acknowledged.puts[0].erasedAt, ERASE_1);
});

test('fresh device acknowledges an empty erasure automatically and later saves use the acknowledged generation', async () => {
 const storage = memoryStorage();
 const list = [];
 const server = savedServer({ids: [], version: 0, erasedAt: ERASE_1});
 let result = await syncSavedScholarships(listIo(storage, 'fresh', list, server.request));
 assert.equal(result.status, 'synced');
 assert.equal(server.puts.length, 0);
 assert.deepEqual(list, []);
 assert.equal(loadSavedSyncMeta(storage, 'fresh').erasedAt, ERASE_1);

 recordSavedLocalChange(storage, 'fresh', {added: ['new-one']});
 list.push('new-one');
 result = await syncSavedScholarships(listIo(storage, 'fresh', list, server.request));
 assert.equal(result.status, 'synced');
 assert.equal(server.puts.length, 1);
 assert.deepEqual(server.state.ids, ['new-one']);
 assert.deepEqual(list, ['new-one']);
 assert.equal(server.puts[0].erasedAt, ERASE_1);
});

test('fresh device with an offline post-erasure save waits for explicit keep before pushing', async () => {
 const storage = memoryStorage();
 const list = ['beta'];
 recordSavedLocalChange(storage, 'offline-fresh', {added: ['beta']});
 const server = savedServer({ids: [], version: 0, erasedAt: ERASE_1});
 const io = listIo(storage, 'offline-fresh', list, server.request);
 let result = await syncSavedScholarships(io);
 assert.equal(result.status, 'needsConfirmation');
 assert.equal(server.puts.length, 0);
 assert.deepEqual(list, ['beta']);

 // Stale consent for another erasure is ignored.
 result = await syncSavedScholarships({...io, reconcile: {choice: 'keep', erasedAt: ERASE_2, ids: ['beta']}});
 assert.equal(result.status, 'needsConfirmation');
 assert.equal(server.puts.length, 0);

 result = await syncSavedScholarships({...io, reconcile: {choice: 'keep', erasedAt: ERASE_1, ids: ['beta']}});
 assert.equal(result.status, 'synced');
 assert.equal(server.puts.length, 1);
 assert.deepEqual(server.puts[0].ids, ['beta']);
 assert.equal(server.puts[0].erasedAt, ERASE_1);
 assert.deepEqual(server.state.ids, ['beta']);
 assert.deepEqual(list, ['beta']);
 assert.equal(loadSavedSyncMeta(storage, 'offline-fresh').erasedAt, ERASE_1);
 assert.equal(loadSavedSyncMeta(storage, 'offline-fresh').reconcile, null);
});

test('multiple devices converge after erasure: no silent loss, no automatic resurrection', async () => {
 const server = savedServer({ids: ['alpha'], version: 1, erasedAt: null});
 const storageA = memoryStorage(), storageB = memoryStorage(), storageC = memoryStorage();
 const listA = ['alpha'], listB = ['alpha'], listC = ['alpha'];
 recordSavedLocalChange(storageA, 'a', {added: ['alpha']});
 recordSavedLocalChange(storageB, 'b', {added: ['alpha']});
 recordSavedLocalChange(storageC, 'c', {added: ['alpha']});
 await syncSavedScholarships(listIo(storageA, 'a', listA, server.request));
 await syncSavedScholarships(listIo(storageB, 'b', listB, server.request));
 server.erase(ERASE_1);

 // Device A observes the erasure and explicitly discards its stale list.
 let result = await syncSavedScholarships(listIo(storageA, 'a', listA, server.request));
 assert.equal(result.status, 'needsConfirmation');
 assert.equal(server.puts.length, 0);
 result = await syncSavedScholarships({...listIo(storageA, 'a', listA, server.request), reconcile: {choice: 'discard', erasedAt: ERASE_1, ids: ['alpha']}});
 assert.equal(result.status, 'synced');
 assert.deepEqual(listA, []);

 // Device A then saves gamma in the acknowledged generation; it syncs normally.
 recordSavedLocalChange(storageA, 'a', {added: ['gamma'], now: '2099-01-01T00:00:00.000Z'});
 listA.push('gamma');
 result = await syncSavedScholarships(listIo(storageA, 'a', listA, server.request));
 assert.equal(result.status, 'synced');
 assert.deepEqual(server.state.ids, ['gamma']);

 // Stale device B has alpha and a new offline beta. Before consent it must
 // neither resurrect alpha nor drop beta.
 recordSavedLocalChange(storageB, 'b', {added: ['beta'], now: '1999-01-01T00:00:00.000Z'});
 listB.push('beta');
 const putsBefore = server.puts.length;
 result = await syncSavedScholarships(listIo(storageB, 'b', listB, server.request));
 assert.equal(result.status, 'needsConfirmation');
 assert.deepEqual(result.ids, ['alpha', 'beta']);
 assert.deepEqual(result.remoteIds, ['gamma']);
 assert.equal(server.puts.length, putsBefore);
 assert.deepEqual(server.state.ids, ['gamma'], 'erased alpha is not resurrected automatically');
 assert.deepEqual(listB, ['alpha', 'beta'], 'new offline beta is not silently discarded');

 // Explicit discard drops local ambiguity and pulls the server generation.
 result = await syncSavedScholarships({...listIo(storageB, 'b', listB, server.request), reconcile: {choice: 'discard', erasedAt: ERASE_1, ids: ['alpha', 'beta']}});
 assert.equal(result.status, 'synced');
 assert.deepEqual(listB, ['gamma']);
 assert.deepEqual(server.state.ids, ['gamma']);

 // A third stale device chooses keep explicitly; only then are its listed
 // records restored as new saves alongside the server's visible generation.
 listC.push('beta');
 recordSavedLocalChange(storageC, 'c', {added: ['beta']});
 result = await syncSavedScholarships(listIo(storageC, 'c', listC, server.request));
 assert.equal(result.status, 'needsConfirmation');
 assert.equal(server.puts.length, putsBefore);
 result = await syncSavedScholarships({...listIo(storageC, 'c', listC, server.request), reconcile: {choice: 'keep', erasedAt: ERASE_1, ids: ['alpha', 'beta']}});
 assert.equal(result.status, 'synced');
 assert.deepEqual(new Set(server.state.ids), new Set(['gamma', 'alpha', 'beta']));
 assert.equal(server.puts.at(-1).erasedAt, ERASE_1);

 // Device A pulls the same generation.
 result = await syncSavedScholarships(listIo(storageA, 'a', listA, server.request));
 assert.equal(result.status, 'synced');
 assert.deepEqual(new Set(listA), new Set(['gamma', 'alpha', 'beta']));
});

test('failed keep retry reuses the exact snapshot marker and re-prompts after a new local save', async () => {
 const unchangedStorage = memoryStorage();
 const unchangedList = ['beta'];
 recordSavedLocalChange(unchangedStorage, 'retry', {added: ['beta']});
 let failPut = true;
 let puts = 0;
 const serverState = {ids: [], version: 0, erasedAt: ERASE_1};
 const request = async (_, {method, body} = {}) => {
  if (method === 'GET') return structuredClone(serverState);
  puts++;
  if (failPut) {
   failPut = false;
   throw Object.assign(Error('network lost'), {code: 'requestNetworkError'});
  }
  assert.deepEqual(body.ids, ['beta']);
  serverState.ids = [...body.ids];
  serverState.version += 1;
  return {ok: true, ids: [...serverState.ids], version: serverState.version};
 };
 const io = listIo(unchangedStorage, 'retry', unchangedList, request);
 let result = await syncSavedScholarships({...io, reconcile: {choice: 'keep', erasedAt: ERASE_1, ids: ['beta']}});
 assert.equal(result.status, 'offline');
 assert.equal(puts, 1);
 assert.deepEqual(unchangedList, ['beta']);
 assert.equal(loadSavedSyncMeta(unchangedStorage, 'retry').erasedAt, null);
 assert.deepEqual(loadSavedSyncMeta(unchangedStorage, 'retry').reconcile, {action: 'keep', erasedAt: ERASE_1, ids: ['beta']});

 // Retrying with the same list reuses the exact snapshot marker safely.
 result = await syncSavedScholarships(io);
 assert.equal(result.status, 'synced');
 assert.equal(puts, 2);
 assert.deepEqual(serverState.ids, ['beta']);
 assert.deepEqual(unchangedList, ['beta']);
 assert.equal(loadSavedSyncMeta(unchangedStorage, 'retry').erasedAt, ERASE_1);
 assert.equal(loadSavedSyncMeta(unchangedStorage, 'retry').reconcile, null);

 // A new offline record after the failed request was not part of the shown
 // snapshot, so it requires fresh confirmation before any keep write.
 const changedStorage = memoryStorage();
 const changedList = ['beta'];
 recordSavedLocalChange(changedStorage, 'retry-changed', {added: ['beta']});
 let changedFails = true;
 let changedPuts = 0;
 const changedState = {ids: [], version: 0, erasedAt: ERASE_1};
 const changedRequest = async (_, {method, body} = {}) => {
  if (method === 'GET') return structuredClone(changedState);
  changedPuts++;
  if (changedFails) {
   changedFails = false;
   throw Object.assign(Error('network lost'), {code: 'requestNetworkError'});
  }
  changedState.ids = [...body.ids];
  changedState.version += 1;
  return {ok: true, ids: [...changedState.ids], version: changedState.version};
 };
 const changedIo = listIo(changedStorage, 'retry-changed', changedList, changedRequest);
 result = await syncSavedScholarships({...changedIo, reconcile: {choice: 'keep', erasedAt: ERASE_1, ids: ['beta']}});
 assert.equal(result.status, 'offline');
 assert.equal(changedPuts, 1);
 recordSavedLocalChange(changedStorage, 'retry-changed', {added: ['delta']});
 changedList.push('delta');
 result = await syncSavedScholarships(changedIo);
 assert.equal(result.status, 'needsConfirmation');
 assert.deepEqual(result.ids, ['beta', 'delta']);
 assert.equal(changedPuts, 1, 'stale marker snapshot is not pushed automatically');
 assert.deepEqual(changedList, ['beta', 'delta']);
 result = await syncSavedScholarships({...changedIo, reconcile: {choice: 'keep', erasedAt: ERASE_1, ids: ['beta', 'delta']}});
 assert.equal(result.status, 'synced');
 assert.equal(changedPuts, 2);
 assert.deepEqual(changedState.ids, ['beta', 'delta']);
 assert.equal(loadSavedSyncMeta(changedStorage, 'retry-changed').erasedAt, ERASE_1);
 assert.equal(loadSavedSyncMeta(changedStorage, 'retry-changed').reconcile, null);
});

test('failed GET and failed discard write leave local state untouched and ask again', async () => {
 const storage = memoryStorage();
 const list = ['beta'];
 recordSavedLocalChange(storage, 'fail', {added: ['beta']});
 let result = await syncSavedScholarships({
  storage, accountId: 'fail', readLocal: () => [...list],
  writeLocal: ids => { list.splice(0, list.length, ...ids); },
  request: async () => { throw Object.assign(Error('offline'), {code: 'requestNetworkError'}); }
 });
 assert.equal(result.status, 'offline');
 assert.deepEqual(list, ['beta']);
 assert.equal(loadSavedSyncMeta(storage, 'fail').reconcile, null);

 const server = savedServer({ids: [], version: 0, erasedAt: ERASE_1});
 const io = {
  storage, accountId: 'fail', readLocal: () => [...list],
  writeLocal: () => false,
  request: server.request
 };
 result = await syncSavedScholarships({...io, reconcile: {choice: 'discard', erasedAt: ERASE_1, ids: ['beta']}});
 assert.equal(result.status, 'needsConfirmation');
 assert.deepEqual(result.ids, ['beta']);
 assert.deepEqual(list, ['beta']);
 assert.equal(loadSavedSyncMeta(storage, 'fail').erasedAt, null);

 result = await syncSavedScholarships(io);
 assert.equal(result.status, 'needsConfirmation');
});

test('a newer erasure during a confirmed keep PUT requires new confirmation and blocks resurrection', async () => {
 const storage = memoryStorage();
 const list = ['beta'];
 recordSavedLocalChange(storage, 'conflict', {added: ['beta']});
 let gets = 0;
 let puts = 0;
 const request = async (_, {method, body} = {}) => {
  if (method === 'GET') {
   gets++;
   return gets === 1
    ? {ids: [], version: 0, erasedAt: ERASE_1}
    : {ids: [], version: 0, erasedAt: ERASE_2};
  }
  puts++;
  assert.equal(body.erasedAt, ERASE_1);
  throw Object.assign(Error('conflict'), {code: 'conflictError'});
 };
 const io = listIo(storage, 'conflict', list, request);
 let result = await syncSavedScholarships({...io, reconcile: {choice: 'keep', erasedAt: ERASE_1, ids: ['beta']}});
 assert.equal(result.status, 'needsConfirmation');
 assert.equal(result.erasedAt, ERASE_2);
 assert.equal(puts, 1, 'only the stale PUT was attempted');
 assert.deepEqual(list, ['beta']);
 assert.equal(loadSavedSyncMeta(storage, 'conflict').erasedAt, null);

 // Confirming the old watermark is not consent for the newer erasure.
 result = await syncSavedScholarships({...io, reconcile: {choice: 'keep', erasedAt: ERASE_1, ids: ['beta']}});
 assert.equal(result.status, 'needsConfirmation');
 assert.equal(result.erasedAt, ERASE_2);
 assert.equal(puts, 1);
 assert.deepEqual(list, ['beta']);
});

test('erasure racing an ordinary dirty PUT stops the write and asks before any resurrection', async () => {
 const storage = memoryStorage();
 const list = ['alpha'];
 markSavedDirty(storage, 'race');
 let gets = 0;
 let puts = 0;
 const request = async (_, {method, body} = {}) => {
  if (method === 'GET') {
   gets++;
   return gets === 1
    ? {ids: [], version: 0, erasedAt: null}
    : {ids: [], version: 0, erasedAt: ERASE_1};
  }
  puts++;
  assert.equal(body.erasedAt ?? null, null);
  throw Object.assign(Error('conflict'), {code: 'conflictError'});
 };
 const result = await syncSavedScholarships(listIo(storage, 'race', list, request));
 assert.equal(result.status, 'needsConfirmation');
 assert.equal(result.erasedAt, ERASE_1);
 assert.equal(gets, 2);
 assert.equal(puts, 1);
 assert.deepEqual(list, ['alpha']);
 assert.equal(loadSavedSyncMeta(storage, 'race').erasedAt, null);
});

test('account switching and per-account metadata isolate explicit decisions', async () => {
 // Existing switch-during-GET check is above; this checks confirmation markers
 // and lists do not leak between accounts.
 const storage = memoryStorage();
 const listA = ['alpha'];
 const listB = ['beta'];
 recordSavedLocalChange(storage, 'account-a', {added: ['alpha']});
 recordSavedLocalChange(storage, 'account-b', {added: ['beta']});
 const server = savedServer({ids: [], version: 0, erasedAt: ERASE_1});
 let result = await syncSavedScholarships({...listIo(storage, 'account-a', listA, server.request), reconcile: {choice: 'keep', erasedAt: ERASE_1, ids: ['alpha']}});
 assert.equal(result.status, 'synced');
 assert.deepEqual(server.state.ids, ['alpha']);
 assert.equal(loadSavedSyncMeta(storage, 'account-a').reconcile, null);

 const putsBefore = server.puts.length;
 result = await syncSavedScholarships(listIo(storage, 'account-b', listB, server.request));
 assert.equal(result.status, 'needsConfirmation');
 assert.deepEqual(listB, ['beta']);
 assert.equal(server.puts.length, putsBefore);
 assert.equal(loadSavedSyncMeta(storage, 'account-b').reconcile, null);

 // Switch during a confirmed keep PUT: the response is discarded and neither
 // local data nor metadata is written for the old account.
 const switchStorage = memoryStorage();
 const switchList = ['gamma'];
 recordSavedLocalChange(switchStorage, 'switch', {added: ['gamma'], removed: []});
 let active = true, started, resume;
 const entered = new Promise(r => { started = r; });
 const wait = new Promise(r => { resume = r; });
 let writes = 0;
 const task = syncSavedScholarships({
  storage: switchStorage, accountId: 'switch', isCurrent: () => active,
  readLocal: () => [...switchList], writeLocal: () => { writes++; },
  reconcile: {choice: 'keep', erasedAt: ERASE_1, ids: ['gamma']},
  request: async (_, {method, body} = {}) => {
   if (method === 'GET') return {ids: [], version: 0, erasedAt: ERASE_1};
   assert.deepEqual(body.ids, ['gamma']);
   started();
   await wait;
   return {ok: true, ids: ['gamma'], version: 1};
  }
 });
 await entered;
 active = false;
 resume();
 assert.equal((await task).status, 'signedOut');
 assert.equal(writes, 0);
 assert.deepEqual(switchList, ['gamma']);
 assert.equal(loadSavedSyncMeta(switchStorage, 'switch').erasedAt, null);
});

test('legacy metadata is handled without trusting addedAt or unknown markers', async () => {
 // Legacy unacknowledged clean-looking metadata still asks before touching local state.
 const legacy = memoryStorage();
 legacy.setItem(SYNC_KEY('legacy'), JSON.stringify({
  base: ['alpha'], version: 1, updatedAt: '2026-12-18T00:00:00.000Z', dirty: false,
  requestId: null, erasedAt: null, addedAt: {alpha: '2099-01-01T00:00:00.000Z'},
  reconcile: {action: 'discard', erasedAt: ERASE_1, ids: ['alpha']}
 }));
 const list = ['alpha'];
 const server = savedServer({ids: [], version: 0, erasedAt: ERASE_1});
 let result = await syncSavedScholarships(listIo(legacy, 'legacy', list, server.request));
 assert.equal(result.status, 'needsConfirmation');
 assert.equal(server.puts.length, 0);
 assert.deepEqual(list, ['alpha']);
 const meta = loadSavedSyncMeta(legacy, 'legacy');
 assert.equal(meta.reconcile, null, 'unknown marker actions are ignored');
 assert.equal(Object.hasOwn(meta, 'addedAt'), false);
 legacy.setItem(SYNC_KEY('legacy-missing-ids'), JSON.stringify({reconcile: {action: 'keep', erasedAt: ERASE_1}}));
 assert.equal(loadSavedSyncMeta(legacy, 'legacy-missing-ids').reconcile, null, 'keep marker without a confirmed id snapshot is ignored');

 // Legacy metadata that already acknowledged the current erasure keeps working.
 const acknowledged = memoryStorage();
 acknowledged.setItem(SYNC_KEY('legacy-acked'), JSON.stringify({
  base: ['alpha'], version: 1, updatedAt: '2026-12-18T00:00:00.000Z', dirty: false,
  requestId: null, erasedAt: ERASE_1, addedAt: {alpha: '1999-01-01T00:00:00.000Z'}
 }));
 const ackList = ['alpha'];
 const ackServer = savedServer({ids: ['alpha'], version: 1, erasedAt: ERASE_1});
 result = await syncSavedScholarships(listIo(acknowledged, 'legacy-acked', ackList, ackServer.request));
 assert.equal(result.status, 'synced');
 assert.deepEqual(ackList, ['alpha']);
 assert.equal(ackServer.puts.length, 0);

 // Legacy metadata with no erasedAt and no server erasure merges normally.
 const plain = memoryStorage();
 plain.setItem(SYNC_KEY('legacy-plain'), JSON.stringify({base: null, version: 0, dirty: true}));
 const plainList = ['beta'];
 const plainServer = savedServer({ids: ['alpha'], version: 1, erasedAt: null});
 result = await syncSavedScholarships(listIo(plain, 'legacy-plain', plainList, plainServer.request));
 assert.equal(result.status, 'synced');
 assert.deepEqual(new Set(plainServer.state.ids), new Set(['alpha', 'beta']));
});

test('a local save during an explicit keep PUT survives and commits on the next sync', async () => {
 const uid = 'edit-during-confirmed-keep';
 const storage = memoryStorage();
 const list = ['alpha'];
 markSavedDirty(storage, uid);
 const server = savedServer({ids: [], version: 0, erasedAt: ERASE_1});
 let release;
 const hold = new Promise(resolve => { release = resolve; });
 let started;
 const startedPromise = new Promise(resolve => { started = resolve; });
 let held = false;
 const request = async (path, init) => {
  if (init.method === 'PUT' && !held) {
   held = true;
   started();
   await hold;
   list.push('beta');
   recordSavedLocalChange(storage, uid);
  }
  return server.request(path, init);
 };
 const first = syncSavedScholarships(listIo(storage, uid, list, request, {reconcile: {choice: 'keep', erasedAt: ERASE_1, ids: ['alpha']}}));
 await startedPromise;
 release();
 const result = await first;
 assert.equal(result.status, 'partial');
 assert.equal(result.pushed, true);
 assert.deepEqual(result.ids, ['alpha', 'beta']);
 assert.deepEqual(server.puts[0], {version: 0, requestId: server.puts[0].requestId, ids: ['alpha'], erasedAt: ERASE_1});
 assert.deepEqual(list, ['alpha', 'beta']);
 let meta = loadSavedSyncMeta(storage, uid);
 assert.equal(meta.erasedAt, ERASE_1);
 assert.equal(meta.dirty, true);
 assert.equal(meta.reconcile, null);
 const second = await syncSavedScholarships(listIo(storage, uid, list, server.request));
 assert.equal(second.status, 'synced');
 assert.deepEqual(server.state.ids, ['alpha', 'beta']);
 assert.equal(server.puts[1].version, 1);
 assert.equal(server.puts[1].erasedAt, ERASE_1);
 meta = loadSavedSyncMeta(storage, uid);
 assert.equal(meta.dirty, false);
 assert.equal(meta.erasedAt, ERASE_1);
});

test('a local save during a discard GET is preserved and requires fresh confirmation', async () => {
 const uid = 'discard-during-get';
 const storage = memoryStorage();
 const list = ['alpha'];
 markSavedDirty(storage, uid);
 const server = savedServer({ids: [], version: 0, erasedAt: ERASE_1});
 let release, started;
 const hold = new Promise(resolve => { release = resolve; });
 const entered = new Promise(resolve => { started = resolve; });
 let held = false;
 const request = async (path, init) => {
  if (init.method === 'GET' && !held) {
   held = true;
   started();
   await hold;
   list.push('gamma');
   recordSavedLocalChange(storage, uid, {added: ['gamma']});
  }
  return server.request(path, init);
 };
 const task = syncSavedScholarships(listIo(storage, uid, list, request, {reconcile: {choice: 'discard', erasedAt: ERASE_1, ids: ['alpha']}}));
 await entered;
 release();
 let result = await task;
 assert.equal(result.status, 'needsConfirmation');
 assert.equal(result.erasedAt, ERASE_1);
 assert.deepEqual(result.ids, ['alpha', 'gamma']);
 assert.deepEqual(list, ['alpha', 'gamma'], 'the record saved during discard is not deleted');
 assert.equal(server.puts.length, 0);
 assert.equal(loadSavedSyncMeta(storage, uid).erasedAt, null);
 // Only a fresh choice for the updated snapshot clears the list.
 result = await syncSavedScholarships({...listIo(storage, uid, list, server.request), reconcile: {choice: 'discard', erasedAt: ERASE_1, ids: ['alpha', 'gamma']}});
 assert.equal(result.status, 'synced');
 assert.deepEqual(list, []);
 assert.equal(server.puts.length, 0);
 assert.equal(loadSavedSyncMeta(storage, uid).erasedAt, ERASE_1);
});

test('a local change after the prompt requires fresh confirmation before keep or discard', async () => {
 for (const choice of ['discard', 'keep']) {
  const uid = 'post-prompt-' + choice;
  const storage = memoryStorage();
  const list = ['alpha'];
  markSavedDirty(storage, uid);
  const server = savedServer({ids: [], version: 0, erasedAt: ERASE_1});
  // The student was shown ['alpha']; another save happens before they click.
  list.push('beta');
  recordSavedLocalChange(storage, uid, {added: ['beta']});
  const io = listIo(storage, uid, list, server.request);
  let result = await syncSavedScholarships({...io, reconcile: {choice, erasedAt: ERASE_1, ids: ['alpha']}});
  assert.equal(result.status, 'needsConfirmation', choice + ' with stale snapshot is rejected');
  assert.deepEqual(result.ids, ['alpha', 'beta']);
  assert.deepEqual(list, ['alpha', 'beta']);
  assert.equal(server.puts.length, 0);
  result = await syncSavedScholarships({...io, reconcile: {choice, erasedAt: ERASE_1, ids: ['alpha', 'beta']}});
  assert.equal(result.status, 'synced', choice + ' with current snapshot succeeds');
  if (choice === 'discard') {
   assert.deepEqual(list, []);
   assert.deepEqual(server.state.ids, []);
   assert.equal(server.puts.length, 0);
  } else {
   assert.deepEqual(list, ['alpha', 'beta']);
   assert.deepEqual(server.state.ids, ['alpha', 'beta']);
   assert.equal(server.puts.length, 1);
   assert.deepEqual(server.puts[0].ids, ['alpha', 'beta']);
   assert.equal(server.puts[0].erasedAt, ERASE_1);
  }
 }
});

test('a local list already contained in remote visible ids settles without asking', async () => {
 const storage = memoryStorage();
 const list = ['alpha'];
 markSavedDirty(storage, 'subset');
 const server = savedServer({ids: ['alpha', 'remote-only'], version: 2, erasedAt: ERASE_1});
 const result = await syncSavedScholarships(listIo(storage, 'subset', list, server.request));
 assert.equal(result.status, 'synced');
 assert.deepEqual(list, ['alpha', 'remote-only']);
 assert.equal(server.puts.length, 0);
 assert.equal(loadSavedSyncMeta(storage, 'subset').erasedAt, ERASE_1);
});
