// M35-DEF-01 executable reproduction (Mission 37).
//
// This test encodes the security requirement, not the old behaviour. It runs
// against the Mission 34 baseline and fails there (the static hop index returns
// a proxy address for one chain shape and accepts a forged entry for another).
// After remediation the retired hop count fails closed and an explicit trusted
// proxy policy resolves the real client across mixed chain lengths.
//
// All addresses are synthetic documentation ranges (RFC 5737 and RFC 1918).
import test from 'node:test';
import assert from 'node:assert/strict';
import {clientAddress,createRequestLimits} from '../engine/request-limits.js';
import {createInferenceServer} from '../engine/http.js';

const projectId='demo-bursyar',origin='http://localhost:5173';
const CLIENT='198.51.100.10',OTHER_CLIENT='198.51.100.11';
const FORGED='203.0.113.99';
// Synthetic chain shapes suggested by provider documentation and third-party
// probes. The hosted topology itself is not yet measured.
const VERCEL_EGRESS='192.0.2.44';
const CF_EDGE='104.23.160.178';
const RENDER_LB='10.25.100.135';
// Direct to Render: client-supplied entries stay on the left; Render appends
// its edge entries. Rewritten through Vercel: Vercel overwrites XFF with the
// client address, then Render appends its edge entries (with a Vercel egress
// hop in this synthetic shape, which is why one static count cannot fit both).
const directChain=forged=>`${forged?`${forged}, `:''}${CLIENT}, ${CF_EDGE}, ${RENDER_LB}`;
const rewrittenChain=client=>`${client}, ${VERCEL_EGRESS}, ${CF_EDGE}, ${RENDER_LB}`;
const req=xff=>({headers:{'x-forwarded-for':xff}});
const verify=async token=>{
 if(token.startsWith('bad'))throw Error('invalid');
 return {uid:token,aud:projectId,iss:`https://securetoken.google.com/${projectId}`,email:`${token}@example.test`,email_verified:true,bursyarDemo:true,firebase:{sign_in_provider:'password'}};
};

async function withServer(env,run){
 let clock=0;const logs=[];
 const server=createInferenceServer({verify,projectId,origin,quota:{reserve(){throw Error('no inference');}},infer:async()=>{throw Error('no model');},limits:createRequestLimits(env),limitClock:()=>clock,diagnose:record=>logs.push(record),documents:{savedScholarships:async()=>({ids:[]}),profile:async()=>({}),list:async()=>[],isTransferred:async()=>false}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const call=(token,path,{method='GET',body,headers={}}={})=>fetch(`http://127.0.0.1:${server.address().port}${path}`,{method,headers:{...(token?{authorization:`Bearer ${token}`}:{}),'content-type':'application/json',...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
 try{await run({call,logs,advance:ms=>{clock+=ms;}});}
 finally{await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});}
}

test('M35-DEF-01: no static hop count identifies the same real client in both chain shapes',()=>{
 for(const hops of [0,1,2,3,4,5]){
  const direct=clientAddress(req(directChain(FORGED)),hops);
  const rewritten=clientAddress(req(rewrittenChain(CLIENT)),hops);
  assert.ok(direct===null||direct===CLIENT,`hops=${hops}: a direct chain resolved ${JSON.stringify(direct)} instead of ${CLIENT} or null`);
  assert.ok(rewritten===null||rewritten===CLIENT,`hops=${hops}: a rewritten chain resolved ${JSON.stringify(rewritten)} instead of ${CLIENT} or null`);
 }
});

test('M35-DEF-01: the retired hop setting cannot activate a spoofable or collapsing per-address bucket',async()=>{
 const limits=createRequestLimits({BURSYAR_TRUSTED_PROXY_HOPS:'3'});
 assert.equal(limits.invalid.includes('BURSYAR_TRUSTED_PROXY_HOPS'),true,'the retired hop setting is reported');
 assert.equal(limits.clientAddress?.mode,'off','no trustworthy client address source is enabled by a hop count');
 await withServer({BURSYAR_TRUSTED_PROXY_HOPS:'3',BURSYAR_LIMIT_ADDRESS_FAILURES_PER_MINUTE:'10'},async({call})=>{
  // Eleven distinct students behind one proxied address, each failing once.
  // The old hop index read the shared egress entry and collapsed all of them
  // into one bucket. With no trustworthy source, the address limit stays off.
  for(let i=0;i<11;i++){
   const response=await call(`bad${i}`,'/api/documents',{headers:{'x-forwarded-for':`198.51.100.${20+i}, ${VERCEL_EGRESS}, ${CF_EDGE}, ${RENDER_LB}`}});
   assert.equal(response.status,401,`failure ${i+1} of a distinct student must not be refused by another student's bucket`);
  }
 });
});

test('M37: an explicit trusted-proxy policy resolves the same real client across mixed chain lengths and ignores forged prefixes',async()=>{
 const env={
  BURSYAR_CLIENT_ADDRESS_MODE:'proxied',
  BURSYAR_TRUSTED_PROXY_CIDRS:'127.0.0.1/32, 192.0.2.0/24, 104.23.0.0/16, 10.0.0.0/8',
  BURSYAR_LIMIT_ADDRESS_FAILURES_PER_MINUTE:'10'
 };
 await withServer(env,async({call})=>{
  for(let i=0;i<10;i++){
   const forged=`203.0.113.${i+1}`;
   const response=await call(`bad${i}`,'/api/documents',{headers:{'x-forwarded-for':`${forged}, ${CLIENT}, ${VERCEL_EGRESS}, ${CF_EDGE}, ${RENDER_LB}`}});
   assert.equal(response.status,401,`failure ${i+1} for the real client fails authentication`);
  }
  const limited=await call('bad10','/api/documents',{headers:{'x-forwarded-for':`${FORGED}, ${CLIENT}, ${VERCEL_EGRESS}, ${CF_EDGE}, ${RENDER_LB}`}});
  assert.equal(limited.status,429,'the eleventh failure for the same real client is refused even with a new forged prefix');
  assert.equal((await limited.json()).code,'rate_limited');
  const other=await call('badother','/api/documents',{headers:{'x-forwarded-for':`${OTHER_CLIENT}, ${VERCEL_EGRESS}, ${CF_EDGE}, ${RENDER_LB}`}});
  assert.equal(other.status,401,'a different student behind the same proxies is not collapsed into the first bucket');
 });
});
