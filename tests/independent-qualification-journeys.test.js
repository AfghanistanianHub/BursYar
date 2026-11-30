import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateReviewedScholarship} from '../engine/deterministic.js';

// Synthetic rubric, not an institutional policy or recommendation.
const program = {id:'fixture', sourceUrl:'https://example.invalid/fixture',rules:[{id:'award',type:'minimum_degree',minimum:'bachelor',sourceExcerpt:'Applicants must hold a bachelor degree.'}]};
const declared = value => ({origin:'user_declared', value, reviewStatus:'confirmed_by_user'});
const assess = fields => evaluateReviewedScholarship(program,Object.fromEntries(Object.entries({educationCountry:'AF',...fields}).map(([key,value])=>[key,declared(value)])));

test('interrupted first degree: correcting completion changes the award comparison, not recognition',()=>{
 const fields={credentialType:'bachelor',degree:'bachelor',completion:'awarded',transcriptAvailable:false};
 assert.equal(assess(fields).enumeratedSummary,'met');
 const corrected=assess({...fields,completion:'interrupted'});
 assert.equal(corrected.qualification.assessment,'interrupted');
 assert.equal(corrected.enumeratedSummary,'unknown'); // may hold a different award
 assert.equal(corrected.qualification.equivalency,'unknown');
 assert.ok(corrected.qualificationActions.some(a=>a.code==='ask_about_partial_study'));
});
test('partial bachelor recorded as awarded needs clarification rather than a reported award',()=>{
 const result=assess({credentialType:'bachelor_incomplete',degree:'bachelor',completion:'awarded',graduationCertificateAvailable:false});
 assert.equal(result.qualification.assessment,'conflicting');
 assert.equal(result.enumeratedSummary,'unknown');
 assert.ok(result.qualificationActions.some(a=>a.code==='resolve_academic_conflict'));
});
test('a different interrupted programme does not cancel an earlier completed bachelor',()=>{
 assert.equal(assess({credentialType:'master',degree:'bachelor',completion:'interrupted'}).enumeratedSummary,'met');
});
for(const [credentialType,classification] of [['grade_12_general','secondary'],['class_14_vocational','technical_vocational'],['medical_doctor','first_professional_degree'],['doctor_of_veterinary_medicine','first_professional_degree'],['foundation','foundation_pathway'],['bridging','bridging_pathway']]){
 test(`${credentialType}: no invented bachelor equivalency when records are unavailable`,()=>{
  const result=assess({credentialType,completion:'awarded',recordsUnavailable:true,transcriptAvailable:false,graduationCertificateAvailable:false,started:{calendar:'solar_hijri',year:1398},ended:{calendar:'gregorian',year:2023}});
  assert.equal(result.enumeratedSummary,'unknown');
  assert.equal(result.qualification.classification,classification);
  assert.equal(result.qualification.equivalency,'unknown');
  assert.equal(result.qualification.chronology,'unknown');
  assert.equal(result.awardGuaranteed,false);
 });
}
