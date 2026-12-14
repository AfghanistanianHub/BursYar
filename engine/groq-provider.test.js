import test from 'node:test';
import assert from 'node:assert/strict';
import {createProvider,GROQ_ENDPOINT,GROQ_MODELS} from './providers.js';
import {decideProviderRoute} from './provider-policy.js';
import {RemoteQuotaStore} from './remote-quota.js';

const limits={userMinute:2,userDay:5,globalDay:20,lifetimeUnits:100};
const context={provider:'groq',model:'openai/gpt-oss-120b',userAgeBand:'adult_18_plus',subjectAgeBand:'adult_18_plus',audience:'adult_only',locationDecision:'allowed',consentVerified:true,dataClass:'user_content',noTrainingContract:true};

test('Groq adapter is unavailable until enabled with a key and an allowed model',()=>{
 assert.equal(createProvider({provider:'groq'}).available,false);
 assert.equal(createProvider({provider:'groq',enabled:true,model:'openai/gpt-oss-120b'}).available,false);
 assert.throws(()=>createProvider({provider:'groq',enabled:true,key:'TEST',model:'llama-3.3-70b-versatile'}),/Invalid Groq model/);
 assert.deepEqual(GROQ_MODELS,['openai/gpt-oss-120b','openai/gpt-oss-20b']);
});

test('Groq adapter calls only the fixed endpoint with a bearer key and JSON output',async()=>{
 let calls=0;
 const adapter=createProvider({provider:'groq',enabled:true,key:'TEST',model:'openai/gpt-oss-120b',timeoutMs:200,endpoint:'https://evil.example/v1/chat/completions',fetchImpl:async(url,options)=>{
  calls++;
  assert.equal(url,GROQ_ENDPOINT);
  assert.equal(options.redirect,'error');
  assert.equal(options.headers.authorization,'Bearer TEST');
  const body=JSON.parse(options.body);
  assert.equal(body.model,'openai/gpt-oss-120b');
  assert.equal(body.stream,false);
  assert.deepEqual(body.response_format,{type:'json_object'});
  assert.equal(body.reasoning_effort,'low');
  assert.equal(body.include_reasoning,false);
  return Response.json({choices:[{finish_reason:'stop',message:{content:'{"criteria":[]}'}}]});
 }});
 assert.equal(adapter.available,true);
 assert.equal(await adapter.infer([{role:'system',content:'rules'},{role:'user',content:'متن رسمی بورسیه'}]),'{"criteria":[]}');
 assert.equal(calls,1);
 assert.ok(adapter.reservationUnits([{role:'user',content:'x'}])>4000);
});

test('Groq adapter rejects truncated, refused, malformed and oversized responses',async()=>{
 const make=payload=>createProvider({provider:'groq',enabled:true,key:'TEST',model:'openai/gpt-oss-20b',timeoutMs:200,fetchImpl:async()=>payload()});
 const msg=[{role:'user',content:'test'}];
 await assert.rejects(make(()=>Response.json({choices:[{finish_reason:'length',message:{content:'{"criteria":[]}'}}]})).infer(msg));
 await assert.rejects(make(()=>Response.json({choices:[{finish_reason:'stop',message:{refusal:'no',content:'{}'}}]})).infer(msg));
 await assert.rejects(make(()=>Response.json({choices:[{finish_reason:'stop',message:{content:'not json'}}]})).infer(msg));
 await assert.rejects(make(()=>new Response('x'.repeat(131073),{headers:{'content-type':'application/json'}})).infer(msg));
 await assert.rejects(make(()=>new Response('{}',{status:429,headers:{'content-type':'application/json'}})).infer(msg),e=>e.status===503);
 const stalled=createProvider({provider:'groq',enabled:true,key:'TEST',model:'openai/gpt-oss-20b',timeoutMs:10,fetchImpl:async()=>new Promise(()=>{})});
 await assert.rejects(stalled.infer(msg),e=>e.code==='provider_timeout');
});

test('Groq route needs an allowed model and a recorded no-training review',()=>{
 assert.equal(decideProviderRoute(context).route,'groq_eligible');
 assert.equal(decideProviderRoute({...context,model:'qwen/qwen3.8-27b'}).reason,'unsupported_model');
 assert.equal(decideProviderRoute({...context,noTrainingContract:false}).reason,'privacy_terms_not_cleared');
 assert.equal(decideProviderRoute({...context,audience:'minor_targeted'}).reason,'minor_audience');
 assert.equal(decideProviderRoute({...context,subjectAgeBand:'under_18'}).reason,'minor_subject');
});

test('Groq gets its own durable quota budget',async()=>{
 let body;
 const store=new RemoteQuotaStore({provider:'groq',limits,url:'https://abcdefghijklmnopqrst.supabase.co',key:'sb_secret_abcdefghijklmnopqrstuv',fetchImpl:async(_url,options)=>{body=JSON.parse(options.body);return Response.json(true);}});
 await store.initialize();
 assert.deepEqual(body,{p_provider:'groq',p_limits:limits});
});
