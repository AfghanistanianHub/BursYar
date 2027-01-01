import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createScholarshipCatalog} from '../engine/deterministic.js';
import {defaultCatalog} from '../engine/default-catalog.js';
import {researchScholarships,researchDeadlineState,researchCycleClosed,filterResearch,nextResearchDeadline} from '../src/research-catalog.js';
import {openFeaturedScholarships} from '../src/home-shell.js';
import {recommendLeads} from '../src/dashboard-progress.js';
import {researchStatusCopy,researchStatusNotes} from '../src/research-status.js';

const at=value=>createScholarshipCatalog(defaultCatalog,{now:()=>Date.parse(value)});
const reasons=value=>Object.fromEntries(at(value).history().map(item=>[item.id,item.reason]));
const NOW=new Date('2026-12-24T12:00:00Z');

test('a passed deadline and an out-of-date reading are reported as different facts',()=>{
 assert.deepEqual(reasons('2026-12-24T12:00:00Z'),{
  'eth-zurich-esop-2027':'opportunity_closed',
  'ubc-international-scholars-2027':'opportunity_closed',
  'oxford-basij-rasikh-masters':'evidence_review_due'
 });
 const closed=at('2026-12-24T12:00:00Z').history().find(item=>item.id==='eth-zurich-esop-2027');
 assert.equal(closed.closedAt,'2026-11-30T10:59:00Z');
 assert.equal(at('2026-12-24T12:00:00Z').history().find(item=>item.id==='oxford-basij-rasikh-masters').closedAt,null);
});

test('every catalog entry is either listed or in history, never both, at any time',()=>{
 for(const time of ['2026-12-24T00:00:00Z','2026-12-30T00:00:00Z','2027-01-07T00:00:00Z','2027-01-15T12:00:00Z','2027-01-16T00:00:00Z','2027-06-01T00:00:00Z']){
  const catalog=at(time);const listed=catalog.list().map(item=>item.id);const history=catalog.history().map(item=>item.id);
  assert.deepEqual([...listed,...history].sort(),defaultCatalog.map(item=>item.id).sort(),time);
  for(const id of history)assert.throws(()=>catalog.get(id),/unavailable/,`${time} ${id}`);
 }
});

test('an approved listing whose own deadline has passed is not listed even while its review is current',()=>{
 const entry=structuredClone(defaultCatalog.find(item=>item.id==='eth-zurich-esop-2027'));
 entry.review.expiresAt='2027-06-01T00:00:00Z';
 const catalog=createScholarshipCatalog([entry],{now:()=>NOW.getTime()});
 assert.deepEqual(catalog.list(),[]);
 assert.equal(catalog.history()[0].reason,'opportunity_closed');
});

test('the SFU listing moves from review-due to closed once the day is over everywhere',()=>{
 assert.ok(at('2027-01-15T23:00:00Z').list().some(item=>item.id==='sfu-communication-phd-2027'));
 assert.equal(reasons('2027-01-16T01:00:00Z')['sfu-communication-phd-2027'],'evidence_review_due');
 assert.equal(reasons('2027-01-16T12:00:00Z')['sfu-communication-phd-2027'],'opportunity_closed');
});

test('Jameel becomes review due without proven closure and Clarendon stays for its own reading',()=>{
 const listed=value=>at(value).list().map(item=>item.id);
 assert.ok(listed('2027-01-06T23:59:00Z').includes('cambridge-jameel-phd'));
 assert.equal(reasons('2027-01-07T00:00:00Z')['cambridge-jameel-phd'],'evidence_review_due');
 assert.equal(at('2027-01-07T00:00:00Z').history().find(item=>item.id==='cambridge-jameel-phd').closedAt,null);
 assert.ok(!listed('2027-01-07T00:00:00Z').includes('cambridge-jameel-phd'));
 assert.ok(listed('2027-01-13T23:59:00Z').includes('oxford-clarendon-exclusions'));
 assert.equal(reasons('2027-01-14T00:00:00Z')['oxford-clarendon-exclusions'],'evidence_review_due');
});

test('an invalid opportunity end is refused',()=>{
 const entry={...structuredClone(defaultCatalog[0]),opportunityEndsAt:'soon'};
 assert.throws(()=>createScholarshipCatalog([entry]),/Invalid opportunity end/);
});

test('closed rounds are never featured, recommended or offered as the next deadline',()=>{
 for(const id of ['chevening-2027','yenching-2027']){
  const row=researchScholarships.find(item=>item.id===id);
  assert.equal(researchDeadlineState(row,NOW),'past',id);
  assert.equal(filterResearch(researchScholarships,{hidePast:true},NOW).some(item=>item.id===id),false,id);
  assert.equal(filterResearch(researchScholarships,{},NOW).some(item=>item.id===id),true,`${id} stays readable`);
  assert.equal(recommendLeads(researchScholarships,{degree:{value:'bachelor',status:'declared'}},{limit:50,now:NOW}).rows.some(item=>item.id===id),false,id);
  assert.equal(nextResearchDeadline(researchScholarships,[id],NOW),null,id);
 }
 for(const time of ['2026-12-24','2027-01-04','2027-01-20','2027-05-01','2028-01-01']){
  const now=new Date(time+'T12:00:00Z');
  for(const row of openFeaturedScholarships(undefined,now,13))assert.notEqual(researchDeadlineState(row,now),'past',`${time} ${row.id}`);
 }
 assert.match(readFileSync(new URL('../src/home-shell.js',import.meta.url),'utf8'),/\$\{openFeaturedScholarships\(\)\.map/);
});

test('a closed round needs a real date and the source line, and is not applied before that date',()=>{
 const good={recordedOn:'2026-12-23',sourceExcerpt:'Applications close'};
 assert.equal(researchCycleClosed({cycleClosed:good},NOW),true);
 assert.equal(researchCycleClosed({cycleClosed:good},new Date('2026-12-22T00:00:00Z')),false);
 for(const bad of [null,true,'closed',[],{recordedOn:'2026-02-30',sourceExcerpt:'x'},{recordedOn:'2026-12-23'},{recordedOn:'2026-12-23',sourceExcerpt:'  '}])assert.equal(researchCycleClosed({cycleClosed:bad},NOW),false,JSON.stringify(bad));
});

test('every closed-round record rests on an excerpt held in the evidence ledger',()=>{
 const ledger=JSON.parse(readFileSync(new URL('../data/research-verifications.json',import.meta.url),'utf8'));
 for(const row of researchScholarships){
  const record=ledger.records.find(item=>item.id===row.id);
  assert.equal(record.verifiedOn,row.lastCheckedAt,row.id);
  for(const source of record.sources)assert.ok(source.readOn<=record.verifiedOn,`${row.id} ${source.url}`);
  if(row.cycleClosed)assert.ok(record.sources.some(source=>source.excerpt===row.cycleClosed.sourceExcerpt),row.id);
 }
});

test('status wording exists in all three languages for the same rows',()=>{
 for(const lang of ['fa','ps']){
  assert.deepEqual(Object.keys(researchStatusCopy[lang]),Object.keys(researchStatusCopy.en));
  assert.deepEqual(Object.keys(researchStatusNotes[lang]),Object.keys(researchStatusNotes.en));
 }
 for(const id of Object.keys(researchStatusNotes.en))assert.ok(researchScholarships.some(row=>row.id===id),id);
});
