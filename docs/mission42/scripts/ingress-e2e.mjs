// Mission 42: end-to-end ingress, health, header and /64 probe. Usage: node ingress-e2e.mjs <candidate root>
import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';import net from 'node:net';
const root=resolve(process.argv[2]);const imp=p=>import(pathToFileURL(resolve(root,p)).href);
const {createRequestLimits}=await imp('engine/request-limits.js');const {createInferenceServer}=await imp('engine/http.js');
let bad=0;const check=(id,ok,d='')=>{if(!ok)bad++;console.log(`${ok?'PASS':'FAIL'} ${id} ${d}`);};const note=(id,d)=>console.log(`NOTE ${id} ${d}`);
const SECRET='synthetic-'+'s'.repeat(40),projectId='demo-bursyar',origin='https://staging.example.test';
const verify=async t=>{if(t.startsWith('bad'))throw Error('x');return {uid:t,aud:projectId,iss:`https://securetoken.google.com/${projectId}`,email:t+'@example.test',email_verified:true,bursyarDemo:true,firebase:{sign_in_provider:'password'}};};
async function srv(env,run){const logs=[];const s=createInferenceServer({verify,projectId,origin,quota:{reserve(){throw Error();}},infer:async()=>{throw Error();},limits:createRequestLimits(env),limitClock:()=>0,diagnose:x=>logs.push(x),documents:{savedScholarships:async()=>({ids:[]}),profile:async()=>({}),list:async()=>[],isTransferred:async()=>false}});
 await new Promise(q=>s.listen(0,'127.0.0.1',q));const port=s.address().port;
 const raw=(lines,path='/api/documents',method='GET')=>new Promise(q=>{const c=net.connect(port,'127.0.0.1',()=>c.write([`${method} ${path} HTTP/1.1`,'Host: x',...lines,'Connection: close','',''].join('\r\n')));let b='';c.on('data',d=>b+=d).on('end',()=>q(Number(b.split(' ')[1]))).on('error',()=>q(0));});
 try{await run({raw,logs});}finally{s.close();s.closeAllConnections();}}
const S='X-BursYar-Ingress-Secret: '+SECRET,A=u=>'Authorization: Bearer '+u,C=a=>'X-BursYar-Client-IP: '+a;
await srv({BURSYAR_CLIENT_ADDRESS_MODE:'ingress',BURSYAR_INGRESS_SECRET:SECRET,BURSYAR_LIMIT_ADDRESS_FAILURES_PER_MINUTE:'10'},async({raw,logs})=>{
 for(const [p,m] of [['/health','GET'],['/health','HEAD'],['/api/me','GET'],['/api/proxy-diagnostic','GET'],['/api/documents','OPTIONS'],['/','GET'],['//health','GET'],['/api/../health','GET']])check(`no-secret ${m} ${p} refused`,await raw([A('alice')],p,m)===403);
 check('health with secret',await raw([S],'/health')===200);
 check('lower-case scheme and header name accepted once',await raw([S.toLowerCase(),A('alice')])===200);
 check('duplicated secret header refused',await raw([S,S,A('alice')])===403);
 check('secret plus wrong secret refused',await raw([S,'X-BursYar-Ingress-Secret: wrong',A('alice')])===403);
 check('valid student, missing client header still served',await raw([S,A('alice')])===200);
 for(const v of ['garbage','1.2.3.4, 5.6.7.8','','999.1.1.1','1.2.3.4:80'])check(`valid student, client header ${JSON.stringify(v)} still served`,await raw([S,C(v),A('alice')])===200);
 // /64 shared bucket and post-authentication accounting
 const o=[];for(let i=0;i<14;i++)o.push(await raw([S,C(`2001:db8:7:1::${i+1}`),A('bad'+i)]));
 check('rotating inside one /64 is limited',o.slice(0,10).every(x=>x===401)&&o.slice(10).every(x=>x===429),o.join());
 check('next /64 is not limited',await raw([S,C('2001:db8:7:2::1'),A('bad')])===401);
 check('valid student in the exhausted /64 is served',await raw([S,C('2001:db8:7:1::99'),A('bob')])===200);
 // duplicate and missing client address after auth failure: no address bucket, so unlimited per address
 const d=[];for(let i=0;i<20;i++)d.push(await raw([S,C('203.0.113.9'),C('203.0.113.10'),A('bad'+i)]));
 note('duplicate client header, 20 bad tokens',JSON.stringify(d.reduce((a,x)=>(a[x]=(a[x]??0)+1,a),{}))+' (address becomes unknown, so no per-address limit; needs an ingress that overwrites)');
 check('logs hold no address or secret',!/203\.0|2001:db8|synthetic-/.test(JSON.stringify(logs)));
});
note('platform health check','a health probe without the secret receives 403; Render counts only 2xx/3xx as healthy');
await srv({},async({raw})=>{check('mode off: health open',await raw([],'/health')===200);
 const d={};for(let i=0;i<100;i++){const x=await raw([A('bad'+i),C('203.0.113.9')]);d[x]=(d[x]??0)+1;}note('mode off: 100 bad tokens from one client',JSON.stringify(d));});
for(const e of [{BURSYAR_CLIENT_ADDRESS_MODE:'ingress'},{BURSYAR_CLIENT_ADDRESS_MODE:'ingress',BURSYAR_INGRESS_SECRET:'short'},{BURSYAR_CLIENT_ADDRESS_MODE:'proxied'},{BURSYAR_CLIENT_ADDRESS_MODE:'typo'}]){const l=createRequestLimits(e);note('misconfigured '+JSON.stringify(e),`mode=${l.clientAddress.mode} invalid=${JSON.stringify(l.invalid)}`);}
console.log('failures',bad);process.exit(bad?1:0);
