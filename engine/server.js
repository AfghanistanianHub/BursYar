import {listenHost} from './listen-config.js';
import {defaultCatalog} from './default-catalog.js';
import {createDocumentStorage} from './document-storage.js';
import {createVerificationService,VerificationStore} from './verification.js';
import {isSpendingConfirmed} from './spending.js';
import {createFirebaseVerifier,firebaseVerificationGaps} from './auth.js';
import {REVIEW_EXTERNAL_URL} from './pilot-enrollment.js';
import {createEnrollmentPolicy,describeEnrollment} from './enrollment-policy.js';
import {createRequestLimits} from './request-limits.js';
import {createQuotaStorage} from './remote-quota.js';
import {createProvider} from './providers.js';
import {createTrustedPolicyResolver} from './trusted-policy.js';
import {selfDeclaredConsentPolicy,recordFromSelfDeclaredConsent,describeConsentSetup} from './ai-consent.js';
import {createScholarshipCatalog} from './deterministic.js';
import {readPrivateJson,readPrivateSetting} from './private-config.js';
import {describeCapabilities,formatCapabilities,resolveBuildCommit} from './capabilities.js';
import {createInferenceServer} from './http.js';
import {createProxyDiagnostic} from './proxy-diagnostic.js';
import {createPresidioGuard,describePresidioReadiness} from './presidio.js';
const env=process.env;
const pilotEnrollment=createEnrollmentPolicy(env);
const publicBeta=pilotEnrollment.mode==='public_beta';
if(!pilotEnrollment.configurationValid)console.error(`Enrollment stays closed_pilot: ${pilotEnrollment.reason}`);
const limits=createRequestLimits(env);
if(limits.invalid.length)console.error(`Invalid request limits ignored, reviewed defaults kept: ${limits.invalid.join(', ')}`);
const port=Number(env.PORT||8080);
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid PORT');
if(!env.BURSYAR_ORIGIN||!['http:','https:'].includes(new URL(env.BURSYAR_ORIGIN).protocol)||new URL(env.BURSYAR_ORIGIN).origin!==env.BURSYAR_ORIGIN)throw Error('Exact BURSYAR_ORIGIN required');
const integer=name=>{const n=Number(env[name]);if(!Number.isSafeInteger(n)||n<1)throw Error(`Positive ${name} required`);return n;};
// No file => deterministic-only startup; credentials alone never enable a provider.
const baseConfig=(await readPrivateSetting(env,'BURSYAR_PROVIDER_CONFIG','BURSYAR_PROVIDER_JSON'))??{};
if(!baseConfig||typeof baseConfig!=='object'||Array.isArray(baseConfig))throw Error('Provider configuration object required');
// The reviewed Amazon Bedrock entry may be kept in its own setting, so it can be
// added without rewriting the rest of the provider configuration.
const bedrockConfig=await readPrivateSetting(env,'BURSYAR_BEDROCK_CONFIG','BURSYAR_BEDROCK_JSON');
if(bedrockConfig!==undefined&&bedrockConfig!==null&&(typeof bedrockConfig!=='object'||Array.isArray(bedrockConfig)))throw Error('Bedrock configuration object required');
const config=bedrockConfig?{...baseConfig,bedrock:bedrockConfig}:baseConfig;
const providers={},quotas=[];
for(const provider of ['meta','gemini','self_hosted','experiential','groq','bedrock']){
 const p=config[provider]??{};
 // Family service is a separate product boundary. Meta/Gemini are disabled in
 // any deployment that provisions guardian grants, irrespective of caller age.
 // Owner decision for the public beta: no paid AI service. Open registration
 // must not become open spending, so every external provider is off in that mode.
 const enabled=p.enabled===true&&(!(env.BURSYAR_FAMILY_GRANTS||publicBeta)||provider==='self_hosted');
 const adapter=createProvider({...p,provider,enabled,key:provider==='meta'?env.META_API_KEY:provider==='gemini'?env.GEMINI_API_KEY:provider==='experiential'?env.EXPLABS_API_KEY:provider==='groq'?env.GROQ_API_KEY:provider==='bedrock'?env.BEDROCK_API_KEY?.trim():env.QWEN_API_KEY,model:p.model??(provider==='meta'?'muse-spark-1.3':undefined)});
 if(adapter.available){
  if(p.costReviewed!==true||!(p.worstCaseUsdPerUnit>0)||!Number.isFinite(p.worstCaseUsdPerUnit)||!(p.spendLimitUSD>0)||!Number.isFinite(p.spendLimitUSD))throw Error('Reviewed provider spending bound required');
  const lifetimeUnits=Math.min(integer('BURSYAR_LIFETIME_UNITS'),Math.floor(p.spendLimitUSD/p.worstCaseUsdPerUnit));
  if(!Number.isSafeInteger(lifetimeUnits)||lifetimeUnits<1)throw Error('Invalid provider spending bound');
  let quota;
  try{
   quota=await createQuotaStorage(env,{provider,limits:{userMinute:integer('BURSYAR_USER_MINUTE'),userDay:integer('BURSYAR_USER_DAY'),globalDay:integer('BURSYAR_GLOBAL_DAY'),lifetimeUnits}});
  }catch{
   // Fail closed: an unavailable or mismatched quota must NEVER enable inference.
   // Keep deterministic scholarship/document endpoints available instead of crashing.
   console.error(`Provider ${provider} disabled: quota initialization failed; review registered limits and storage configuration`);
   providers[provider]=Object.freeze({...adapter,available:false});
   continue;
  }
  quotas.push(quota);providers[provider]=Object.freeze({...adapter,quota});
 }else providers[provider]=adapter;
}
const catalog=env.BURSYAR_REVIEWED_CATALOG?createScholarshipCatalog(await readPrivateJson(env.BURSYAR_REVIEWED_CATALOG)):createScholarshipCatalog(defaultCatalog);
const loadFamilyGrant=env.BURSYAR_FAMILY_GRANTS?async(uid,subjectId)=>(await readPrivateJson(env.BURSYAR_FAMILY_GRANTS)).find(r=>r.guardianUid===uid&&r.subjectId===subjectId):null;
const documents=await createDocumentStorage(env);
// Owner-enabled exception (ai-consent.js): a Groq entry with selfDeclaredConsent
// lets a student's own stored consent stand in for an administrator record.
// Family deployments never use it, and Meta/Gemini cannot.
let aiConsentPolicy=null;
if(!env.BURSYAR_FAMILY_GRANTS&&!publicBeta&&documents){
 try{aiConsentPolicy=selfDeclaredConsentPolicy(config);}
 catch{console.error('Self-declared AI consent disabled: review the provider consentVersion and regions');}
}
const policyContextForRequest=createTrustedPolicyResolver({providers:config,loadRecord:async uid=>{
 const records=await readPrivateSetting(env,'BURSYAR_POLICY_RECORDS','BURSYAR_POLICY_RECORDS_JSON');
 // A current administrator record wins over a self-declared one; an expired
 // one no longer blocks the student's own consent.
 const record=Array.isArray(records)?records.find(r=>r.uid===uid&&r.subjectId===uid&&(!aiConsentPolicy||Number.isSafeInteger(r.expiresAt)&&r.expiresAt>Date.now())):undefined;
 if(record)return record;
 if(aiConsentPolicy)return recordFromSelfDeclaredConsent({uid,stored:await documents.aiConsent(uid),policy:aiConsentPolicy});
 if(!Array.isArray(records))throw Error('Trusted evidence unavailable');
 return undefined;
}});
// Credential verification requires both the private document store (ownership
// checks) and its own private database. Otherwise the workflow is unavailable.
const verifications=env.BURSYAR_VERIFICATION_DB&&documents?createVerificationService({store:new VerificationStore(env.BURSYAR_VERIFICATION_DB),documents}):null;
const isIsolatedReview=env.RENDER_EXTERNAL_URL===REVIEW_EXTERNAL_URL;
const proxyDiagnostic=createProxyDiagnostic(env,{isolatedReview:isIsolatedReview});
const verificationGaps=firebaseVerificationGaps(env);
if(verificationGaps.length)console.error(`Firebase verification configuration incomplete: ${verificationGaps.join(', ')} missing or invalid; authenticated requests will be refused.`);
const verify=createFirebaseVerifier({
 projectId:env.FIREBASE_PROJECT_ID,
 webApiKey:env.FIREBASE_WEB_API_KEY?.trim()||undefined,
 onVerificationFailure:isIsolatedReview?stage=>console.info(JSON.stringify({event:'review_firebase_verification_failed',stage})):undefined
});
const buildCommit=resolveBuildCommit(env);
const groqConsent=publicBeta?{offered:false,reason:'public_beta_no_external_ai'}:describeConsentSetup(config,{familyGrants:!!env.BURSYAR_FAMILY_GRANTS,documents:!!documents});
const capabilities=Object.freeze({...describeCapabilities({build:{commit:buildCommit},providerConfigPresent:!!(env.BURSYAR_PROVIDER_CONFIG||env.BURSYAR_PROVIDER_JSON),providerEnabled:config.meta?.enabled===true,familyGrantsPresent:!!env.BURSYAR_FAMILY_GRANTS,metaAvailable:providers.meta?.available===true,spendingConfirmed:isSpendingConfirmed(env),spendingApproved:config.meta?.spendingApproved===true,policyRecordsConfigured:!!(env.BURSYAR_POLICY_RECORDS||env.BURSYAR_POLICY_RECORDS_JSON),documentsAvailable:!!documents,documentStoragePersistence:documents?.persistence,storageScope:documents?(isIsolatedReview?'review':(env.BURSYAR_STORAGE_SCOPE??'production')):undefined,catalogAvailable:!!catalog}),groqConsent,enrollment:describeEnrollment(pilotEnrollment)});
// Only an explicitly configured local scanner can authorize third-party analysis.
// Missing or invalid configuration leaves deterministic features available and the gateway fail-closed.
let privacyGuard,privacyConfigurationInvalid=false;
try{privacyGuard=createPresidioGuard(env.BURSYAR_PRESIDIO_PYTHON);}
catch{privacyConfigurationInvalid=true;console.error('Privacy scanner configuration invalid; third-party inference remains blocked.');}
const privacyReadiness=()=>describePresidioReadiness(privacyGuard,{configured:Boolean(env.BURSYAR_PRESIDIO_PYTHON),configurationInvalid:privacyConfigurationInvalid});
const server=createInferenceServer({privacyGuard,privacyReadiness,documents,verifications,verify,pilotEnrollment,projectId:env.FIREBASE_PROJECT_ID,quota:{reserve(){throw Error('Provider unavailable');}},providers,catalog,loadFamilyGrant,origin:env.BURSYAR_ORIGIN,canInfer:provider=>isSpendingConfirmed(env)&&config[provider]?.spendingApproved===true,policyContextForRequest,aiConsentPolicy,capabilities,limits,proxyDiagnostic});
// Limit operational diagnostics to the isolated review service and fixed routes.
if(isIsolatedReview){
 const observedPaths=new Set(['/health','/api/me','/api/profile','/api/documents','/api/plans','/api/privacy/scanner']);
 server.on('request',(req,res)=>{
  const path=req.url?.split('?')[0];
  if(!observedPaths.has(path))return;
  res.once('finish',()=>{
   console.info(JSON.stringify({
    event:'review_private_request',
    path,
    status:res.statusCode,
    bearer:typeof req.headers.authorization==='string'&&req.headers.authorization.startsWith('Bearer '),
    origin:req.headers.origin===undefined?'absent':req.headers.origin===env.BURSYAR_ORIGIN?'expected':'other'
   }));
  });
 });
}
server.listen(port,listenHost(env),()=>{
 console.log(formatCapabilities(capabilities));
 console.log(`Enrollment mode: ${capabilities.enrollment.mode} (${capabilities.enrollment.reason}).`);
 console.log(`Client address mode: ${limits.clientAddress.mode}.`);
 if(proxyDiagnostic)console.log('Proxy diagnostic enabled on the isolated review service.');
 console.log(groqConsent.offered?`Student AI consent offered for ${groqConsent.provider} (${groqConsent.regions.join(',')}).`:`Student AI consent off: ${groqConsent.reason}.`);
});
for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>{server.close(()=>{for(const quota of quotas)quota.close();verifications?.close();documents?.close();process.exit(0);});server.closeIdleConnections();});
