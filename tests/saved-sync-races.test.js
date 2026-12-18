import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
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

test('mergeSavedIds unions on first sync and respects three-way additions and removals', () => {
 assert.deepEqual(mergeSavedIds(null, ['a', 'b'], ['b', 'c']), ['b', 'c', 'a']);
 // Local removed 'a', remote added 'd', 'b' stayed on both
 assert.deepEqual(mergeSavedIds(['a', 'b'], ['b'], ['a', 'b', 'd']), ['b', 'd']);
 // Remote removed 'a', local added 'e'
 assert.deepEqual(mergeSavedIds(['a', 'b'], ['a', 'b', 'e'], ['b']), ['b', 'e']);
 // Filters invalid IDs and enforces allowed set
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
    // Simulate concurrent write from another device before retry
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
 // Bob's metadata remains completely isolated
 assert.equal(loadSavedSyncMeta(storage, 'bob-uid').base, null);
 assert.deepEqual(bobLocal, ['kaust-2027']);

 // Offline edit stays queued in dirty metadata until next sync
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


test('edit while GET is pending survives and is committed', async()=>{
 const storage=memoryStorage();let list=['alpha'];let remote={ids:['alpha'],version:1};let resume,started;
 const entered=new Promise(r=>started=r), wait=new Promise(r=>resume=r);
 const io={storage,accountId:'a',readLocal:()=>[...list],writeLocal:next=>list=next,request:async(_,{method,body})=>{
  if(method==='GET')return remote;
  remote={ids:body.ids,version:remote.version+1};return {ok:true,...remote};
 }};
 await syncSavedScholarships(io);
 const task=syncSavedScholarships({...io,request:async(p,opts)=>{if(opts.method==='GET'){started();await wait;}return io.request(p,opts);}});
 await entered;list.push('beta');markSavedDirty(storage,'a');resume();await task;
 assert.deepEqual(remote.ids,['alpha','beta']);
 assert.deepEqual(list,['alpha','beta']);
 assert.equal(loadSavedSyncMeta(storage,'a').dirty,false);
});
test('switching account during GET aborts without writing data or metadata',async()=>{
 const storage=memoryStorage();let active=true, resume, started, puts=0,writes=0;
 const entered=new Promise(r=>started=r),wait=new Promise(r=>resume=r);
 const pending=syncSavedScholarships({storage,accountId:'a',isCurrent:()=>active,readLocal:()=>['alpha'],writeLocal:()=>writes++,request:async(_,{method})=>{if(method==='PUT')puts++;started();await wait;return {ids:[],version:0};}});
 await entered;active=false;resume();
 assert.equal((await pending).status,'signedOut');
 assert.equal(puts,0);assert.equal(writes,0);assert.equal(loadSavedSyncMeta(storage,'a').base,null);
});
test('erasure on another device clears stale local edits rather than resurrecting them',async()=>{
 const storage=memoryStorage();let list=['alpha'],puts=0;
 markSavedDirty(storage,'a');
 const result=await syncSavedScholarships({storage,accountId:'a',readLocal:()=>list,writeLocal:ids=>list=ids,request:async(_,{method})=>{if(method==='PUT')puts++;return {ids:[],version:0,erasedAt:'2026-12-18T00:00:00Z'};}});
 assert.equal(result.status,'synced');assert.deepEqual(list,[]);assert.equal(puts,0);
});
test('an edit during PUT stays dirty and is committed on the following sync',async()=>{
 const storage=memoryStorage();let list=['alpha'],remote={ids:[],version:0},resume,started;
 const wait=new Promise(r=>resume=r),entered=new Promise(r=>started=r);
 const io={storage,accountId:'a',readLocal:()=>[...list],writeLocal:ids=>list=ids,request:async(_,{method,body})=>{if(method==='GET')return remote;remote={ids:body.ids,version:remote.version+1};return {ok:true,...remote};}};
 const first=syncSavedScholarships({...io,request:async(p,o)=>{if(o.method==='PUT'){started();await wait;}return io.request(p,o);}});
 await entered;list.push('beta');markSavedDirty(storage,'a');resume();
 assert.equal((await first).status,'partial');assert.equal(loadSavedSyncMeta(storage,'a').dirty,true);
 await syncSavedScholarships(io);assert.deepEqual(remote.ids,['alpha','beta']);assert.deepEqual(list,['alpha','beta']);
});
