import {createHash} from 'node:crypto';
import {evaluateLanguagePolicy,languageGuidanceFor,languageCertificateState} from './language-qualification.js';
import {interpretAfghanQualification,qualificationActions} from './afghan-qualification.js';
import {assessRequirement,usableProfileFact,uncertainFact,UNCERTAIN_FACT_REASON} from './eligibility.js';
const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s.replace('Z','.000Z');
// Only trusted server configuration can create a reviewed catalog. Browser
// criteria and model interpretations are never accepted by this interface.
export function createScholarshipCatalog(programs,{now=Date.now}={}){
 if(!Array.isArray(programs)||programs.length>1000)throw Error('Invalid catalog');
 const entries=new Map();
 for(const entry of programs){
  const p=structuredClone(entry);const url=new URL(p.sourceUrl);
  if(!/^[a-zA-Z0-9_-]{1,80}$/.test(p.id)||entries.has(p.id)||url.protocol!=='https:'||url.username||url.password||
   p.review?.status!=='approved'||p.review.sourceVerification!=='official_source_reviewed'||
   !Number.isFinite(Date.parse(p.review.reviewedAt))||!date(p.review.expiresAt)||
   typeof p.sourceText!=='string'||p.sourceText.length>100000||p.sourceDigest!==createHash('sha256').update(p.sourceText).digest('hex')||
   !Array.isArray(p.rules)||!p.rules.length||p.rules.length>100)throw Error('Unreviewed catalog');
  const ids=new Set();
  for(const r of p.rules){if(!/^[a-zA-Z0-9_-]{1,80}$/.test(r.id)||ids.has(r.id)||typeof r.sourceExcerpt!=='string'||!r.sourceExcerpt.trim()||!p.sourceText.includes(r.sourceExcerpt))throw Error('Invalid reviewed rule');ids.add(r.id);}
  if(p.title!==undefined&&(typeof p.title!=='string'||!p.title.trim()||p.title.length>200))throw Error('Invalid catalog title');
  if(p.opportunityEndsAt!==undefined&&!date(p.opportunityEndsAt))throw Error('Invalid opportunity end');
  if(p.review.reconfirmedAt!==undefined&&!(Date.parse(p.review.reconfirmedAt)>=Date.parse(p.review.reviewedAt)))throw Error('Invalid reconfirmation date');
  entries.set(p.id,p);
 }
 // Two different facts end a listing. The opportunity itself can be over, or
 // only our reading of its page can be out of date. Neither is shown as open,
 // but a student is told which one it is.
 const endsAt=p=>{
  const own=p.rules.filter(r=>r.type==='deadline'&&r.submissionProgrammeId===p.id&&date(r.deadline)).map(r=>r.deadline);
  return [p.opportunityEndsAt,...own].filter(Boolean).sort().at(-1)??null;
 };
 const unavailableReason=p=>{
  const end=endsAt(p);
  if(end&&Date.parse(end)<=now())return 'opportunity_closed';
  return Date.parse(p.review.expiresAt)>now()&&Date.parse(p.review.reviewedAt)<=now()?null:'evidence_review_due';
 };
 return Object.freeze({history:()=>[...entries.values()].map(p=>({p,reason:unavailableReason(p)})).filter(x=>x.reason).map(({p,reason})=>({id:p.id,title:p.title??null,sourceUrl:p.sourceUrl,reason,closedAt:reason==='opportunity_closed'?endsAt(p):null,lastReviewedAt:p.review.reconfirmedAt??p.review.reviewedAt})),list:()=>[...entries.values()].filter(p=>unavailableReason(p)===null).map(p=>({id:p.id,title:p.title??null,sourceUrl:p.sourceUrl,review:structuredClone(p.review)})),get:id=>{
  const p=entries.get(id);if(!p||Date.parse(p.review.expiresAt)<=now()||Date.parse(p.review.reviewedAt)>now())throw Error('Scholarship unavailable');return structuredClone(p);
 }});
}
const bool=(v,pass)=>typeof v==='boolean'?(v===pass?'met':'not_met'):'unknown';
// Rules below read one profile fact directly. A fact marked uncertain (for
// example an OCR value the student accepted without confirming) must never
// decide such a rule either way: it is unknown until the value is confirmed.
const DIRECT_FACT={academic_minimum:()=> 'academicScore',document_available:()=> 'documents',prior_master_exclusion:()=> 'degree',deadline:()=> 'applicationSubmitted',funding_condition:r=>r.field,documented_exemption:r=>r.field};
function usesUncertainFact(r,profile,depth=0){
 if(!r||typeof r!=='object'||depth>2)return false;
 if(r.type==='any_of')return Array.isArray(r.alternatives)&&r.alternatives.some(a=>usesUncertainFact(a,profile,depth+1));
 const key=DIRECT_FACT[r.type]?.(r);
 return typeof key==='string'&&uncertainFact(usableProfileFact(profile,key));
}
function evaluate(r,profile,depth=0,options){
 if(r.ambiguous===true||r.conflicting===true||depth>2)return 'unknown';
 if(DIRECT_FACT[r.type]&&usesUncertainFact(r,profile,depth))return 'unknown';
 if(['minimum_degree','ielts_academic','boolean_exclusion','minimum_gpa','toefl_ibt','work_experience'].includes(r.type))return assessRequirement({...r,ambiguous:false},profile,options).status;
 if(r.type==='any_of'){
  if(!Array.isArray(r.alternatives)||!r.alternatives.length||r.alternatives.length>10)return 'unknown';
  const statuses=r.alternatives.map(a=>evaluate({...a,id:r.id,sourceUrl:r.sourceUrl,sourceExcerpt:r.sourceExcerpt},profile,depth+1,options));
  return statuses.includes('met')?'met':statuses.every(s=>s==='not_met')?'not_met':'unknown';
 }
 if(r.type==='academic_minimum'){
  const v=usableProfileFact(profile,'academicScore')?.value;
  if(!v||!Number.isFinite(v.score)||!Number.isFinite(v.scale)||!Number.isFinite(r.minimum)||!Number.isFinite(r.scale)||r.scale<=0||r.minimum<0||r.minimum>r.scale||v.scale!==r.scale||v.score<0||v.score>v.scale)return 'unknown';
  return v.score>=r.minimum?'met':'not_met';
 }
 if(r.type==='document_available'){
  const v=usableProfileFact(profile,'documents')?.value;
  if(!['transcripts','language_certificate','passport','recommendation'].includes(r.document)||!Array.isArray(v)||v.some(x=>typeof x!=='string'))return 'unknown';
  // Absence from an incomplete inventory is missing evidence, not proof of absence.
  return v.includes(r.document)?'met':'unknown';
 }
 if(r.type==='prior_master_exclusion'){
  // A recorded master's triggers the stated exclusion. Any other degree may
  // coexist with a master's and cannot prove the absence of ETH enrollment.
  return usableProfileFact(profile,'degree')?.value==='master'?'not_met':'unknown';
 }
 if(r.type==='deadline'){
  const submission=usableProfileFact(profile,'applicationSubmitted');
  // An unbound deadline cannot distinguish programmes or cycles, so no receipt can satisfy it.
  if(typeof r.submissionProgrammeId!=='string'||!r.submissionProgrammeId.trim())return 'unknown';
  if(submission?.programmeId!==r.submissionProgrammeId)return 'unknown';
  if(!date(submission?.value)||!date(r.deadline))return 'unknown';
  const submittedAt=Date.parse(submission.value),deadlineAt=Date.parse(r.deadline);
  if(r.deadlinePrecision==='minute'&&submittedAt>=deadlineAt&&submittedAt<deadlineAt+60000)return 'unknown';
  return submittedAt<=deadlineAt?'met':'not_met';
 }
 if(r.type==='funding_condition'&&r.field==='fullTimeEnrollment'&&typeof r.expected==='boolean')return bool(usableProfileFact(profile,r.field)?.value,r.expected);
 if(r.type==='documented_exemption'&&r.field==='languageExemption'&&r.expected===true){
  // An exemption needs a documented, verified source; never a self-report.
  const f=usableProfileFact(profile,r.field);
  if(!f||f.value!==true||f.origin==='user_declared')return 'unknown';
  if(f.origin==='issuer_verified'&&f.verificationStatus!=='verified')return 'unknown';
  if(f.origin==='document_extracted'&&f.verificationStatus!=='verified')return 'unknown';
  return 'met';
 }
 return 'unknown';
}
const safeExcerpts=list=>Array.isArray(list)?list.slice(0,4).filter(x=>x&&typeof x==='object').map(x=>({label:typeof x.label==='string'?x.label.slice(0,120):null,publishedDate:typeof x.publishedDate==='string'?x.publishedDate.slice(0,10):null,excerpt:typeof x.excerpt==='string'?x.excerpt.slice(0,800):null})):[];
const obligationOf=r=>{
 if(!r||typeof r!=='object')return null;
 if(r.type==='documented_exemption'&&r.postExemptionObligation?.code)return r.postExemptionObligation;
 for(const a of Array.isArray(r.alternatives)?r.alternatives:[]){const found=obligationOf(a);if(found)return found;}
 return null;
};
export function evaluateReviewedScholarship(program,profile,options){
 const results=program.rules.map(r=>{const rule={...r,sourceUrl:program.sourceUrl};const ambiguous=r.ambiguous||r.conflicting;const detailed=!ambiguous&&['minimum_degree','ielts_academic','boolean_exclusion','minimum_gpa','toefl_ibt','work_experience'].includes(r.type)?assessRequirement({...rule,ambiguous:false},profile,options):null;// `type` is the reviewed rule's own kind. It lets guidance name the evidence a
 // gap needs instead of guessing by a generic reason string.
 const status=detailed?.status??evaluate(rule,profile,0,options);
 const obligation=status==='met'?obligationOf(r):null;
 const conflicts=ambiguous&&Array.isArray(r.conflictingSources)?safeExcerpts(r.conflictingSources):null;
 return {requirementId:r.id,type:r.type,document:r.document??null,status,source:{url:program.sourceUrl,excerpt:r.sourceExcerpt,digest:program.sourceDigest},reason:ambiguous?'conflicting_or_ambiguous':detailed?.reason??(status==='unknown'&&usesUncertainFact(r,profile)?UNCERTAIN_FACT_REASON:'reviewed_rule_comparison'),issuerAuthenticated:false,...(obligation?{conditionality:'conditional_followup_required',followUpConditions:[typeof obligation==='object'?obligation.code:String(obligation)]}:{}),...(conflicts?{conflicts}:{})};});
 const summary=results.some(r=>r.status==='not_met')?'not_met':results.length&&results.every(r=>r.status==='met')?'met':'unknown';
 const languagePolicyId=program.languagePolicyId??(program.id==='ubc-international-scholars-2027'?'ubc-undergraduate':null);
 const language=languagePolicyId?evaluateLanguagePolicy(languagePolicyId,profile,options):null;
 const qualification=interpretAfghanQualification(profile);
 const catalogueReadiness=program.catalogueStatus??(program.coverageComplete===true?'eligibility_ready':program.rules.length?'partially_reviewed':'discovery_only');
 return {...(language ? {language,languageGuidance:languageGuidanceFor(language)} : {}),...(qualification ? {qualification,qualificationActions:qualificationActions(qualification)} : {}),languageEvidence:languageCertificateState(profile,options),summary:summary==='met'&&program.coverageComplete!==true?'unknown':summary,enumeratedSummary:summary,results,externalInference:false,awardGuaranteed:false,coverage:'reviewed_enumerated_requirements_only',catalogueReadiness,requiresHumanReview:true,sourceReview:program.review};
}
