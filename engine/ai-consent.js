// Student-declared consent for one external AI provider (Amazon Bedrock, or Groq).
//
// This is an explicit, owner-enabled exception to the trusted-record rule in
// docs/MULTI-PROVIDER-IMPLEMENTATION.md: when the reviewed provider entry sets
// `selfDeclaredConsent: true`, a signed-in student may state that they are 18
// or older, name the country they are in and consent to their pasted source
// text being sent to that provider. Nothing here verifies those statements; the
// resulting policy record is marked `selfDeclared` and every other gate
// (provider review, regions, spending, quotas, Meta restrictions) still applies.
// Meta and Gemini can never use this path.
// The first enabled entry in this order is the one offered; a consent given for
// one provider never counts for another.
export const SELF_DECLARED_PROVIDERS=Object.freeze(['bedrock','groq']);
// A stored consent must be re-confirmed after this long.
export const CONSENT_MAX_AGE_MS=180*24*60*60*1000;
// Each derived policy record is short lived; it is rebuilt on every request.
export const DERIVED_RECORD_TTL_MS=15*60*1000;
const CLOCK_SKEW_MS=5*60*1000;
const country=/^[A-Z]{2}$/;

export class AiConsentError extends Error{constructor(status,code){super('AI consent unavailable');this.status=status;this.code=code;}}

// Read once at startup from the provider configuration. Returns null unless the
// owner explicitly enabled the self-declared path on an enabled provider.
export function selfDeclaredConsentPolicy(config){
 for(const provider of SELF_DECLARED_PROVIDERS){
  const p=config?.[provider];
  if(p?.enabled!==true||p.selfDeclaredConsent!==true)continue;
  if(p.provider!==provider||!Number.isSafeInteger(p.consentVersion)||p.consentVersion<1||!Array.isArray(p.regions)||!p.regions.length||!p.regions.every(r=>typeof r==='string'&&country.test(r)))throw Error('Invalid self-declared consent configuration');
  return Object.freeze({provider,version:p.consentVersion,regions:Object.freeze([...p.regions])});
 }
 return null;
}

// Public, secret-free summary of why the student consent offer is on or off, for
// /health and the startup log, so an owner can see it without an account.
export function describeConsentSetup(config,{familyGrants=false,documents=true}={}){
 if(familyGrants)return {offered:false,reason:'family_deployment'};
 if(!documents)return {offered:false,reason:'no_document_store'};
 const enabled=SELF_DECLARED_PROVIDERS.filter(provider=>config?.[provider]?.enabled===true);
 if(!enabled.length)return {offered:false,reason:'provider_not_enabled'};
 if(!enabled.some(provider=>config[provider].selfDeclaredConsent===true))return {offered:false,reason:'self_declared_consent_off'};
 try{const policy=selfDeclaredConsentPolicy(config);return policy?{offered:true,provider:policy.provider,regions:[...policy.regions],version:policy.version}:{offered:false,reason:'provider_not_enabled'};}
 catch{return {offered:false,reason:'invalid_consent_settings'};}
}

// Shape check for a stored record (also used when restoring durable state).
export function validateAiConsentRecord(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw new TypeError('Invalid AI consent');
 const keys=Object.keys(value).sort().join(',');
 if(keys!=='adult,country,givenAt,provider,version')throw new TypeError('Invalid AI consent');
 if(!SELF_DECLARED_PROVIDERS.includes(value.provider)||!Number.isSafeInteger(value.version)||value.version<1||value.adult!==true||typeof value.country!=='string'||!country.test(value.country)||typeof value.givenAt!=='string'||!Number.isFinite(Date.parse(value.givenAt)))throw new TypeError('Invalid AI consent');
 return {provider:value.provider,version:value.version,adult:true,country:value.country,givenAt:value.givenAt};
}

// Builds the record to store from what the student submitted in the browser.
export function buildAiConsent(input,policy,now=Date.now()){
 if(!policy)throw new AiConsentError(503,'unavailable');
 if(!input||typeof input!=='object'||Array.isArray(input))throw new AiConsentError(400,'invalid');
 if(input.consent!==true||input.adult!==true)throw new AiConsentError(400,'confirmation_required');
 if(input.provider!==policy.provider||input.version!==policy.version)throw new AiConsentError(409,'outdated');
 if(typeof input.country!=='string'||!country.test(input.country))throw new AiConsentError(400,'invalid');
 if(!policy.regions.includes(input.country))throw new AiConsentError(422,'region');
 return {provider:policy.provider,version:policy.version,adult:true,country:input.country,givenAt:new Date(now).toISOString()};
}

// What the browser may see: the offer and the student's own stored answer.
export function describeAiConsent(policy,stored,now=Date.now()){
 if(!policy)return {available:false};
 return {available:true,provider:policy.provider,version:policy.version,regions:[...policy.regions],consent:stored&&currentConsent(policy,stored,now)?stored:null};
}

function currentConsent(policy,stored,now){
 const given=Date.parse(stored?.givenAt);
 return stored?.provider===policy.provider&&stored.version===policy.version&&stored.adult===true&&policy.regions.includes(stored.country)&&Number.isFinite(given)&&given<=now+CLOCK_SKEW_MS&&now-given<=CONSENT_MAX_AGE_MS;
}

// Turns a current stored consent into the short-lived policy record that
// createTrustedPolicyResolver expects. Anything else yields undefined, which
// the resolver treats as "Policy not cleared".
export function recordFromSelfDeclaredConsent({uid,stored,policy,now=Date.now()}){
 if(!policy||typeof uid!=='string'||!uid||!currentConsent(policy,stored,now))return undefined;
 return Object.freeze({
  uid,subjectId:uid,provider:policy.provider,selfDeclared:true,
  verifiedAt:now,expiresAt:now+DERIVED_RECORD_TTL_MS,
  country:stored.country,jurisdictionDecision:'allowed',locationVerified:true,
  ageVerified:true,subjectAgeVerified:true,userAgeBand:'adult_18_plus',subjectAgeBand:'adult_18_plus',
  consent:Object.freeze({active:true,version:stored.version,provider:policy.provider,subjectId:uid})
 });
}
