// Mission 18 B-1 (owner decision D-10a): the server is the evaluation clock.
// These regressions go through createInferenceServer -> POST /api/evaluate so
// the production API path, not only the engine, is covered.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {createScholarshipCatalog} from '../engine/deterministic.js';
import {defaultCatalog} from '../engine/default-catalog.js';

const SOURCE='Synthetic reviewed source for Mission 18 clock regressions.';
const DIGEST=createHash('sha256').update(SOURCE).digest('hex');
const REVIEW={status:'approved',sourceVerification:'official_source_reviewed',reviewedAt:'2026-10-29',expiresAt:'2030-01-01T00:00:00Z'};
const BASE_RULE={id:'english',type:'ielts_academic',test:'IELTS Academic',overallMin:6.5,eachBandMin:6,sourceExcerpt:SOURCE};
const ielts=(testDate)=>({test:'IELTS Academic',overall:7,bands:{listening:7,reading:7,writing:7,speaking:7},...(testDate?{testDate}:{})});
const program=(id,rules)=>({id,coverageComplete:true,sourceUrl:`https://example.edu/${id}`,sourceText:SOURCE,sourceDigest:DIGEST,review:REVIEW,rules});
const catalog=createScholarshipCatalog([
 program('clock-ielts',[BASE_RULE]),
 program('clock-future-test',[{...BASE_RULE,validityWindow:{monthsValid:24,anchorKind:'submission_deadline',anchorDate:'2027-01-01',boundaryInclusive:true}}]),
 program('clock-bad-tz',[{...BASE_RULE,validityWindow:{monthsValid:24,anchorKind:'evaluation_date',boundaryInclusive:true,anchorTimezone:'Mars/Olympus'}}]),
 program('clock-tz-boundary',[{...BASE_RULE,validityWindow:{monthsValid:24,anchorKind:'evaluation_date',boundaryInclusive:true}}]),
 program('clock-deadline',[{id:'receipt',type:'deadline',submissionProgrammeId:'programme-a',deadlinePrecision:'minute',deadline:'2027-01-15T00:00:00Z',sourceExcerpt:SOURCE}])
]);

async function withServer({documents,evaluationClock=()=>new Date('2026-12-20T12:00:00Z')},run){
 const server=createInferenceServer({
  projectId:'demo-bursyar',origin:'http://localhost',documents,catalog,
  quota:{reserve(){throw Error('must not reserve inference');}},
  infer:async()=>{throw Error('no model');},
  verify:async uid=>({uid,aud:'demo-bursyar',iss:'https://securetoken.google.com/demo-bursyar',bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'google.com'}}),
  evaluationClock,diagnose(){}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`http://127.0.0.1:${server.address().port}/api`;
 try{await run(base);}finally{await new Promise(resolve=>server.close(resolve));}
}
const headers=uid=>({authorization:`Bearer ${uid}`,'content-type':'application/json'});
const putProfile=(base,values,uid='student')=>fetch(`${base}/profile`,{method:'PUT',headers:headers(uid),body:JSON.stringify({consent:true,values})});
const evaluate=async(base,scholarshipId,uid='student')=>{
 const response=await fetch(`${base}/evaluate`,{method:'POST',headers:headers(uid),body:JSON.stringify({scholarshipId})});
 return {status:response.status,body:await response.json()};
};

test('B-1: declared expiry, unverified expiry and missing evidence use the server clock through /api/evaluate',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'bursyar-m18-clock-'));
 const documents=new DocumentStore(join(dir,'documents.db'));
 try{
  await withServer({documents},async base=>{
   // Declared future expiry with otherwise satisfactory evidence stays met.
   assert.equal((await putProfile(base,{languageTest:ielts(),testExpiry:'2030-01-01'})).status,200);
   const future=await evaluate(base,'clock-ielts');
   assert.equal(future.status,200);
   assert.equal(future.body.results[0].status,'met');
   assert.equal(future.body.summary,'met');

   // Declared past expiry without issuer verification never rejects.
   assert.equal((await putProfile(base,{testExpiry:'2025-01-01'})).status,200);
   const unverified=await evaluate(base,'clock-ielts');
   assert.equal(unverified.body.results[0].status,'unknown');
   assert.equal(unverified.body.results[0].reason,'unverified_test_expiry');
   assert.equal(unverified.body.summary,'unknown');

   // Missing necessary evidence stays unknown.
   assert.equal((await putProfile(base,{languageTest:null,testExpiry:null})).status,200);
   const missing=await evaluate(base,'clock-ielts');
   assert.equal(missing.body.results[0].status,'unknown');
   assert.equal(missing.body.results[0].reason,'missing_language_test');

   // Future-dated test evidence stays unknown.
   assert.equal((await putProfile(base,{languageTest:ielts('2027-06-01')})).status,200);
   const futureTest=await evaluate(base,'clock-future-test');
   assert.equal(futureTest.body.results[0].status,'unknown');
   assert.equal(futureTest.body.results[0].reason,'future_test_date');

   // An invalid timezone on the reviewed rule stays unknown.
   assert.equal((await putProfile(base,{languageTest:ielts('2026-06-01')})).status,200);
   const badTimezone=await evaluate(base,'clock-bad-tz');
   assert.equal(badTimezone.body.results[0].status,'unknown');
   assert.equal(badTimezone.body.results[0].reason,'unsupported_validity_window');
  });
 }finally{documents.close();rmSync(dir,{recursive:true,force:true});}
});

test('B-1: the default server clock fixes the clockless regression without accepting a clock from the request',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'bursyar-m18-default-'));
 const documents=new DocumentStore(join(dir,'documents.db'));
 try{
  const serverOptions={
   projectId:'demo-bursyar',origin:'http://localhost',documents,catalog,
   quota:{reserve(){throw Error('must not reserve inference');}},
   infer:async()=>{throw Error('no model');},
   verify:async uid=>({uid,aud:'demo-bursyar',iss:'https://securetoken.google.com/demo-bursyar',bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'google.com'}}),
   diagnose(){}
  };
  // No evaluationClock option: the production default runs.
  const server=createInferenceServer(serverOptions);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}/api`;
  try{
   assert.equal((await putProfile(base,{languageTest:ielts(),testExpiry:'2099-01-01'})).status,200);
   // A request body cannot replace the server clock.
   const response=await fetch(`${base}/evaluate`,{method:'POST',headers:headers('student'),body:JSON.stringify({scholarshipId:'clock-ielts',evaluationNow:'2020-01-01T00:00:00Z'})});
   assert.equal(response.status,200);
   const body=await response.json();
   assert.equal(body.results[0].status,'met');
   assert.equal(body.summary,'met');
  }finally{await new Promise(resolve=>server.close(resolve));}
 }finally{documents.close();rmSync(dir,{recursive:true,force:true});}
});

test('B-1: unresolved timezone boundary and missing or invalid server clocks fail closed',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'bursyar-m18-tz-'));
 const documents=new DocumentStore(join(dir,'documents.db'));
 let clock=new Date('2026-12-18T01:00:00Z');
 try{
  assert.equal((await new Promise(resolve=>{documents.updateProfile('student',{consent:true,values:{languageTest:ielts('2024-12-17')}});resolve(true);})),true);
  await withServer({documents,evaluationClock:()=>clock},async base=>{
   const boundary=await evaluate(base,'clock-tz-boundary');
   assert.equal(boundary.body.results[0].status,'unknown');
   assert.equal(boundary.body.results[0].reason,'unresolved_validity_timezone');

   clock=null;
   const missing=await evaluate(base,'clock-tz-boundary');
   assert.equal(missing.body.results[0].status,'unknown');
   assert.equal(missing.body.results[0].reason,'evaluation_clock_unavailable');

   clock=new Date('not-a-date');
   const invalidDate=await evaluate(base,'clock-tz-boundary');
   assert.equal(invalidDate.body.results[0].status,'unknown');
   assert.equal(invalidDate.body.results[0].reason,'evaluation_clock_unavailable');

   clock='2026-12-18T01:00:00Z';
   const invalidType=await evaluate(base,'clock-tz-boundary');
   assert.equal(invalidType.body.results[0].status,'unknown');
   assert.equal(invalidType.body.results[0].reason,'evaluation_clock_unavailable');
  });
 }finally{documents.close();rmSync(dir,{recursive:true,force:true});}
});

test('B-1: verified past expiry is not_met and deadline receipt semantics are unchanged',async()=>{
 const verified=(value,extra={})=>({value,origin:'document_extracted',verificationStatus:'verified',claimIds:[],...extra});
 const submitted=(programmeId,value)=>({value,origin:'user_declared',programmeId,claimIds:[]});
 const profiles={
  'verified-past':{languageTest:verified(ielts()),testExpiry:verified('2025-01-01')},
  'verified-future':{languageTest:verified(ielts()),testExpiry:verified('2030-01-01')},
  'deadline-early':{applicationSubmitted:submitted('programme-a','2027-01-10T00:00:00Z')},
  'deadline-late':{applicationSubmitted:submitted('programme-a','2027-01-20T00:00:00Z')},
  'deadline-wrong-programme':{applicationSubmitted:submitted('programme-b','2027-01-10T00:00:00Z')},
  'deadline-missing':{}
 };
 const documents={profile:async uid=>profiles[uid]??{}};
 await withServer({documents},async base=>{
  const expired=await evaluate(base,'clock-ielts','verified-past');
  assert.equal(expired.body.results[0].status,'not_met');
  assert.equal(expired.body.results[0].reason,'test_score_expired');
  assert.equal(expired.body.summary,'not_met');

  const valid=await evaluate(base,'clock-ielts','verified-future');
  assert.equal(valid.body.results[0].status,'met');

  const early=await evaluate(base,'clock-deadline','deadline-early');
  assert.equal(early.body.results[0].status,'met');
  const late=await evaluate(base,'clock-deadline','deadline-late');
  assert.equal(late.body.results[0].status,'not_met');
  const wrong=await evaluate(base,'clock-deadline','deadline-wrong-programme');
  assert.equal(wrong.body.results[0].status,'unknown');
  const missing=await evaluate(base,'clock-deadline','deadline-missing');
  assert.equal(missing.body.results[0].status,'unknown');
 });
});

test('B-1: work-experience routing and other gated V4 transitions stay disabled in the production catalog',()=>{
 const ruleTypes=new Set();
 const visit=rule=>{
  if(!rule||typeof rule!=='object')return;
  if(typeof rule.type==='string')ruleTypes.add(rule.type);
  for(const alternative of Array.isArray(rule.alternatives)?rule.alternatives:[])visit(alternative);
 };
 for(const entry of defaultCatalog)for(const rule of entry.rules)visit(rule);
 assert.equal(ruleTypes.has('work_experience'),false);
 assert.equal(ruleTypes.has('pathway_routing'),false);
 assert.equal(ruleTypes.has('conditional_admission_gate'),false);
 assert.equal(ruleTypes.has('application_rounds'),false);
});
