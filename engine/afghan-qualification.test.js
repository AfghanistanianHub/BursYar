import assert from 'node:assert/strict';
import {test} from 'node:test';
import {interpretAfghanQualification} from './afghan-qualification.js';
import {defaultCatalog,ethEsop2027,reviewedExpansion} from './default-catalog.js';
import {createScholarshipCatalog,evaluateReviewedScholarship} from './deterministic.js';

const f=(value, flags={})=>({value,origin:'document_extracted',claimIds:['synthetic-claim'],...flags});
const base={educationCountry:f('AF')};

test('general and vocational grade 12 remain distinct and do not confer foreign equivalency',()=>{
 for(const [type,classification] of [['grade_12_general','secondary'],['grade_12_vocational','secondary_vocational']]){
  const result=interpretAfghanQualification({...base,credentialType:f(type),completion:f('awarded')});
  assert.equal(result.classification,classification);
  assert.equal(result.equivalency,'unknown');
  assert.deepEqual(result.evidence.credentialType.claimIds,['synthetic-claim']);
 }
});

test('a professional Doctor title does not produce an academic doctorate or converted GPA',()=>{
 const result=interpretAfghanQualification({...base,credentialType:f('medical_doctor'),academicScore:f({score:87,scale:100})});
 assert.equal(result.classification,'first_professional_degree');
 assert.deepEqual(result.reportedGrade,{score:87,scale:100});
 assert.equal(result.equivalency,'unknown');
});

test('interrupted education, missing transcripts and mixed calendars stay distinct',()=>{
 const result=interpretAfghanQualification({...base,credentialType:f('bachelor'),completion:f('interrupted'),transcriptAvailable:f(false),started:f({calendar:'solar_hijri',year:1400}),ended:f({calendar:'gregorian',year:2024})});
 assert.equal(result.assessment,'interrupted');
 assert.equal(result.transcript,'missing');
 assert.equal(result.chronology,'unknown');
});

test('contradictory chronology and disputed awards cannot establish completion',()=>{
 const result=interpretAfghanQualification({...base,credentialType:f('bachelor'),completion:f('awarded',{reviewStatus:'disputed'}),started:f({calendar:'gregorian',year:2025}),ended:f({calendar:'gregorian',year:2020})});
 assert.equal(result.assessment,'conflicting');
 assert.equal(result.evidence.completion,undefined);
});

test('only usable explicit master evidence triggers the ETH exclusion',()=>{
 assert.equal(evaluateReviewedScholarship(ethEsop2027,{degree:f('master')}).summary,'not_met');
 for(const degree of [f('doctorate'),f('bachelor'),f('master',{conflicting:true})]){
  const assessment=evaluateReviewedScholarship(ethEsop2027,{degree});
  assert.equal(assessment.summary,'unknown');
  assert.ok(assessment.results.every(r=>r.status==='unknown'));
 }
});

test('UBC and Cambridge have independent official provenance and incomplete eligibility coverage',()=>{
 const catalog=createScholarshipCatalog(defaultCatalog,{now:()=>Date.parse('2026-11-29T19:00:00Z')});
 for(const entry of reviewedExpansion){
  const programme=catalog.get(entry.id);
  const result=evaluateReviewedScholarship(programme,{});
  assert.equal(result.summary,'unknown');
  assert.ok(result.results.every(item=>item.source.url===entry.sourceUrl&&item.source.digest===entry.sourceDigest));
 }
});

import {manualProfileUpdates} from './profile-schema.js';

test('validated secondary credential evidence reaches the reviewed assessment without changing eligibility',()=>{
 const profile=manualProfileUpdates({educationCountry:'AF',credentialType:'grade_12_general',completion:'interrupted',started:{calendar:'solar_hijri',year:1401},transcriptAvailable:false});
 const assessment=evaluateReviewedScholarship(ethEsop2027,profile);
 assert.equal(assessment.qualification.classification,'secondary');
 assert.equal(assessment.qualification.assessment,'interrupted');
 assert.equal(assessment.qualification.equivalency,'unknown');
 assert.equal(assessment.summary,'unknown');
 assert.throws(()=>manualProfileUpdates({started:{calendar:'unknown',year:1401}}));
});
