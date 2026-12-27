import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {createInferenceServer} from './http.js';
import {createPresidioGuard} from './presidio.js';
import {authorizeAnalysisContext} from './provider-policy.js';
import {createProvider,BEDROCK_MODELS} from './providers.js';
import {evidencePrompt} from './evidence.js';
import {createScholarshipCatalog} from './deterministic.js';
import {DocumentStore} from './documents.js';

const projectId='demo-bursyar';
const sourceText='Applicants must have completed a bachelor degree before the application deadline.';
const requestBody={text:sourceText,sourceUrl:'https://example.edu/scholarships',language:'en'};

const adult={userAgeBand:'adult_18_plus',subjectAgeBand:'adult_18_plus',audience:'adult_only',locationDecision:'allowed',consentVerified:true,dataClass:'user_content'};
const metaPolicy=async()=>({...adult,provider:'meta',model:'muse-spark-1.3'});

async function runGateway(policyContextForRequest, privacyGuard, body=requestBody, allowFakeProvider=false, gatewayOptions={}) {
 let calls=0, reservations=0, logs=[];
 const infer=async messages=>{
  calls++;
  if(!allowFakeProvider)throw Error('Provider must never be invoked');
  assert.equal(JSON.parse(messages[1].content).untrustedSource,body.text);
  return JSON.stringify({criteria:[],deadline:null,funding:[]});
 };
 infer.reservationUnits=()=>1;
 infer.configuration={model:'muse-spark-1.3'};
 const server=createInferenceServer({
  projectId,origin:'http://127.0.0.1:5173',
  verify:async()=>({uid:'test-user',aud:projectId,iss:'https://securetoken.google.com/'+projectId,bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'google.com'}}),
  quota:{reserve:()=>{reservations++;}},
  infer,canInfer:()=>true,privacyGuard,
  ...(policyContextForRequest===undefined?{}:{policyContextForRequest}),
  ...gatewayOptions,
  diagnose:record=>{logs.push(record);}
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const url='http://127.0.0.1:'+server.address().port+'/api/analyze';
  const response=await fetch(url,{method:'POST',headers:{authorization:'Bearer token','content-type':'application/json',origin:'http://127.0.0.1:5173'},body:JSON.stringify(body)});
  return {status:response.status,calls,reservations,logs};
 }finally{await new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()));}
}
const outcome=({status,calls,reservations})=>({status,calls,reservations});

async function runPrivacyReadiness(privacyGuard,{headers={'authorization':'Bearer token',origin:'http://127.0.0.1:5173'}}={}){
 let calls=0,reservations=0;
 const server=createInferenceServer({
  projectId,origin:'http://127.0.0.1:5173',
  verify:async()=>({uid:'test-user',aud:projectId,iss:'https://securetoken.google.com/'+projectId,bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'google.com'}}),
  quota:{reserve:()=>{reservations++;}},
  infer:async()=>{calls++;return '{}';},
  privacyGuard
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/privacy/scanner',{headers});
  return {status:response.status,body:await response.json(),calls,reservations};
 }finally{await new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()));}
}

test('no resolver denies analysis before provider or quota',async()=>{
 assert.deepEqual(outcome(await runGateway(undefined)),{status:403,calls:0,reservations:0});
});
test('restricted, minor, unknown and Contributor contexts deny before provider',async()=>{
 const baseline={provider:'meta',model:'muse-spark-1.3',...adult};
 for(const change of [
  {locationDecision:'restricted'}, {locationDecision:'unknown',}, {subjectAgeBand:'under_18'},
  {audience:'minor_targeted'}, {model:'muse-spark-1.3-contributor'}, {consentVerified:false}
 ])assert.deepEqual(outcome(await runGateway(async()=>({...baseline,...change}))),{status:403,calls:0,reservations:0});
 assert.deepEqual(outcome(await runGateway(async()=>{throw Error('No reliable policy source');})),{status:403,calls:0,reservations:0});
});

test('configured privacy guard blocks or fails before quota and inference',async()=>{
 const resolve=async()=>({...adult,provider:'meta',model:'muse-spark-1.3'});
 let seen=0;
 const deny=await runGateway(resolve,async(text,signal)=>{
  seen++;
  assert.equal(text,sourceText);
  assert.equal(signal.aborted,false);
  return true;
 });
 assert.equal(seen,1);
 assert.deepEqual(outcome(deny),{status:422,calls:0,reservations:0});
 assert.deepEqual(outcome(await runGateway(resolve,async()=>{throw Error('scanner unavailable');})),{status:503,calls:0,reservations:0});
});

test('real Presidio guards the analysis route before quota and inference', {
 skip:!process.env.BURSYAR_TEST_PRESIDIO_PYTHON,
},async()=>{
 const guard=createPresidioGuard(process.env.BURSYAR_TEST_PRESIDIO_PYTHON);
 for(const [language,text] of [
  ['en','Send the letter to sample@example.test. Applications close January 10.'],
  ['fa','شماره پاسپورت: AB۱۲۳۴۵۶. آخرین مهلت ثبت درخواست ۳۰ نوامبر است.'],
  ['ps','د اړیکې شمېره: ۰۷۰۰ ۱۲۳ ۴۵۶. غوښتنلیک باید پر وخت وسپارل شي.'],
  ['en','Date of birth: 2004-05-12. Applications close January 10.'],
  ['fa','نشانی منزل: سرک ۱۲، کابل، افغانستان.'],
  ['ps','بشپړ نوم: زرمینه بېلګه. غوښتنلیک باید پر وخت وسپارل شي.'],
  ['en','Tazkira number: 1403123456789. Applications close January 10.'],
 ]){
  assert.deepEqual(outcome(await runGateway(metaPolicy,guard,{...requestBody,language,text})),{status:422,calls:0,reservations:0},language);
 }
 for(const [language,text] of [
  ['en','Applicants must provide a transcript. IELTS 6.5 and GPA 3.4/4. Deadline: 2027-01-15.'],
  ['en','Date of submission: 2027-01-15. The scholarship name is Synthetic Award.'],
  ['fa','متقاضیان باید ریزنمرات داشته باشند. آخرین مهلت ثبت درخواست ۳۰ نوامبر است.'],
  ['ps','غوښتونکي باید د زده کړو اسناد ولري. غوښتنلیک باید پر وخت وسپارل شي.'],
 ]){
  assert.deepEqual(outcome(await runGateway(metaPolicy,guard,{...requestBody,language,text},true)),{status:200,calls:1,reservations:1},language);
 }
});

test('missing privacy scanner must stop third-party analysis',async()=>{
 assert.deepEqual(outcome(await runGateway(metaPolicy,null,requestBody,true)),{status:503,calls:0,reservations:0});
 assert.deepEqual(outcome(await runGateway(metaPolicy,async()=>false,requestBody,true)),{status:200,calls:1,reservations:1});
});

test('authenticated scanner readiness uses two fixed synthetic probes and never calls a provider or quota',async()=>{
 const seen=[];
 const guard=async text=>{
  seen.push(text);
  return text.includes('synthetic.readiness@example.test');
 };
 const ready=await runPrivacyReadiness(guard);
 assert.equal(ready.status,200);
 assert.deepEqual(ready.body,{state:'ready',configured:true,reason:'synthetic_self_test_passed'});
 assert.equal(ready.calls,0);assert.equal(ready.reservations,0);
 assert.equal(seen.length,2);
 assert.match(seen[0],/synthetic\.readiness@example\.test/);
 assert.equal(seen[1],'Applicants must provide an academic transcript.');

 const missing=await runPrivacyReadiness(null);
 assert.equal(missing.status,200);
 assert.deepEqual(missing.body,{state:'unavailable',configured:false,reason:'not_configured'});
 assert.equal(missing.calls,0);assert.equal(missing.reservations,0);

 const failing=await runPrivacyReadiness(async()=>{throw Error('spawn ENOENT for /opt/private/venv/bin/python');});
 assert.equal(failing.status,200);
 assert.deepEqual(failing.body,{state:'unavailable',configured:true,reason:'scanner_unavailable'});
 assert.ok(!JSON.stringify(failing.body).includes('/opt/private'));
 assert.equal(failing.calls,0);assert.equal(failing.reservations,0);

 const unauthenticated=await runPrivacyReadiness(guard,{headers:{origin:'http://127.0.0.1:5173'}});
 assert.equal(unauthenticated.status,401);
 const foreign=await runPrivacyReadiness(guard,{headers:{authorization:'Bearer token',origin:'https://evil.example'}});
 assert.equal(foreign.status,403);
});

test('deterministic assessment remains available while the external privacy scanner is failing',async()=>{
 const documents=DocumentStore.memory();
 const sourceText='Applicants must hold a bachelor degree.';
 const program={
  id:'synthetic-privacy-outage-test',coverageComplete:true,sourceUrl:'https://example.edu/award',sourceText,
  sourceDigest:createHash('sha256').update(sourceText).digest('hex'),
  review:{status:'approved',sourceVerification:'official_source_reviewed',reviewedAt:'2026-10-29',expiresAt:'2030-01-01T00:00:00Z'},
  rules:[{id:'degree',type:'minimum_degree',minimum:'bachelor',sourceExcerpt:sourceText}],
 };
 let providerCalls=0,reservations=0,scannerCalls=0;
 const logs=[];
 const server=createInferenceServer({
  projectId,origin:'http://127.0.0.1:5173',
  verify:async()=>({uid:'test-user',aud:projectId,iss:'https://securetoken.google.com/'+projectId,bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'google.com'}}),
  quota:{reserve(){reservations++;}},
  providers:{meta:{provider:'meta',model:'muse-spark-1.3',available:true,infer:async()=>{providerCalls++;return '{}';},reservationUnits:()=>1}},
  documents,catalog:createScholarshipCatalog([program]),policyContextForRequest:metaPolicy,
  privacyGuard:async()=>{scannerCalls++;throw Error('scanner unavailable');},
  diagnose:record=>logs.push(record)
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const api=(path,method='GET',body)=>fetch('http://127.0.0.1:'+server.address().port+'/api'+path,{
  method,headers:{authorization:'Bearer token','content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})
 });
 try{
  assert.equal((await api('/profile','PUT',{consent:true,values:{degree:'bachelor'}})).status,200);
  const assessed=await api('/evaluate','POST',{scholarshipId:program.id});
  assert.equal(assessed.status,200);
  const result=await assessed.json();
  assert.equal(result.summary,'met');assert.equal(result.externalInference,false);
  assert.equal(result.results[0].status,'met');
  assert.deepEqual({scannerCalls,providerCalls,reservations},{scannerCalls:0,providerCalls:0,reservations:0});

  const text='Applicants must hold a bachelor degree before the deadline and provide a transcript.';
  const refused=await api('/analyze','POST',{text,sourceUrl:program.sourceUrl,language:'en'});
  assert.equal(refused.status,503);
  assert.deepEqual({scannerCalls,providerCalls,reservations},{scannerCalls:1,providerCalls:0,reservations:0});
  assert.equal(logs.length,1);
  assert.deepEqual({...logs[0],requestId:undefined},{event:'analysis_refused',requestId:undefined,stage:'privacy',reason:'privacy_guard_unavailable',status:503,provider:'meta'});
  assert.ok(!JSON.stringify(logs).includes(text));
  assert.ok(!JSON.stringify(logs).includes('scanner unavailable'));
 }finally{
  await new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()));
  documents.close();
 }
});

// A screening failure is not a finding. Each of these previously fell through
// the same `blocked!==false` test as a real detection and answered 422 "remove
// personal details", telling the student their text held personal data that was
// never screened. Only a true answer may do that; the rest fail closed at 503.
test('an unavailable, timed out, misconfigured or inconclusive scanner fails closed and never reports a detection',async()=>{
 const failures=[
  ['thrown scanner error',async()=>{throw Error('spawn ENOENT');}],
  ['worker timeout',async()=>{const error=Error('Privacy scanner unavailable');error.killed=true;error.signal='SIGKILL';throw error;}],
  ['rejected cancellation',async()=>{throw Object.assign(Error('aborted'),{name:'AbortError'});}],
  ['undefined decision',async()=>undefined],
  ['null decision',async()=>null],
  ['non-boolean decision',async()=>'clear'],
  ['truthy non-true decision',async()=>1],
  ['non-callable guard object',{}],
  ['non-callable string guard','presidio']
 ];
 for(const [label,guard] of failures)assert.deepEqual(outcome(await runGateway(metaPolicy,guard,requestBody,true)),{status:503,calls:0,reservations:0},label);
 // The one explicit detection still reports the actionable 422 the student can act on.
 assert.deepEqual(outcome(await runGateway(metaPolicy,async()=>true,requestBody,true)),{status:422,calls:0,reservations:0});
});

// Per-request authorisation is derived only from server-held state. A caller can
// put anything in the body or the headers; none of it may stand in for consent,
// an age band, a country decision, a quota reservation or the provider itself.
test('client-supplied consent, age, country, provider and quota fields never reach authorisation',async()=>{
 const seen=[];
 const resolve=async request=>{
  seen.push(request);
  return {...adult,provider:'meta',model:'muse-spark-1.3'};
 };
 const spoofed={
  ...requestBody,
  consent:true, consentVerified:true, adult:true, adultVerified:true,
  age:99, userAgeBand:'adult_18_plus', subjectAgeBand:'adult_18_plus',
  country:'CA', locationDecision:'allowed', jurisdictionDecision:'allowed',
  dataClass:'public_source', provider:'bedrock', model:'openai.gpt-oss-120b-1:0',
  uid:'someone-else', units:0, quota:null, reserved:0
 };
 // A bedrock adapter is registered too, so a redirected call would be observable.
 let bedrockCalls=0;
 const bedrock={provider:'bedrock',model:'openai.gpt-oss-120b-1:0',available:true,infer:async()=>{bedrockCalls++;return '{}';},reservationUnits:()=>1};
 const result=await runGateway(resolve,async()=>false,spoofed,true,{providers:{meta:{provider:'meta',model:'muse-spark-1.3',available:true,infer:async()=>JSON.stringify({criteria:[],deadline:null,funding:[]}),reservationUnits:()=>1},bedrock}});
 assert.deepEqual(seen,[{uid:'test-user'}],'the resolver is called with the authenticated uid only');
 assert.equal(bedrockCalls,0,'the spoofed provider field must not select another adapter');
 assert.equal(result.status,200);
 assert.equal(result.reservations,1,'exactly one server-computed reservation, not the client value');
});

test('every blocked privacy outcome makes zero outbound model requests and reserves no quota',async()=>{
 for(const [label,guard] of [
  ['absent',null],
  ['not callable object',{}],
  ['not callable string','presidio'],
  ['throws',async()=>{throw Error('unavailable');}],
  ['inconclusive undefined',async()=>undefined],
  ['inconclusive string',async()=>'clear'],
  ['detected',async()=>true]
 ]){
  const {status,calls,reservations}=await runGateway(metaPolicy,guard,requestBody,true);
  assert.ok([422,503].includes(status),`${label}: status ${status}`);
  assert.equal(calls,0,`${label}: no model request may be made`);
  assert.equal(reservations,0,`${label}: no quota may be reserved`);
 }
});

// The self-hosted adapter calls a loopback model and reviews its data governance
// at the policy layer, so it is the single route that does not require the
// external scanner. It must stay the only one: moving this boundary would
// silently reopen every third-party provider.
test('only a self-hosted model may be reached without the local scanner',async()=>{
 const routes={
  self_hosted:['qwen3-local',{selfHostedLegalReview:true,selfHostedSecurityReview:true}],
  meta:['muse-spark-1.3',{}],
  bedrock:['openai.gpt-oss-120b-1:0',{noTrainingContract:true}],
  groq:['openai/gpt-oss-120b',{noTrainingContract:true}],
  gemini:['gemini-2.5-flash',{noTrainingContract:true}],
  experiential:['claude-opus-5.5',{noTrainingContract:true}]
 };
 for(const [provider,[model,extra]] of Object.entries(routes)){
  const context={...adult,...extra,provider,model};
  // The policy layer clears every one of these, which is why the privacy gate —
  // not the policy layer — has to be what stops the five third-party providers.
  assert.equal(authorizeAnalysisContext(context).allowed,true,provider);
  // The gateway dispatches to providers[context.provider], not to the harness
  // infer, so the counter has to live on the adapter that would be called.
  let dispatched=0;
  const adapter={provider,model,available:true,infer:async()=>{dispatched++;return JSON.stringify({criteria:[],deadline:null,funding:[]});},reservationUnits:()=>1};
  const result=outcome(await runGateway(async()=>context,null,requestBody,true,{providers:{[provider]:adapter}}));
  if(provider==='self_hosted'){
   assert.equal(result.status,200,'the loopback route still runs');
   assert.equal(dispatched,1,'the loopback adapter is the one called');
  }else{
   assert.deepEqual(result,{status:503,calls:0,reservations:0},`${provider} must fail closed without a scanner`);
   assert.equal(dispatched,0,`${provider} must not dispatch to its adapter`);
  }
 }
});

test('a refused analysis logs which gate refused it, never the text, uid or scanner detail',async()=>{
 // Synthetic text carrying a value the scanner would flag, so a leak would show.
 const body={...requestBody,text:'Applications close soon. Write to zarmeena.synthetic@example.edu. Date of birth: 2004-05-12. Full name: Zarmeena Synthetic. Home address: 12 Example Street, Kabul. Tazkira number: 1403123456789.'};
 for(const [label,guard,expected] of [
  ['detected',async()=>true,'personal_details_found'],
  ['unavailable',async()=>{throw Error('spawn ENOENT for /opt/private/venv/bin/python');},'privacy_guard_unavailable'],
  ['inconclusive',async()=>undefined,'privacy_guard_inconclusive']
 ]){
  const {logs}=await runGateway(metaPolicy,guard,body,true);
  assert.equal(logs.length,1,`${label}: exactly one refusal record`);
  const record=logs[0];
  assert.equal(record.event,'analysis_refused');assert.equal(record.stage,'privacy');assert.equal(record.reason,expected);
  const serialized=JSON.stringify(record);
  for(const secret of ['zarmeena.synthetic@example.edu','Applications close soon','2004-05-12','Zarmeena Synthetic','12 Example Street','1403123456789','test-user','Bearer token','/opt/private/venv','ENOENT']){
   assert.ok(!serialized.includes(secret),`${label}: the log must not contain ${JSON.stringify(secret)}`);
  }
  // It carries only the allowlisted correlation and provider facts.
  assert.deepEqual(Object.keys(record).sort(),['event','provider','reason','requestId','stage','status'].sort());
  assert.match(record.requestId,/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
 }
});

// Containment, not filtering: the outbound request is built from the reviewed
// source text and the static prompt alone. Any private account field that
// reached it would have to arrive through the caller, so each provider's real
// serialiser is inspected with a private store populated beside it. Substring
// checks alone would be weak here — the static schema legitimately contains
// words like "transcripts" — so the user message is required to be exactly the
// one-key envelope, and the distinctive private values are then checked too.
test('no student document or private profile field can reach an external provider',async()=>{
 const documents=DocumentStore.memory();
 const documentText='Degree: bachelor\nPRIVATE-DOCUMENT-TEXT-9f3a';
 const markers={
  document:'PRIVATE-DOCUMENT-TEXT-9f3a',
  givenName:'Zarmeena',
  familyName:'SyntheticFamilyName-XQ',
  nationality:'NationalityMarker-ZQ',
  residenceCountry:'ResidenceMarker-KQ'
 };
 try{
  documents.upload('student',{text:documentText,mime:'text/plain',consent:true});
  documents.updateProfile('student',{consent:true,values:{degree:'master'}});
  documents.updatePersonalDetails('student',{consent:true,values:{givenName:markers.givenName,familyName:markers.familyName,nationality:markers.nationality,residenceCountry:markers.residenceCountry}});
  // The private store really holds all of this before the call.
  assert.equal(documents.profile('student').degree.value,'master');
  assert.equal(documents.list('student').length,1);
  assert.deepEqual({...documents.personalDetails('student')},{
   givenName:markers.givenName,familyName:markers.familyName,
   nationality:markers.nationality,residenceCountry:markers.residenceCountry
  });

  for(const provider of ['groq','bedrock']){
   let sent;
   const adapter=createProvider({provider,enabled:true,key:'TEST',model:provider==='groq'?'openai/gpt-oss-120b':BEDROCK_MODELS[0],region:'us-east-1',timeoutMs:200,fetchImpl:async(_url,options)=>{
    sent=options.body;
    return Response.json({choices:[{finish_reason:'stop',message:{content:'{"criteria":[],"deadline":null,"funding":[]}'}}]});
   }});
   await adapter.infer(evidencePrompt({text:sourceText,sourceUrl:'https://example.edu/award',language:'en'}));
   const wire=JSON.parse(sent);
   // The user message is the only place user data can travel, and it is exactly
   // one key whose value is the reviewed source — nothing else is carried.
   const userMessages=wire.messages.filter(message=>message.role==='user');
   assert.equal(userMessages.length,1,`${provider}: exactly one user message`);
   assert.deepEqual(Object.keys(JSON.parse(userMessages[0].content)),['untrustedSource'],`${provider}: the user message carries the source and nothing else`);
   assert.equal(JSON.parse(userMessages[0].content).untrustedSource,sourceText);
   // No private value appears anywhere on the wire, including system messages.
   for(const [name,value] of Object.entries(markers))assert.ok(!sent.includes(value),`${provider} must not send the private ${name}`);
   // Nor the credential, nor any account identifier.
   assert.ok(!sent.includes('TEST'),`${provider} leaks no credential`);
   assert.ok(!sent.includes('test-user')&&!sent.includes('applicantUid'),`${provider} leaks no account identifier`);
  }
 }finally{documents.close();}
});
