import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read = path => JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
import {researchScholarships} from '../src/research-catalog.js';

const ledger=read('data/research-verifications.json');
const evidence=read('docs/mission56-research/evidence-index.json');
const prior=read('docs/mission56-research/prior-review-ledger.json');
const digest = s=>createHash('sha256').update(s).digest('hex');

test('dated live evidence stays linked to all catalog records and preserves research safeguards',()=>{
 assert.equal(ledger.schemaVersion,1);
 assert.equal(evidence.recordCount,13);
 assert.equal(evidence.sourceEntries.length,101);
 assert.equal(evidence.diagnostics.length,3);
 assert.equal(evidence.retrievals.length,76);
 assert.equal(new Set(ledger.records.map(r=>r.id)).size,researchScholarships.length);
 let liveCount=0,historicalCount=0;
 for(const row of researchScholarships){
  const r=ledger.records.find(x=>x.id===row.id);
  const p=prior.records.find(x=>x.id===row.id);
  assert.ok(r&&p,row.id);
  assert.deepEqual(Object.keys(r).sort(),Object.keys(p).sort());
  assert.deepEqual(Object.keys(r.checks).sort(),Object.keys(p.checks).sort());
  const primary=evidence.retrievals.find(x=>x.recordId===row.id&&x.role==='primary_sourceUrl');
  assert.equal(primary.requestedUrl,row.sourceUrl);
  assert.equal(primary.httpStatus,200);
  assert.equal(primary.tls.authorized,true);
  assert.equal(primary.retrievedAtUtc.slice(0,10),row.lastCheckedAt);
  assert.equal(r.verifiedOn,row.lastCheckedAt);
  assert.equal(r.verificationMethod,'automated_source_read');
  assert.equal(row.lastCheckedBy,'automated_source_read');
  assert.equal(r.requiresHumanReview,true);
  assert.equal(r.aiInterpretationUsed,false);
  assert.equal(row.reviewStatus,'needs_reverification');
  assert.equal(row.feeVerified,false);
  assert.equal(row.englishVerified,false);
  assert.equal(r.checks.deadline.value,row.deadline);
  for(const s of r.sources){
   assert.deepEqual(Object.keys(s).sort(),['excerpt','excerptDigest','readOn','role','url']);
   assert.equal(new URL(s.url).protocol,'https:');
   assert.equal(digest(s.excerpt),s.excerptDigest);
   const match=evidence.sourceEntries.find(x=>x.recordId===row.id&&x.url===s.url&&x.excerptDigest===s.excerptDigest);
   if(!match){
    // The previously recorded closure must retain its exact citation and date.
    assert.equal(row.id,'chevening-2027');
    assert.equal(s.excerpt,row.cycleClosed.sourceExcerpt);
    assert.equal(s.readOn,row.cycleClosed.recordedOn);
    assert.ok(s.readOn<r.verifiedOn);
    assert.deepEqual(s,p.sources.find(x=>x.excerptDigest===s.excerptDigest));
    historicalCount++;
    continue;
   }
   liveCount++;
   assert.ok(match, row.id+' '+s.role);
   assert.equal(match.readOn,s.readOn);
   assert.equal(match.retrievedAtUtc.slice(0,10),s.readOn);
   assert.equal(match.httpStatus,200);
  }
 }
 assert.equal(liveCount,101);
 assert.equal(historicalCount,1);
 assert.equal(ledger.records.reduce((n,r)=>n+r.sources.length,0),102);
 assert.ok(researchScholarships.find(r=>r.id==='chevening-2027').cycleClosed);
 assert.equal(ledger.records.find(r=>r.id==='auw-bachelor').checks.funding.status,'uncertain');
 assert.equal(ledger.records.find(r=>r.id==='auaf-online').checks.availability.status,'uncertain');
 assert.equal(ledger.records.find(r=>r.id==='mmeg-us-canada').checks.deadline.value,null);
 for(const d of evidence.diagnostics){
  assert.equal(d.classification,'diagnostic_only_not_official_source');
  assert.equal(digest(d.excerpt),d.excerptDigest);
  assert.equal(d.retrievedAtUtc.slice(0,10),d.readOn);
 }
 const corrected=evidence.sourceEntries.filter(s=>s.matchType==='literal_after_replacing_normalized_excerpt');
 assert.equal(corrected.length,2);
 for(const s of corrected){
  assert.equal(digest(s.originalNormalizedExcerpt),s.originalNormalizedExcerptDigest);
  assert.notEqual(s.excerpt,s.originalNormalizedExcerpt);
  assert.equal(s.excerpt.replace(/\s+/g,' '),s.originalNormalizedExcerpt);
 }
});
