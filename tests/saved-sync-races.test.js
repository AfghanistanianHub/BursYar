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
 recordSavedLocalChange,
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
test('M27-02 post-erasure legitimate saves survive while pre-erasure records stay deleted',async()=>{
 const storage=memoryStorage();
 let list=['alpha'];
 // Old device saved alpha before the account erasure.
 recordSavedLocalChange(storage,'a',{added:['alpha'],now:'2026-12-18T00:00:00.000Z'});
 // Erasure happens on another device at 00:05; user then saves beta on this stale device.
 recordSavedLocalChange(storage,'a',{added:['beta'],now:'2026-12-18T00:06:00.000Z'});
 list=['alpha','beta'];
 const puts=[];
 const result=await syncSavedScholarships({storage,accountId:'a',readLocal:()=>[...list],writeLocal:ids=>list=ids,request:async(_,{method,body})=>{
  if(method==='PUT'){puts.push(body);return {ok:true,ids:body.ids,version:1};}
  return {ids:[],version:0,erasedAt:'2026-12-18T00:05:00.000Z'};
 }});
 assert.equal(result.status,'synced');
 assert.deepEqual(list,['beta']);
 assert.equal(puts.length,1);
 assert.deepEqual(puts[0].ids,['beta']);
 assert.equal(puts[0].erasedAt,'2026-12-18T00:05:00.000Z');
 assert.equal(loadSavedSyncMeta(storage,'a').erasedAt,'2026-12-18T00:05:00.000Z');
 assert.deepEqual(loadSavedSyncMeta(storage,'a').addedAt,{});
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
test('M27-02 fresh device acknowledges erasure without writing and can then save a new record',async()=>{
 const storage=memoryStorage();let list=[],puts=0;
 const erasedAt='2026-12-18T00:05:00.000Z';
 let server={ids:[],version:0,erasedAt};
 const io={storage,accountId:'fresh',readLocal:()=>[...list],writeLocal:ids=>list=ids,request:async(_,{method,body})=>{
  if(method==='GET')return structuredClone(server);
  puts++;assert.equal(body.erasedAt,server.erasedAt);server={ids:body.ids,version:server.version+1,erasedAt:server.erasedAt};return {ok:true,...server};
 }};
 let result=await syncSavedScholarships(io);
 assert.equal(result.status,'synced');assert.equal(puts,0);assert.deepEqual(list,[]);
 assert.equal(loadSavedSyncMeta(storage,'fresh').erasedAt,erasedAt);
 recordSavedLocalChange(storage,'fresh',{added:['new-one'],now:'2026-12-18T00:06:00.000Z'});list=['new-one'];
 result=await syncSavedScholarships(io);
 assert.equal(result.status,'synced');assert.equal(puts,1);assert.deepEqual(list,['new-one']);assert.deepEqual(server.ids,['new-one']);
});
test('M27-02 multiple devices keep post-erasure saves, converge, and never resurrect erased ids',async()=>{
 let server={ids:['alpha'],version:1,erasedAt:null};
 const eraseAt=T=>{server={ids:[],version:0,erasedAt:T};};
 const storageA=memoryStorage(),storageB=memoryStorage();
 const listA=['alpha'],listB=['alpha'];
 const ioFor=(storage,accountId,list)=>({storage,accountId,readLocal:()=>[...list],writeLocal:ids=>{list.splice(0,list.length,...ids);},request:async(_,{method,body})=>{
  if(method==='GET')return structuredClone(server);
  assert.equal(body.erasedAt??null,server.erasedAt);assert.equal(body.version,server.version);
  server={ids:body.ids,version:server.version+1,erasedAt:server.erasedAt};return {ok:true,...server};
 }});
 recordSavedLocalChange(storageA,'a',{added:['alpha'],now:'2026-12-18T00:00:00.000Z'});
 recordSavedLocalChange(storageB,'b',{added:['alpha'],now:'2026-12-18T00:00:00.000Z'});
 await syncSavedScholarships(ioFor(storageA,'a',listA));
 await syncSavedScholarships(ioFor(storageB,'b',listB));
 eraseAt('2026-12-18T00:05:00.000Z');
 // Device A observes the erase and acknowledges it, then saves gamma.
 await syncSavedScholarships(ioFor(storageA,'a',listA));
 assert.deepEqual(listA,[]);
 recordSavedLocalChange(storageA,'a',{added:['gamma'],now:'2026-12-18T00:06:00.000Z'});listA.push('gamma');
 let result=await syncSavedScholarships(ioFor(storageA,'a',listA));
 assert.equal(result.status,'synced');assert.deepEqual(server.ids,['gamma']);
 // Stale device B still has alpha, and saves beta after the erasure.
 recordSavedLocalChange(storageB,'b',{added:['beta'],now:'2026-12-18T00:06:30.000Z'});listB.push('beta');
 result=await syncSavedScholarships(ioFor(storageB,'b',listB));
 assert.equal(result.status,'synced');
 assert.ok(!listB.includes('alpha'));assert.ok(!server.ids.includes('alpha'));
 assert.deepEqual(new Set(server.ids),new Set(['gamma','beta']));
 result=await syncSavedScholarships(ioFor(storageA,'a',listA));
 assert.deepEqual(new Set(listA),new Set(['gamma','beta']));assert.ok(!listA.includes('alpha'));
});
test('M27-02 concurrent save during post-erasure PUT survives and is committed next sync',async()=>{
 const storage=memoryStorage();const list=['alpha'];
 recordSavedLocalChange(storage,'a',{added:['alpha'],now:'2026-12-18T00:00:00.000Z'});
 recordSavedLocalChange(storage,'a',{added:['beta'],now:'2026-12-18T00:06:00.000Z'});list.push('beta');
 let server={ids:[],version:0,erasedAt:'2026-12-18T00:05:00.000Z'};
 let puts=0,releasePut,putStarted;const putGate=new Promise(r=>releasePut=r),entered=new Promise(r=>putStarted=r);
 const io={storage,accountId:'a',readLocal:()=>[...list],writeLocal:ids=>{list.splice(0,list.length,...ids);},request:async(_,{method,body})=>{
  if(method==='GET')return structuredClone(server);
  puts++;
  if(puts===1){putStarted();await putGate;}
  assert.equal(body.erasedAt,server.erasedAt);assert.equal(body.version,server.version);
  server={ids:body.ids,version:server.version+1,erasedAt:server.erasedAt};
  return {ok:true,...server};
 }};
 const first=syncSavedScholarships(io);
 await entered;
 assert.deepEqual(list,['beta']);
 recordSavedLocalChange(storage,'a',{added:['gamma'],now:'2026-12-18T00:07:00.000Z'});list.push('gamma');
 releasePut();
 const result=await first;
 assert.equal(result.status,'partial');
 assert.deepEqual(new Set(list),new Set(['beta','gamma']));
 assert.equal(loadSavedSyncMeta(storage,'a').dirty,true);
 await syncSavedScholarships(io);
 assert.equal(puts,2);
 assert.deepEqual(new Set(server.ids),new Set(['beta','gamma']));assert.ok(!server.ids.includes('alpha'));
 assert.equal(loadSavedSyncMeta(storage,'a').dirty,false);
});
test('M27-02 a newer erasure during PUT conflict drops records that now predate it',async()=>{
 const storage=memoryStorage();const list=['beta'];
 recordSavedLocalChange(storage,'a',{added:['beta'],now:'2026-12-18T00:05:30.000Z'});
 let first=true,puts=0;
 const result=await syncSavedScholarships({storage,accountId:'a',readLocal:()=>[...list],writeLocal:ids=>{list.splice(0,list.length,...ids);},request:async(_,{method,body})=>{
  if(method==='GET')return first?{ids:[],version:0,erasedAt:'2026-12-18T00:05:00.000Z'}:{ids:[],version:0,erasedAt:'2026-12-18T00:06:00.000Z'};
  puts++;first=false;assert.equal(body.erasedAt,'2026-12-18T00:05:00.000Z');throw Object.assign(Error('conflict'),{code:'conflictError'});
 }});
 assert.equal(result.status,'synced');assert.equal(puts,1);assert.deepEqual(list,[]);
 assert.equal(loadSavedSyncMeta(storage,'a').erasedAt,'2026-12-18T00:06:00.000Z');
});
