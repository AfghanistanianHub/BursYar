import test from 'node:test';
import assert from 'node:assert/strict';
import {DocumentStore} from './documents.js';
import {createInferenceServer} from './http.js';
import {createTrustedPolicyResolver} from './trusted-policy.js';
import {authorizeAnalysisContext} from './provider-policy.js';
import {describeConsentSetup,selfDeclaredConsentPolicy,buildAiConsent,describeAiConsent,recordFromSelfDeclaredConsent,validateAiConsentRecord,CONSENT_MAX_AGE_MS,DERIVED_RECORD_TTL_MS} from './ai-consent.js';

const NOW=Date.parse('2026-12-14T12:00:00Z');
const groq={provider:'groq',enabled:true,selfDeclaredConsent:true,model:'openai/gpt-oss-120b',models:['openai/gpt-oss-120b'],regions:['AF','CA'],audience:'adult_only',termsReviewed:true,termsValidUntil:NOW+86400000*90,privacyReviewed:true,noTrainingContract:true,consentVersion:1,dataClasses:['user_content'],maxReservationUnits:50000};
const policy=selfDeclaredConsentPolicy({groq});
const input={provider:'groq',version:1,adult:true,consent:true,country:'AF'};

test('the self-declared path is off unless the owner turns it on for an enabled Groq entry', () => {
 assert.equal(selfDeclaredConsentPolicy({}),null);
 assert.equal(selfDeclaredConsentPolicy({groq:{...groq,selfDeclaredConsent:undefined}}),null);
 assert.equal(selfDeclaredConsentPolicy({groq:{...groq,enabled:false}}),null);
 // Meta and Gemini can never use student-declared consent.
 assert.equal(selfDeclaredConsentPolicy({meta:{...groq,provider:'meta'},gemini:{...groq,provider:'gemini'}}),null);
 assert.throws(()=>selfDeclaredConsentPolicy({groq:{...groq,regions:['af']}}));
 assert.throws(()=>selfDeclaredConsentPolicy({groq:{...groq,consentVersion:0}}));
 assert.deepEqual({...policy,regions:[...policy.regions]},{provider:'groq',version:1,regions:['AF','CA']});
});

test('consent needs both confirmations, the current version and an offered country', () => {
 assert.deepEqual(buildAiConsent(input,policy,NOW),{provider:'groq',version:1,adult:true,country:'AF',givenAt:'2026-12-14T12:00:00.000Z'});
 assert.throws(()=>buildAiConsent(input,null,NOW),{status:503});
 assert.throws(()=>buildAiConsent({...input,adult:false},policy,NOW),{status:400,code:'confirmation_required'});
 assert.throws(()=>buildAiConsent({...input,consent:undefined},policy,NOW),{status:400});
 assert.throws(()=>buildAiConsent({...input,version:2},policy,NOW),{status:409});
 assert.throws(()=>buildAiConsent({...input,provider:'meta'},policy,NOW),{status:409});
 assert.throws(()=>buildAiConsent({...input,country:'IR'},policy,NOW),{status:422,code:'region'});
 assert.throws(()=>buildAiConsent({...input,country:'afg'},policy,NOW),{status:400});
 assert.throws(()=>validateAiConsentRecord({...buildAiConsent(input,policy,NOW),extra:true}));
});

test('a stored consent becomes a short self-declared record that clears the Groq policy gate', async () => {
 const stored=buildAiConsent(input,policy,NOW);
 const record=recordFromSelfDeclaredConsent({uid:'student',stored,policy,now:NOW+1000});
 assert.equal(record.selfDeclared,true);
 assert.equal(record.expiresAt-record.verifiedAt,DERIVED_RECORD_TTL_MS);
 const resolve=createTrustedPolicyResolver({providers:{groq},loadRecord:async()=>record,now:()=>NOW+1000});
 const context=await resolve({uid:'student'});
 assert.equal(authorizeAnalysisContext(context).allowed,true);
 assert.equal(context.provider,'groq');
 // Old, foreign, withdrawn-version or out-of-region consent gives no record.
 assert.equal(recordFromSelfDeclaredConsent({uid:'student',stored,policy,now:NOW+CONSENT_MAX_AGE_MS+1}),undefined);
 assert.equal(recordFromSelfDeclaredConsent({uid:'student',stored:{...stored,version:2},policy,now:NOW}),undefined);
 assert.equal(recordFromSelfDeclaredConsent({uid:'student',stored:{...stored,country:'IR'},policy,now:NOW}),undefined);
 assert.equal(recordFromSelfDeclaredConsent({uid:'student',stored:null,policy,now:NOW}),undefined);
 assert.equal(recordFromSelfDeclaredConsent({uid:'student',stored,policy:null,now:NOW}),undefined);
 await assert.rejects(createTrustedPolicyResolver({providers:{groq},loadRecord:async()=>undefined,now:()=>NOW})({uid:'student'}));
 assert.deepEqual(describeAiConsent(policy,{...stored,version:2},NOW).consent,null);
 assert.deepEqual(describeAiConsent(null,stored,NOW),{available:false});
});

test('consent is stored privately, survives snapshots, is exported and is erased', () => {
 const store=DocumentStore.memory();
 try{
  assert.equal(store.aiConsent('student'),null);
  const saved=store.setAiConsent('student',buildAiConsent(input,policy,NOW));
  assert.deepEqual(store.aiConsent('student'),saved);
  assert.equal(store.aiConsent('other'),null);
  const snapshot=store.snapshot('student');
  assert.deepEqual(snapshot.aiConsent,saved);
  assert.deepEqual(store.export('student').aiConsent,saved);
  const copy=DocumentStore.memory();
  try{copy.restore('student',snapshot);assert.deepEqual(copy.aiConsent('student'),saved);}finally{copy.close();}
  // Older snapshots without the field are still valid; a malformed one is not.
  const older=DocumentStore.memory();
  try{const {aiConsent,...rest}=snapshot;older.restore('student',rest);assert.equal(older.aiConsent('student'),null);}finally{older.close();}
  const bad=DocumentStore.memory();
  try{assert.throws(()=>bad.restore('student',{...snapshot,aiConsent:{...saved,adult:false}}),{status:503});}finally{bad.close();}
  assert.throws(()=>store.setAiConsent('student',{provider:'meta'}),{status:400});
  store.withdrawAiConsent('student');
  assert.equal(store.aiConsent('student'),null);
  store.setAiConsent('student',saved);
  store.eraseOwner('student');
  assert.equal(store.aiConsent('student'),null);
 }finally{store.close();}
});

test('consent routes: signed-in student only, never through a family route, hidden when not offered', async t => {
 const projectId='bursyar-test';
 const verify=async uid=>({uid,aud:projectId,iss:'https://securetoken.google.com/'+projectId,bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'google.com'}});
 const start=async aiConsentPolicy=>{
  const documents=DocumentStore.memory();
  const server=createInferenceServer({projectId,origin:'http://localhost',documents,quota:{},infer:async()=>{throw Error('No inference expected');},verify,diagnose(){},aiConsentPolicy});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));documents.close();});
  return (uid,method='GET',body,route='/api/ai-consent')=>fetch('http://127.0.0.1:'+server.address().port+route,{method,headers:{...(uid?{authorization:'Bearer '+uid}:{}),'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 };
 const off=await start(null);
 assert.deepEqual(await (await off('student')).json(),{available:false});
 assert.deepEqual(await (await off(null)).json(),{available:false,signedIn:false});
 assert.equal((await off('student','PUT',input)).status,503);

 const call=await start(policy);
 assert.deepEqual(await (await call(null)).json(),{available:true,provider:'groq',signedIn:false});
 assert.equal((await call(null,'PUT',input)).status,401);
 assert.equal((await call(null,'DELETE')).status,401);
 assert.equal((await call('student','GET',undefined,'/api/family/subject/ai-consent')).status,403);
 const empty=await (await call('student')).json();
 assert.deepEqual(empty,{available:true,provider:'groq',version:1,regions:['AF','CA'],consent:null});
 assert.equal((await call('student','PUT',{...input,adult:false})).status,400);
 const region=await call('student','PUT',{...input,country:'IR'});
 assert.equal(region.status,422);
 assert.equal((await region.json()).code,'region');
 assert.equal((await call('student','PUT',{...input,version:2})).status,409);
 const saved=await (await call('student','PUT',input)).json();
 assert.equal(saved.consent.country,'AF');
 assert.equal(saved.consent.adult,true);
 assert.equal((await (await call('other')).json()).consent,null);
 assert.equal((await (await call('student')).json()).consent.provider,'groq');
 assert.equal((await call('student','POST',input)).status,405);
 assert.equal((await (await call('student','DELETE')).json()).consent,null);
 assert.equal((await (await call('student')).json()).consent,null);
});

test('consent setup summary names the offered provider or why the offer is off',()=>{
 const groq={enabled:true,provider:'groq',selfDeclaredConsent:true,consentVersion:1,regions:['AF','CA']};
 assert.deepEqual(describeConsentSetup({groq}),{offered:true,provider:'groq',regions:['AF','CA'],version:1});
 assert.deepEqual(describeConsentSetup({groq},{familyGrants:true}),{offered:false,reason:'family_deployment'});
 assert.deepEqual(describeConsentSetup({groq},{documents:false}),{offered:false,reason:'no_document_store'});
 assert.deepEqual(describeConsentSetup({}),{offered:false,reason:'provider_not_enabled'});
 assert.deepEqual(describeConsentSetup({groq:{...groq,selfDeclaredConsent:undefined}}),{offered:false,reason:'self_declared_consent_off'});
 assert.deepEqual(describeConsentSetup({groq:{...groq,consentVersion:0}}),{offered:false,reason:'invalid_consent_settings'});
});
