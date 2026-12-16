import test from 'node:test';
import assert from 'node:assert/strict';
import {createProvider,BEDROCK_MODELS,BEDROCK_REGIONS,bedrockEndpoint} from './providers.js';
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
