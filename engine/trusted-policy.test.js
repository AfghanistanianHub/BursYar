import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrustedPolicyResolver} from './trusted-policy.js';
const provider={provider:'meta',enabled:true,model:'muse-spark-1.3',models:['muse-spark-1.3'],termsReviewed:true,termsValidUntil:4000,privacyReviewed:true,audience:'adult_only',regions:['CA'],consentVersion:1,maxReservationUnits:50000,dataClasses:['user_content']};
const record={uid:'one',subjectId:'one',provider:'meta',country:'CA',locationVerified:true,jurisdictionDecision:'allowed',ageVerified:true,subjectAgeVerified:true,userAgeBand:'adult_18_plus',subjectAgeBand:'adult_18_plus',verifiedAt:1000,expiresAt:3000,consent:{active:true,version:1,provider:'meta',subjectId:'one'}};
test('trusted resolver binds identity, expiry, region, contract, consent and exact configured model',async()=>{
 const resolve=(r=record,p=provider)=>createTrustedPolicyResolver({loadRecord:async()=>r,providers:{meta:p},now:()=>2000});
 assert.equal((await resolve()({uid:'one'})).model,'muse-spark-1.3');
 for(const change of [{uid:'two'},{subjectId:'child'},{country:'AF'},{country:'IR'},{country:'PK'},{country:null},{expiresAt:2000},{verifiedAt:3000},{revoked:true},{locationVerified:false},{ageVerified:false},{subjectAgeVerified:false},{consent:{...record.consent,active:false}},{consent:{...record.consent,version:0}}])await assert.rejects(resolve({...record,...change})({uid:'one'}));
 for(const change of [{enabled:false},{termsReviewed:false},{termsValidUntil:2000},{privacyReviewed:false},{model:'contributor'},{regions:[]},{dataClasses:[]},{maxReservationUnits:0}])await assert.rejects(resolve(record,{...provider,...change})({uid:'one'}));
});
test('resolver reloads evidence on every call and supplies no HTTP input to loader',async()=>{
 let r=record;let args;const resolve=createTrustedPolicyResolver({loadRecord:async(...a)=>{args=a;return r;},providers:{meta:provider},now:()=>2000});
 await resolve({uid:'one',country:'CA',headers:{country:'CA'}});assert.deepEqual(args,['one',null]);r={...record,revoked:true};await assert.rejects(resolve({uid:'one'}));
});

test('Meta country prohibitions cannot be overridden by a configured allowlist',async()=>{for(const country of ['AF','IR','PK','HK','RU','UA']){const resolve=createTrustedPolicyResolver({loadRecord:async()=>({...record,country}),providers:{meta:{...provider,regions:[country]}},now:()=>2000});await assert.rejects(resolve({uid:'one'}));}});

test('a refusal names the failed check and the record source, never the uid or country',async()=>{
 const resolve=(r,p=provider)=>createTrustedPolicyResolver({loadRecord:async()=>r,providers:{meta:p},now:()=>2000});
 const reasonOf=async(r,p)=>{try{await resolve(r,p)({uid:'one'});return null;}catch(error){assert.equal(error.message,'Policy not cleared');assert.doesNotMatch(JSON.stringify({...error}),/"one"|"CA"/);return [error.reason,error.source,error.provider];}};
 assert.deepEqual(await reasonOf(undefined),['record_missing',null,null]);
 assert.deepEqual(await reasonOf({...record,expiresAt:2000}),['record_expired','admin','meta']);
 assert.deepEqual(await reasonOf({...record,verifiedAt:1000,expiresAt:1000+86400001},{...provider,termsValidUntil:86400000*3}),['record_longer_than_24h','admin','meta']);
 assert.deepEqual(await reasonOf(record,{...provider,termsValidUntil:2000}),['provider_terms_expired','admin','meta']);
 assert.deepEqual(await reasonOf({...record,country:'FR'}),['region_not_allowed','admin','meta']);
 assert.deepEqual(await reasonOf({...record,selfDeclared:true,consent:{...record.consent,version:2}}),['consent_not_current','self_declared','meta']);
 const failing=createTrustedPolicyResolver({loadRecord:async()=>{throw Error('Trusted evidence unavailable');},providers:{meta:provider},now:()=>2000});
 await assert.rejects(failing({uid:'one'}),error=>error.reason==='records_unavailable');
});
