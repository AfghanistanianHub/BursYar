import {createHash} from 'node:crypto';
import {OXFORD_CLARENDON} from './source-inventory.js';
// Limited official-source excerpts rechecked 2026-11-29. This is not a full
// scholarship specification: missing course deadlines/selection rules force an
// unknown overall result even when both enumerated exclusions are satisfied.
const deferred='Applicants who hold a deferred graduate offer are not eligible to be considered for this scholarship.';
const continuing='Current students who will continue to study for the same degree at Oxford in the next year are not eligible for this scholarship.';
const sourceText=deferred+'\n'+continuing;
export const defaultCatalog=[{id:'oxford-clarendon-exclusions',title:'Clarendon Fund scholarships (Oxford, graduate)',sourceUrl:OXFORD_CLARENDON,sourceText,sourceDigest:createHash('sha256').update(sourceText).digest('hex'),coverageComplete:false,review:{status:'approved',sourceVerification:'official_source_reviewed',reviewer:'engineering_source_check_not_admissions',reviewedAt:'2026-11-29',expiresAt:'2026-12-30T00:00:00Z'},rules:[
 {id:'deferred',type:'boolean_exclusion',field:'deferredOffer',excludedValue:true,sourceExcerpt:deferred},
 {id:'continuing',type:'boolean_exclusion',field:'continuingSameDegree',excludedValue:true,sourceExcerpt:continuing}
]}];

// The annual call and the admissions timetable agree on the same deadline.
// Course-specific academic and language conditions still require review.
const esopDeadline = 'The next application window is open Nov, 1 - Nov, 30 2026, 11.59h, MEZ for a start in the Master programme in HS27.';
const esopExclusions = "If you are already enrolled in a Master's degree programme at ETH Zurich, or hold a Master degree, you are not eligible for ESOP.";
const esopSourceText = [esopDeadline,esopExclusions].join('\n');
export const ethEsop2027 = {
 id:'eth-zurich-esop-2027',
 title:'ETH Zurich Excellence Scholarship & Opportunity Programme (Autumn 2027)',
 sourceUrl:'https://ethz.ch/students/en/studies/financial/scholarships/excellencescholarship.html',
 sourceText:esopSourceText,
 sourceDigest:createHash('sha256').update(esopSourceText).digest('hex'),
 coverageComplete:false,
 review:{status:'approved',sourceVerification:'official_source_reviewed',reviewer:'engineering_source_check_not_admissions',reviewedAt:'2026-11-29',expiresAt:'2026-11-30T10:59:00Z'},
 rules:[{id:'esop-submission-2027',type:'deadline',submissionProgrammeId:'eth-zurich-esop-2027',deadlinePrecision:'minute',deadline:'2026-11-30T10:59:00Z',sourceExcerpt:esopDeadline}],
};
defaultCatalog.push(ethEsop2027);
