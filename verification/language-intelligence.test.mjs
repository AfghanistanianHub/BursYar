import assert from 'node:assert/strict';
import {test} from 'node:test';
import {evaluateUbcLanguage,oxfordPresessionalGuidance,UBC_LANGUAGE_SOURCE} from '../engine/language-qualification.js';
import {evaluateReviewedScholarship} from '../engine/deterministic.js';
import {reviewedExpansion,ethEsop2027} from '../engine/default-catalog.js';
import {manualProfileUpdates} from '../engine/profile-schema.js';

const parts=(reading,listening,writing,speaking)=>({reading,listening,writing,speaking});
const asOf='2026-11-29';
const certificate=(kind,overall,sections,takenOn='2025-01-01')=>({kind,overall,sections,takenOn});
const ielts=certificate('ielts_academic',6.5,parts(7,7,6,6));
const fact=(value,extra={})=>({origin:'document_extracted',value,claimIds:['report-1'],...extra});
const cases=[
 ['IELTS exact overall and band',ielts,'met'],
 ['IELTS component below',certificate('ielts_academic',6.5,parts(7.5,7,6,5.5)),'not_met'],
 ['IELTS rounded overall conflict',certificate('ielts_academic',8,parts(7,7,6,6)),'unknown'],
 ['TOEFL legacy boundary',certificate('toefl_ibt_120',90,parts(23,23,22,22)),'met'],
 ['TOEFL legacy section below',certificate('toefl_ibt_120',90,parts(21,24,22,23)),'not_met'],
 ['TOEFL legacy total conflict',certificate('toefl_ibt_120',100,parts(23,23,22,22)),'unknown'],
 ['TOEFL new scale',certificate('toefl_ibt_6',4.5,parts(4.5,5,4.5,4),'2026-08-01'),'met'],
 ['TOEFL new scale listening below',certificate('toefl_ibt_6',4.5,parts(4.5,4.5,4.5,4.5),'2026-08-01'),'not_met'],
 ['TOEFL scale mismatch',certificate('toefl_ibt_6',100,parts(5,5,5,5)),'unknown'],
 ['DET correct individual components',certificate('duolingo',125,parts(120,120,130,130)),'met'],
 ['DET component below',certificate('duolingo',125,parts(110,130,130,130)),'not_met'],
 ['DET integrated subscores only',certificate('duolingo',130,{literacy:140,comprehension:130}),'unknown'],
 ['Cambridge B2 score',certificate('cambridge_b2_first',180,null),'met'],
 ['Cambridge C1 score',certificate('cambridge_c1_advanced',180,null),'met'],
 ['Cambridge C2 score',certificate('cambridge_c2_proficiency',200,null),'met'],
 ['Cambridge score below',certificate('cambridge_c1_advanced',179,null),'not_met'],
 ['unsupported format',certificate('ielts_general',8,parts(8,8,8,8)),'unknown'],
 ['outside intake test window',{...ielts,takenOn:'2024-12-31'},'not_met'],
 ['future date',{...ielts,takenOn:'2027-01-01'},'unknown'],
 ['invalid calendar date',{...ielts,takenOn:'2025-02-30'},'unknown'],
 ['unusable incomplete evidence',{...ielts,sections:parts(7,7,6,undefined)},'unknown'],
 ['fabricated source data',{...ielts,sourceUrl:'https://fake.example'},'unknown']
];
for(const [label,input,status] of cases) test(label,()=>{
 const result=evaluateUbcLanguage({languageCertificate:fact(input)},{asOf});
 assert.equal(result.status,status);
 assert.equal(result.source.url,UBC_LANGUAGE_SOURCE);
 assert.deepEqual(result.claimIds,['report-1']);
});
for(const flags of [{reviewStatus:'disputed'},{verificationStatus:'rejected'},{conflicts:['competing-report']}]) test('unresolved report '+JSON.stringify(flags),()=>{
 assert.equal(evaluateUbcLanguage({languageCertificate:fact(ielts,flags)},{asOf}).status,'unknown');
});
test('unsupported waiver and stale policy cannot establish compliance',()=>{
 assert.equal(evaluateUbcLanguage({languageExemption:fact(true)},{asOf}).status,'unknown');
 assert.equal(evaluateUbcLanguage({languageCertificate:fact(ielts)},{asOf:'2026-12-14'}).status,'unknown');
});
test('UBC test-route result preserves the scholarship verdict and offers conditional alternatives',()=>{
 const award=reviewedExpansion.find(p=>p.id==='ubc-international-scholars-2027');
 const profile=manualProfileUpdates({languageCertificate:{...ielts,takenOn:'2024-12-31'}});
 const outcome=evaluateReviewedScholarship(award,profile,{asOf});
 assert.equal(outcome.summary,'unknown');
 assert.equal(outcome.language.status,'not_met');
 assert.ok(outcome.languageGuidance.alternatives.every(a=>a.dependency));
});
test('Oxford pre-sessional checks offer, level, test recency and preserves conditional status',()=>{
 const offer={institution:'University of Oxford',programme:'Synthetic MSc',intake:'2027/28',level:'postgraduate',englishCondition:true,englishLevel:'standard',status:'conditional',issuedOn:'2026-10-01'};
 const fallback=certificate('ielts_academic',6.5,parts(6,6,7,7),'2026-01-01');
 const profile={graduateOffer:{origin:'issuer_verified',value:offer,claimIds:['offer']},languageCertificate:fact(fallback)};
 const ctx={assessmentContext:{institution:'University of Oxford',programme:'Synthetic MSc',intake:'2027/28',courseStartDate:'2027-10-01'},asOf};
 assert.equal(oxfordPresessionalGuidance(profile,ctx).uncertainty,'unknown');
 assert.equal(oxfordPresessionalGuidance(profile,{...ctx,assessmentContext:{...ctx.assessmentContext,courseStartDate:'2028-10-01'}}),null);
 assert.equal(oxfordPresessionalGuidance(profile,{...ctx,assessmentContext:{...ctx.assessmentContext,intake:'2028/29'}}),null);
 assert.equal(oxfordPresessionalGuidance({...profile,graduateOffer:{origin:'document_extracted',value:offer,claimIds:['report']}},ctx),null);
});
for(const [kind,action] of [['class_14_vocational','ask_about_vocational_progression'],['medical_doctor','check_professional_recognition'],['doctor_of_veterinary_medicine','check_professional_recognition']]) test(kind+' cannot imply recognition',()=>{
 const profile=manualProfileUpdates({educationCountry:'AF',credentialType:kind,completion:'interrupted',transcriptAvailable:false,graduationCertificateAvailable:false,academicScore:{score:18,scale:20}});
 const result=evaluateReviewedScholarship(ethEsop2027,profile);
 assert.equal(result.qualification.equivalency,'unknown');
 assert.deepEqual(result.qualification.reportedGrade,{score:18,scale:20});
 assert.equal(result.summary,'unknown');
 assert.ok(result.qualificationActions.some(a=>a.code===action&&a.status==='unknown'));
});
