import {resolveFamilyScope} from './family.js';
import {interpretAfghanQualification,qualificationActions} from './afghan-qualification.js';
import {languageProfile,DEFAULT_LANGUAGE_POLICY,isLanguagePolicyId} from './language-profile.js';
import {evaluateReviewedScholarship} from './deterministic.js';
import {authorizeAnalysisContext} from './provider-policy.js';
import {createPresidioGuard,describePresidioReadiness} from './presidio.js';
import {createSourceFetcher,SourceFailure} from './source-fetch.js';
import {auditScholarshipEvidence} from './source-provenance.js';
import {metaReservationUnits} from './meta-request.js';
import {MAX_META_TIMEOUT_MS,safeProviderDiagnostics} from './provider-config.js';
import {DocumentError} from './documents.js';
import {AiConsentError,buildAiConsent,describeAiConsent} from './ai-consent.js';
import {VerificationError} from './verification.js';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {MetaFailure} from './meta.js';
import {authenticate,identify} from './auth.js';
import {QuotaExceeded} from './quota.js';
import {storageProblem} from './sqlite-guard.js';
import {createRequestLimits,createBuckets,createSlots,clientAddress,clientBucketKey,createLimitReporter,ingressAuthorized} from './request-limits.js';
import {PROXY_DIAGNOSTIC_PATH,diagnosticAuthorized,describeRequestTopology} from './proxy-diagnostic.js';
import {validateEvidenceRequest,normalizeEvidence,evidencePrompt,EvidenceFailure} from './evidence.js';
const MAX_BODY=56*1024;
// Reviewed extracted text for PDFs/images is up to 48 KB; JSON escaping can
// expand newlines and Unicode, and page provenance adds a few KB on top.
const MAX_DOCUMENT_BODY=160*1024;
function send(res,status,body,headers={}){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; frame-ancestors 'none'",...headers});res.end(JSON.stringify(body));}
const isJson=req=>/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']??'');
// The body is received before a work slot is taken. A slow or stalled upload
// then costs its own sender time, not the shared capacity of a route class.
const bodies=new WeakMap();
async function receiveBody(req,maxBody,budget){
 if(!isJson(req))return;
 let size=0;const chunks=[];
 try{
  for await(const chunk of req){
   size+=chunk.length;if(size>maxBody)throw Object.assign(Error(),{status:413});
   // All bodies held at once share one budget, so many large uploads cannot
   // use up the memory of the process.
   if(budget){if(budget.used+chunk.length>budget.max)throw Object.assign(Error(),{status:429});budget.used+=chunk.length;budget.held+=chunk.length;}
   chunks.push(chunk);
  }
  bodies.set(req,{data:Buffer.concat(chunks)});
 }catch(error){bodies.set(req,{status:[413,429].includes(error?.status)?error.status:400});}
}
async function readInput(req,validate=validateEvidenceRequest,maxBody=MAX_BODY){
 if(!isJson(req))throw Object.assign(Error(),{status:415});
 if(!bodies.has(req))await receiveBody(req,maxBody);
 const {data,status}=bodies.get(req);
 if(status||data.length>maxBody)throw Object.assign(Error(),{status:status??413});
 try{return validate(JSON.parse(data.toString('utf8')));}catch{throw Object.assign(Error(),{status:400});}
}
// D-10a: the server is the only evaluation clock. The deterministic engine
// accepts explicit second-precision UTC only, so the server timestamp is
// normalised here. An invalid clock becomes null and the engine fails closed.
function serverEvaluationNow(clock){
 try{
  const value=typeof clock==='function'?clock():null;
  const date=value instanceof Date?value:null;
  return date&&Number.isFinite(date.getTime())?date.toISOString().replace(/\.\d{3}Z$/,'Z'):null;
 }catch{return null;}
}
export function createInferenceServer({verify,projectId,pilotEnrollment,quota,infer,origin,maxConcurrent=2,canInfer=()=>true,providers=null,catalog=null,loadFamilyGrant=null,policyContextForRequest=async()=>{throw Error('Provider policy unavailable');},aiConsentPolicy=null,documents=null,verifications=null,sources=createSourceFetcher(),capabilities=null,privacyGuard=createPresidioGuard(),privacyReadiness=null,evaluationClock=()=>new Date(),limits=createRequestLimits(),limitClock=()=>performance.now(),proxyDiagnostic=null,diagnose=record=>console.error(JSON.stringify(record))}){
 if(!verify || !projectId || !quota || (!infer&&!providers) || !origin || !Number.isSafeInteger(maxConcurrent) || maxConcurrent<1)throw Error('Missing gateway configuration');
 // Per-class capacity (BY-11): documents, verification, sources and local
 // evaluation must not compete with each other or with model analysis. A short
 // queue absorbs a burst instead of failing the third concurrent student.
 // The first release read a misspelled name; it still works, but the documented
 // spelling wins (M30-OBS-02).
 const configuredRouteLimit=Number(process.env.BURSYAR_ROUTE_CONCURRENCY??process.env.BURSyar_ROUTE_CONCURRENCY??4);
 const routeLimit=Number.isSafeInteger(configuredRouteLimit)&&configuredRouteLimit>=2&&configuredRouteLimit<=64?configuredRouteLimit:4;
 const slotsByClass=new Map();
 const slotsFor=key=>{
  if(!slotsByClass.has(key))slotsByClass.set(key,createSlots({limit:key==='analysis'?maxConcurrent:key==='auth'?limits.authConcurrency:routeLimit,queue:limits.queue}));
  return slotsByClass.get(key);
 };
 const buckets=Object.fromEntries([['user',limits.userPerMinute],['write',limits.writePerMinute],['assess',limits.assessPerMinute],['heavy',limits.heavyPerMinute],['anonymous',limits.anonymousPerMinute],['address',limits.addressFailuresPerMinute]].map(([scope,perMinute])=>[scope,createBuckets({perMinute,now:limitClock})]));
 const inFlight=new Map();let bufferedBytes=0;
 const report=createLimitReporter(diagnose,limitClock);
 const tooMany=(res,scope,retryAfter)=>{report(scope);return send(res,429,{error:'Too many requests; retry later',code:'rate_limited',retryAfterSeconds:retryAfter},{'retry-after':String(retryAfter)});};
 const busy=(res,scope)=>{report(scope);return send(res,429,{error:'Busy; retry later',code:'busy',retryAfterSeconds:2},{'retry-after':'2'});};
 // Token verification is the only work an unauthenticated caller can cause, so
 // it has its own bounded pool and a per-address count of failures.
 async function admitIdentity(req,res,signal,check){
  if(typeof req.headers.authorization!=='string'){
   const anonymous=buckets.anonymous.take('all');
   if(!anonymous.ok){tooMany(res,'anonymous',anonymous.retryAfter);return null;}
  }
  // D-19: never refuse before the credential check. A valid student behind a
  // shared address must still sign in when someone else on that address failed.
  // Only a failed check consumes the address bucket; an exhausted bucket then
  // converts that failure into 429.
  const addressKey=clientBucketKey(clientAddress(req,limits.clientAddress));
  const slots=slotsFor('auth');
  if(!(await slots.acquire('auth',{signal}))){busy(res,'auth');return null;}
  try{return {identity:await check()};}
  catch(error){
   if(addressKey&&error?.status!==403){
    const failures=buckets.address.take(addressKey);
    if(!failures.ok){tooMany(res,'address',failures.retryAfter);return null;}
   }
   return {error};
  }
  finally{slots.release('auth');}
 }
 function overUserLimit(uid,scopes){
  for(const scope of scopes){const result=buckets[scope].take(uid);if(!result.ok)return {scope,retryAfter:result.retryAfter};}
  return null;
 }
 const server=createServer(async(req,res)=>{
  // D-14: in ingress mode the shared secret is an origin-isolation boundary for
  // every request, including health and direct requests without an API route.
  if(limits.clientAddress.mode==='ingress'&&!ingressAuthorized(req,limits.clientAddress))return send(res,403,{error:'Ingress authentication required',code:'ingress_required'});
  if(req.method==='GET' && req.url?.split('?',1)[0]==='/health')return send(res,200,capabilities?{ok:true,capabilities}: {ok:true});
  let route=req.url;
  const family=/^\/api\/family\/([a-zA-Z0-9_-]{1,80})(\/.*)$/.exec(route??'');
  if(family)route='/api'+family[2];
  // A query string selects options (for example the reviewed language policy);
  // it must never change which route runs.
  const query=new URL(req.url,'http://localhost').searchParams;
  route=route.split('?')[0];
  // Review-only topology measurement (Mission 37). Without the operator token
  // this route is a plain 404; production never constructs the option.
  if(proxyDiagnostic&&route===PROXY_DIAGNOSTIC_PATH){
   const anonymous=buckets.anonymous.take('all');
   if(!anonymous.ok)return tooMany(res,'anonymous',anonymous.retryAfter);
   if(req.method!=='GET'||!diagnosticAuthorized(req.headers['x-bursyar-diagnostic-token'],proxyDiagnostic))return send(res,404,{error:'Not found'});
   return send(res,200,describeRequestTopology(req,limits,proxyDiagnostic));
  }
  const localRoute=['/api/evaluate','/api/scholarships','/api/export','/api/erase'].includes(route);
  const sourceRoute=!family&&req.method==='POST'&&['/api/source','/api/source/import'].includes(route);
  const importRoute=route==='/api/source/import';
  const documentRoute=/^\/api\/(?:documents(?:\/[a-f0-9-]{36}(?:\/(?:review|map|page))?)?|profile(?:\/personal)?|qualification|language)$/.test(route??'');
  // Credential verification: students may record a request; only a server-side
  // issuer decision (no HTTP route) can change a status to verified.
  const verificationProviderRoute=route==='/api/verifications/providers';
  const verificationRoute=/^\/api\/verifications(?:\/[a-f0-9-]{36})?$/.test(route??'');
  const accountRoute=route==='/api/me';
  // A student's own consent for the one self-declared AI provider (Bedrock or Groq).
  // Personal account state: never reachable through a family route.
  const aiConsentRoute=route==='/api/ai-consent';
  // Application plans are personal account state; unlike documents they have no
  // guardian-scoped route, so a family request can never read or write them.
  const planRoute=/^\/api\/plans(?:\/([a-zA-Z0-9_-]{1,80}))?$/.exec(route??'');
  // Authenticated self-test for the mandatory external-provider privacy gate.
  // It never accepts source text and never calls a model or reserves quota.
  const savedRoute=route==='/api/saved-scholarships';
  const privacyScannerRoute=route==='/api/privacy/scanner';
  if(!(req.method==='POST'&&req.url==='/api/analyze')&&!documentRoute&&!sourceRoute&&!localRoute&&!family&&!verificationRoute&&!verificationProviderRoute&&!accountRoute&&!planRoute&&!aiConsentRoute&&!privacyScannerRoute&&!savedRoute)return send(res,404,{error:'Not found'});
  if(req.headers.origin && req.headers.origin!==origin)return send(res,403,{error:'Origin denied'});
  if(accountRoute){
   // Capability probe. It reports enrolment so the client can explain the
   // closed pilot before a form is filled; it never authorises a private route.
   if(req.method!=='GET')return send(res,405,{error:'Method unavailable'});
   try{
    const admitted=await admitIdentity(req,res,undefined,()=>identify(req.headers.authorization,verify,projectId,pilotEnrollment));
    if(!admitted)return;
    if(admitted.error)throw admitted.error;
    const {identity}=admitted;
    const over=overUserLimit(identity.uid,['user']);
    if(over)return tooMany(res,over.scope,over.retryAfter);
    return send(res,200,{authenticated:true,...(pilotEnrollment?.mode==='public_beta'?{enrollmentMode:'public_beta'}:{}),enrolled:identity.enrolled,enrollment:identity.emailUnverified?'email_unverified':pilotEnrollment?.mode==='public_beta'?'public_beta':'closed_pilot',capabilities:{documents:identity.enrolled,profile:identity.enrolled,plans:identity.enrolled&&Boolean(documents),savedScholarships:identity.enrolled&&Boolean(documents),qualification:identity.enrolled&&Boolean(documents),verifications:identity.enrolled&&Boolean(verifications),analysis:identity.enrolled}});
   }catch{return send(res,401,{error:'Sign in required',code:'unauthorized'});}
  }
  // Signed-out visitors may learn only whether AI consent is offered (and for which provider), so the
  // page can ask them to sign in; regions and stored consent need an account.
  if(aiConsentRoute&&req.method==='GET'&&!req.headers.authorization){const anonymous=buckets.anonymous.take('all');if(!anonymous.ok)return tooMany(res,'anonymous',anonymous.retryAfter);return send(res,200,{available:Boolean(aiConsentPolicy&&documents),...(aiConsentPolicy&&documents?{provider:aiConsentPolicy.provider}:{}),signedIn:false});}
  // No CORS headers; proxy same-origin /api to this service. No cookie authentication.
  const routeClass=localRoute?'local':documentRoute||aiConsentRoute?'documents':(planRoute||savedRoute)?'plans':verificationRoute||verificationProviderRoute?'verifications':sourceRoute?'sources':privacyScannerRoute?'privacy':'analysis';
  const pending=new AbortController();
  const disconnected=()=>{if(!res.writableEnded)pending.abort();};
  res.once('close',disconnected);
  let counted=null,slot=null,body=null;
  try {
   const admitted=await admitIdentity(req,res,pending.signal,()=>authenticate(req.headers.authorization,verify,projectId,pilotEnrollment));
   if(!admitted)return;
   if(admitted.error){const error=admitted.error;const status=error?.status===403?403:401;if(routeClass==='analysis'){try{diagnose({event:'analysis_refused',requestId:randomUUID(),stage:'auth',reason:status===403?(error?.code??'account_not_enrolled'):'unauthorized',status});}catch{/* logging must not change the response */}}return send(res,status,{error:'Sign in with an approved account',code:error?.code??'unauthorized'});}
   const uid=admitted.identity;
   const write=!['GET','HEAD'].includes(req.method);
   // Heavy work reads or writes the whole account, fetches a page or runs a
   // model. Evaluation is cheap but is the endpoint a script would hammer.
   const heavy=sourceRoute||routeClass==='analysis'||route==='/api/export'||route==='/api/erase'||(req.method==='POST'&&route==='/api/documents');
   const over=overUserLimit(uid,['user',...(route==='/api/evaluate'?['assess']:heavy?['heavy']:write?['write']:[])]);
   if(over)return tooMany(res,over.scope,over.retryAfter);
   if((inFlight.get(uid)??0)>=limits.userInFlight)return busy(res,'user_in_flight');
   inFlight.set(uid,(inFlight.get(uid)??0)+1);counted=uid;
   if(write){
    body={max:limits.bodyBytes,held:0,get used(){return bufferedBytes;},set used(value){bufferedBytes=value;}};
    await receiveBody(req,importRoute?400*1024:route==='/api/documents'?MAX_DOCUMENT_BODY:MAX_BODY,body);
    if(bodies.get(req)?.status===429)return busy(res,'memory');
   }
   if(!(await slotsFor(routeClass).acquire(uid,{signal:pending.signal})))return busy(res,routeClass);
   slot=uid;
   if(privacyScannerRoute){
    if(req.method!=='GET')return send(res,405,{error:'Method unavailable'});
    try{
     const readiness=typeof privacyReadiness==='function'?await privacyReadiness():await describePresidioReadiness(privacyGuard);
     return send(res,200,readiness);
    }catch{return send(res,503,{state:'unavailable',configured:typeof privacyGuard==='function',reason:'readiness_unavailable'});}
   }
   let storageOwner=uid;
   if(family){
    if(route==='/api/profile/personal'||savedRoute)return send(res,403,{error:'Family request unavailable'});
    // Family routes have no generative endpoint, even for an adult guardian.
    if(!documentRoute&&!localRoute)return send(res,403,{error:'Family request unavailable'});
    try{storageOwner=(await resolveFamilyScope({uid,subjectId:family[1],loadGrant:loadFamilyGrant})).storageOwner;}catch{return send(res,403,{error:'Family request unavailable'});}
    // A majority handoff durably revokes the old guardian-scoped data route.
    if(await documents?.isTransferred(storageOwner))return send(res,403,{error:'Family request unavailable'});
   }
   if(family&&(planRoute||savedRoute||aiConsentRoute))return send(res,403,{error:'Family request unavailable'});
   if(savedRoute){
    if(!documents)return send(res,503,{error:'Saved scholarship storage unavailable'});
    try{
     if(req.method==='GET')return send(res,200,await documents.savedScholarships(storageOwner));
     if(req.method==='PUT'){
      const result=await documents.updateSavedScholarships(storageOwner,await readInput(req,x=>x));
      return send(res,result.ok?200:409,result);
     }
     return send(res,405,{error:'Method unavailable'});
    }catch(error){
     const status=error instanceof DocumentError?error.status:[400,413,415].includes(error.status)?error.status:503;
     try{diagnose({event:'saved_route_failed',requestId:randomUUID(),route,status,code:storageProblem(error)??error?.code??error?.name??'unknown'});}catch{/* logging must not change the response */}
     return send(res,status,{error:'Saved scholarship storage unavailable'});
    }
   }
   if(aiConsentRoute){
    try{
     if(req.method==='GET')return send(res,200,describeAiConsent(aiConsentPolicy,aiConsentPolicy&&documents?await documents.aiConsent(uid):null));
     if(!aiConsentPolicy||!documents)return send(res,503,{error:'AI consent unavailable',code:'unavailable'});
     if(req.method==='PUT'){
      const record=buildAiConsent(await readInput(req,x=>x),aiConsentPolicy);
      return send(res,200,describeAiConsent(aiConsentPolicy,await documents.setAiConsent(uid,record)));
     }
     if(req.method==='DELETE'){await documents.withdrawAiConsent(uid);return send(res,200,describeAiConsent(aiConsentPolicy,null));}
     return send(res,405,{error:'Method unavailable'});
    }catch(error){
     const status=error instanceof AiConsentError||error instanceof DocumentError?error.status:[400,413,415].includes(error.status)?error.status:503;
     return send(res,status,{error:'AI consent unavailable',code:error instanceof AiConsentError?error.code:status===503?'unavailable':'invalid'});
    }
   }
   if(planRoute){
    if(!documents)return send(res,503,{error:'Application plan storage unavailable'});
    try{
     const planId=planRoute[1];
     // prunedThrough is the owner's deletion watermark. A client that lists
     // before it writes can see why an old copy must not be recreated.
     if(req.method==='GET'&&!planId)return send(res,200,{plans:await documents.listPlans(storageOwner),...typeof documents.listPlanMeta==='function'?{prunedThrough:(await documents.listPlanMeta(storageOwner)).prunedThrough}:{}});
     // The expected version is the client's concurrency token. A mismatch is a
     // conflict that names the committed version, never a silent overwrite.
     if(req.method==='PUT'&&planId){
      const result=await documents.putPlan(storageOwner,planId,await readInput(req,x=>x));
      return send(res,result.ok?200:result.code==='limit'?429:409,result);
     }
     if(req.method==='DELETE'&&planId){
      const result=await documents.deletePlan(storageOwner,planId,await readInput(req,x=>x));
      return send(res,result.ok?200:409,result);
     }
     // A plan id only supports PUT and DELETE. GET of one plan is not part of
     // the contract, so it must not be mistaken for a write.
     return send(res,404,{error:'Not found'});
    }catch(error){
     const status=error instanceof DocumentError?error.status:[400,413,415].includes(error.status)?error.status:503;
     try{diagnose({event:'plan_route_failed',requestId:randomUUID(),route,status,code:storageProblem(error)??error?.code??error?.name??'unknown'});}catch{/* logging must not change the response */}
     return send(res,status,{error:'Application plan storage unavailable'});
    }
   }
   if(localRoute){
    try{
     if(route==='/api/scholarships'&&req.method==='GET')return send(res,200,{scholarships:catalog?.list()??[],unavailable:catalog?.history?.()??[],externalInference:false});
     if(!documents)return send(res,503,{error:'Local processing unavailable'});
     if(route==='/api/evaluate'&&req.method==='POST'){
      const body=await readInput(req,x=>x);
      // An unknown scholarship id is a client validation error (422), never a
      // service fault: resolve it explicitly before the evaluator runs.
      let scholarship=null;
      if(catalog&&typeof body?.scholarshipId==='string'){try{scholarship=catalog.get(body.scholarshipId)??null;}catch{scholarship=null;}}
      if(!scholarship)return send(res,422,{error:'Reviewed scholarship unavailable'});
      return send(res,200,evaluateReviewedScholarship(scholarship,await documents.profile(storageOwner),{evaluationNow:serverEvaluationNow(evaluationClock)}));
     }
     if(route==='/api/export'&&req.method==='GET'){
      const data=await documents.export(storageOwner,{includePersonalDetails:!family});
      // A student's export includes their verification requests and the issuer
      // decisions recorded for them, never an inferred authenticity claim.
      // Plans live in the same owner snapshot, so the export is one read.
      return send(res,200,verifications?{...data,verificationRequests:verifications.list(storageOwner).requests}:data);
     }
     if(route==='/api/erase'&&req.method==='DELETE'){
      // Erase verification records first: if this step fails, retain the
      // documents so the caller can safely retry without partial data loss.
      // Both stores must complete before reporting success.
      verifications?.eraseOwner?.(storageOwner);
      await documents.eraseOwner(storageOwner);
      return send(res,200,{deleted:true});
     }
     return send(res,405,{error:'Method unavailable'});
    }catch(error){
     // Client-shape errors keep their own status; anything else is a retryable
     // service fault. Bodies stay generic so no storage detail leaks.
     const status=Number.isInteger(error?.status)?error.status:503;
     try{diagnose({event:'local_route_failed',requestId:randomUUID(),route,status,code:storageProblem(error)??error?.code??error?.name??'unknown'});}catch{/* logging must not change the response */}
     return send(res,status,{error:'Local processing unavailable'});
    }
   }
   if(verificationRoute||verificationProviderRoute){
    if(!verifications)return send(res,503,{error:'Verification workflow unavailable'});
    try{
     if(verificationProviderRoute){
      if(req.method!=='GET')return send(res,405,{error:'Method unavailable'});
      return send(res,200,verifications.providers());
     }
     const id=route.split('/')[3];
     if(req.method==='GET'&&!id)return send(res,200,verifications.list(storageOwner));
     if(req.method==='GET'&&id)return send(res,200,verifications.get(storageOwner,id));
     if(req.method==='POST'&&!id)return send(res,201,verifications.create(storageOwner,await readInput(req,x=>x)));
     if(req.method==='DELETE'&&id)return send(res,200,verifications.withdraw(storageOwner,id));
     return send(res,405,{error:'Method unavailable'});
    }catch(error){return send(res,error instanceof VerificationError?error.status:[400,413,415].includes(error.status)?error.status:503,{error:'Verification request unavailable'});}
   }
   if(sourceRoute){
    try{const body=await readInput(req,x=>x,importRoute?400*1024:MAX_BODY);const source=importRoute?sources.importSource(body,{uid}):await sources.fetchSource(body?.url,{signal:pending.signal,uid});return send(res,200,source);}
    catch(error){return send(res,error instanceof SourceFailure?(error.code==='busy'?429:422):400,{error:'Source retrieval unavailable',code:error instanceof SourceFailure?error.code:'invalid_request'});}
   }
   if(documentRoute){
    if(!documents)return send(res,503,{error:'Document workflow unavailable'});
    try{
     const id=route.split('/')[3];
     // The qualification interpretation is computed here, from stored facts,
     // so the browser never invents a classification or an equivalency.
     if(req.method==='GET'&&route==='/api/qualification'){
      const profile=await documents.profile(storageOwner);
      const qualification=interpretAfghanQualification(profile);
      return send(res,200,{contractVersion:2,qualification,actions:qualificationActions(qualification)});
     }
     // Language evidence is interpreted here, against the reviewed policy, so
     // the browser renders a verdict instead of comparing scores itself. The
     // policy is an allowlisted id; a query string is routing, not user input
     // that may select an unreviewed rule.
     if(req.method==='GET'&&route==='/api/language'){
      const policyId=query.get('policy')??DEFAULT_LANGUAGE_POLICY;
      if(!isLanguagePolicyId(policyId))return send(res,400,{error:'Unknown language policy'});
      const profile=await documents.profile(storageOwner);
      return send(res,200,languageProfile(profile,{policyId}));
     }
     if(route==='/api/profile/personal'){
      if(req.method==='GET')return send(res,200,await documents.personalDetails(uid));
      if(req.method==='PUT')return send(res,200,await documents.updatePersonalDetails(uid,await readInput(req,x=>x)));
      return send(res,405,{error:'Method unavailable'});
     }
     if(req.method==='PUT'&&route==='/api/profile')return send(res,200,await documents.updateProfile(storageOwner,await readInput(req,x=>x)));
     if(req.method==='DELETE'&&route==='/api/profile')return send(res,200,await documents.deleteProfile(storageOwner));
     if(req.method==='GET'&&route==='/api/documents')return send(res,200,await documents.list(storageOwner));
     if(req.method==='GET'&&route==='/api/profile')return send(res,200,await documents.profile(storageOwner));
     if(req.method==='POST'&&route==='/api/documents')return send(res,201,await documents.upload(storageOwner,await readInput(req,x=>x,MAX_DOCUMENT_BODY)));
     if(req.method==='GET'&&id)return send(res,200,await documents.get(storageOwner,id));
     if(req.method==='DELETE'&&id)return send(res,200,await documents.delete(storageOwner,id));
     if(req.method==='POST'&&id&&route.endsWith('/page'))return send(res,200,await documents.updatePage(storageOwner,id,await readInput(req,x=>x)));
     if(req.method==='POST'&&id&&route.endsWith('/review'))return send(res,200,await documents.review(storageOwner,id,(await readInput(req,x=>x))?.decisions));
     if(req.method==='POST'&&id&&route.endsWith('/map'))return send(res,200,await documents.map(storageOwner,id,await readInput(req,x=>x)));
     return send(res,405,{error:'Method unavailable'});
    }catch(error){
     const problem=storageProblem(error);
     if(problem)try{diagnose({event:'document_route_failed',requestId:randomUUID(),status:503,code:problem});}catch{/* logging must not change the response */}
     return send(res,error instanceof DocumentError?error.status:[400,413,415].includes(error.status)?error.status:503,{error:'Document request unavailable'});
    }
   }
   const rawInput=await readInput(req,x=>x);
   // A refused analysis logs only which gate refused it, never the uid, text or record.
   const refuse=(status,body,stage,reason,extra={})=>{try{diagnose({event:'analysis_refused',requestId:randomUUID(),stage,reason,status,...extra});}catch{/* logging must not change the response */}return send(res,status,body);};
   let input;try{input=validateEvidenceRequest(rawInput);}catch{return refuse(400,{error:'Invalid analysis request'},'request','invalid_request');}
   let retrieval=null;
   if(rawInput.receipt){if(rawInput.sourceApproved!==true)return refuse(400,{error:'Review source before analysis'},'request','source_not_approved');try{retrieval=sources.verify(rawInput.receipt,input.text,input.sourceUrl,uid);}catch{return refuse(400,{error:'Source preview expired or changed; fetch again or use manual text'},'request','source_receipt_invalid');}}
   // Policy is evaluated before prompts, quota reservation or any provider call.
   let adapter,context;
   {
    try {context=await policyContextForRequest({uid});}catch(error){return refuse(403,{error:'Analysis unavailable for this request'},'policy',typeof error?.reason==='string'?error.reason:'policy_unavailable',{source:error?.source??null,provider:error?.provider??null});}
    const decision=authorizeAnalysisContext(context);
    if (!decision.allowed || decision.route==='deterministic'||loadFamilyGrant&&context.provider!=='self_hosted')return refuse(403,{error:'Analysis unavailable for this request'},'decision',!decision.allowed?decision.reason:decision.route==='deterministic'?'deterministic_route':'family_deployment',{provider:context.provider??null});
   }
   adapter=providers?.[context.provider??'meta']??(!providers&&infer?{provider:'meta',model:infer.configuration?.model,available:true,infer,reservationUnits:infer.reservationUnits,quota}:null);
   if(adapter&&adapter.model!==context.model)return refuse(403,{error:'Analysis unavailable for this request'},'adapter','model_mismatch',{provider:context.provider??null});
   if(!adapter||adapter.available!==true||typeof adapter.infer!=='function')return refuse(503,{error:'Analysis unavailable'},'adapter','adapter_unavailable',{provider:context.provider??null});
   if(adapter.provider!==(context.provider??'meta'))return refuse(403,{error:'Analysis unavailable for this request'},'adapter','provider_mismatch',{provider:context.provider??null});
   if(!canInfer(adapter.provider))return refuse(503,{error:'Analysis unavailable'},'adapter','spending_not_approved',{provider:adapter.provider});
   if(res.destroyed)return;
   // Only an explicit negative answer from the scanner permits a third-party
   // call. Anything else is a screening failure, not a finding: answering 422
   // "remove personal details" to a timeout would tell the student their text
   // contains something it was never read for.
   if(adapter.provider!=='self_hosted'){
    if(typeof privacyGuard!=='function')return refuse(503,{error:'Analysis unavailable'},'privacy','privacy_guard_unavailable',{provider:adapter.provider});
    let blocked;
    try{blocked=await privacyGuard(input.text,pending.signal);}catch{return refuse(503,{error:'Analysis unavailable'},'privacy','privacy_guard_unavailable',{provider:adapter.provider});}
    if(res.destroyed)return;
    if(blocked!==false&&blocked!==true)return refuse(503,{error:'Analysis unavailable'},'privacy','privacy_guard_inconclusive',{provider:adapter.provider});
    if(blocked===true)return refuse(422,{error:'Remove personal contact or identity details before analysis'},'privacy','personal_details_found',{provider:adapter.provider});
   }
   const messages=evidencePrompt(input);
   // UTF-8 bytes conservatively bound input tokens; fixed maximum output reservation.
   const units=typeof adapter.reservationUnits==='function'?adapter.reservationUnits(messages):metaReservationUnits(adapter.model,messages);
   if(!Number.isSafeInteger(units)||units<1||(context.maxReservationUnits!==undefined&&units>context.maxReservationUnits))return refuse(403,{error:'Analysis unavailable for this request'},'reservation','reservation_too_large',{provider:adapter.provider});
   try{await (adapter.quota??quota).reserve(uid,units);}catch(error){return refuse(error instanceof QuotaExceeded?429:503,{error:error instanceof QuotaExceeded?'Quota exhausted':'Quota storage unavailable'},'quota',error instanceof QuotaExceeded?'quota_exhausted':'quota_storage_unavailable',{provider:adapter.provider});}
   const started=performance.now(),requestId=randomUUID();
   let stage='provider';
   try {
    const raw=await adapter.infer(messages,{signal:pending.signal,requestId});
    stage='evidence';
    const output=normalizeEvidence(raw,input);
    // A source receipt is verified by sources.verify(uid, digest, URL) above.
    // Only a verified server-fetched receipt can attest collection time;
    // it still cannot establish issuer authenticity or institutional policy.
    if (retrieval?.kind==='server_fetched') {
      const collected=typeof retrieval.retrievedAt==='string'?retrieval.retrievedAt.slice(0,10):null;
      const checked=new Date().toISOString().slice(0,10);
      output.sourceAudits=output.criteria.map(criterion=>({
        criterionId:criterion.id,
        ...auditScholarshipEvidence({
          sourceUrl:input.sourceUrl,sourceText:input.text,excerpt:criterion.excerpt,
          expectedDigest:output.sourceDigest,capturedOn:collected,checkedOn:checked,
          contradictions:output.compilation.contradictions.filter(x=>x.requirementIds?.includes(criterion.id))
        })
      }));
    }
    output.sourceProvenance=retrieval??{kind:'user_pasted_text',sourceUrl:input.sourceUrl,retrievedAt:null,suppliedAt:new Date().toISOString(),digest:output.sourceDigest,trust:'user_supplied_unverified'};
    if(retrieval?.kind==='server_fetched')output.retrieval=retrieval;
    try{diagnose({event:'analysis_validated',requestId,stage:'evidence',elapsedMs:Math.round(performance.now()-started),criteriaCount:output.criteria.length,fundingCount:output.funding.length,requiresHumanReview:true,coverageComplete:false});}catch{/* Logging does not alter validation. */}
    return send(res,200,output);
   }catch(error){
    const known=error instanceof MetaFailure;
    // Never spread an error or log messages, headers, source, UID or model output.
    const record={event:'analysis_failed',requestId,stage,code:known?error.code:error instanceof EvidenceFailure?error.code:stage==='evidence'?'evidence_invalid':'provider_unknown',providerStatus:known?error.providerStatus:null,...(known&&error.providerError?{providerError:error.providerError}:{}),elapsedMs:Math.round(performance.now()-started),...(known&&error.diagnostics?{provider:safeProviderDiagnostics(error.diagnostics)}:{})};
    try{diagnose(record);}catch{/* Logging failure must not change the safe response. */}
    return send(res,known?error.status:502,{error:'Analysis unavailable'});
   }
  }catch(error){return send(res,[400,413,415].includes(error.status)?error.status:500,{error:'Invalid analysis request'});}
  finally{
   if(slot!==null)slotsFor(routeClass).release(slot);
   if(body){bufferedBytes-=body.held;body.held=0;bodies.delete(req);}
   if(counted!==null){const left=inFlight.get(counted)-1;if(left>0)inFlight.set(counted,left);else inFlight.delete(counted);}
   res.off('close',disconnected);
  }
 });
 server.requestTimeout=15000;server.headersTimeout=10000;server.timeout=MAX_META_TIMEOUT_MS+10000;server.maxConnections=limits.connections;
 return server;
}

