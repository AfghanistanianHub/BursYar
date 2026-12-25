import test from 'node:test';
import assert from 'node:assert/strict';
import {createInferenceServer} from './helpers/server.js';
import {identify,authenticate} from '../engine/auth.js';
import {createPilotEnrollmentPolicy,REVIEW_EXTERNAL_URL} from '../engine/pilot-enrollment.js';

const projectId='demo-bursyar';
const claims=(uid,extra={})=>({uid,aud:projectId,iss:`https://securetoken.google.com/${projectId}`,email_verified:true,firebase:{sign_in_provider:'password'},...extra});
const pilotEnrollment=createPilotEnrollmentPolicy({RENDER_EXTERNAL_URL:REVIEW_EXTERNAL_URL,BURSYAR_STORAGE_SCOPE:'review',BURSYAR_REVIEW_PILOT_UIDS_JSON:'["synthetic-A"]'});
test('token enrolment is isolated in real identify/authenticate paths',async()=>{
 const a=claims('synthetic-A');
 const b=claims('synthetic-B',{bursyarDemo:true});
 assert.equal((await identify('Bearer t',async()=>a,projectId,pilotEnrollment)).enrolled,true);
 assert.equal(await authenticate('Bearer t',async()=>a,projectId,pilotEnrollment),'synthetic-A');
 await assert.rejects(authenticate('Bearer t',async()=>a,projectId),{code:'account_not_enrolled'});
 await assert.rejects(authenticate('Bearer t',async()=>b,projectId,pilotEnrollment),{code:'account_not_enrolled'});
 assert.equal(await authenticate('Bearer t',async()=>b,projectId),'synthetic-B');
 await assert.rejects(authenticate('Bearer t',async()=>claims('synthetic-A',{email_verified:false}),projectId,pilotEnrollment),{code:'email_not_verified'});
 await assert.rejects(authenticate('Bearer t',async()=>claims('synthetic-A',{firebase:{sign_in_provider:'anonymous'}}),projectId,pilotEnrollment),{code:'unauthorized'});
});
test('review capability and private routes agree; headers cannot supply a UID',async()=>{
 const sessions={a:claims('synthetic-A'),b:claims('synthetic-B',{bursyarDemo:true}),unverified:claims('synthetic-A',{email_verified:false})};
 const server=createInferenceServer({projectId,origin:'http://localhost',pilotEnrollment,quota:{reserve(){throw Error('no quota');}},infer:async()=>{throw Error('no model');},diagnose(){},verify:async token=>{if(!sessions[token])throw Error('bad token');return sessions[token];}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url=path=>`http://127.0.0.1:${server.address().port}${path}`;
 try{
  for(const [token,enrolled] of [['a',true],['b',false],['unverified',false]]){
   const headers={authorization:`Bearer ${token}`,'x-review-uid':'synthetic-A'};
   const me=await fetch(url('/api/me'),{headers});assert.equal(me.status,200);assert.equal((await me.json()).enrolled,enrolled);
   for(const path of ['/api/profile','/api/documents','/api/plans','/api/saved-scholarships','/api/export']){
    const r=await fetch(url(path),{headers});
    if(!enrolled){assert.equal(r.status,403,path);assert.equal((await r.json()).code,token==='unverified'?'email_not_verified':'account_not_enrolled');}
    else assert.notEqual(r.status,403,path);
   }
  }
  assert.equal((await fetch(url('/api/me'),{headers:{'x-review-uid':'synthetic-A'}})).status,401);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
