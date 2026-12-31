import {usableProfileFact, uncertainFact, UNCERTAIN_FACT_REASON} from './eligibility.js';

const sections = ['reading','listening','writing','speaking'];
const minimums = (...scores) => Object.fromEntries(sections.map((name, index) => [name, scores[index]]));
const scoreRange = (min,max,step=1) => score => typeof score==='number' && score>=min && score<=max && Number.isInteger(score/step);
const kinds = new Map([
 ['ielts_academic', {overall:6.5, sections:minimums(6,6,6,6), score:scoreRange(0,9,0.5), scale:'IELTS Academic 0-9, half-band'}],
 ['toefl_ibt_120', {overall:90, sections:minimums(22,22,21,21), score:scoreRange(0,120), component:scoreRange(0,30), scale:'TOEFL iBT 0-120, integer sections'}],
 ['toefl_ibt_6', {overall:4.5, sections:minimums(4.5,5,4.5,4), score:scoreRange(1,6,0.5), scale:'revised TOEFL iBT 1-6, half-band'}],
 ['duolingo', {overall:125, sections:minimums(115,115,120,120), score:scoreRange(10,160,5), scale:'Duolingo English Test 10-160, five-point increments'}],
 ...['cambridge_b2_first','cambridge_c1_advanced','cambridge_c2_proficiency'].map(kind => [kind,{overall:180,score:scoreRange(80,230),scale:'Cambridge English 80-230'}])
]);
const date = value => typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
const clone = value => value===undefined ? null : structuredClone(value);
const validDate = (value, asOf) => date(value) && (!asOf || value<=asOf);
const addYears = (value, years) => {
 const d = new Date(`${value}T00:00:00Z`);
 d.setUTCFullYear(d.getUTCFullYear()+years);
 return d.toISOString().slice(0,10);
};
const hasFlags = value => !!value && (['disputed','conflicting','rejected','pending'].includes(value.reviewStatus)
 || ['disputed','conflicting','rejected'].includes(value.verificationStatus)
 || value.contradicted===true || value.conflicting===true
 || (Array.isArray(value.conflicts) && value.conflicts.length>0));

export const UBC_LANGUAGE_SOURCE = 'https://you.ubc.ca/applying-ubc/requirements/english-language-competency/';
export const UBC_LANGUAGE_EXCERPT = 'Applicants for the 2027/2028 Winter Session must submit test scores from January 1, 2025 onwards.';
export const OXFORD_LANGUAGE_SOURCE = 'https://www.ox.ac.uk/admissions/graduate/international-applicants/english-language-requirements';
export const OXFORD_LANGUAGE_EXCERPT = 'If you have obtained an English language test result within the past two years which is no more than 0.5 IELTS points lower than the minimum overall score, and no more than 1 IELTS point lower than the minimum overall score in any of the four components (reading, writing, listening, speaking) as per the Standard or Higher level, the online pre-sessional English course could be used to meet your English language condition.';
export const ETH_LANGUAGE_SOURCE = 'https://ethz.ch/en/studies/master/application/language-requirements.html';
export const ETH_LANGUAGE_EXCERPT = 'Applicants who complete a Bachelor’s degree programme completely taught in English. The language of instruction must be officially confirmed by the university.';
export const ETH_VALIDITY_EXCERPT = 'The English language certificates TOEFL, IELTS and C1 Advanced (CAE) must be no more than two years old. The C2 Proficiency (CPE) and C1 Advanced certificate with Grade A (200-210) must be no more than five years old.';

const source = {url:UBC_LANGUAGE_SOURCE,excerpt:UBC_LANGUAGE_EXCERPT,reviewedOn:'2026-11-29',cycle:'2027/2028 Winter Session'};

export const LANGUAGE_POLICIES = Object.freeze({
 'ubc-undergraduate': {institution:'University of British Columbia', sourceUrl:UBC_LANGUAGE_SOURCE, excerpt:UBC_LANGUAGE_EXCERPT},
 'oxford-graduate': {institution:'University of Oxford', sourceUrl:OXFORD_LANGUAGE_SOURCE, excerpt:OXFORD_LANGUAGE_EXCERPT},
 'eth-zurich-master': {institution:'ETH Zurich', sourceUrl:ETH_LANGUAGE_SOURCE, excerpt:ETH_LANGUAGE_EXCERPT}
});

export function isLanguageCertificate(value) {
 if (!value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).sort().join(',')!=='kind,overall,sections,takenOn') return false;
 const rule=kinds.get(value.kind);
 if (!rule || !date(value.takenOn) || !rule.score(value.overall)) return false;
 if (!rule.sections) return value.sections===null;
 const scores=value.sections;
 if (!scores || typeof scores!=='object' || Object.keys(scores).sort().join(',')!==[...sections].sort().join(',') || !sections.every(name=>(rule.component??rule.score)(scores[name]))) return false;
 const sum=sections.reduce((total,name)=>total+scores[name],0);
 if (value.kind==='ielts_academic') return Math.round(sum/2)/2===value.overall;
 if (value.kind==='toefl_ibt_120') return sum===value.overall;
 return true;
}

export function isLanguageWaiver(value) {
 return !!value && typeof value==='object' && !Array.isArray(value)
  && Object.keys(value).sort().join(',')==='approvedOn,institution,intake,programme,scope'
  && typeof value.institution==='string' && value.institution.trim().length>0 && value.institution.length<=160
  && typeof value.programme==='string' && value.programme.trim().length>0 && value.programme.length<=160
  && typeof value.intake==='string' && value.intake.trim().length>0 && value.intake.length<=80
  && value.scope==='english' && date(value.approvedOn);
}

export function isGraduateOffer(value) {
 return !!value && typeof value==='object' && !Array.isArray(value)
  && Object.keys(value).sort().join(',')==='englishCondition,englishLevel,institution,intake,issuedOn,level,programme,status'
  && typeof value.institution==='string' && value.institution.trim().length>0 && value.institution.length<=160
  && typeof value.programme==='string' && value.programme.trim().length>0 && value.programme.length<=160
  && typeof value.intake==='string' && value.intake.trim().length>0 && value.intake.length<=80
  && value.level==='postgraduate' && typeof value.englishCondition==='boolean'
  && ['standard','higher','not_applicable'].includes(value.englishLevel)
  && ['conditional','unconditional'].includes(value.status) && date(value.issuedOn);
}

export function isLanguageOfInstruction(value) {
 return !!value && typeof value==='object' && !Array.isArray(value)
  && Object.keys(value).sort().join(',')==='country,entireProgramme,institution,language,level,officiallyConfirmed'
  && typeof value.institution==='string' && value.institution.trim().length>0 && value.institution.length<=160
  && typeof value.country==='string' && value.country.trim().length>0 && value.country.length<=80
  && value.language==='English' && value.level==='bachelor'
  && typeof value.entireProgramme==='boolean' && typeof value.officiallyConfirmed==='boolean';
}

const baseResult = (policyId, status, reason, fact, extra={}) => {
 const policy=LANGUAGE_POLICIES[policyId]??{};
 return {
  status,reason,policyId,
  institution:policy.institution??null,
  source:{url:policy.sourceUrl??null,excerpt:policy.excerpt??null},
  claimIds:Array.isArray(fact?.claimIds)?[...fact.claimIds]:[],
  uncertainty:'unknown',
  ...extra
 };
};

function matchingAssessmentContext(value, institution, context) {
 return !!context && context.institution===institution && context.programme===value.programme
  && context.intake===value.intake && typeof context.courseStartDate==='string'
  && date(context.courseStartDate);
}

function validAssessmentContext(context, institution) {
 return !!context && context.institution===institution
  && typeof context.programme==='string' && !!context.programme.trim()
  && typeof context.intake==='string' && !!context.intake.trim()
  && date(context.courseStartDate);
}

function trustedWaiver(profile, institution, asOf, context) {
 const fact=usableProfileFact(profile,'languageWaiver');
 if (!fact || uncertainFact(fact) || fact.origin!=='issuer_verified' || !isLanguageWaiver(fact.value)) return null;
 const value=fact.value;
 if (value.institution!==institution || value.scope!=='english' || !validDate(value.approvedOn,asOf)
  || !matchingAssessmentContext(value,institution,context)) return null;
 return fact;
}

function trustedOffer(profile, institution, asOf, context) {
 const fact=usableProfileFact(profile,'graduateOffer');
 if (!fact || uncertainFact(fact) || fact.origin!=='issuer_verified' || !isGraduateOffer(fact.value)) return null;
 const value=fact.value;
 if (value.institution!==institution || value.level!=='postgraduate' || !validDate(value.issuedOn,asOf)
  || !matchingAssessmentContext(value,institution,context)
  || (value.englishCondition && value.status!=='conditional')) return null;
 return fact;
}

const NO_CONFIRMATION_COUNTRIES = new Set(['Australia','Ireland','New Zealand','United Kingdom','United States']);
function trustedInstruction(profile) {
 const fact=usableProfileFact(profile,'languageOfInstruction');
 if (!fact || uncertainFact(fact) || fact.origin!=='issuer_verified' || !isLanguageOfInstruction(fact.value)) return null;
 const value=fact.value;
 if (value.language!=='English' || value.level!=='bachelor' || value.entireProgramme!==true) return null;
 const credential=usableProfileFact(profile,'credentialType');
 const completion=usableProfileFact(profile,'completion');
 const qualificationInstitution=usableProfileFact(profile,'qualificationInstitution');
 if ([credential,completion,qualificationInstitution].some(item=>uncertainFact(item))) return null;
 if (!credential || credential.origin!=='issuer_verified' || credential.value!=='bachelor') return null;
 if (!completion || completion.origin!=='issuer_verified' || completion.value!=='awarded') return null;
 if (!qualificationInstitution || qualificationInstitution.origin!=='issuer_verified' || qualificationInstitution.value!==value.institution) return null;
 const requiresConfirmation=!NO_CONFIRMATION_COUNTRIES.has(value.country);
 if (requiresConfirmation && value.officiallyConfirmed!==true) return null;
 return {
  ...fact,
  claimIds:[...new Set([fact,credential,completion,qualificationInstitution].flatMap(item=>Array.isArray(item.claimIds)?item.claimIds:[]))]
 };
}

export function languageCertificateState(profile,{asOf=new Date().toISOString().slice(0,10)}={}) {
 const raw=profile?.languageCertificate;
 if (!raw) return {state:'missing',usable:false};
 if (raw.uncertain===true) return {state:'unresolved',usable:false,uncertain:true,reason:UNCERTAIN_FACT_REASON};
 if (hasFlags(raw)) return {state:'unresolved',usable:false};
 const fact=usableProfileFact(profile,'languageCertificate');
 if (!fact) return {state:'unresolved',usable:false};
 const certificate=fact.value;
 if (!isLanguageCertificate(certificate)) return {state:'invalid',usable:false};
 if (!date(asOf)) return {state:'unknown',usable:false};
 if (certificate.takenOn>asOf) return {state:'future',usable:false,certificate:clone(certificate)};
 return {state:'usable',usable:true,certificate:clone(certificate),claimIds:Array.isArray(fact.claimIds)?[...fact.claimIds]:[]};
}

export function evaluateUbcLanguage(profile, {asOf=new Date().toISOString().slice(0,10),assessmentContext}={}) {
 if (!date(asOf)||asOf<'2026-11-29'||asOf>'2026-12-13') return baseResult('ubc-undergraduate','unknown','language_policy_review_required');
 const waiverFact=usableProfileFact(profile,'languageWaiver');
 if (uncertainFact(waiverFact)) return baseResult('ubc-undergraduate','unknown',UNCERTAIN_FACT_REASON,waiverFact);
 const waiver=trustedWaiver(profile,'University of British Columbia',asOf,assessmentContext);
 if (waiver) return baseResult('ubc-undergraduate','met','institution_language_waiver_approved',waiver,{uncertainty:'institution_decision_recorded'});
 const fact=usableProfileFact(profile,'languageCertificate');
 const certificate=fact?.value;
 const result=(status,reason,extra={})=>baseResult('ubc-undergraduate',status,reason,fact,extra);
 if (!fact) return result('unknown',profile?.languageCertificate?'language_evidence_unresolved':'language_certificate_missing');
 if (fact.uncertain===true) return result('unknown',UNCERTAIN_FACT_REASON);
 if (!isLanguageCertificate(certificate)||certificate.takenOn>asOf) return result('unknown','language_certificate_invalid');
 if (certificate.takenOn<'2025-01-01') return result('not_met','language_certificate_outside_cycle',{reported:clone(certificate)});
 const rule=kinds.get(certificate.kind);
 const meets=certificate.overall>=rule.overall&&(!rule.sections||sections.every(name=>certificate.sections[name]>=rule.sections[name]));
 return result(meets?'met':'not_met',meets?'language_test_thresholds_met':'language_test_thresholds_not_met',{reported:clone(certificate),scoringScale:rule.scale});
}

export function evaluateEthLanguage(profile, {asOf=new Date().toISOString().slice(0,10),assessmentContext}={}) {
 if (!date(asOf)) return baseResult('eth-zurich-master','unknown','assessment_date_invalid');
 const waiverFact=usableProfileFact(profile,'languageWaiver');
 if (uncertainFact(waiverFact)) return baseResult('eth-zurich-master','unknown',UNCERTAIN_FACT_REASON,waiverFact);
 const instructionFact=usableProfileFact(profile,'languageOfInstruction');
 if (uncertainFact(instructionFact)) return baseResult('eth-zurich-master','unknown',UNCERTAIN_FACT_REASON,instructionFact);
 const waiver=trustedWaiver(profile,'ETH Zurich',asOf,assessmentContext);
 if (waiver) return baseResult('eth-zurich-master','met','institution_language_waiver_approved',waiver,{uncertainty:'institution_decision_recorded'});
 const instruction=trustedInstruction(profile);
 if (instruction) return baseResult('eth-zurich-master','met','eth_english_instruction_exemption_confirmed',instruction,{uncertainty:'exemption_scope_requires_programme_review',reported:clone(instruction.value)});
 const fact=usableProfileFact(profile,'languageCertificate');
 if (!fact) return baseResult('eth-zurich-master','unknown',profile?.languageCertificate?'eth_language_evidence_unresolved':'eth_language_evidence_missing');
 if (fact.uncertain===true) return baseResult('eth-zurich-master','unknown',UNCERTAIN_FACT_REASON,fact);
 const certificate=fact.value;
 if (!isLanguageCertificate(certificate) || certificate.takenOn>asOf) return baseResult('eth-zurich-master','unknown','eth_language_certificate_invalid',fact);
 const recognised=new Set(['ielts_academic','toefl_ibt_120','toefl_ibt_6','cambridge_c1_advanced','cambridge_c2_proficiency']);
 if (!recognised.has(certificate.kind)) return baseResult('eth-zurich-master','unknown','eth_certificate_not_recognised',fact,{reported:clone(certificate)});
 const longLived=certificate.kind==='cambridge_c2_proficiency'||(certificate.kind==='cambridge_c1_advanced'&&certificate.overall>=200&&certificate.overall<=210);
 const expiresOn=addYears(certificate.takenOn,longLived?5:2);
 if (asOf>expiresOn) return baseResult('eth-zurich-master','not_met','eth_certificate_outside_validity',fact,{reported:clone(certificate),expiresOn});
 return baseResult('eth-zurich-master','unknown','eth_score_threshold_requires_programme_review',fact,{reported:clone(certificate),expiresOn,scoringScale:kinds.get(certificate.kind).scale});
}

export function evaluateOxfordLanguage(profile, {asOf=new Date().toISOString().slice(0,10),assessmentContext}={}) {
 if (!date(asOf)) return baseResult('oxford-graduate','unknown','assessment_date_invalid');
 const waiverFact=usableProfileFact(profile,'languageWaiver');
 if (uncertainFact(waiverFact)) return baseResult('oxford-graduate','unknown',UNCERTAIN_FACT_REASON,waiverFact);
 const offerFact=usableProfileFact(profile,'graduateOffer');
 if (uncertainFact(offerFact)) return baseResult('oxford-graduate','unknown',UNCERTAIN_FACT_REASON,offerFact);
 if (!validAssessmentContext(assessmentContext,'University of Oxford')) return baseResult('oxford-graduate','unknown','assessment_context_unresolved');
 const offer=trustedOffer(profile,'University of Oxford',asOf,assessmentContext);
 if (!offer) return baseResult('oxford-graduate','unknown',profile?.graduateOffer?'graduate_offer_evidence_untrusted':'graduate_offer_evidence_missing');
 const offerValue=offer.value;
 if (offerValue.englishCondition===false) return baseResult('oxford-graduate','met','graduate_offer_has_no_english_condition',offer,{uncertainty:'offer_scope_recorded',reported:clone(offerValue)});
 if (!['standard','higher'].includes(offerValue.englishLevel)) return baseResult('oxford-graduate','unknown','oxford_course_language_level_missing',offer);
 const waiver=trustedWaiver(profile,'University of Oxford',asOf,assessmentContext);
 if (waiver) return baseResult('oxford-graduate','met','institution_language_waiver_approved',waiver,{uncertainty:'institution_decision_recorded'});
 const fact=usableProfileFact(profile,'languageCertificate');
 if (!fact) return baseResult('oxford-graduate','unknown',profile?.languageCertificate?'language_evidence_unresolved':'presessional_test_evidence_missing',offer);
 if (fact.uncertain===true) return baseResult('oxford-graduate','unknown',UNCERTAIN_FACT_REASON,fact);
 const certificate=fact.value;
 if (!isLanguageCertificate(certificate) || certificate.takenOn>asOf) return baseResult('oxford-graduate','unknown','language_certificate_invalid',fact);
 if (certificate.kind!=='ielts_academic') return baseResult('oxford-graduate','unknown','presessional_route_requires_ielts_or_equivalent_review',fact,{reported:clone(certificate)});
 if (!assessmentContext || !date(assessmentContext.courseStartDate)) return baseResult('oxford-graduate','unknown','oxford_course_start_date_unresolved',fact,{reported:clone(certificate)});
 if (certificate.takenOn>assessmentContext.courseStartDate) return baseResult('oxford-graduate','unknown','language_certificate_future_for_course_start',fact,{reported:clone(certificate)});
 if (certificate.takenOn<addYears(assessmentContext.courseStartDate,-2)) return baseResult('oxford-graduate','unknown','oxford_test_outside_two_year_window',fact,{reported:clone(certificate)});
 const [directOverall,directPart]=offerValue.englishLevel==='higher'?[7.5,7]:[7,6.5];
 const direct=certificate.overall>=directOverall&&sections.every(name=>certificate.sections[name]>=directPart);
 if (direct) return baseResult('oxford-graduate','met','oxford_published_language_thresholds_met',fact,{
  uncertainty:'published_test_thresholds_met',
  reported:clone(certificate),
  scoringScale:kinds.get(certificate.kind).scale,
  offer:clone(offerValue)
 });
 const [presessionalOverall,presessionalPart]=offerValue.englishLevel==='higher'?[7,6.5]:[6.5,6];
 const eligible=certificate.overall>=presessionalOverall&&sections.every(name=>certificate.sections[name]>=presessionalPart);
 return baseResult('oxford-graduate','unknown',eligible?'oxford_presessional_route_conditional':'oxford_presessional_route_not_available',fact,{
  reported:clone(certificate),
  scoringScale:kinds.get(certificate.kind).scale,
  offer:clone(offerValue),
  presessionalEligible:eligible
 });
}

export function evaluateLanguagePolicy(policyId, profile, options={}) {
 if (policyId==='ubc-undergraduate') return evaluateUbcLanguage(profile,options);
 if (policyId==='eth-zurich-master') return evaluateEthLanguage(profile,options);
 if (policyId==='oxford-graduate') return evaluateOxfordLanguage(profile,options);
 return baseResult(policyId??'unsupported','unknown','unsupported_language_policy');
}

export function ubcLanguageGuidance(result) {
 if (!result || result.status==='met') return null;
 return {
  barrier:result.reason,
  source:result.source,
  action:'Review the published English routes with UBC admissions. If a test is inaccessible, ask which other routes apply before paying for a test.',
  requiredEvidence:'One official result from a single sitting, or UBC confirmation of another route.',
  alternatives:[{kind:'waiver_request',sourceUrl:UBC_LANGUAGE_SOURCE,dependency:'UBC must approve the waiver.'},{kind:'vantage_one',sourceUrl:'https://vantagecollege.ubc.ca/',dependency:'Check the separate programme, admission and English requirements.'}],
  uncertainty:'unknown',
  reassessWhen:'A usable result or written UBC decision is available.'
 };
}

export function ethLanguageGuidance(result) {
 if (!result || result.status==='met') return null;
 return {
  barrier:result.reason,
  source:result.source,
  action:'Check the language requirement for the exact ETH master programme. If you believe an exemption applies, obtain the official university confirmation before the application deadline.',
  requiredEvidence:'A recognised certificate valid on the application date, or an official confirmation that the entire bachelor programme was taught only in English.',
  alternatives:[{kind:'recognised_test',sourceUrl:ETH_LANGUAGE_SOURCE,dependency:'The certificate must be recognised by ETH and valid on the application date.'},{kind:'english_instruction_exemption',sourceUrl:ETH_LANGUAGE_SOURCE,dependency:'The university must officially confirm English as the only language of instruction for the entire bachelor programme.'}],
  dependencies:['Programme-specific language level','Certificate validity at the application deadline'],
  uncertainty:'unknown',
  reassessWhen:'A recognised valid certificate or an official language-of-instruction confirmation is available.'
 };
}

export function oxfordLanguageGuidance(result) {
 if (!result || result.status==='met') return null;
 return {
  barrier:result.reason,
  source:result.source,
  action:'Contact the academic department about the English condition and whether the online pre-sessional course can satisfy it.',
  requiredEvidence:'The graduate offer, its exact English condition, and a test result from the past two years.',
  alternatives:[{kind:'presessional_course',sourceUrl:OXFORD_LANGUAGE_SOURCE,dependency:'The department must accept the route and may need to extend the condition deadline.'}],
  dependencies:['Department confirmation','Successful completion of the pre-sessional course at the required level'],
  uncertainty:'unknown',
  reassessWhen:'The department confirms the route and the course result is available.'
 };
}

export function languageGuidanceFor(result) {
 if (!result || result.status==='met') return null;
 if (result.policyId==='ubc-undergraduate') return ubcLanguageGuidance(result);
 if (result.policyId==='eth-zurich-master') return ethLanguageGuidance(result);
 if (result.policyId==='oxford-graduate') return oxfordLanguageGuidance(result);
 return null;
}

export function oxfordPresessionalGuidance(profile,{asOf,assessmentContext}={}) {
 if (!validAssessmentContext(assessmentContext,'University of Oxford')) return null;
 const offer=trustedOffer(profile,'University of Oxford',asOf,assessmentContext);
 const effectiveLevel=offer?.value?.englishLevel;
 if (!offer || !offer.value.englishCondition || offer.value.status!=='conditional'
  || !['standard','higher'].includes(effectiveLevel) || !date(asOf) || !date(assessmentContext?.courseStartDate)) return null;
 const certificateFact=usableProfileFact(profile,'languageCertificate');
 if (certificateFact?.uncertain===true) return null;
 const certificate=certificateFact?.value;
 if (!isLanguageCertificate(certificate) || certificate.kind!=='ielts_academic'
  || certificate.takenOn<addYears(assessmentContext.courseStartDate,-2)
  || certificate.takenOn>assessmentContext.courseStartDate) return null;
 const [directOverall,directPart]=effectiveLevel==='higher'?[7.5,7]:[7,6.5];
 if (certificate.overall>=directOverall && sections.every(name=>certificate.sections[name]>=directPart)) return null;
 const [presessionalOverall,presessionalPart]=effectiveLevel==='higher'?[7,6.5]:[6.5,6];
 if (certificate.overall<presessionalOverall || sections.some(name=>certificate.sections[name]<presessionalPart)) return null;
 return {
  barrier:'english_offer_condition',
  source:{url:OXFORD_LANGUAGE_SOURCE,excerpt:OXFORD_LANGUAGE_EXCERPT},
  action:'Ask the academic department whether the online pre-sessional course can satisfy your offer condition and whether the deadline needs extending.',
  requiredEvidence:'Graduate offer, its English condition and a current IELTS Academic report.',
  alternatives:[],
  dependencies:['Department confirmation','Successful completion at the required level'],
  uncertainty:'unknown',
  reassessWhen:'The department confirms the route and the course result is available.'
 };
}
