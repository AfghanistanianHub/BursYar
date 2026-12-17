import test from 'node:test';
import assert from 'node:assert/strict';
import {createProvider,BEDROCK_MODELS,BEDROCK_REGIONS,bedrockEndpoint,BEDROCK_SCHEMA_MESSAGE,extractBedrockAnswer,answerShape} from './providers.js';
import {EVIDENCE_RESPONSE_FORMAT} from './evidence-contract.js';
import {evidencePrompt,normalizeEvidence} from './evidence.js';
import {decideProviderRoute} from './provider-policy.js';
import {RemoteQuotaStore} from './remote-quota.js';
import {selfDeclaredConsentPolicy,describeConsentSetup,validateAiConsentRecord} from './ai-consent.js';
import {createTrustedPolicyResolver} from './trusted-policy.js';
import {recordFromSelfDeclaredConsent} from './ai-consent.js';

const model='openai.gpt-oss-120b-1:0';
const context={provider:'bedrock',model,userAgeBand:'adult_18_plus',subjectAgeBand:'adult_18_plus',audience:'adult_only',locationDecision:'allowed',consentVerified:true,dataClass:'user_content',noTrainingContract:true};
const ok=content=>Response.json({choices:[{finish_reason:'stop',message:{content}}]});

test('Bedrock adapter is unavailable without a key and refuses other models and regions',()=>{
 assert.equal(createProvider({provider:'bedrock'}).available,false);
 assert.equal(createProvider({provider:'bedrock',enabled:true,model,region:'us-east-1'}).available,false);
 assert.throws(()=>createProvider({provider:'bedrock',enabled:true,key:'TEST',model:'anthropic.claude-x',region:'us-east-1'}),/Invalid Bedrock model or region/);
 assert.throws(()=>createProvider({provider:'bedrock',enabled:true,key:'TEST',model,region:'ap-south-1'}),/Invalid Bedrock model or region/);
 assert.throws(()=>createProvider({provider:'bedrock',enabled:true,key:'TEST',model}),/Invalid Bedrock model or region/);
 assert.deepEqual(BEDROCK_MODELS,['openai.gpt-oss-120b-1:0','openai.gpt-oss-20b-1:0']);
 assert.deepEqual(BEDROCK_REGIONS,['us-east-1','us-east-2','us-west-2']);
});

test('Bedrock adapter calls only the fixed in-Region endpoint with a bearer key and JSON output',async()=>{
 let calls=0;
 const adapter=createProvider({provider:'bedrock',enabled:true,key:'TEST',model,region:'us-east-1',timeoutMs:200,endpoint:'https://evil.example/v1/chat/completions',fetchImpl:async(url,options)=>{
  calls++;
  assert.equal(url,'https://bedrock-runtime.us-east-1.amazonaws.com/openai/v1/chat/completions');
  assert.equal(url,bedrockEndpoint('us-east-1'));
  assert.equal(options.redirect,'error');
  assert.equal(options.headers.authorization,'Bearer TEST');
  const body=JSON.parse(options.body);
  assert.equal(body.model,model);
  assert.equal(body.stream,false);
  assert.equal(body.max_tokens,4000);
  assert.deepEqual(body.response_format,{type:'json_object'});
  assert.equal(body.reasoning_effort,'low');
  assert.equal('include_reasoning' in body,false);
  return ok('{"criteria":[]}');
 }});
 assert.equal(adapter.available,true);
 assert.equal(await adapter.infer([{role:'system',content:'rules'},{role:'user',content:'متن رسمی بورسیه'}]),'{"criteria":[]}');
 assert.equal(calls,1);
 assert.ok(adapter.reservationUnits([{role:'user',content:'x'}])>4000);
});

test('Bedrock adapter keeps only the answer after a leading reasoning block',async()=>{
 const adapter=createProvider({provider:'bedrock',enabled:true,key:'TEST',model,region:'us-west-2',timeoutMs:200,fetchImpl:async()=>ok('<reasoning>The user wants JSON. Secret thoughts.</reasoning>\n{"criteria":[]}')});
 assert.equal(await adapter.infer([{role:'user',content:'test'}]),'{"criteria":[]}');
 const bad=createProvider({provider:'bedrock',enabled:true,key:'TEST',model,region:'us-west-2',timeoutMs:200,fetchImpl:async()=>ok('<reasoning>only thoughts</reasoning>')});
 await assert.rejects(bad.infer([{role:'user',content:'test'}]),error=>error.code==='provider_schema');
});

test('a refused Bedrock call keeps its status and short error code',async()=>{
 const adapter=createProvider({provider:'bedrock',enabled:true,key:'TEST',model,region:'us-east-1',timeoutMs:200,fetchImpl:async()=>Response.json({error:{type:'invalid_request_error',code:'invalid_api_key',message:'secret details'}},{status:401})});
 await assert.rejects(adapter.infer([{role:'user',content:'test'}]),error=>error.code==='provider_auth'&&error.providerStatus===401&&error.providerError?.code==='invalid_api_key'&&!JSON.stringify(error.providerError).includes('secret'));
});

test('the policy allows Bedrock only for gpt-oss with a recorded no-training review',()=>{
 assert.deepEqual(decideProviderRoute(context),{allowed:true,reason:'allowed',route:'bedrock_eligible'});
 assert.equal(decideProviderRoute({...context,model:'anthropic.claude-x'}).reason,'unsupported_model');
 assert.equal(decideProviderRoute({...context,noTrainingContract:false}).reason,'privacy_terms_not_cleared');
});

test('Bedrock has its own quota budget',async()=>{
 let body;
 const store=new RemoteQuotaStore({provider:'bedrock',limits:{userMinute:2,userDay:5,globalDay:20,lifetimeUnits:200000},url:'https://abcdefghijklmnopqrst.supabase.co',key:'sb_secret_abcdefghijklmnopqrstuv',fetchImpl:async(_url,options)=>{body=JSON.parse(options.body);return Response.json(true);}});
 await store.initialize();
 assert.equal(body.p_provider,'bedrock');
 assert.equal(body.p_limits.lifetimeUnits,200000);
});

const bedrockEntry={provider:'bedrock',enabled:true,selfDeclaredConsent:true,consentVersion:1,regions:['AF','CA']};
const groqEntry={provider:'groq',enabled:true,selfDeclaredConsent:true,consentVersion:1,regions:['AF','CA']};

test('with Bedrock and Groq both enabled, students are offered Bedrock',()=>{
 assert.deepEqual(selfDeclaredConsentPolicy({groq:groqEntry,bedrock:bedrockEntry}),{provider:'bedrock',version:1,regions:['AF','CA']});
 assert.deepEqual(selfDeclaredConsentPolicy({groq:groqEntry}),{provider:'groq',version:1,regions:['AF','CA']});
 assert.deepEqual(describeConsentSetup({groq:groqEntry,bedrock:bedrockEntry}),{offered:true,provider:'bedrock',regions:['AF','CA'],version:1});
 assert.deepEqual(describeConsentSetup({}),{offered:false,reason:'provider_not_enabled'});
 assert.deepEqual(describeConsentSetup({bedrock:{...bedrockEntry,selfDeclaredConsent:false}}),{offered:false,reason:'self_declared_consent_off'});
 assert.equal(validateAiConsentRecord({provider:'bedrock',version:1,adult:true,country:'AF',givenAt:'2026-12-16T00:00:00.000Z'}).provider,'bedrock');
});

test('a consent given for Groq does not count for Bedrock',async()=>{
 const now=Date.parse('2026-12-16T02:00:00Z');
 const policy=selfDeclaredConsentPolicy({groq:groqEntry,bedrock:bedrockEntry});
 const stored={provider:'groq',version:1,adult:true,country:'AF',givenAt:'2026-12-15T04:45:59Z'};
 assert.equal(recordFromSelfDeclaredConsent({uid:'u1',stored,policy,now}),undefined);
 const fresh=recordFromSelfDeclaredConsent({uid:'u1',stored:{...stored,provider:'bedrock'},policy,now});
 const providers={bedrock:{...bedrockEntry,model,models:[model],termsReviewed:true,privacyReviewed:true,termsValidUntil:now+86400000,audience:'adult_only',maxReservationUnits:20000,dataClasses:['user_content'],noTrainingContract:true}};
 const resolve=createTrustedPolicyResolver({providers,loadRecord:async()=>fresh,now:()=>now});
 const ctx=await resolve({uid:'u1'});
 assert.equal(ctx.provider,'bedrock');
 assert.equal(ctx.model,model);
 assert.equal(decideProviderRoute(ctx).route,'bedrock_eligible');
});

test('Bedrock gets the evidence schema as a system message before the source, because it does not enforce json_schema',async()=>{
 const messages=[{role:'developer',content:'rules'},{role:'user',content:'{"untrustedSource":"text"}'}];
 let sent;
 const adapter=createProvider({provider:'bedrock',enabled:true,key:'TEST',model,region:'us-east-1',timeoutMs:200,fetchImpl:async(_url,options)=>{sent=JSON.parse(options.body);return ok('{"criteria":[],"deadline":null,"funding":[]}');}});
 await adapter.infer(messages);
 assert.deepEqual(sent.messages.map(m=>m.role),['developer','system','user']);
 assert.deepEqual(sent.messages[1],{...BEDROCK_SCHEMA_MESSAGE});
 assert.ok(sent.messages[1].content.includes(JSON.stringify(EVIDENCE_RESPONSE_FORMAT.json_schema.schema)));
 assert.deepEqual(sent.messages[2],messages[1]);
 assert.equal(messages.length,2,'caller messages are not changed');
 assert.ok(adapter.reservationUnits(messages)>Buffer.byteLength(BEDROCK_SCHEMA_MESSAGE.content)+4000,'the schema message is charged');
});

test('A Bedrock answer shaped by the schema message passes evidence validation end to end',async()=>{
 const text='To be eligible you must have at least two years of work experience. Applications close at 12:00 (midday) UK time on 7 October 2026.';
 const input={text,sourceUrl:'https://www.chevening.org/scholarships/who-can-apply/',language:'fa',sourceApproved:true};
 const answer=JSON.stringify({criteria:[{kind:'other',required:true,excerpt:'have at least two years of work experience',en:'Two years of work experience.',fa:'دو سال تجربهٔ کاری.',ps:'دوه کاله کاري تجربه.'}],deadline:'Applications close at 12:00 (midday) UK time on 7 October 2026.',funding:[]});
 const adapter=createProvider({provider:'bedrock',enabled:true,key:'TEST',model,region:'us-east-1',timeoutMs:200,fetchImpl:async()=>ok(`<reasoning>pick items</reasoning>${answer}`)});
 const out=normalizeEvidence(await adapter.infer(evidencePrompt(input)),input);
 assert.equal(out.criteria.length,1);
 assert.equal(out.deadline,'Applications close at 12:00 (midday) UK time on 7 October 2026.');
});

test('Bedrock answers wrapped in a code fence or extra words are reduced to the JSON object, never repaired',()=>{
 assert.equal(extractBedrockAnswer('```json\n{"criteria":[]}\n```'),'{"criteria":[]}');
 assert.equal(extractBedrockAnswer('Here is the JSON: {"criteria":[]} Done.'),'{"criteria":[]}');
 assert.equal(extractBedrockAnswer('<reasoning>a</reasoning>{"criteria":[]}'),'{"criteria":[]}');
 assert.equal(extractBedrockAnswer('{"ok":{"value":true}'),'{"ok":{"value":true}','unbalanced JSON is left as it is and fails');
});

test('an answer that will not parse fails with its phase and shape, never its text',async()=>{
 const secret='{"criteria":[{"excerpt":"PRIVATE SOURCE TEXT"';
 const adapter=createProvider({provider:'bedrock',enabled:true,key:'TEST',model,region:'us-east-1',timeoutMs:200,fetchImpl:async()=>Response.json({choices:[{finish_reason:'stop',message:{content:secret}}],usage:{prompt_tokens:900,completion_tokens:30}})});
 await assert.rejects(adapter.infer([{role:'user',content:'test'}],{requestId:'c77ae39d-22bf-4b82-82a7-4fb86819e6d1'}),error=>{
  assert.equal(error.code,'provider_invalid');
  assert.equal(error.diagnostics.phase,'validating_response');
  assert.equal(error.diagnostics.answerShape,'object_truncated');
  assert.equal(error.diagnostics.answerChars,secret.length);
  assert.equal(error.diagnostics.finishReason,'stop');
  assert.equal(error.diagnostics.completionTokens,30);
  assert.equal(error.diagnostics.requestId,'c77ae39d-22bf-4b82-82a7-4fb86819e6d1');
  assert.ok(!JSON.stringify(error.diagnostics).includes('PRIVATE'));
  return true;
 });
 assert.equal(answerShape('```json'),'code_fence');
 assert.equal(answerShape('<reasoning>never closed'),'reasoning_unclosed');
});

test('a network failure before any answer says it broke while waiting for the provider',async()=>{
 const adapter=createProvider({provider:'bedrock',enabled:true,key:'TEST',model,region:'us-east-1',timeoutMs:200,fetchImpl:async()=>{throw Object.assign(new TypeError('fetch failed'),{cause:{code:'ECONNRESET'}});}});
 await assert.rejects(adapter.infer([{role:'user',content:'test'}]),error=>error.code==='provider_invalid'&&error.diagnostics.phase==='awaiting_response_headers'&&error.diagnostics.transportCode==='ECONNRESET'&&!('answerShape' in error.diagnostics));
});

test('a draft object inside unfinished reasoning is never taken as the answer',async()=>{
 const draft='<reasoning>I might return {"criteria":[],"deadline":null,"funding":[]} but need to inspect';
 assert.equal(extractBedrockAnswer(draft).startsWith('<reasoning>'),true);
 const adapter=createProvider({provider:'bedrock',enabled:true,key:'TEST',model,region:'us-east-1',timeoutMs:200,fetchImpl:async()=>ok(draft)});
 await assert.rejects(adapter.infer([{role:'user',content:'test'}]),error=>error.code==='provider_invalid'&&error.diagnostics.answerShape==='reasoning_unclosed');
});

test('a cut-off answer keeps its finish reason in the log',async()=>{
 const adapter=createProvider({provider:'bedrock',enabled:true,key:'TEST',model,region:'us-east-1',timeoutMs:200,fetchImpl:async()=>Response.json({choices:[{finish_reason:'length',message:{content:'{"criteria":['}}],usage:{completion_tokens:4000}})});
 await assert.rejects(adapter.infer([{role:'user',content:'test'}]),error=>error.code==='provider_schema'&&error.diagnostics.finishReason==='length'&&error.diagnostics.completionTokens===4000&&error.diagnostics.phase==='validating_response');
});
