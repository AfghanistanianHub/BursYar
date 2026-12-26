// Mission 37 trusted-proxy and rate-limit hardening tests (M35-DEF-01).
// All addresses are synthetic documentation ranges (RFC 5737 and RFC 1918).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {
 createInferenceServer
} from '../engine/http.js';
import {
 createRequestLimits,clientAddress,clientBucketKey,normalizeClientAddress,ingressAuthorized,CLIENT_ADDRESS_MODES,
 INGRESS_CLIENT_HEADER,INGRESS_SECRET_HEADER
} from '../engine/request-limits.js';
import {
 createProxyDiagnostic,diagnosticAuthorized,describeRequestTopology,PROXY_DIAGNOSTIC_PATH
} from '../engine/proxy-diagnostic.js';

const projectId='demo-bursyar',origin='http://localhost:5173';
const SECRET='synthetic-ingress-secret-0123456789abcdef';
const DIAGNOSTIC_TOKEN='synthetic-diagnostic-token-0123456789abcdef';
const CLIENT='198.51.100.10',OTHER_CLIENT='198.51.100.11';
const verify=async token=>{
 if(token.startsWith('bad'))throw Error('invalid');
 return {uid:token,aud:projectId,iss:`https://securetoken.google.com/${projectId}`,email:`${token}@example.test`,email_verified:true,bursyarDemo:true,firebase:{sign_in_provider:'password'}};
};
const policyFor=env=>createRequestLimits(env).clientAddress;
const req=(xff,headers={},peer='127.0.0.1')=>({socket:{remoteAddress:peer},headers:{...(xff===undefined?{}:{'x-forwarded-for':xff}),...headers}});
const repeat=async(count,make)=>{const out=[];for(let i=0;i<count;i++)out.push((await make(i)).status);return out;};

async function withServer(env,run,options={}){
 let clock=0;const logs=[];
 const server=createInferenceServer({
  verify,projectId,origin,quota:{reserve(){throw Error('no inference');}},infer:async()=>{throw Error('no model');},
  limits:createRequestLimits(env),limitClock:()=>clock,diagnose:record=>logs.push(record),
  documents:{savedScholarships:async()=>({ids:[]}),profile:async()=>({}),list:async()=>[],isTransferred:async()=>false},
  ...options
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const call=(token,path,{method='GET',body,headers={}}={})=>fetch(`http://127.0.0.1:${server.address().port}${path}`,{method,headers:{...(token?{authorization:`Bearer ${token}`}:{}),'content-type':'application/json',...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
 try{await run({call,logs,server});}
 finally{await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});}
}

async function freePort(){
 const reserve=createServer();await new Promise(resolve=>reserve.listen(0,'127.0.0.1',resolve));
 const port=reserve.address().port;await new Promise(resolve=>reserve.close(resolve));return port;
}
async function startEngine(env){
 const port=await freePort();
 const child=spawn(process.execPath,['engine/server.js'],{cwd:new URL('..',import.meta.url),env:{PATH:process.env.PATH,PORT:String(port),BURSYAR_ORIGIN:'https://bursyar.vercel.app',FIREBASE_PROJECT_ID:'demo-bursyar',FIREBASE_WEB_API_KEY:'',...env},stdio:['ignore','pipe','pipe']});
 let output='';
 child.stdout.on('data',chunk=>{output+=chunk.toString('utf8');});
 child.stderr.on('data',chunk=>{output+=chunk.toString('utf8');});
 const url=`http://127.0.0.1:${port}`;
 const stop=async()=>{
  if(child.exitCode!==null)return;
  child.kill('SIGTERM');
  await Promise.race([new Promise(resolve=>child.once('exit',resolve)),delay(3000)]);
  if(child.exitCode===null)child.kill('SIGKILL');
 };
 try{
  let ready=false;
  for(let i=0;i<200;i++){
   if(child.exitCode!==null)throw Error(`server exited early: ${output}`);
   try{const response=await fetch(`${url}/health`);if(response.status===200){ready=true;break;}}catch{}
   await delay(50);
  }
  if(!ready)throw Error(`server did not start: ${output}`);
  return {child,url,log:()=>output,stop};
 }catch(error){child.kill('SIGKILL');throw error;}
}

test('client-address configuration is off by default and every invalid form fails closed',()=>{
 assert.deepEqual(CLIENT_ADDRESS_MODES,['off','socket','proxied','ingress']);
 const defaults=createRequestLimits({});
 assert.equal(defaults.clientAddress.mode,'off');
 assert.deepEqual(defaults.invalid,[]);
 assert.equal(createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'socket'}).clientAddress.mode,'socket');
 const proxied=createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_CIDRS:'127.0.0.1/32, 104.16.0.0/13, 2001:db8:1::/48'});
 assert.equal(proxied.clientAddress.mode,'proxied');
 assert.equal(proxied.clientAddress.proxies.length,3);
 assert.deepEqual(proxied.invalid,[]);
 const deduped=createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_CIDRS:'127.0.0.1/32, 127.0.0.1/32'});
 assert.equal(deduped.clientAddress.proxies.length,1);
 assert.equal(createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_CIDRS:'198.51.100.7'}).clientAddress.mode,'proxied','a bare IP is a single-host proxy');
 const ingress=createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'ingress',BURSYAR_INGRESS_SECRET:SECRET});
 assert.equal(ingress.clientAddress.mode,'ingress');
 assert.deepEqual(ingress.invalid,[]);
 assert.equal(Object.keys(ingress.clientAddress).sort().join(','),'mode,secretDigest','the shared secret is not kept in clear text');
 assert.ok(Buffer.isBuffer(ingress.clientAddress.secretDigest));
 assert.equal(createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'off'}).clientAddress.mode,'off');

 for(const raw of ['','on','PROXIED','true','1','proxied ',' socket','unknown',123]){
  const limits=createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:raw});
  assert.equal(limits.clientAddress.mode,'off',JSON.stringify(raw));
  assert.ok(limits.invalid.includes('BURSYAR_CLIENT_ADDRESS_MODE'),JSON.stringify(raw));
 }

 const legacy=createRequestLimits({BURSYAR_TRUSTED_PROXY_HOPS:'2'});
 assert.equal(legacy.clientAddress.mode,'off');
 assert.deepEqual(legacy.invalid,['BURSYAR_TRUSTED_PROXY_HOPS']);
 assert.equal(legacy.trustedProxyHops,undefined,'the hop field no longer exists');
 const legacyZero=createRequestLimits({BURSYAR_TRUSTED_PROXY_HOPS:'0'});
 assert.equal(legacyZero.clientAddress.mode,'off');
 assert.deepEqual(legacyZero.invalid,[]);
 for(const empty of ['', '   ']){
  const legacyEmpty=createRequestLimits({BURSYAR_TRUSTED_PROXY_HOPS:empty});
  assert.equal(legacyEmpty.clientAddress.mode,'off');
  assert.deepEqual(legacyEmpty.invalid,[],`an empty retired hop setting behaves like unset: ${JSON.stringify(empty)}`);
 }

 const tooMany=Array.from({length:65},(_,i)=>`10.0.${i}.0/24`).join(',');
 for(const raw of [undefined,'',' , ','not-an-ip','127.0.0.1/33','2001:db8::/129','0.0.0.0/0','::/0','10.0.0.0/7','2001:db8::/15','::ffff:10.0.0.0/104','127.0.0.1/32, bad','127.0.0.1/32,',tooMany]){
  const env={BURSYAR_CLIENT_ADDRESS_MODE:'proxied',...(raw===undefined?{}:{BURSYAR_TRUSTED_PROXY_CIDRS:raw})};
  const limits=createRequestLimits(env);
  assert.equal(limits.clientAddress.mode,'off',`proxied ${JSON.stringify(raw)}`);
  assert.ok(limits.invalid.includes('BURSYAR_TRUSTED_PROXY_CIDRS'),`proxied ${JSON.stringify(raw)}`);
 }

 for(const raw of [undefined,'short','a'.repeat(31),'a'.repeat(513),'has space inside 0123456789abcdef0123456789','tab\tinside-0123456789abcdef0123456789','$BURSYAR_INGRESS_SECRET',123]){
  const env={BURSYAR_CLIENT_ADDRESS_MODE:'ingress',...(raw===undefined?{}:{BURSYAR_INGRESS_SECRET:raw})};
  const limits=createRequestLimits(env);
  assert.equal(limits.clientAddress.mode,'off',`ingress ${JSON.stringify(raw)}`);
  assert.ok(limits.invalid.includes('BURSYAR_INGRESS_SECRET'),`ingress ${JSON.stringify(raw)}`);
 }

 for(const render of [{RENDER:'true'},{RENDER_EXTERNAL_URL:'https://bursyar-api.onrender.com'},{RENDER_SERVICE_ID:'srv-synthetic'}]){
  const limits=createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'socket',...render});
  assert.equal(limits.clientAddress.mode,'off','socket mode is refused on Render');
  assert.ok(limits.invalid.includes('BURSYAR_CLIENT_ADDRESS_MODE'));
 }
 assert.equal(createRequestLimits({BURSYAR_TRUSTED_PROXY_CIDRS:'127.0.0.1/32'}).clientAddress.mode,'off','CIDRs alone do not enable trust');
 assert.equal(createRequestLimits({BURSYAR_INGRESS_SECRET:SECRET}).clientAddress.mode,'off','a secret alone does not enable trust');
});

test('socket mode uses only the TCP peer and ignores every forwarding header',()=>{
 const policy=policyFor({BURSYAR_CLIENT_ADDRESS_MODE:'socket'});
 assert.equal(clientAddress(req(undefined,{},'198.51.100.7'),policy),'198.51.100.7');
 assert.equal(clientAddress(req('203.0.113.9, 198.51.100.8',{},'198.51.100.7'),policy),'198.51.100.7','forwarding headers cannot change the socket client');
 assert.equal(clientAddress(req(undefined,{[INGRESS_CLIENT_HEADER]:'203.0.113.9'},'198.51.100.7'),policy),'198.51.100.7');
 assert.equal(clientAddress(req(undefined,{},'::ffff:198.51.100.7'),policy),'198.51.100.7','IPv4-mapped IPv6 aliases normalize to IPv4');
 assert.equal(clientAddress(req(undefined,{},'2001:0DB8:0:0:0:0:0:7'),policy),'2001:db8::7','IPv6 is canonical');
 assert.equal(clientAddress(req(undefined,{},'2001:db8::7'),policy),'2001:db8::7');
 assert.equal(clientAddress(req(undefined,{},'0.0.0.0'),policy),null);
 assert.equal(clientAddress(req(undefined,{},'::'),policy),null);
 assert.equal(clientAddress(req(undefined,{},'fe80::1%eth0'),policy),null);
 assert.equal(clientAddress(req(undefined,{},'not-an-ip'),policy),null);
 assert.equal(clientAddress({headers:{}},policy),null,'a missing socket is not trusted');
});

test('proxied mode walks X-Forwarded-For from the right behind trusted peers only',()=>{
 const policy=policyFor({BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_CIDRS:'127.0.0.1/32, 10.0.0.0/8, 104.23.0.0/16, 192.0.2.0/24, 2001:db8:1::/48'});
 assert.equal(clientAddress(req('203.0.113.99, 198.51.100.10, 104.23.160.178, 10.25.100.135'),policy),'198.51.100.10','direct Render shape with a forged left entry');
 assert.equal(clientAddress(req('198.51.100.10, 192.0.2.44, 104.23.160.178, 10.25.100.135'),policy),'198.51.100.10','rewritten shape with an extra trusted egress hop');
 assert.equal(clientAddress(req('198.51.100.10'),policy),'198.51.100.10','single-entry chain');
 assert.equal(clientAddress(req('203.0.113.1, 203.0.113.2, 198.51.100.10, 10.25.100.135'),policy),'198.51.100.10','mixed chain lengths');
 assert.equal(clientAddress(req('2001:0DB8:0:0:0:0:0:10, 2001:db8:1::25, 2001:db8:1::99'),policy),'2001:db8::10');
 assert.equal(clientAddress(req('2001:db8::10, 2001:db8:1::25'),policy),'2001:db8::10');
 assert.equal(clientAddress(req('::ffff:198.51.100.10, 104.23.160.178'),policy),'198.51.100.10','IPv4-mapped entry matches its IPv4 client');

 assert.equal(clientAddress(req('198.51.100.10, 10.25.100.135',{},'198.51.100.10'),policy),null,'an untrusted peer never trusts XFF and never falls back to the peer');
 assert.equal(clientAddress(req('198.51.100.10, 10.25.100.135',{},'::ffff:198.51.100.10'),policy),null);
 assert.equal(clientAddress(req(undefined,{},'127.0.0.1'),policy),null,'missing header');
 assert.equal(clientAddress(req('',{},'127.0.0.1'),policy),null,'empty header');
 assert.equal(clientAddress(req('198.51.100.10,',{},'127.0.0.1'),policy),null,'trailing empty entry');
 assert.equal(clientAddress(req(',198.51.100.10',{},'127.0.0.1'),policy),'198.51.100.10','a malformed entry left of the client is ignored');
 assert.equal(clientAddress(req('not an address',{},'127.0.0.1'),policy),null);
 assert.equal(clientAddress(req('198.51.100.10, bad-entry, 10.25.100.135',{},'127.0.0.1'),policy),null,'a malformed suffix is not skipped');
 assert.equal(clientAddress(req('10.9.9.9, 10.25.100.135',{},'127.0.0.1'),policy),null,'an all-trusted chain has no client');
 assert.equal(clientAddress(req('198.51.100.10:443, 10.25.100.135',{},'127.0.0.1'),policy),null);
 assert.equal(clientAddress(req('[2001:db8::10], 10.25.100.135',{},'127.0.0.1'),policy),null);
 assert.equal(clientAddress(req('198.51.100.10, 10.25.100.135',{},'127.0.0.1'),policy),'198.51.100.10');

 assert.equal(clientAddress(req('not-an-address, 198.51.100.10, 10.25.100.135',{},'127.0.0.1'),policy),'198.51.100.10','forged or malformed entries left of the client are never read');
 const huge=Array.from({length:2000},(_,i)=>`203.0.113.${i%255}`).join(', ');
 assert.equal(clientAddress(req(`${huge}, 198.51.100.10, 10.25.100.135`,{},'127.0.0.1'),policy),'198.51.100.10','a large forged prefix stays bounded and ignored');
 const manyTrusted=Array.from({length:20},()=> '10.1.2.3').join(', ');
 assert.equal(clientAddress(req(`198.51.100.10, ${manyTrusted}`,{},'127.0.0.1'),policy),null,'too many consecutive trusted entries fail closed');
 assert.equal(clientAddress({socket:{remoteAddress:'127.0.0.1'},headers:{'x-forwarded-for':['198.51.100.10','10.0.0.1']}},policy),null);
 assert.equal(clientAddress(null,policy),null);
 assert.equal(clientAddress(req('198.51.100.10, 10.25.100.135'),null),null);
 assert.equal(clientAddress(req('198.51.100.10, 10.25.100.135'),3),null,'a numeric hop count is not a policy');
});

test('ingress mode trusts an address only with the shared secret and rejects spoofed headers without it',()=>{
 const policy=policyFor({BURSYAR_CLIENT_ADDRESS_MODE:'ingress',BURSYAR_INGRESS_SECRET:SECRET});
 const headers=(extra={})=>({[INGRESS_SECRET_HEADER]:SECRET,...extra});
 assert.equal(clientAddress(req(undefined,headers({[INGRESS_CLIENT_HEADER]:'198.51.100.7'})),policy),'198.51.100.7');
 assert.equal(clientAddress(req('198.51.100.10, 192.0.2.44, 104.23.160.178, 10.25.100.135',headers()),policy),null,'X-Forwarded-For alone is never a fallback (D-17)');
 assert.equal(clientAddress(req(' 2001:0DB8:0:0:0:0:0:10 , 10.25.100.135',headers()),policy),null);
 assert.equal(clientAddress(req(undefined,headers({[INGRESS_CLIENT_HEADER]:'::ffff:198.51.100.7'})),policy),'198.51.100.7');
 assert.equal(clientAddress(req(undefined,headers({[INGRESS_CLIENT_HEADER]:'2001:0DB8:0:0:0:0:0:10'})),policy),'2001:db8::10');
 assert.equal(ingressAuthorized(req(undefined,headers()),policy),true);
 assert.equal(ingressAuthorized(req(undefined,{[INGRESS_SECRET_HEADER]:'wrong-secret-0123456789abcdef0123456789'}),policy),false);
 assert.equal(clientAddress(req('198.51.100.10, 10.25.100.135',headers({[INGRESS_CLIENT_HEADER]:'198.51.100.7'})),policy),'198.51.100.7','an explicit client header wins when valid');
 assert.equal(clientAddress(req('198.51.100.10, 10.25.100.135',headers({[INGRESS_CLIENT_HEADER]:'198.51.100.7, 10.0.0.1'})),policy),null,'an invalid explicit header is not silently replaced by another source');
 assert.equal(clientAddress(req('198.51.100.10',headers({[INGRESS_CLIENT_HEADER]:'not-an-ip'})),policy),null);

 assert.equal(clientAddress(req('198.51.100.10',{}),policy),null);
 assert.equal(clientAddress(req('198.51.100.10',{[INGRESS_SECRET_HEADER]:'wrong-secret-0123456789abcdef0123456789'}),policy),null);
 assert.equal(clientAddress(req('198.51.100.10',{[INGRESS_SECRET_HEADER]:`${SECRET}x`}),policy),null);
 assert.equal(clientAddress(req(undefined,{[INGRESS_SECRET_HEADER]:SECRET,[INGRESS_CLIENT_HEADER]:'198.51.100.7'},'198.51.100.7'),policy),'198.51.100.7','the secret is the trust anchor, not the socket peer');
 assert.equal(clientAddress(req(undefined,headers()),policy),null,'missing XFF and explicit header');
 assert.equal(clientAddress(req('',headers()),policy),null);
 assert.equal(clientAddress(req(', 198.51.100.10',headers()),policy),null);
 assert.equal(clientAddress(req('unknown, 198.51.100.10',headers()),policy),null);
 assert.equal(clientAddress({socket:{remoteAddress:'127.0.0.1'},headers:{...headers(),[INGRESS_CLIENT_HEADER]:['198.51.100.7']}},policy),null);
 assert.equal(clientAddress(req('198.51.100.10',{[INGRESS_SECRET_HEADER]:'x'.repeat(600)}),policy),null);
 assert.equal(clientAddress(req('198.51.100.10',headers()),{mode:'ingress',secretDigest:'not-a-digest'}),null);
});

test('addresses normalize to one canonical bucket key per real address',()=>{
 assert.equal(normalizeClientAddress('2001:0DB8:0000:0000:0000:0000:0000:0001'),'2001:db8::1');
 assert.equal(normalizeClientAddress(' 2001:db8::1 '),'2001:db8::1');
 assert.equal(normalizeClientAddress('::FFFF:198.51.100.7'),'198.51.100.7');
 assert.equal(normalizeClientAddress('198.51.100.7'),'198.51.100.7');
 assert.equal(clientBucketKey('198.51.100.7'),'198.51.100.7');
 assert.equal(clientBucketKey('::ffff:198.51.100.7'),'198.51.100.7');
 assert.equal(clientBucketKey('2001:db8:1:2::1'),'2001:0db8:0001:0002::/64');
 assert.equal(clientBucketKey('2001:db8:1:2:ffff:ffff:ffff:ffff'),'2001:0db8:0001:0002::/64');
 assert.equal(clientBucketKey('2001:db8:1:3::1'),'2001:0db8:0001:0003::/64');
 assert.equal(clientBucketKey('not-an-address'),null);
 for(const bad of ['', ' ', 'unknown', '198.51.100.7:80', '[2001:db8::1]', 'fe80::1%eth0', '0.0.0.0', '::', '224.0.0.1', '255.255.255.255', '198.51.100.7, 198.51.100.8', null, 123, 'a'.repeat(65)]) assert.equal(normalizeClientAddress(bad),null,JSON.stringify(bad));
});

test('default off keeps per-account and global limits and fail-closed authorization intact',async()=>{
 await withServer({BURSYAR_LIMIT_ANONYMOUS_PER_MINUTE:'60',BURSYAR_LIMIT_ADDRESS_FAILURES_PER_MINUTE:'10'},async({call})=>{
  const statuses=await repeat(61,()=>call(null,'/api/documents'));
  assert.equal(statuses[0],401);assert.equal(statuses.at(-1),429,'the global signed-out limit still applies');
  assert.equal((await call('alice','/api/documents')).status,200);
  const failures=await repeat(11,i=>call('bad'+i,'/api/documents',{headers:{'x-forwarded-for':'198.51.100.10, 10.0.0.1'}}));
  assert.deepEqual(new Set(failures),new Set([401]),'per-address limits stay off while the source is off');
  assert.equal((await call('bad','/api/profile',{headers:{'x-forwarded-for':'203.0.113.1'}})).status,401,'authorization is still fail-closed');
 });
});

test('proxied mode separates students behind one proxy and applies the address bucket to authenticated and unauthenticated failures',async()=>{
 const env={BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_CIDRS:'127.0.0.1/32, 10.0.0.0/8, 104.23.0.0/16, 192.0.2.0/24',BURSYAR_LIMIT_ADDRESS_FAILURES_PER_MINUTE:'10',BURSYAR_LIMIT_ANONYMOUS_PER_MINUTE:'600'};
 const chain=(client,prefix='')=>`${prefix?`${prefix}, `:''}${client}, 192.0.2.44, 104.23.160.178, 10.25.100.135`;
 await withServer(env,async({call,logs})=>{
  for(let i=0;i<10;i++){
   const response=await call(`bad${i}`,'/api/documents',{headers:{'x-forwarded-for':chain(CLIENT,`203.0.113.${i+1}`)}});
   assert.equal(response.status,401);
  }
  const limited=await call('bad10','/api/documents',{headers:{'x-forwarded-for':chain(CLIENT,'203.0.113.200')}});
  assert.equal(limited.status,429);
  assert.equal((await limited.json()).code,'rate_limited');
  assert.ok(logs.some(record=>record.scope==='address'));
  assert.equal((await call('bob','/api/documents',{headers:{'x-forwarded-for':chain(OTHER_CLIENT)}})).status,200,'a different student behind the same proxies is not collapsed');
  assert.equal((await call('carol','/api/documents',{headers:{'x-forwarded-for':chain(CLIENT)}})).status,200,'a valid student behind the exhausted shared address is still admitted (D-19)');
  assert.equal((await call('alice','/api/documents',{headers:{'x-forwarded-for':chain('198.51.100.12')}})).status,200);
 });
 await withServer({...env,BURSYAR_LIMIT_ANONYMOUS_PER_MINUTE:'60'},async({call,logs})=>{
  const headers={'x-forwarded-for':chain(CLIENT)};
  const statuses=await repeat(11,()=>call(null,'/api/documents',{headers}));
  assert.equal(statuses[9],401);
  assert.equal(statuses[10],429,'an unauthenticated address with too many failures is refused');
  assert.ok(logs.some(record=>record.scope==='address'));
  assert.equal((await call(null,'/api/documents',{headers:{'x-forwarded-for':chain(OTHER_CLIENT)}})).status,401,'another signed-out student behind the same proxy is not collapsed');
 });
 await withServer({BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_CIDRS:'127.0.0.1/32',BURSYAR_LIMIT_USER_PER_MINUTE:'30'},async({call})=>{
  const headers={'x-forwarded-for':`${CLIENT}, 127.0.0.1`};
  const allowed=await repeat(30,()=>call('alice','/api/saved-scholarships',{headers}));
  assert.deepEqual(new Set(allowed),new Set([200]));
  assert.equal((await call('alice','/api/saved-scholarships',{headers})).status,429,'the per-account limit still applies');
  assert.equal((await call('bob','/api/saved-scholarships',{headers:{'x-forwarded-for':`${OTHER_CLIENT}, 127.0.0.1`}})).status,200);
 });
 await withServer({BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_CIDRS:'198.51.100.0/24',BURSYAR_LIMIT_ADDRESS_FAILURES_PER_MINUTE:'10'},async({call,logs})=>{
  const statuses=await repeat(11,i=>call(`bad${i}`,'/api/documents',{headers:{'x-forwarded-for':`203.0.113.${i+1}, 198.51.100.7`}}));
  assert.deepEqual(new Set(statuses),new Set([401]),'an untrusted peer never reads XFF and never falls back to the socket address');
  assert.ok(!logs.some(record=>record.scope==='address'));
 });
});

test('ingress mode refuses direct requests without the secret and requires the explicit client header',async()=>{
 const env={BURSYAR_CLIENT_ADDRESS_MODE:'ingress',BURSYAR_INGRESS_SECRET:SECRET,BURSYAR_LIMIT_ADDRESS_FAILURES_PER_MINUTE:'10',BURSYAR_LIMIT_ANONYMOUS_PER_MINUTE:'600'};
 await withServer(env,async({call,logs})=>{
  // D-14: every direct request without the ingress secret is refused, before
  // authentication, address-bucket work or health disclosure.
  const direct=await call('alice','/api/documents');
  assert.equal(direct.status,403,'a valid student direct request is refused without the secret');
  assert.equal((await direct.json()).code,'ingress_required');
  assert.equal((await call('bad0','/api/documents')).status,403);
  assert.equal((await call(null,'/health')).status,403,'health is also behind the ingress in this mode');
  for(let i=0;i<11;i++){
   const response=await call(`bad${i}`,'/api/documents',{headers:{'x-forwarded-for':'198.51.100.10, 192.0.2.44',[INGRESS_CLIENT_HEADER]:'203.0.113.220',[INGRESS_SECRET_HEADER]:'wrong-secret-0123456789abcdef0123456789'}});
   assert.equal(response.status,403,'a wrong secret cannot create or hit an address bucket');
  }
  assert.ok(!logs.some(record=>record.scope==='address'));
  const secure=client=>({headers:{[INGRESS_SECRET_HEADER]:SECRET,[INGRESS_CLIENT_HEADER]:client}});
  for(let i=0;i<10;i++)assert.equal((await call(`bad${i}`,'/api/documents',secure('198.51.100.10'))).status,401);
  const limited=await call('bad10','/api/documents',secure('198.51.100.10'));
  assert.equal(limited.status,429);
  assert.equal((await call('bob','/api/documents',secure('198.51.100.11'))).status,200);
  assert.equal((await call('carol','/api/documents',secure('198.51.100.10'))).status,200,'a valid student behind the exhausted shared address is still admitted (D-19)');
  // D-17: X-Forwarded-For without the explicit client header resolves no
  // address, so it can neither create nor hit the shared bucket.
  const viaXff=client=>({headers:{[INGRESS_SECRET_HEADER]:SECRET,'x-forwarded-for':`${client}, 192.0.2.44, 104.23.160.178, 10.25.100.135`}});
  for(let i=0;i<11;i++)assert.equal((await call(`badxff${i}`,'/api/documents',viaXff('198.51.100.10'))).status,401,'XFF without the explicit header never reaches the address bucket');
  assert.equal((await call('bad','/api/documents',secure('198.51.100.12'))).status,401,'a new client gets a fresh bucket');
 });
});

test('IPv6 failures share one bucket per /64 and keep separate /64 networks apart',async()=>{
 const env={BURSYAR_CLIENT_ADDRESS_MODE:'ingress',BURSYAR_INGRESS_SECRET:SECRET,BURSYAR_LIMIT_ADDRESS_FAILURES_PER_MINUTE:'10',BURSYAR_LIMIT_ANONYMOUS_PER_MINUTE:'600'};
 const secure=client=>({headers:{[INGRESS_SECRET_HEADER]:SECRET,[INGRESS_CLIENT_HEADER]:client}});
 await withServer(env,async({call,logs})=>{
  for(let i=0;i<10;i++)assert.equal((await call(`bad${i}`,'/api/documents',secure(`2001:db8:1:2::${i+1}`))).status,401);
  assert.equal((await call('bad10','/api/documents',secure('2001:db8:1:2::ffff'))).status,429,'another address in the same /64 is limited (D-18)');
  assert.equal((await call('bad11','/api/documents',secure('2001:db8:1:3::1'))).status,401,'a different /64 has its own bucket');
  assert.equal((await call('carol','/api/documents',secure('2001:db8:1:2::200'))).status,200,'a valid student in the limited /64 is still admitted (D-19)');
  assert.ok(logs.some(record=>record.scope==='address'));
 });
});

test('socket mode limits direct requests by the TCP peer and ignores spoofed headers',async()=>{
 await withServer({BURSYAR_CLIENT_ADDRESS_MODE:'socket',BURSYAR_LIMIT_ADDRESS_FAILURES_PER_MINUTE:'10'},async({call})=>{
  assert.equal((await call('alice','/api/documents')).status,200,'a valid authenticated request does not consume a failure');
  const statuses=await repeat(11,i=>call(`bad${i}`,'/api/documents',{headers:{'x-forwarded-for':`203.0.113.${i+1}, 198.51.100.10`}}));
  assert.equal(statuses[9],401);assert.equal(statuses[10],429,'the loopback peer holds one bucket regardless of forged headers');
  assert.equal((await call('bad','/api/documents',{headers:{'x-forwarded-for':'203.0.113.200'}})).status,429);
 });
});

test('invalid deployment configuration keeps limits on and per-address trust off',async()=>{
 const limits=createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_HOPS:'4'});
 assert.equal(limits.clientAddress.mode,'off');
 assert.deepEqual([...limits.invalid].sort(),['BURSYAR_TRUSTED_PROXY_CIDRS','BURSYAR_TRUSTED_PROXY_HOPS']);
 await withServer({BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_HOPS:'4',BURSYAR_LIMIT_ANONYMOUS_PER_MINUTE:'60',BURSYAR_LIMIT_ADDRESS_FAILURES_PER_MINUTE:'10'},async({call,logs})=>{
  const failures=await repeat(11,i=>call(`bad${i}`,'/api/documents',{headers:{'x-forwarded-for':'198.51.100.10, 10.0.0.1'}}));
  assert.deepEqual(new Set(failures),new Set([401]),'no per-address bucket is created from invalid configuration');
  assert.ok(!logs.some(record=>record.scope==='address'));
  const unauth=await repeat(61,()=>call(null,'/api/documents'));
  assert.equal(unauth.at(-1),429,'the global signed-out limit still applies');
  assert.equal((await call('alice','/api/documents')).status,200);
 });
});

test('proxy diagnostic is review-only, token-gated and redacts every address',()=>{
 assert.equal(createProxyDiagnostic({BURSYAR_PROXY_DIAGNOSTIC_TOKEN:DIAGNOSTIC_TOKEN},{isolatedReview:false}),null);
 assert.equal(createProxyDiagnostic({BURSYAR_PROXY_DIAGNOSTIC_TOKEN:'short'},{isolatedReview:true}),null);
 assert.equal(createProxyDiagnostic({BURSYAR_PROXY_DIAGNOSTIC_TOKEN:'has space inside 0123456789abcdef0123'},{isolatedReview:true}),null);
 assert.equal(createProxyDiagnostic({},{isolatedReview:true}),null);
 const diagnostic=createProxyDiagnostic({BURSYAR_PROXY_DIAGNOSTIC_TOKEN:DIAGNOSTIC_TOKEN},{isolatedReview:true});
 assert.ok(diagnostic);
 assert.deepEqual(Object.keys(diagnostic).sort(),['bucketKey','tokenDigest']);
 assert.equal(diagnosticAuthorized(DIAGNOSTIC_TOKEN,diagnostic),true);
 assert.equal(diagnosticAuthorized('wrong',diagnostic),false);
 assert.equal(diagnosticAuthorized(undefined,diagnostic),false);
 assert.equal(diagnosticAuthorized('x'.repeat(513),diagnostic),false);
 assert.equal(diagnosticAuthorized(DIAGNOSTIC_TOKEN,null),false);

 const off=describeRequestTopology({socket:{remoteAddress:'198.51.100.10'},headers:{'x-forwarded-for':'203.0.113.99, 198.51.100.10, 104.23.160.178, 10.25.100.135',[INGRESS_SECRET_HEADER]:SECRET}},createRequestLimits({}),diagnostic);
 let text=JSON.stringify(off);
 for(const value of ['203.0.113.99','198.51.100.10','104.23.160.178','10.25.100.135',SECRET,DIAGNOSTIC_TOKEN])assert.ok(!text.includes(value),`diagnostic leaked ${value}`);
 assert.equal(off.mode,'off');
 assert.equal(off.client.resolved,false);
 assert.equal(off.peer.family,'ipv4');
 assert.equal(off.forwardedFor.entries.length,4);
 assert.equal(off.forwardedFor.malformed,false);
 assert.ok(off.forwardedFor.entries.every(entry=>entry.valid===true&&typeof entry.bucket==='string'&&entry.bucket.length===12&&entry.bucket===entry.bucket.toLowerCase()));
 assert.equal(Object.hasOwn(off.forwardedFor.entries[0],'ip'),false);

 const proxied=createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_CIDRS:'127.0.0.1/32, 104.23.0.0/16, 10.0.0.0/8'});
 const active=describeRequestTopology({socket:{remoteAddress:'127.0.0.1'},headers:{'x-forwarded-for':'203.0.113.99, 198.51.100.10, 104.23.160.178, 10.25.100.135'}},proxied,diagnostic);
 text=JSON.stringify(active);
 for(const value of ['203.0.113.99','198.51.100.10','104.23.160.178','10.25.100.135','127.0.0.1'])assert.ok(!text.includes(value),`diagnostic leaked ${value}`);
 assert.equal(active.client.resolved,true);
 assert.equal(active.client.bucket,active.forwardedFor.entries[1].bucket,'the resolved client is the real client entry');
 assert.equal(active.forwardedFor.entries[0].trustedProxy,false);
 assert.equal(active.forwardedFor.entries[1].trustedProxy,false);
 assert.equal(active.forwardedFor.entries[2].trustedProxy,true);
 assert.equal(active.forwardedFor.entries[3].trustedProxy,true);
 assert.equal(active.peer.trustedProxy,true);

 const malformed=describeRequestTopology({socket:{remoteAddress:'127.0.0.1'},headers:{'x-forwarded-for':'unknown, 198.51.100.10'}},proxied,diagnostic);
 assert.equal(malformed.forwardedFor.malformed,true);
 assert.equal(malformed.forwardedFor.entries[0].valid,false);
});

test('the proxy diagnostic route is absent unless enabled and returns no addresses',async()=>{
 const diagnostic=createProxyDiagnostic({BURSYAR_PROXY_DIAGNOSTIC_TOKEN:DIAGNOSTIC_TOKEN},{isolatedReview:true});
 await withServer({},async({call})=>{
  const response=await call(null,PROXY_DIAGNOSTIC_PATH,{headers:{'x-bursyar-diagnostic-token':DIAGNOSTIC_TOKEN}});
  assert.equal(response.status,404,'the route does not exist without the review-only option');
 });
 await withServer({},async({call})=>{
  assert.equal((await call(null,PROXY_DIAGNOSTIC_PATH,{headers:{'x-bursyar-diagnostic-token':'wrong'}})).status,404);
  assert.equal((await call(null,PROXY_DIAGNOSTIC_PATH,{method:'POST',headers:{'x-bursyar-diagnostic-token':DIAGNOSTIC_TOKEN}})).status,404);
  const response=await call(null,PROXY_DIAGNOSTIC_PATH,{headers:{'x-bursyar-diagnostic-token':DIAGNOSTIC_TOKEN,'x-forwarded-for':'203.0.113.99, 198.51.100.10, 104.23.160.178, 10.25.100.135'}});
  assert.equal(response.status,200);
  const text=await response.text();
  for(const value of ['203.0.113.99','198.51.100.10','104.23.160.178','10.25.100.135','127.0.0.1',DIAGNOSTIC_TOKEN])assert.ok(!text.includes(value),`diagnostic response leaked ${value}`);
  const body=JSON.parse(text);
  assert.equal(body.mode,'off');
  assert.equal(body.forwardedFor.entries.length,4);
  assert.equal((await call(null,'/api/profile')).status,401,'the diagnostic does not open private routes');
 },{proxyDiagnostic:diagnostic});
});

test('the real server logs the address mode and enables the diagnostic only on the isolated review service',{timeout:30000},async()=>{
 const base={BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_HOPS:'3',BURSYAR_PROXY_DIAGNOSTIC_TOKEN:DIAGNOSTIC_TOKEN};
 const production=await startEngine(base);
 try{
  const diagnostics=await fetch(`${production.url}${PROXY_DIAGNOSTIC_PATH}`,{headers:{'x-bursyar-diagnostic-token':DIAGNOSTIC_TOKEN}});
  assert.equal(diagnostics.status,404,'production never enables the diagnostic, even when its token is set');
  assert.match(production.log(),/Invalid request limits ignored, reviewed defaults kept: BURSYAR_TRUSTED_PROXY_HOPS, BURSYAR_TRUSTED_PROXY_CIDRS/);
  assert.match(production.log(),/Client address mode: off\./);
  assert.doesNotMatch(production.log(),/Proxy diagnostic enabled/);
  assert.doesNotMatch(production.log(),new RegExp(DIAGNOSTIC_TOKEN));
 }finally{await production.stop();}
 const review=await startEngine({...base,RENDER_EXTERNAL_URL:'https://bursyar-release-review.onrender.com',BURSYAR_STORAGE_SCOPE:'review'});
 try{
  assert.match(review.log(),/Proxy diagnostic enabled on the isolated review service\./);
  assert.doesNotMatch(review.log(),new RegExp(DIAGNOSTIC_TOKEN));
  const allowed=await fetch(`${review.url}${PROXY_DIAGNOSTIC_PATH}`,{headers:{'x-bursyar-diagnostic-token':DIAGNOSTIC_TOKEN,'x-forwarded-for':'198.51.100.10, 104.23.160.178, 10.25.100.135'}});
  assert.equal(allowed.status,200);
  const text=await allowed.text();
  for(const value of ['198.51.100.10','104.23.160.178','10.25.100.135','127.0.0.1',DIAGNOSTIC_TOKEN])assert.ok(!text.includes(value),`review diagnostic leaked ${value}`);
  assert.equal(JSON.parse(text).mode,'off');
  assert.equal((await fetch(`${review.url}${PROXY_DIAGNOSTIC_PATH}`,{headers:{'x-bursyar-diagnostic-token':'wrong'}})).status,404);
 }finally{await review.stop();}
});
