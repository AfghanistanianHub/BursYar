import {createExperientialClient,EXPERIENTIAL_MODEL} from './experiential-client.js';
import {createMetaInference,MetaFailure} from './meta.js';
import {metaTimeout,safeTransportCode,safeFinishReason,safeTokenCount,safeProviderDiagnostics} from './provider-config.js';
import {EVIDENCE_RESPONSE_FORMAT} from './evidence-contract.js';
// Groq's OpenAI-compatible endpoint. Production open-weight models only; preview
// models can be withdrawn at short notice. Groq retains no inference content by
// default and offers Zero Data Retention; the policy layer still requires the
// operator to record that no-training/no-retention review explicitly.
export const GROQ_ENDPOINT='https://api.groq.com/openai/v1/chat/completions';
export const GROQ_MODELS=Object.freeze(['openai/gpt-oss-120b','openai/gpt-oss-20b']);
// Amazon Bedrock's OpenAI-compatible Chat Completions endpoint, authenticated
// with a Bedrock API key (Bearer). The same open-weight gpt-oss models as Groq,
// in fixed US in-Region endpoints only. AWS states Bedrock does not store or use
// prompts and completions to train models; the policy layer still requires the
// operator to record that review explicitly.
export const BEDROCK_MODELS=Object.freeze(['openai.gpt-oss-120b-1:0','openai.gpt-oss-20b-1:0']);
export const BEDROCK_REGIONS=Object.freeze(['us-east-1','us-east-2','us-west-2']);
export const bedrockEndpoint=region=>`https://bedrock-runtime.${region}.amazonaws.com/openai/v1/chat/completions`;
// gpt-oss can put its reasoning before the answer as <reasoning>…</reasoning>;
// only the answer is kept. Nothing of the reasoning is logged.
// gpt-oss on Bedrock sometimes wraps its JSON in a code fence or adds a word
// around it. The answer is the outermost {...}; it must still parse and pass
// evidence validation, so nothing is invented or repaired here.
export function extractBedrockAnswer(raw){
 if(typeof raw!=='string')return raw;
 const text=raw.replace(/<reasoning>[\s\S]*?<\/reasoning>/g,'').trim();
 // Unfinished reasoning can hold a draft object; it is never taken as the answer.
 if(text.includes('<reasoning>'))return text;
 try{JSON.parse(text);return text;}catch{/* try the outermost object below */}
 const start=text.indexOf('{'),end=text.lastIndexOf('}');
 if(start<0||end<=start)return text;
 const inner=text.slice(start,end+1);
 try{JSON.parse(inner);return inner;}catch{return text;}
}
// The shape of an answer that would not parse, for the log only: never its text.
export function answerShape(raw){
 if(typeof raw!=='string')return 'not_text';
 const t=raw.trim();
 if(!t)return 'empty';
 if(/<reasoning>/.test(t)&&!/<\/reasoning>/.test(t))return 'reasoning_unclosed';
 if(t.startsWith('<reasoning>'))return 'reasoning_prefix';
 if(t.startsWith('```'))return 'code_fence';
 if(t.startsWith('{'))return t.endsWith('}')?'object_unbalanced_or_invalid':'object_truncated';
 if(t.startsWith('['))return 'array';
 return 'text';
}
// Bedrock's gpt-oss endpoint accepts response_format json_schema but does not
// enforce it: the model never sees the schema and invents its own keys, so every
// reading failed validation. Bedrock therefore gets the exact evidence schema as
// a system message, beside json_object mode. The schema is static; no source
// text or user data goes into this message.
export const BEDROCK_SCHEMA_MESSAGE=Object.freeze({role:'system',content:`Reply with exactly one JSON object and nothing else. It must validate against this JSON Schema (${EVIDENCE_RESPONSE_FORMAT.json_schema.name}); use no other keys: ${JSON.stringify(EVIDENCE_RESPONSE_FORMAT.json_schema.schema)}`});
const withBedrockSchema=messages=>{const i=messages.findIndex(m=>m.role==='user');return i<0?[...messages,BEDROCK_SCHEMA_MESSAGE]:[...messages.slice(0,i),BEDROCK_SCHEMA_MESSAGE,...messages.slice(i)];};
// A refused provider call keeps its HTTP status and the provider's own short
// error code (for example "invalid_api_key" or "model_not_found"), so the log
// says why it failed. Never the message, headers, body text or credentials.
const ERROR_BODY_LIMIT=16*1024;
const PROVIDER_ERROR_TOKEN=/^[a-z][a-z0-9_.-]{0,47}$/;
export async function providerHttpFailure(response,deadline=null){
 const s=response.status;
 const code=s===401?'provider_auth':s===402?'provider_billing':s===403?'provider_access':s===404?'provider_model_or_endpoint':s===413?'provider_request_too_large':s===429?'provider_rate_limit':s===504?'provider_timeout':s>=500?'provider_service':'provider_request';
 const failure=new MetaFailure(code,s===429||s===402||s===503?503:s===504?504:502,s);
 try{
  if(/application\/json/i.test(response.headers.get('content-type')??'')&&response.body){
   // Read at most 16 KiB; a larger error body is cancelled, never buffered.
   const reader=response.body.getReader();const chunks=[];let size=0,complete=false;
   try{
    while(size<=ERROR_BODY_LIMIT){const {done,value}=await (deadline?Promise.race([reader.read(),deadline]):reader.read());if(done){complete=true;break;}size+=value.length;chunks.push(value);}
   }finally{if(!complete)reader.cancel().catch(()=>{});reader.releaseLock();}
   if(complete&&size<=ERROR_BODY_LIMIT){
    const error=JSON.parse(Buffer.concat(chunks).toString('utf8'))?.error;
    const pick=value=>typeof value==='string'&&PROVIDER_ERROR_TOKEN.test(value)?value:undefined;
    const detail={type:pick(error?.type),code:pick(error?.code)};
    if(detail.type||detail.code)failure.providerError=Object.freeze(Object.fromEntries(Object.entries(detail).filter(([,v])=>v)));
   }
  }else response.body?.cancel?.().catch(()=>{});
 }catch{/* The status alone still explains the failure. */}
 return failure;
}
// No fallback, retries, or credential discovery. Configuration is server-owned.
export function createProvider({provider,enabled=false,key,model,endpoint,region,timeoutMs=60000,fetchImpl=fetch}) {
 if(!['meta','gemini','self_hosted','experiential','groq','bedrock'].includes(provider))throw Error('Unsupported provider');
 const unavailable=Object.freeze({provider,model:model??null,available:false});
 if(enabled!==true||!model||provider!=='self_hosted'&&!key)return unavailable;
 if(provider==='experiential'){
  if(model!==EXPERIENTIAL_MODEL)throw Error('Invalid Experiential model');
  const client=createExperientialClient({apiKey:key,fetchImpl});
  const reservationUnits=messages=>Buffer.byteLength(JSON.stringify({model,messages,max_tokens:4000})) + 4000;
  const infer=async(messages,{signal}={})=>{
   if(!Array.isArray(messages)||!messages.length||messages.some(m=>!['developer','system','user'].includes(m?.role)||typeof m.content!=='string'))throw new MetaFailure('provider_input',400);
   try{
    const response=await client.createChatCompletion({messages,max_tokens:4000,response_format:{type:'json_object'},stream:false},{signal});
    const choice=response?.choices?.[0];
    if(response?.choices?.length!==1||choice?.finish_reason!=='stop'||choice?.message?.refusal||typeof choice?.message?.content!=='string')throw Error('Invalid gateway response');
    const raw=choice.message.content;
    if(!raw.trim()||raw.length>48000)throw Error('Invalid gateway content');
    JSON.parse(raw);
    return raw;
   }catch{throw new MetaFailure('provider_invalid');}
  };
  return Object.freeze({provider,model,available:true,infer,reservationUnits});
 }
 if(provider==='meta'){
  const infer=createMetaInference({key,model,timeoutMs,fetchImpl});
  return Object.freeze({provider,model,available:true,infer,reservationUnits:infer.reservationUnits});
 }
 timeoutMs=metaTimeout(timeoutMs);
 if(provider==='gemini'&&!/^gemini-[a-z0-9.-]+$/.test(model))throw Error('Invalid Gemini model');
 if(provider==='groq'&&!GROQ_MODELS.includes(model))throw Error('Invalid Groq model');
 if(provider==='bedrock'&&(!BEDROCK_MODELS.includes(model)||!BEDROCK_REGIONS.includes(region)))throw Error('Invalid Bedrock model or region');
 if(provider==='self_hosted'){
  const url=new URL(endpoint);
  // Local reviewed deployment only. No arbitrary remote endpoint / redirects.
  if(model!=='qwen3-local'||url.protocol!=='http:'||!['127.0.0.1','[::1]'].includes(url.hostname)||url.username||url.password||url.search||url.hash||url.pathname!=='/v1/chat/completions')throw Error('Local Qwen endpoint required');
 }
 const build=messages=>provider==='gemini'?{systemInstruction:{parts:messages.filter(m=>m.role!=='user').map(m=>({text:m.content}))},contents:messages.filter(m=>m.role==='user').map(m=>({role:'user',parts:[{text:m.content}]})),generationConfig:{responseMimeType:'application/json',maxOutputTokens:4000}}:provider==='groq'?{model,messages,max_tokens:4000,stream:false,response_format:{type:'json_object'},reasoning_effort:'low',include_reasoning:false}:provider==='bedrock'?{model,messages:withBedrockSchema(messages),max_tokens:4000,stream:false,response_format:{type:'json_object'},reasoning_effort:'low'}:{model,messages,max_tokens:4000,stream:false,response_format:{type:'json_object'}};
 const reservationUnits=messages=>Buffer.byteLength(JSON.stringify(build(messages)))+4000;
 const infer=async(messages,{signal:callerSignal,requestId}={})=>{
  if(!Array.isArray(messages)||!messages.length||messages.some(m=>!['developer','system','user'].includes(m?.role)||typeof m.content!=='string'))throw new MetaFailure('provider_input',400);
  const controller=new AbortController();const signal=callerSignal?AbortSignal.any([controller.signal,callerSignal]):controller.signal;
  let timer,reader;
  const aborted=new Promise((_,reject)=>{const abort=()=>reject(new MetaFailure(controller.signal.aborted?'provider_timeout':'provider_cancelled',controller.signal.aborted?504:499));signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();});
  timer=setTimeout(()=>controller.abort(),timeoutMs);
  let phase='awaiting_response_headers',size=0,finishReason,usage,answer;
  try{
   if(signal.aborted)await aborted;
   const response=await Promise.race([fetchImpl(provider==='gemini'?`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`:provider==='groq'?GROQ_ENDPOINT:provider==='bedrock'?bedrockEndpoint(region):endpoint,{method:'POST',redirect:'error',headers:{'content-type':'application/json',...(provider==='gemini'?{'x-goog-api-key':key}:key?{authorization:`Bearer ${key}`}:{})},body:JSON.stringify(build(messages)),signal}),aborted]);
   phase='response_headers';
   if(!response.ok)throw await providerHttpFailure(response,aborted);
   if(!/application\/json/i.test(response.headers.get('content-type')??'')||!response.body)throw new MetaFailure('provider_service',502,response.status);
   phase='reading_response_body';
   reader=response.body.getReader();const chunks=[];
   while(true){const {done,value}=await Promise.race([reader.read(),aborted]);if(done)break;size+=value.length;if(size>128*1024)throw new MetaFailure('provider_response_size');chunks.push(value);}
   phase='validating_response';
   const json=JSON.parse(Buffer.concat(chunks).toString('utf8'));let raw;finishReason=json.choices?.[0]?.finish_reason;usage=json.usage;
   if(provider==='gemini'){
    const candidate=json.candidates?.[0];if(json.promptFeedback?.blockReason||json.candidates?.length!==1||candidate.finishReason!=='STOP'||candidate.content?.parts?.length!==1||candidate.content.parts[0].thought===true)throw new MetaFailure('provider_schema');raw=candidate.content.parts[0].text;
   }else{const choice=json.choices?.[0];if(json.choices?.length!==1||choice.finish_reason!=='stop'||choice.message?.refusal)throw new MetaFailure('provider_schema');answer=choice.message?.content;raw=provider==='bedrock'?extractBedrockAnswer(answer):choice.message?.content;}
   if(typeof raw!=='string'||!raw.trim()||raw.length>48000)throw new MetaFailure('provider_schema');JSON.parse(raw);return raw;
  }catch(e){
   // Say where it broke (phase), any network code, and the answer's shape and
   // size, never its text, so the next failure names its own cause.
   const details={requestId,phase,transportCode:safeTransportCode(e),finishReason:safeFinishReason(finishReason),responseBytes:size,promptTokens:safeTokenCount(usage?.prompt_tokens),completionTokens:safeTokenCount(usage?.completion_tokens),...(answer!==undefined?{answerShape:answerShape(answer),answerChars:typeof answer==='string'?answer.length:null}:{})};
   if(e instanceof MetaFailure){if(!e.diagnostics&&['provider_schema','provider_response_size','provider_timeout'].includes(e.code))e.diagnostics=Object.freeze(safeProviderDiagnostics(details));throw e;}
   throw new MetaFailure('provider_invalid',502,null,details);}
  finally{clearTimeout(timer);if(reader){reader.cancel().catch(()=>{});reader.releaseLock();}}
 };
 return Object.freeze({provider,model,available:true,infer,reservationUnits});
}
