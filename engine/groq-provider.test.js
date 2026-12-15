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

test('a refused Groq call keeps its HTTP status and short error code, never the message',async()=>{
 const msg=[{role:'user',content:'x'}];
 const make=response=>createProvider({provider:'groq',enabled:true,key:'TEST',model:'openai/gpt-oss-120b',timeoutMs:200,fetchImpl:async()=>response()});
 const groqError=(status,error)=>()=>new Response(JSON.stringify({error:{message:'SECRET detail with the key gsk_PRIVATE',...error}}),{status,headers:{'content-type':'application/json'}});
 const cases=[
  [401,{type:'invalid_request_error',code:'invalid_api_key'},'provider_auth',502],
  [400,{type:'invalid_request_error',code:'json_validate_failed'},'provider_request',502],
  [404,{type:'invalid_request_error',code:'model_not_found'},'provider_model_or_endpoint',502],
  [413,{type:'tokens',code:'rate_limit_exceeded'},'provider_request_too_large',502],
  [429,{type:'tokens',code:'rate_limit_exceeded'},'provider_rate_limit',503],
  [500,{type:'internal_server_error'},'provider_service',502],
 ];
 for(const [status,error,code,http] of cases){
  await assert.rejects(make(groqError(status,error)).infer(msg),e=>{
   assert.equal(e.code,code);assert.equal(e.status,http);assert.equal(e.providerStatus,status);
   assert.deepEqual({...e.providerError},Object.fromEntries(Object.entries(error)));
   assert.ok(!JSON.stringify({...e,providerError:e.providerError}).includes('SECRET'));
   return true;
  });
 }
 // Anything that is not a short code token is dropped; the status remains.
 await assert.rejects(make(groqError(400,{type:'Bad Request: PRIVATE text',code:{nested:true}})).infer(msg),e=>e.providerStatus===400&&e.providerError===undefined);
 await assert.rejects(make(()=>new Response('<html>PRIVATE</html>',{status:403,headers:{'content-type':'text/html'}})).infer(msg),e=>e.code==='provider_access'&&e.providerStatus===403&&e.providerError===undefined);
 // A 200 that is not JSON keeps its status too.
 await assert.rejects(make(()=>new Response('ok',{status:200,headers:{'content-type':'text/plain'}})).infer(msg),e=>e.code==='provider_service'&&e.providerStatus===200);
});

test('a large or endless Groq error body is not buffered; the status is still kept',async()=>{
 const msg=[{role:'user',content:'x'}];
 let pulled=0,cancelled=false;
 const big=()=>new Response(new ReadableStream({pull(c){pulled++;c.enqueue(new Uint8Array(4096).fill(32));},cancel(){cancelled=true;}}),{status:400,headers:{'content-type':'application/json'}});
 const adapter=createProvider({provider:'groq',enabled:true,key:'TEST',model:'openai/gpt-oss-120b',timeoutMs:500,fetchImpl:async()=>big()});
 await assert.rejects(adapter.infer(msg),e=>e.code==='provider_request'&&e.providerStatus===400&&e.providerError===undefined);
 assert.ok(pulled<=6,`read ${pulled} chunks`);assert.equal(cancelled,true);
 // A body that never ends stops at the request deadline instead of hanging.
 const stalled=()=>new Response(new ReadableStream({pull(){return new Promise(()=>{});}}),{status:401,headers:{'content-type':'application/json'}});
 const slow=createProvider({provider:'groq',enabled:true,key:'TEST',model:'openai/gpt-oss-120b',timeoutMs:100,fetchImpl:async()=>stalled()});
 await assert.rejects(slow.infer(msg),e=>e.code==='provider_auth'&&e.providerStatus===401);
});
