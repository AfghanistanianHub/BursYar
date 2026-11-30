import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ethEsop2027,defaultCatalog} from './default-catalog.js';
import {createScholarshipCatalog,evaluateReviewedScholarship} from './deterministic.js';

const id=ethEsop2027.id;
const closing=Date.parse('2026-11-30T10:59:00Z');
let now=closing-1;
const catalog=createScholarshipCatalog(defaultCatalog,{now:()=>now});

test('ETH autumn 2027 review expires at the advertised application cutoff',()=>{
 assert.ok(catalog.list().some(entry=>entry.id===id));
 now=closing;
 assert.ok(!catalog.list().some(entry=>entry.id===id));
 assert.throws(()=>catalog.get(id),/Scholarship unavailable/);
});

test('the published ETH cutoff supports a late decision but early submission alone leaves overall eligibility unknown',()=>{
 const evaluate=value=>evaluateReviewedScholarship(ethEsop2027,{applicationSubmitted:{origin:'user_declared',programmeId:id,value}});
 const early=evaluate('2026-11-30T10:58:00Z');
 assert.equal(early.results[0].status,'met');
 assert.equal(early.summary,'unknown');
 assert.equal(early.results[0].source.url,ethEsop2027.sourceUrl);
 assert.equal(evaluate('2026-11-30T11:00:00Z').summary,'not_met');
 assert.equal(evaluate('2026-11-30T10:59:30Z').summary,'unknown');
 assert.equal(evaluateReviewedScholarship(ethEsop2027,{}).summary,'unknown');
 for(const programmeId of [undefined,'another-programme']){
  const applicationSubmitted={origin:'user_declared',programmeId,value:'2026-11-30T11:00:00Z'};
  assert.equal(evaluateReviewedScholarship(ethEsop2027,{applicationSubmitted}).summary,'unknown');
 }
});

import {buildAssessmentPlan} from '../src/assessment-plan.js';
import {dashboardCopy} from '../src/dashboard-copy.js';
import {actionText} from '../src/gap-actions.js';

test('unresolved ETH deadline becomes a source-grounded receipt action in the durable plan',()=>{
 const assessment=evaluateReviewedScholarship(ethEsop2027,{});
 const plan=buildAssessmentPlan({scholarshipId:id,...assessment});
 const [barrier]=plan.barriers;
 assert.equal(barrier.status,'unknown');
 assert.equal(barrier.actionCode,'confirm_submission_deadline');
 assert.equal(barrier.evidenceKind,'submission_receipt');
 assert.equal(barrier.sourceUrl,ethEsop2027.sourceUrl);
 assert.equal(barrier.excerpt,ethEsop2027.rules[0].sourceExcerpt);
 for(const locale of ['en','fa','ps']){
  assert.ok(actionText[locale][barrier.actionCode]);
  assert.ok(dashboardCopy[locale].planEvidence[barrier.evidenceKind]);
 }
});
