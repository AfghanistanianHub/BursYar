import test from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {createRequestLimits,createBuckets,createSlots,clientAddress,createLimitReporter} from '../engine/request-limits.js';
import {createInferenceServer} from '../engine/http.js';
import {documentRequest} from '../src/document-request.js';
import {classifyAnalysisFailure} from '../src/analysis-errors.js';
const projectId='demo-bursyar',origin='http://localhost:5173';
const verify=async token=>{if(token.startsWith('bad'))throw Error('invalid');return {uid:token,aud:projectId,iss:`https://securetoken.google.com/${projectId}`,email:`${token}@example.test`,email_verified:true,bursyarDemo:true,firebase:{sign_in_provider:'password'}};};
async function withServer(env,run,options={}){
 let clock=0;const logs=[];
 const server=createInferenceServer({verify,projectId,origin,quota:{reserve(){throw Error('no inference');}},infer:async()=>{throw Error('no model');},limits:createRequestLimits(env),limitClock:()=>clock,diagnose:record=>logs.push(record),documents:{savedScholarships:async()=>({ids:[]}),profile:async()=>({}),list:async()=>[],isTransferred:async()=>false},...options});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const call=(token,path,{method='GET',body,headers={}}={})=>fetch(`http://127.0.0.1:${server.address().port}${path}`,{method,headers:{...(token?{authorization:`Bearer ${token}`}:{}),'content-type':'application/json',...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
 try{await run({call,logs,server,advance:ms=>{clock+=ms;}});}finally{await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});}
}
const repeat=async(count,make)=>{const out=[];for(let i=0;i<count;i++)out.push((await make(i)).status);return out;};

test('limits accept only whole numbers inside reviewed bounds and never switch off',()=>{
 const defaults=createRequestLimits({});
 assert.deepEqual(defaults.invalid,[]);
 for(const raw of ['0','-1','1e9','Infinity','unlimited','',' ','12.5','999999999']){
  const limits=createRequestLimits({BURSYAR_LIMIT_USER_PER_MINUTE:raw});
  assert.equal(limits.userPerMinute,defaults.userPerMinute,raw);
  assert.deepEqual(limits.invalid,['BURSYAR_LIMIT_USER_PER_MINUTE']);
 }
 assert.equal(createRequestLimits({BURSYAR_LIMIT_USER_PER_MINUTE:'300'}).userPerMinute,300);
});
test('buckets refill, report an honest wait and stay bounded in memory',()=>{
 let now=0;const buckets=createBuckets({perMinute:60,maxKeys:100,now:()=>now});
 for(let i=0;i<60;i++)assert.equal(buckets.take('a').ok,true);
 const refused=buckets.take('a');assert.deepEqual(refused,{ok:false,retryAfter:1});
 now+=1000;assert.equal(buckets.take('a').ok,true);assert.equal(buckets.take('a').ok,false);
 for(let i=0;i<5000;i++)buckets.take(`k${i}`);
 assert.ok(buckets.size<=100,`size ${buckets.size}`);
});
test('waiting slots are bounded, fair, cancellable and time out',async()=>{
 const slots=createSlots({limit:1,queue:2});
 assert.equal(await slots.acquire('greedy'),true);
 const again=slots.acquire('greedy'),other=slots.acquire('other');
 assert.equal(await slots.acquire('third'),false,'a full queue refuses at once');
 const order=[];again.then(()=>order.push('greedy'));other.then(()=>order.push('other'));
 slots.release('greedy');await new Promise(resolve=>setImmediate(resolve));
 slots.release(order[0]);await Promise.all([again,other]);
 slots.release('greedy');assert.equal(slots.active,0);
 await slots.acquire('a');const controller=new AbortController(),waiting=slots.acquire('b',{signal:controller.signal});
 controller.abort();assert.equal(await waiting,false);assert.equal(slots.waiting,0);
 assert.equal(await slots.acquire('c',{waitMs:10}),false);
});
test('the legacy hop count is retired and never selects an X-Forwarded-For entry',()=>{
 const req=value=>({headers:value===undefined?{}:{'x-forwarded-for':value}});
 assert.equal(clientAddress(req('198.51.100.7'),0),null);
 assert.equal(clientAddress(req('6.6.6.6, 198.51.100.7, 10.0.0.1'),2),null,'a numeric hop count is rejected, not interpreted');
 assert.equal(clientAddress(req('198.51.100.7'),2),null);
 assert.equal(clientAddress(req('not an address'),1),null);
 const legacy=createRequestLimits({BURSYAR_TRUSTED_PROXY_HOPS:'2'});
 assert.equal(legacy.clientAddress.mode,'off');
 assert.deepEqual(legacy.invalid,['BURSYAR_TRUSTED_PROXY_HOPS']);
});
test('a flood writes one log line a minute without account or address',()=>{
 let now=0;const lines=[];const report=createLimitReporter(line=>lines.push(line),()=>now);
 for(let i=0;i<1000;i++)report('user');
 now=60000;report('user');
 assert.deepEqual(lines,[{event:'request_limited',scope:'user',suppressedInPreviousWindow:0},{event:'request_limited',scope:'user',suppressedInPreviousWindow:999}]);
});
test('one account reaching its limit gets 429 with a wait while another keeps working',async()=>{
 await withServer({BURSYAR_LIMIT_USER_PER_MINUTE:'30'},async({call,logs,advance})=>{
  assert.deepEqual(new Set(await repeat(30,()=>call('alice','/api/saved-scholarships'))),new Set([200]));
  const refused=await call('alice','/api/saved-scholarships');
  assert.equal(refused.status,429);
  assert.equal(refused.headers.get('retry-after'),'2');
  assert.deepEqual(await refused.json(),{error:'Too many requests; retry later',code:'rate_limited',retryAfterSeconds:2});
  assert.equal((await call('alice','/api/me')).status,429,'the account probe shares the allowance');
  assert.equal((await call('bob','/api/saved-scholarships')).status,200);
  assert.equal((await call(null,'/health')).status,200,'health checks are never limited');
  assert.ok(!JSON.stringify(logs).includes('alice'));
  advance(2000);assert.equal((await call('alice','/api/saved-scholarships')).status,200);
 });
});
test('assessment, storage writes and heavy routes each have their own allowance',async()=>{
 await withServer({BURSYAR_LIMIT_ASSESSMENTS_PER_MINUTE:'6',BURSYAR_LIMIT_WRITES_PER_MINUTE:'10',BURSYAR_LIMIT_HEAVY_PER_MINUTE:'5'},async({call})=>{
  const evaluate=await repeat(7,()=>call('alice','/api/evaluate',{method:'POST',body:{}}));
  assert.equal(evaluate.at(-1),429);assert.ok(!evaluate.slice(0,6).includes(429));
  const writes=await repeat(11,()=>call('alice','/api/saved-scholarships',{method:'PUT',body:{}}));
  assert.equal(writes.at(-1),429);assert.ok(!writes.slice(0,10).includes(429));
  const heavy=await repeat(6,()=>call('alice','/api/documents',{method:'POST',body:{}}));
  assert.equal(heavy.at(-1),429);assert.ok(!heavy.slice(0,5).includes(429));
  assert.equal((await call('alice','/api/saved-scholarships')).status,200,'reading still works');
 });
});
test('unauthenticated requests are bounded, and signed-in students are not affected',async()=>{
 await withServer({BURSYAR_LIMIT_ANONYMOUS_PER_MINUTE:'60'},async({call})=>{
  const statuses=await repeat(61,()=>call(null,'/api/documents'));
  assert.equal(statuses[0],401);assert.equal(statuses.at(-1),429);
  assert.equal((await call('alice','/api/documents')).status,200);
 });
 await withServer({BURSYAR_LIMIT_ADDRESS_FAILURES_PER_MINUTE:'10',BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_CIDRS:'127.0.0.1/32'},async({call})=>{
  const from=address=>({headers:{'x-forwarded-for':address}});
  const statuses=await repeat(11,i=>call('bad'+i,'/api/documents',from(`10.9.9.${i}, 198.51.100.7`)));
  assert.equal(statuses[9],401);assert.equal(statuses[10],429,'a forged first entry does not buy a new allowance');
  assert.equal((await call('bad','/api/documents',from('198.51.100.8'))).status,401);
 });
});
test('oversized and slow bodies are refused before they hold a work slot',async()=>{
 await withServer({BURSYAR_LIMIT_USER_IN_FLIGHT:'4'},async({call,server})=>{
  assert.equal((await call('alice','/api/saved-scholarships',{method:'PUT',body:{x:'a'.repeat(60*1024)}})).status,413);
  // Four uploads that never finish use up only their own account's requests.
  const slow=Array.from({length:4},()=>{const r=request({port:server.address().port,host:'127.0.0.1',method:'POST',path:'/api/documents',headers:{authorization:'Bearer slow','content-type':'application/json','content-length':1000}});r.on('error',()=>{});r.write('{');return r;});
  await new Promise(resolve=>setTimeout(resolve,150));
  const own=await call('slow','/api/documents');assert.equal(own.status,429);assert.equal((await own.json()).code,'busy');
  assert.equal((await call('bob','/api/documents')).status,200);
  for(const r of slow)r.destroy();
  await new Promise(resolve=>setTimeout(resolve,150));
  assert.equal((await call('slow','/api/documents')).status,200,'cancelled requests give their places back');
 });
});
test('expensive work stays bounded when many accounts arrive at once',async()=>{
 let active=0,peak=0;
 const list=async()=>{active++;peak=Math.max(peak,active);await new Promise(resolve=>setTimeout(resolve,20));active--;return [];};
 await withServer({},async({call})=>{
  const statuses=(await Promise.all(Array.from({length:80},(_,i)=>call('u'+i,'/api/documents')))).map(r=>r.status);
  assert.ok(peak<=4,`peak ${peak}`);assert.ok(statuses.filter(s=>s===200).length>=36);assert.ok(statuses.every(s=>s===200||s===429));
 },{documents:{list,isTransferred:async()=>false}});
});
test('the page tells a short-term limit apart from a full account and never retries by itself',async()=>{
 const json=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}});
 const code=async body=>{let calls=0;try{await documentRequest('/api/documents',{token:'t',method:'POST',body:{},fetchImpl:async()=>{calls++;return json(429,body);}});}catch(error){return [error.code,calls];}};
 assert.deepEqual(await code({code:'rate_limited'}),['rateLimitError',1]);
 assert.deepEqual(await code({code:'busy'}),['rateLimitError',1]);
 assert.deepEqual(await code({error:'full'}),['limitError',1]);
 assert.equal((await classifyAnalysisFailure(json(429,{code:'busy'}))).kind,'rateLimited');
 assert.equal((await classifyAnalysisFailure(json(429,{error:'Quota exhausted'}))).kind,'legacy');
});

test('all request bodies share one memory budget, and it is given back',async()=>{
 await withServer({BURSYAR_LIMIT_BODY_BYTES:String(1024*1024)},async({call,server,logs})=>{
  const stalled=[];
  for(let i=0;i<10;i++){
   const req=request({host:'127.0.0.1',port:server.address().port,path:'/api/documents',method:'POST',headers:{authorization:`Bearer up${i}`,'content-type':'application/json','content-length':150*1024}});
   req.on('error',()=>{});req.write('x'.repeat(102*1024));stalled.push(req);
  }
  await new Promise(resolve=>setTimeout(resolve,200));
  const refused=await call('late','/api/documents',{method:'POST',body:{text:'x'.repeat(60*1024)}});
  assert.equal(refused.status,429);assert.equal((await refused.json()).code,'busy');assert.equal(refused.headers.get('retry-after'),'2');
  assert.equal((await call('reader','/api/profile')).status,200,'reading is not affected');
  assert.ok(logs.some(record=>record.scope==='memory'));
  for(const req of stalled)req.destroy();
  await new Promise(resolve=>setTimeout(resolve,200));
  assert.notEqual((await call('late','/api/documents',{method:'POST',body:{text:'x'.repeat(60*1024)}})).status,429,'the budget was released');
 });
});
