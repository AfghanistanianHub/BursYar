import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {createScholarshipCatalog,evaluateReviewedScholarship} from '../engine/deterministic.js';

const sourceText='Synthetic policy: A transcript is required.';
const reviewed = {
  id:'synthetic', sourceUrl:'https://university.example/policy', sourceText,
  sourceDigest:createHash('sha256').update(sourceText).digest('hex'), coverageComplete:true,
  review:{status:'approved',sourceVerification:'official_source_reviewed',reviewedAt:'2026-01-01T00:00:00Z',expiresAt:'2027-01-01T00:00:00Z'},
};
const rules = [
  [{id:'documents',type:'document_available',document:'transcripts'},'documents',['transcripts'],'met'],
  [{id:'score',type:'academic_minimum',minimum:80,scale:100},'academicScore',{score:90,scale:100},'met'],
  [{id:'deadline',type:'deadline',submissionProgrammeId:'synthetic-programme',deadline:'2026-11-01T12:00:00Z'},'applicationSubmitted','2026-11-01T12:00:01Z','not_met'],
  [{id:'funding',type:'funding_condition',field:'fullTimeEnrollment',expected:true},'fullTimeEnrollment',false,'not_met'],
  [{id:'exemption',type:'documented_exemption',field:'languageExemption',expected:true},'languageExemption',true,'met'],
];
const unresolved = {
  'rejected review':{reviewStatus:'rejected'},
  'disputed review':{reviewStatus:'disputed'},
  'conflicting review':{reviewStatus:'conflicting'},
  'disputed verification':{verificationStatus:'disputed'},
  'conflicting verification':{verificationStatus:'conflicting'},
  'conflict flag':{conflicting:true},
  'conflicting claims':{conflicts:['synthetic-claim-2']},
};
function programFor(rule){
  const entry={...reviewed,rules:[{...rule,sourceExcerpt:sourceText}]};
  return createScholarshipCatalog([entry],{now:()=>Date.parse('2026-11-29T00:00:00Z')}).get(entry.id);
}
for(const [rule,field,value,expected] of rules){
  const program=programFor(rule);
  const fact={origin:'document_extracted',value,...(rule.type==='documented_exemption'?{verificationStatus:'verified'}:{}),...(rule.type==='deadline'?{programmeId:'synthetic-programme'}:{})};
  test(rule.id+' uses resolved evidence and preserves policy provenance',()=>{
    const outcome=evaluateReviewedScholarship(program,{[field]:fact});
    assert.equal(outcome.summary,expected);
    assert.equal(outcome.results[0].source.digest,reviewed.sourceDigest);
  });
  for(const [label,flags] of Object.entries(unresolved)){
    test(rule.id+' remains unknown with '+label,()=>{
      const outcome=evaluateReviewedScholarship(program,{[field]:{...fact,...flags}});
      assert.equal(outcome.summary,'unknown');
      assert.equal(outcome.results[0].status,'unknown');
    });
  }
}

test('an unresolved exemption remains unknown inside an alternatives rule',()=>{
  const program=programFor({id:'language',type:'any_of',alternatives:[rules[4][0],{
    type:'ielts_academic',test:'IELTS Academic',overallMin:7,eachBandMin:6,
  }]});
  const result=evaluateReviewedScholarship(program,{languageExemption:{origin:'document_extracted',value:true,reviewStatus:'disputed'}});
  assert.equal(result.summary,'unknown');
});
