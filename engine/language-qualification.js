import {usableProfileFact} from './eligibility.js';

const sections = ['reading','listening','writing','speaking'];
const minimums = (...scores) => Object.fromEntries(sections.map((name, index) => [name, scores[index]]));
const scoreRange = (min,max,step=1) => score => typeof score==='number' && score>=min && score<=max && Number.isInteger(score/step);
const kinds = new Map([
 ['ielts_academic', {overall:6.5, sections:minimums(6,6,6,6), score:scoreRange(0,9,0.5)}],
 ['toefl_ibt_120', {overall:90, sections:minimums(22,22,21,21), score:scoreRange(0,120), component:scoreRange(0,30)}],
 ['toefl_ibt_6', {overall:4.5, sections:minimums(4.5,5,4.5,4), score:scoreRange(1,6,0.5)}],
 ['duolingo', {overall:125, sections:minimums(115,115,120,120), score:scoreRange(10,160,5)}],
 ...['cambridge_b2_first','cambridge_c1_advanced','cambridge_c2_proficiency'].map(kind => [kind,{overall:180,score:scoreRange(80,230)}])
]);
const date = value => typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
export const UBC_LANGUAGE_SOURCE = 'https://you.ubc.ca/applying-ubc/requirements/english-language-competency/';
export const UBC_LANGUAGE_EXCERPT = 'Applicants for the 2027/2028 Winter Session must submit test scores from January 1, 2025 onwards.';
const source = {url:UBC_LANGUAGE_SOURCE,excerpt:UBC_LANGUAGE_EXCERPT,reviewedOn:'2026-11-29',cycle:'2027/2028 Winter Session'};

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

// Gives a verdict for one certificate route. An inadequate certificate alone
// cannot rule out every other UBC language route or an admission decision.
export function evaluateUbcLanguage(profile, {asOf=new Date().toISOString().slice(0,10)}={}) {
 const fact=usableProfileFact(profile,'languageCertificate');
 const certificate=fact?.value;
 const result=(status,reason)=>({status,reason,source:{...source},claimIds:Array.isArray(fact?.claimIds)?[...fact.claimIds]:[]});
 if (!date(asOf)||asOf<'2026-11-29'||asOf>'2026-12-13') return result('unknown','language_policy_review_required');
 if (!fact) return result('unknown',profile?.languageCertificate?'language_evidence_unresolved':'language_certificate_missing');
 if (!isLanguageCertificate(certificate)||certificate.takenOn>asOf) return result('unknown','language_certificate_invalid');
 if (certificate.takenOn<'2025-01-01') return result('not_met','language_certificate_outside_cycle');
 const rule=kinds.get(certificate.kind);
 const meets=certificate.overall>=rule.overall&&(!rule.sections||sections.every(name=>certificate.sections[name]>=rule.sections[name]));
 return result(meets?'met':'not_met',meets?'language_test_thresholds_met':'language_test_thresholds_not_met');
}

export function ubcLanguageGuidance(result) {
 if (result.status==='met') return null;
 return {
  barrier:result.reason,
  source:result.source,
  action:'Review the published English routes with UBC admissions. If a test is inaccessible, ask which other routes apply before paying for a test.',
  requiredEvidence:'One official result from a single sitting, or UBC confirmation of another route.',
  alternatives:[{kind:'waiver_request',sourceUrl:UBC_LANGUAGE_SOURCE,dependency:'UBC must approve the waiver.'},{kind:'vantage_one',sourceUrl:'https://you.ubc.ca/applying-ubc/requirements/english-language-competency/',dependency:'Check the separate programme, admission and English requirements.'}],
  uncertainty:'unknown',
  reassessWhen:'A usable result or written UBC decision is available.'
 };
}

const OXFORD_SOURCE='https://www.lang.ox.ac.uk/summer-presessional-english-course';

// An enrolment score is only a prerequisite for the pathway. The department
// determines whether it accepts the route and when the offer condition is due.
export function oxfordPresessionalGuidance(profile,{level,earliestTestDate,asOf,hasGraduateOffer}={}) {
 const certificate=usableProfileFact(profile,'languageCertificate')?.value;
 if (hasGraduateOffer!==true || !['standard','higher'].includes(level) || !date(earliestTestDate) || !date(asOf) || earliestTestDate>asOf || !isLanguageCertificate(certificate) || certificate.kind!=='ielts_academic' || certificate.takenOn<earliestTestDate || certificate.takenOn>asOf) return null;
 const [overall,part]=level==='higher'?[7,6.5]:[6.5,6];
 if (certificate.overall<overall || sections.some(name=>certificate.sections[name]<part)) return null;
 return {barrier:'english_offer_condition',source:{url:OXFORD_SOURCE},action:'Ask the academic department whether the online pre-sessional course can satisfy your offer condition and whether the deadline needs extending.',requiredEvidence:'Graduate offer, its English condition and a current IELTS Academic report.',alternatives:[],dependencies:['Department confirmation','Successful completion at the required level'],uncertainty:'unknown',reassessWhen:'The department confirms the route and the course result is available.'};
}
