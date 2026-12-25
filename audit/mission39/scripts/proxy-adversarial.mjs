// Mission 39 independent adversarial probe for Mission 37. Usage: node proxy-adversarial.mjs <repo root>
import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';import net from 'node:net';
const root=resolve(process.argv[2]);const imp=p=>import(pathToFileURL(resolve(root,p)).href);
const {createRequestLimits,clientAddress,normalizeClientAddress}=await imp('engine/request-limits.js');
const {createInferenceServer}=await imp('engine/http.js');
const {createProxyDiagnostic}=await imp('engine/proxy-diagnostic.js');
let bad=0;const check=(id,ok,d='')=>{if(!ok)bad++;console.log(`${ok?'PASS':'FAIL'} ${id} ${d}`);};const note=(id,d)=>console.log(`NOTE ${id} ${d}`);
const SECRET='x'.repeat(40);
const P=createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_CIDRS:'127.0.0.1/32,10.0.0.0/8,2001:db8:1::/48'}).clientAddress;
const I=createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'ingress',BURSYAR_INGRESS_SECRET:SECRET}).clientAddress;
const rq=(x,peer='127.0.0.1',h={})=>({socket:{remoteAddress:peer},headers:{...(x===undefined?{}:{'x-forwarded-for':x}),...h}});
// 1 randomized spoof property: any forged left part must never change the result
let seed=39;const r=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff;
const junk=()=>[...Array(1+Math.floor(r()*6))].map(()=>['127.0.0.1','10.1.1.1','::1','999.1.1.1','','unknown','6.6.6.6','"1.2.3.4"','[::1]:80','2001:db8:1::5','%','0x7f.1'][Math.floor(r()*12)]).join(',');
let changed=0;for(let i=0;i<20000;i++)if(clientAddress(rq(`${junk()}, 203.0.113.9, 10.0.0.${i%250}`),P)!=='203.0.113.9')changed++;
check('proxied-spoof-20000-random-prefixes',changed===0,`changed=${changed}`);
check('proxied-untrusted-peer',clientAddress(rq('203.0.113.9','198.51.100.1'),P)===null);
check('proxied-mapped-peer',clientAddress(rq('203.0.113.9','::ffff:127.0.0.1'),P)==='203.0.113.9');
check('proxied-all-trusted-null',clientAddress(rq('10.0.0.1, 10.0.0.2'),P)===null);
check('proxied-malformed-right-null',clientAddress(rq('203.0.113.9, garbage'),P)===null);
for(const h of ['x-real-ip','forwarded','cf-connecting-ip','true-client-ip','x-vercel-forwarded-for','x-client-ip','x-bursyar-client-ip'])check('ignored-header-'+h,clientAddress(rq('203.0.113.9','127.0.0.1',{[h]:'6.6.6.6'}),P)==='203.0.113.9');
check('ingress-no-secret',clientAddress(rq('6.6.6.6','127.0.0.1',{'x-bursyar-client-ip':'6.6.6.6'}),I)===null);
check('ingress-wrong-secret',clientAddress(rq('6.6.6.6','127.0.0.1',{'x-bursyar-ingress-secret':'y'.repeat(40)}),I)===null);
check('ingress-good',clientAddress(rq('6.6.6.6','127.0.0.1',{'x-bursyar-ingress-secret':SECRET,'x-bursyar-client-ip':'203.0.113.9'}),I)==='203.0.113.9');
note('ingress-left-entry',`secret present, no explicit header, XFF "6.6.6.6, 203.0.113.9" => ${clientAddress(rq('6.6.6.6, 203.0.113.9','127.0.0.1',{'x-bursyar-ingress-secret':SECRET}),I)} (spoofable if the ingress appends instead of overwriting)`);
// IPv6 rotation
const v6=new Set();for(let i=0;i<500;i++)v6.add(clientAddress(rq(`2001:db8:ffff:1::${i.toString(16)}`),P));
note('ipv6-one-/64-distinct-buckets',`${v6.size} of 500`);
for(const a of ['1','010.0.0.1','0x7f000001','1.2.3.4:443','::ffff:7f00:1','64:ff9b::7f00:1','2002:7f00:1::'])note('normalize',`${a} => ${normalizeClientAddress(a)}`);
// server tests
const projectId='demo-bursyar',origin='http://localhost:5173';
const verify=async t=>{if(t.startsWith('bad'))throw Error('x');return {uid:t,aud:projectId,iss:`https://securetoken.google.com/${projectId}`,email:t+'@example.test',email_verified:true,bursyarDemo:true,firebase:{sign_in_provider:'password'}};};
async function srv(env,run,o={}){let clock=0;const logs=[];const s=createInferenceServer({verify,projectId,origin,quota:{reserve(){throw Error();}},infer:async()=>{throw Error();},limits:createRequestLimits(env),limitClock:()=>clock,diagnose:x=>logs.push(x),documents:{savedScholarships:async()=>({ids:[]}),profile:async()=>({}),list:async()=>[],isTransferred:async()=>false},...o});
 await new Promise(q=>s.listen(0,'127.0.0.1',q));const base=`http://127.0.0.1:${s.address().port}`;
 const call=async(t,p='/api/documents',h={})=>(await fetch(base+p,{headers:{...(t?{authorization:'Bearer '+t}:{}),...h}})).status;
 try{await run({call,base,port:s.address().port,logs,tick:ms=>clock+=ms});}finally{s.close();s.closeAllConnections();}}
await srv({BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_CIDRS:'127.0.0.1/32',BURSYAR_LIMIT_ADDRESS_FAILURES_PER_MINUTE:'10'},async({call,port,logs})=>{
 const out=[];for(let i=0;i<14;i++)out.push(await call('bad'+i,'/api/documents',{'x-forwarded-for':`9.9.9.${i}, 203.0.113.50`}));
 check('e2e-rotating-spoof-still-limited',out.slice(0,10).every(s=>s===401)&&out.slice(10).every(s=>s===429),out.join(','));
 check('e2e-other-client-unaffected',await call('bad','/api/documents',{'x-forwarded-for':'203.0.113.51'})===401);
 check('e2e-good-user-from-other-address',await call('alice','/api/documents',{'x-forwarded-for':'203.0.113.52'})===200);
 note('shared-address-lockout',`valid student behind the limited address => ${await call('bob','/api/documents',{'x-forwarded-for':'203.0.113.50'})}`);
 // duplicate raw header lines
 const raw=await new Promise(q=>{const c=net.connect(port,'127.0.0.1',()=>c.write('GET /api/documents HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer badz\r\nX-Forwarded-For: 203.0.113.50\r\nX-Forwarded-For: 203.0.113.77\r\nConnection: close\r\n\r\n'));let b='';c.on('data',d=>b+=d).on('end',()=>q(b.split('\r\n')[0]));});
 check('e2e-duplicate-xff-lines-use-last',/401/.test(raw),raw);
 check('logs-no-address',!/203\.0\.113/.test(JSON.stringify(logs)));
});
await srv({},async({call})=>{const out={};for(let i=0;i<700;i++){const s=await call('bad'+i,'/api/documents',{'x-forwarded-for':`9.9.${i>>8}.${i&255}`});out[s]=(out[s]??0)+1;}note('mode-off-700-bad-token-requests-one-caller',JSON.stringify(out));
 const a={};for(let i=0;i<700;i++){const s=await call(null);a[s]=(a[s]??0)+1;}note('mode-off-700-no-token-requests',JSON.stringify(a));note('signed-in-student-after-flood',await call('alice'));});
await srv({BURSYAR_CLIENT_ADDRESS_MODE:'ingress',BURSYAR_INGRESS_SECRET:SECRET,BURSYAR_LIMIT_ADDRESS_FAILURES_PER_MINUTE:'10'},async({call})=>{const out={};for(let i=0;i<100;i++){const s=await call('bad'+i);out[s]=(out[s]??0)+1;}note('ingress-direct-origin-without-secret-100-bad-tokens',JSON.stringify(out)+' (not refused: origin isolation is NOT enforced by the app)');note('ingress-direct-origin-valid-student',await call('alice'));});
const tok='t'.repeat(40);
check('diagnostic-null-outside-review',createProxyDiagnostic({BURSYAR_PROXY_DIAGNOSTIC_TOKEN:tok},{isolatedReview:false})===null);
await srv({},async({call,base})=>{check('diagnostic-404-no-token',await call(null,'/api/proxy-diagnostic')===404);check('diagnostic-404-wrong',await call(null,'/api/proxy-diagnostic',{'x-bursyar-diagnostic-token':'z'.repeat(40)})===404);
 const body=await(await fetch(base+'/api/proxy-diagnostic',{headers:{'x-bursyar-diagnostic-token':tok,'x-forwarded-for':'203.0.113.9, 10.0.0.1'}})).text();check('diagnostic-no-raw-ip',!/203\.0|10\.0\.0|127\.0/.test(body),body.slice(0,120));},{proxyDiagnostic:createProxyDiagnostic({BURSYAR_PROXY_DIAGNOSTIC_TOKEN:tok},{isolatedReview:true})});
console.log('failures',bad);process.exit(bad?1:0);
