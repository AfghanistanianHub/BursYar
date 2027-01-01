import {createHash} from 'node:crypto';
import {OXFORD_CLARENDON} from './source-inventory.js';
// Limited official-source excerpts re-read live on 2026-12-31; both are still
// printed word for word (docs/mission34/SCHOLARSHIP-FRESHNESS.md). Applications count
// until the course's December or January deadline; the last one seen for 2027-28 is
// 27 January 2027. The reading itself lasts 14 days. This is not a full
// scholarship specification: missing course deadlines/selection rules force an
// unknown overall result even when both enumerated exclusions are satisfied.
const deferred='Applicants who hold a deferred graduate offer are not eligible to be considered for this scholarship.';
const continuing='Current students who will continue to study for the same degree at Oxford in the next year are not eligible for this scholarship.';
const sourceText=deferred+'\n'+continuing;
export const defaultCatalog=[{id:'oxford-clarendon-exclusions',title:'Clarendon Fund scholarships (Oxford, graduate)',languagePolicyId:'oxford-graduate',sourceUrl:OXFORD_CLARENDON,sourceText,sourceDigest:createHash('sha256').update(sourceText).digest('hex'),coverageComplete:false,review:{status:'approved',sourceVerification:'official_source_reviewed',reviewer:'engineering_source_check_not_admissions',reviewedAt:'2026-11-29',reconfirmedAt:'2026-12-31',expiresAt:'2027-01-14T00:00:00Z'},rules:[
 {id:'deferred',type:'boolean_exclusion',field:'deferredOffer',excludedValue:true,sourceExcerpt:deferred},
 {id:'continuing',type:'boolean_exclusion',field:'continuingSameDegree',excludedValue:true,sourceExcerpt:continuing}
]}];

// The annual call and the admissions timetable agree on the same deadline.
// Course-specific academic and language conditions still require review.
const esopDeadline = 'The next application window is open Nov, 1 - Nov, 30 2026, 11.59h, MEZ for a start in the Master programme in HS27.';
const esopExclusions = "If you are already enrolled in a Master's degree programme at ETH Zurich, or hold a Master degree, you are not eligible for ESOP.";
const esopRank = 'top 10% of Bachelor’s degree programme';
const esopProposal = 'upload a pre-proposal for your master thesis';
const esopReferences = 'name two reference persons (professors)';
const esopSourceText = [esopDeadline,esopExclusions,esopRank,esopProposal,esopReferences].join('\n');
export const ethEsop2027 = {
 id:'eth-zurich-esop-2027',
 title:'ETH Zurich Excellence Scholarship & Opportunity Programme (Autumn 2027)',
 languagePolicyId:'eth-zurich-master',
 sourceUrl:'https://ethz.ch/students/en/studies/financial/scholarships/excellencescholarship.html',
 sourceText:esopSourceText,
 sourceDigest:createHash('sha256').update(esopSourceText).digest('hex'),
 coverageComplete:false,
 review:{status:'approved',sourceVerification:'official_source_reviewed',reviewer:'engineering_source_check_not_admissions',reviewedAt:'2026-11-29',expiresAt:'2026-11-30T10:59:00Z'},
 rules:[{id:'esop-submission-2027',type:'deadline',submissionProgrammeId:'eth-zurich-esop-2027',deadlinePrecision:'minute',deadline:'2026-11-30T10:59:00Z',sourceExcerpt:esopDeadline},
  {id:'esop-existing-master',type:'prior_master_exclusion',sourceExcerpt:esopExclusions},
  {id:'esop-cohort-rank',type:'manual_review',sourceExcerpt:esopRank},
  {id:'esop-thesis-proposal',type:'manual_review',sourceExcerpt:esopProposal},
  {id:'esop-conditional-references',type:'manual_review',sourceExcerpt:esopReferences}],
};
defaultCatalog.push(ethEsop2027);

// Limited reviewed records. Unresolved requirements never imply an award decision.
const ubcId = 'ubc-international-scholars-2027';
const ubcDeadline = 'Deadline Dec 2 2026 12:00 PM (PST)';
const ubcNomination = 'requesting a nomination from your institution';
const ubcText = [ubcDeadline, ubcNomination].join('\n');
const jameelText = 'The Jameel Education Foundation Cambridge Scholarship is available to PhD applicants from Afghanistan';
const reviewUntil = expiresAt => ({status:'approved',sourceVerification:'official_source_reviewed',reviewer:'engineering_source_check_not_admissions',reviewedAt:'2026-11-29',expiresAt});
export const reviewedExpansion = [
 {
  id:ubcId,title:'UBC International Scholars Program (2027 undergraduate entry)',
  languagePolicyId:'ubc-undergraduate',
  sourceUrl:'https://undergraduatescholarships.ubc.ca/prog/2027_international_scholars_program_application/',
  sourceText:ubcText,sourceDigest:createHash('sha256').update(ubcText).digest('hex'),coverageComplete:false,
  review:reviewUntil('2026-12-02T20:00:00Z'),
  rules:[
   {id:'ubc-award-receipt',type:'deadline',submissionProgrammeId:ubcId,deadlinePrecision:'minute',deadline:'2026-12-02T20:00:00Z',sourceExcerpt:ubcDeadline},
   {id:'ubc-nomination',type:'manual_review',sourceExcerpt:ubcNomination}
  ]
 },
 {
  id:'cambridge-jameel-phd',title:'Jameel Education Foundation Cambridge Scholarship (PhD)',
  sourceUrl:'https://www.cambridgetrust.org/scholarship/jameel-education-foundation-cambridge-scholarship/',
  sourceText:jameelText,sourceDigest:createHash('sha256').update(jameelText).digest('hex'),coverageComplete:false,
  // Re-read live 2026-12-31: still offered to PhD applicants from Afghanistan,
  // who must apply by their course's funding deadline. Cambridge's main
  // funding deadline is 6 January 2027, 23:59 GMT, but funder/course-specific
  // deadlines may differ. Do not infer a universal closing date. Keep the
  // conservative review expiry; the opportunity itself is not proven closed.
  review:{...reviewUntil('2027-01-07T00:00:00Z'),reconfirmedAt:'2026-12-31'},
  rules:[{id:'jameel-phd-and-country',type:'manual_review',sourceExcerpt:jameelText}]
 }
];
defaultCatalog.push(...reviewedExpansion);

const oxfordAfghanWomenSource = 'https://www.ox.ac.uk/news/2026-10-12-new-scholarship-to-support-afghan-women-to-study-at-oxford';
const oxfordAfghanWomenExcerpt = 'receive an offer of a place on an eligible master’s course';
defaultCatalog.push({
 id:'oxford-basij-rasikh-masters',
 title:'Oxford Afghan women’s master’s scholarship',
 languagePolicyId:'oxford-graduate',
 sourceUrl:oxfordAfghanWomenSource,
 sourceText:oxfordAfghanWomenExcerpt,
 sourceDigest:createHash('sha256').update(oxfordAfghanWomenExcerpt).digest('hex'),
 coverageComplete:false,
 // Kept as history, deliberately not renewed: on 2026-12-24 the news page still
 // printed the excerpt but gave no entry year and no deadline, so the award
 // cannot be shown as currently open.
 review:reviewUntil('2026-12-13T00:00:00Z'),
 rules:[{id:'eligible-oxford-masters-offer',type:'manual_review',sourceExcerpt:oxfordAfghanWomenExcerpt}]
});

// The source gives a calendar date and a field-specific degree requirement.
// Keep both for manual confirmation without inferring a cutoff time or equivalency.
const sfuPhdDegree = 'a master’s degree in communication or an equivalent degree in a social sciences or humanities program.';
const sfuPhdDeadline = 'January 15, 2027';
const sfuPhdWriting = 'Two samples of scholarly writing.';
const sfuPhdSource = [sfuPhdDegree, sfuPhdDeadline, sfuPhdWriting].join('\n');
defaultCatalog.push({
  id: 'sfu-communication-phd-2027',
  title: 'Simon Fraser University — PhD in Communication (Fall 2027)',
  sourceUrl: 'https://www.sfu.ca/communication/students/future-students/phd/how-to-apply.html',
  sourceText: sfuPhdSource,
  sourceDigest: createHash('sha256').update(sfuPhdSource).digest('hex'),
  coverageComplete: false,
  // The page prints a day and no time zone; by this moment 15 January 2027 is
  // over everywhere.
  opportunityEndsAt: '2027-01-16T12:00:00Z',
  review: {
    ...reviewUntil('2027-01-16T00:00:00Z'),
    reviewedAt: '2026-12-11',
  },
  rules: [
    {id: 'sfu-communication-degree-equivalency', type: 'manual_review', sourceExcerpt: sfuPhdDegree},
    {id: 'sfu-communication-application-deadline', type: 'manual_review', sourceExcerpt: sfuPhdDeadline},
    {id: 'sfu-communication-writing-samples', type: 'manual_review', sourceExcerpt: sfuPhdWriting},
  ],
});
