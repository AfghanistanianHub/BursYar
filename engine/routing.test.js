import test from 'node:test';
import assert from 'node:assert/strict';
import {createInferenceServer} from './http.js';
import {adultPolicy} from '../tests/helpers/policy.js';
async function check(context,adapter){
 let calls=0,reservations=0,prompts=0;
 const actual={provider:'meta',model:'muse-spark-1.3',available:true,infer:async()=>{calls++;throw Error('outage');},reservationUnits:()=>{prompts++;return 1;},quota:{reserve(){reservations++;}},...adapter};
 const server=createInferenceServer({projectId:'demo-bursyar',origin:'http://localhost',verify:async()=>({uid:'one',aud:'demo-bursyar',iss:'https://securetoken.google.com/demo-bursyar',bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'google.com'}}),quota:actual.quota,infer:actual.infer,privacyGuard:async()=>false,providers:{[actual.provider]:actual},policyContextForRequest:async()=>context,diagnose(){}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{const response=await fetch(`http://127.0.0.1:${server.address().port}/api/analyze`,{method:'POST',headers:{authorization:'Bearer test','content-type':'application/json','x-country':'CA','x-age':'25'},body:JSON.stringify({text:'Applicants must hold a bachelor degree.',sourceUrl:'https://example.edu',language:'en',country:'CA',age:25})});return {status:response.status,calls,reservations,prompts};}finally{await new Promise(r=>server.close(r));}
}
test('every denial precedes prompt reservation and outbound transport, including mismatched real models',async()=>{
 for(const change of [{userAgeBand:'under_18'},{subjectAgeBand:'under_18'},{audience:'minor_targeted'},{locationDecision:'unknown'},{locationDecision:'restricted'},{consentVerified:false},{dataClass:'public_source'},{model:'muse-spark-1.3-contributor'}])assert.deepEqual(await check({...adultPolicy,...change}),{status:403,calls:0,reservations:0,prompts:0});
 assert.deepEqual(await check(adultPolicy,{model:'muse-spark-1.3-contributor'}),{status:403,calls:0,reservations:0,prompts:0});
 assert.deepEqual(await check(adultPolicy,{available:false}),{status:503,calls:0,reservations:0,prompts:0});
});
test('permitted outage consumes its provider reservation once and never falls back',async()=>{
 assert.deepEqual(await check(adultPolicy),{status:502,calls:1,reservations:1,prompts:1});
});
test('gateway awaits durable reservation and never calls provider after async quota denial',async()=>{
 let calls=0;const result=await check(adultPolicy,{infer:async()=>{calls++;throw Error('must not call');},quota:{async reserve(){await new Promise(r=>setTimeout(r,10));throw new (await import('./quota.js')).QuotaExceeded();}}});
 assert.equal(result.status,429);assert.equal(calls,0);
});
test('a refused analysis logs which gate refused it, without the uid or text',async()=>{
 const logs=[];
 const policyError=Object.assign(Error('Policy not cleared'),{reason:'record_longer_than_24h',source:'admin',provider:'meta'});
 const server=createInferenceServer({projectId:'demo-bursyar',origin:'http://localhost',verify:async()=>({uid:'one',aud:'demo-bursyar',iss:'https://securetoken.google.com/demo-bursyar',bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'google.com'}}),quota:{reserve(){throw Error('must not reserve');}},infer:async()=>{throw Error('must not call');},policyContextForRequest:async()=>{throw policyError;},diagnose:record=>logs.push(record)});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const response=await fetch(`http://127.0.0.1:${server.address().port}/api/analyze`,{method:'POST',headers:{authorization:'Bearer test','content-type':'application/json'},body:JSON.stringify({text:'Applicants must hold a bachelor degree.',sourceUrl:'https://example.edu',language:'en'})});
  assert.equal(response.status,403);
 }finally{await new Promise(r=>server.close(r));}
 assert.equal(logs.length,1);
 assert.deepEqual({...logs[0],requestId:undefined},{event:'analysis_refused',requestId:undefined,stage:'policy',reason:'record_longer_than_24h',status:403,source:'admin',provider:'meta'});
 assert.doesNotMatch(JSON.stringify(logs),/"one"|bachelor/);
});
