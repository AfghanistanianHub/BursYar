// Truthful runtime capability reporting. No secrets, keys, tokens, digests of
// private data, or cost estimates. A healthy HTTP server or a listed model is
// never described as successful inference; inferenceVerified is always false
// at startup. Per-request policy authorization is still required when Meta is
// configured.
const META_ACTIONS={
 provider_config_missing:'Provision an owner-only provider config file and set BURSYAR_PROVIDER_CONFIG. Deterministic features remain available.',
 provider_disabled:'Meta provider is not enabled in provider config (enabled!==true). Deterministic features remain available.',
 family_deployment_disables_meta:'Family-grants deployments disable Meta and Gemini. Use the deterministic path or a separately reviewed self-hosted deployment.',
 meta_credentials_missing:'Meta API key not configured for the enabled provider. Deterministic features remain available.',
 spending_not_confirmed:'Confirm the account spending limit after verifying the external cap (start-bursyar.command --confirm-spending-usd 5).',
 spending_not_approved:'Provider config requires spendingApproved:true with reviewed worstCaseUsdPerUnit and spendLimitUSD.',
 policy_records_unavailable:'Provision owner-only policy records and set BURSYAR_POLICY_RECORDS. Each request still requires a valid trusted record.',
 policy_authorization_required_per_request:'Meta inference is configured. Each /api/analyze request still requires a valid trusted policy record; catalog listing and server health never imply successful inference.'
};
export function describeMeta({providerConfigPresent=false,providerEnabled=false,familyGrantsPresent=false,metaAvailable=false,spendingConfirmed=false,spendingApproved=false,policyRecordsConfigured=false}={}){
 let state,reason;
 if(familyGrantsPresent&&providerEnabled){state='blocked';reason='family_deployment_disables_meta';}
 else if(!providerConfigPresent){state='disabled';reason='provider_config_missing';}
 else if(!providerEnabled){state='disabled';reason='provider_disabled';}
 else if(!metaAvailable){state='disabled';reason='meta_credentials_missing';}
 else if(!spendingConfirmed){state='disabled';reason='spending_not_confirmed';}
 else if(!spendingApproved){state='disabled';reason='spending_not_approved';}
 else if(!policyRecordsConfigured){state='blocked';reason='policy_records_unavailable';}
 else{state='configured';reason='policy_authorization_required_per_request';}
 return Object.freeze({state,reason,actionable:META_ACTIONS[reason],inferenceVerified:false});
}
// Deployed commit reporting for outside-dashboard deploy verification.
// The SHA of a public-repo commit is not sensitive. Render injects
// RENDER_GIT_COMMIT for git-backed services; BURSYAR_BUILD_SHA is the
// explicit override. Anything else (local runs, unknown providers)
// reports 'unknown' rather than guessing.
export function resolveBuildCommit(env={}){
 for(const name of ['BURSYAR_BUILD_SHA','RENDER_GIT_COMMIT','VERCEL_GIT_COMMIT_SHA']){
  const value=env?.[name];
  if(typeof value==='string'&&/^[0-9a-f]{40}$/i.test(value.trim()))return value.trim().toLowerCase();
 }
 return undefined;
}
export function describeBuild(input){
 const commit=typeof input==='string'?input:input?.commit;
 const sha=typeof commit==='string'&&/^[0-9a-f]{40}$/i.test(commit.trim())?commit.trim().toLowerCase():'unknown';
 return Object.freeze({commit:sha});
}
const STORAGE_PERSISTENCE=new Set(['sqlite_ephemeral','sqlite','supabase','supabase_review']);
const STORAGE_SCOPES=new Set(['production','review']);
export function describeCapabilities(input={}){
 const meta=describeMeta(input);
 const documentsAvailable=input.documentsAvailable===true;
 const catalogAvailable=input.catalogAvailable!==false;
 return Object.freeze({
  build:describeBuild(input.build),
  localAssessment:catalogAvailable
   ?Object.freeze({available:true,externalInference:false})
   :Object.freeze({available:false,reason:'catalog_unavailable',actionable:'Reviewed catalog failed to load; restart with a valid BURSYAR_REVIEWED_CATALOG or the built-in default.'}),
  sourceRetrieval:Object.freeze({available:true,trust:'public_web_unverified'}),
  documentStorage:documentsAvailable
   ?Object.freeze({
    available:true,
    ...(STORAGE_PERSISTENCE.has(input.documentStoragePersistence)?{persistence:input.documentStoragePersistence}:{}),
    ...(STORAGE_SCOPES.has(input.storageScope)?{scope:input.storageScope}:{})
   })
   :Object.freeze({available:false,reason:'document_database_not_configured',actionable:'Configure a durable private document store (SQLite path or server-only Supabase adapter) and restart.'}),
  // Application plans share the owner snapshot with documents, so they are
  // available exactly when that private store is; reporting them separately
  // lets the client tell a student which behaviour to expect.
  planStorage:documentsAvailable
   ?Object.freeze({available:true})
   :Object.freeze({available:false,reason:'plan_database_not_configured',actionable:'Configure the same durable private owner store used for documents; plans are stored per account in that snapshot.'}),
  meta,
  deterministicOnly:meta.state!=='configured',
  inferenceVerified:false
 });
}
// Single-line human summary for launcher logs. Never claims inference success.
export function formatCapabilities(capabilities){
 if(!capabilities||typeof capabilities!=='object')return 'Capabilities unknown: backend did not report status; build unknown; inference not verified.';
 const local=capabilities.localAssessment?.available===true?'available':'unavailable';
 const docs=capabilities.documentStorage?.available===true?'available':'unavailable';
 const plans=capabilities.planStorage?.available===true?'available':'unavailable';
 const sources=capabilities.sourceRetrieval?.available===true?'available':'unavailable';
 const meta=capabilities.meta;
 const metaText=meta&&typeof meta.state==='string'
  ?`Meta ${meta.state} (${meta.reason??'unknown_reason'})`
  :'Meta status unknown';
 const commit=capabilities.build?.commit;
 const buildText=typeof commit==='string'&&/^[0-9a-f]{40}$/i.test(commit)?`Build ${commit.toLowerCase()}.`:'Build unknown.';
 return `Local assessment ${local}; source retrieval ${sources}; document storage ${docs}; application plans ${plans}; ${metaText}. ${buildText} Inference verified: false.`;
}
