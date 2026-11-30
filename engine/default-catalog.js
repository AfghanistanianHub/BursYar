import {createHash} from 'node:crypto';
import {OXFORD_CLARENDON} from './source-inventory.js';
const digest=text=>createHash('sha256').update(text).digest('hex');
const reviewUntil=(expiresAt,reviewedAt='2026-11-29')=>({status:'approved',sourceVerification:'official_source_reviewed',reviewer:'engineering_source_check_not_admissions',reviewedAt,expiresAt});

const deferred='Applicants who hold a deferred graduate offer are not eligible to be considered for this scholarship.';
const continuing='Current students who will continue to study for the same degree at Oxford in the next year are not eligible for this scholarship.';
const sourceText=deferred+'\n'+continuing;
export const defaultCatalog=[{
 id:'oxford-clarendon-exclusions',
 title:'Clarendon Fund scholarships (Oxford, graduate)',
 sourceUrl:OXFORD_CLARENDON,
 sourceText,
 sourceDigest:digest(sourceText),
 coverageComplete:false,
 languagePolicyId:'oxford-graduate',
 review:reviewUntil('2026-12-30T00:00:00Z'),
 rules:[
  {id:'deferred',type:'boolean_exclusion',field:'deferredOffer',excludedValue:true,sourceExcerpt:deferred},
  {id:'continuing',type:'boolean_exclusion',field:'continuingSameDegree',excludedValue:true,sourceExcerpt:continuing}
 ]
}];

const esopDeadline = 'The next application window is open Nov, 1 - Nov, 30 2026, 11.59h, MEZ for a start in the Master programme in HS27.';
const esopExclusions = "If you are already enrolled in a Master's degree programme, or hold a Master degree, you are not eligible for ESOP.";
const esopRank = 'Very good result in Bachelor’s degree programme (top 10% of Bachelor’s degree programme = grade A; this is based on self-assessment).';
const esopProposal = 'In addition to the documents for the Master admission you will need to upload a pre-proposal for your master thesis';
const esopReferences = 'If your study programme does not ask for references you must name two reference persons (full professors) for your ESOP application.';
const esopFunding = 'The Excellence Scholarship/ESOP consists of a scholarship covering living and study expenses (CHF 12\'000 per semester, from HS27 onwards 13\'500 CHF) as well as a tuition fee waiver.';
const esopCohort = 'For the start in the academic year 2027/28 there will be assigned approximately 60 ESOP scholarships.';
const esopSourceText = [esopDeadline,esopExclusions,esopRank,esopProposal,esopReferences,esopFunding,esopCohort].join('\n');
export const ethEsop2027 = {
 id:'eth-zurich-esop-2027',
 title:'ETH Zurich Excellence Scholarship & Opportunity Programme (Autumn 2027)',
 sourceUrl:'https://ethz.ch/students/en/studies/financial/scholarships/excellencescholarship.html',
 sourceText:esopSourceText,
 sourceDigest:digest(esopSourceText),
 coverageComplete:false,
 languagePolicyId:'eth-zurich-master',
 review:reviewUntil('2026-11-30T10:59:00Z'),
 rules:[
  {id:'esop-submission-2027',type:'deadline',submissionProgrammeId:'eth-zurich-esop-2027',deadlinePrecision:'minute',deadline:'2026-11-30T10:59:00Z',sourceExcerpt:esopDeadline},
  {id:'esop-existing-master',type:'prior_master_exclusion',sourceExcerpt:esopExclusions},
  {id:'esop-cohort-rank',type:'manual_review',sourceExcerpt:esopRank},
  {id:'esop-thesis-proposal',type:'manual_review',sourceExcerpt:esopProposal},
  {id:'esop-conditional-references',type:'manual_review',sourceExcerpt:esopReferences},
  {id:'esop-funding-amount',type:'manual_review',sourceExcerpt:esopFunding},
  {id:'esop-cohort-size',type:'manual_review',sourceExcerpt:esopCohort}
 ]
};
defaultCatalog.push(ethEsop2027);

const ubcId = 'ubc-international-scholars-2027';
const ubcDeadline = 'Deadline Dec 2 2026 12:00 PM (PST)';
const ubcNomination = 'requesting a nomination from your institution';
const ubcPurpose = 'The UBC International Scholars Program is for international students who have demonstrated leadership qualities, exceptional contributions to their communities, have strong academic performance, and require meaningful financial support to attend UBC.';
const ubcTeacher = 'requesting a teacher referee';
const ubcText = [ubcDeadline,ubcNomination,ubcPurpose,ubcTeacher].join('\n');
const jameelCountry = 'The Jameel Education Foundation Cambridge Scholarship is available to PhD applicants from Afghanistan, Algeria, Azerbaijan, Bangladesh, Bosnia and Herzegovina, Chad, Comoros, Djibouti, Egypt, Eritrea, Gambia, Indonesia, Iran, Iraq, Jordan, Malaysia, Maldives, Mali, Mauritania, Niger, Nigeria, Oman, Pakistan, Palestine, Saudi Arabia, Senegal, Somalia, Sudan, Syria, Tajikistan, Tunisia, Turkey, Turkmenistan, United Arab Emirates, Uzbekistan and Yemen.';
const jameelSubjects = 'The scholarship is tenable at any College of the University of Cambridge and in the following subjects (excluding premium rate courses): Biological Sciences, Engineering, Medicine, Physical Sciences and Technology.';
const jameelPriority = 'Priority will be given to applicants whose research is considered likely to contribute to the future development of their home country or region.';
const jameelDeadline = 'Same as funding deadline for the course';
const jameelText = [jameelCountry,jameelSubjects,jameelPriority,jameelDeadline].join('\n');
export const reviewedExpansion = [
 {
  id:ubcId,title:'UBC International Scholars Program (2027 undergraduate entry)',
  sourceUrl:'https://undergraduatescholarships.ubc.ca/prog/2027_international_scholars_program_application/',
  sourceText:ubcText,sourceDigest:digest(ubcText),coverageComplete:false,
  languagePolicyId:'ubc-undergraduate',
  review:reviewUntil('2026-12-02T20:00:00Z'),
  rules:[
   {id:'ubc-award-receipt',type:'deadline',submissionProgrammeId:ubcId,deadlinePrecision:'minute',deadline:'2026-12-02T20:00:00Z',sourceExcerpt:ubcDeadline},
   {id:'ubc-nomination',type:'manual_review',sourceExcerpt:ubcNomination},
   {id:'ubc-leadership-and-need',type:'manual_review',sourceExcerpt:ubcPurpose},
   {id:'ubc-teacher-referee',type:'manual_review',sourceExcerpt:ubcTeacher}
  ]
 },
 {
  id:'cambridge-jameel-phd',title:'Jameel Education Foundation Cambridge Scholarship (PhD)',
  sourceUrl:'https://www.student-funding.cam.ac.uk/fund/jameel-education-foundation-cambridge-scholarship-2026',
  sourceText:jameelText,sourceDigest:digest(jameelText),coverageComplete:false,
  review:reviewUntil('2026-12-13T00:00:00Z'),
  rules:[
   {id:'jameel-phd-and-country',type:'manual_review',sourceExcerpt:jameelCountry},
   {id:'jameel-subjects',type:'manual_review',sourceExcerpt:jameelSubjects},
   {id:'jameel-priority',type:'manual_review',sourceExcerpt:jameelPriority},
   {id:'jameel-course-deadline',type:'manual_review',sourceExcerpt:jameelDeadline}
  ]
 }
];
defaultCatalog.push(...reviewedExpansion);

const oxfordAfghanWomenSource = 'https://www.ox.ac.uk/news/2026-10-12-new-scholarship-to-support-afghan-women-to-study-at-oxford';
const oxfordAfghanWomenEligibility = 'The scholarship will be open to women of first- or second-generation Afghan descent who meet Oxford’s academic admissions requirements and receive an offer of a place on an eligible master’s course.';
const oxfordAfghanWomenFunding = 'It will cover full course fees, provide a stipend towards living costs and offer a pre-travel grant to help with expenses before arriving in Oxford.';
const oxfordAfghanWomenText = [oxfordAfghanWomenEligibility,oxfordAfghanWomenFunding].join('\n');
defaultCatalog.push({
 id:'oxford-basij-rasikh-masters',
 title:'Oxford Afghan women’s master’s scholarship',
 sourceUrl:oxfordAfghanWomenSource,
 sourceText:oxfordAfghanWomenText,
 sourceDigest:digest(oxfordAfghanWomenText),
 coverageComplete:false,
 languagePolicyId:'oxford-graduate',
 review:reviewUntil('2026-12-13T00:00:00Z'),
 catalogueStatus:'partially_reviewed',
 rules:[
  {id:'eligible-afghan-descent',type:'manual_review',sourceExcerpt:oxfordAfghanWomenEligibility},
  {id:'academic-admission-and-masters-offer',type:'manual_review',sourceExcerpt:oxfordAfghanWomenEligibility},
  {id:'award-funding-and-expenses',type:'manual_review',sourceExcerpt:oxfordAfghanWomenFunding}
 ]
});

const vantagePathway = 'UBC’s Vantage One programs are specially-designed pathways for academically outstanding international students, who do not yet meet the English language admission requirements for direct Faculty entry in UBC.';
const vantageProgression = 'Upon successful completion of your Vantage One program, you will progress into the second year of your UBC undergraduate degree, be it in Arts, Science or Engineering.';
const vantageDeadline = 'VANTAGE ONE APPLICATION DEADLINE | January 15, 2027';
const vantageText = [vantagePathway,vantageProgression,vantageDeadline].join('\n');
const uopeopleAward = 'University of the People is pleased to announce that we are offering 1,000 scholarships for women in Afghanistan to pursue a bachelor’s degree for free online.';
const uopeopleApply = 'Applicants do not need to complete a separate scholarship application for these funds. Students from Afghanistan can apply for the scholarships by submitting their application online';
const uopeopleText = [uopeopleAward,uopeopleApply].join('\n');

export const intelligenceExpansion = [
 {
  id:'ubc-vantage-one-2027',
  title:'UBC Vantage One pathway (2027 entry)',
  sourceUrl:'https://vantagecollege.ubc.ca/',
  sourceText:vantageText,
  sourceDigest:digest(vantageText),
  coverageComplete:false,
  catalogueStatus:'partially_reviewed',
  languagePolicyId:'ubc-undergraduate',
  review:reviewUntil('2027-01-16T00:00:00Z','2026-11-30'),
  rules:[
   {id:'vantage-english-pathway',type:'manual_review',sourceExcerpt:vantagePathway},
   {id:'vantage-progression',type:'manual_review',sourceExcerpt:vantageProgression},
   {id:'vantage-application-window',type:'manual_review',sourceExcerpt:vantageDeadline}
  ]
 },
 {
  id:'uopeople-afghan-women-fund',
  title:'University of the People Afghan Women’s Scholarship Fund',
  sourceUrl:'https://www.uopeople.edu/tuition-free/scholarships/afghan-womens-scholarship-fund/',
  sourceText:uopeopleText,
  sourceDigest:digest(uopeopleText),
  coverageComplete:false,
  catalogueStatus:'partially_reviewed',
  review:reviewUntil('2027-06-30T00:00:00Z','2026-11-30'),
  rules:[
   {id:'uopeople-women-in-afghanistan',type:'manual_review',sourceExcerpt:uopeopleAward},
   {id:'uopeople-application-route',type:'manual_review',sourceExcerpt:uopeopleApply}
  ]
 }
];
defaultCatalog.push(...intelligenceExpansion);
