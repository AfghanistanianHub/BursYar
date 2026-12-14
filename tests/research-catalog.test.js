import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as catalog from '../src/research-catalog.js';
const NOW = new Date('2026-11-01T12:00:00Z');
const listing = (patch = {}) => ({id:'test',title:'Award',country:'Germany',degrees:['master'],reviewStatus:'needs_reverification',deadline:null,...patch});

test('CTO inventory stays outside the trusted eligibility catalog', () => {
 assert.ok(catalog.researchScholarships.length >= 12);
 assert.equal(new Set(catalog.researchScholarships.map(x=>x.id)).size,catalog.researchScholarships.length);
 for(const x of catalog.researchScholarships){
  assert.equal(x.reviewStatus,'needs_reverification');
  assert.equal(x.feeVerified,false);assert.equal(x.englishVerified,false);
  assert.ok(catalog.researchSourceUrl(x.sourceUrl));
  assert.ok(!('rules' in x));assert.ok(!('review' in x));
 }
});
test('verified fee and IELTS filters never make promises from unknowns', () => {
 const rows=[listing(),listing({id:'free',feeVerified:true,applicationFee:0}),listing({id:'paid',feeVerified:true,applicationFee:30})];
 assert.deepEqual(catalog.filterResearch(rows,{noFee:true},NOW).map(x=>x.id),['free']);
 const english=[listing(),listing({id:'alternative',englishVerified:true,ieltsRequired:false}),listing({id:'required',englishVerified:true,ieltsRequired:true})];
 assert.deepEqual(catalog.filterResearch(english,{noIelts:true},NOW).map(x=>x.id),['alternative']);
});
test('past date overrides stale open status; unknown dates remain unknown', () => {
 const rows=[listing({id:'past',deadline:'2026-10-31',status:'open'}),listing({id:'today',deadline:'2026-11-01'}),listing({id:'unknown'}),listing({id:'invalid',deadline:'2026-02-30'})];
 assert.equal(catalog.researchDeadlineState(rows[0],NOW),'past');
 assert.equal(catalog.researchDeadlineState(rows[2],NOW),'unknown');
 assert.equal(catalog.researchDeadlineState(rows[3],NOW),'unknown');
 assert.deepEqual(catalog.filterResearch(rows,{hidePast:true},NOW).map(x=>x.id),['today','unknown','invalid']);
});
test('dashboard nearest deadline uses only saved, upcoming dated references', () => {
 const rows=[listing({id:'later',deadline:'2027-03-01'}),listing({id:'soonest',deadline:'2026-11-20'}),
  listing({id:'past',deadline:'2026-10-30'}),listing({id:'missing',deadline:null}),
  listing({id:'invalid',deadline:'2026-02-30'}),listing({id:'unsaved',deadline:'2026-11-05'})];
 assert.equal(catalog.nextResearchDeadline(rows,[],NOW),null);
 assert.equal(catalog.nextResearchDeadline(rows,['past','missing','invalid'],NOW),null);
 assert.equal(catalog.nextResearchDeadline(rows,['later','past'],NOW),'2027-03-01');
 assert.equal(catalog.nextResearchDeadline(rows,['later','soonest','past','missing','invalid'],NOW),'2026-11-20');
 assert.equal(catalog.nextResearchDeadline(rows,['unsaved'],NOW),'2026-11-05');
 assert.equal(catalog.nextResearchDeadline(rows,['soonest'],new Date('2026-11-21T00:00:00Z')),null);
});
test('multilingual multiword search combines country, degree and title', () => {
 const rows=[listing({title:'Science Fellowship'}),listing({id:'uk',country:'United Kingdom',degrees:['phd']})];
 for(const q of ['Germany science','آلمان ماستری','جرمني ماسټري'])assert.deepEqual(catalog.filterResearch(rows,{q},NOW).map(x=>x.id),['test']);
 assert.equal(catalog.filterResearch(rows,{degree:'phd'},NOW)[0].id,'uk');
 assert.equal(catalog.filterResearch(rows,{country:'Germany',degree:'phd'},NOW).length,0);
});
test('research links reject credentials and executable or insecure schemes', () => {
 for(const url of ['javascript:alert(1)','http://example.org','https://user:pass@example.org','data:text/html,hi'])assert.equal(catalog.researchSourceUrl(url),null);
 assert.equal(catalog.researchSourceUrl('https://example.edu/award'),'https://example.edu/award');
});
test('bookmarks retain only known public IDs and report storage failure', () => {
 let raw='["test","test","removed",{"profile":"private"}]';
 const storage={getItem:()=>raw,setItem:(_key,value)=>{raw=value;}};
 assert.deepEqual(catalog.loadResearchSaved(storage,[listing()]),['test']);
 assert.equal(catalog.saveResearchIds(storage,['test','removed'],[listing()]),true);
 assert.equal(raw,'["test"]');
 raw='{broken';assert.deepEqual(catalog.loadResearchSaved(storage,[listing()]),[]);
 const blocked={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}};
 assert.deepEqual(catalog.loadResearchSaved(blocked,[listing()]),[]);
 assert.equal(catalog.saveResearchIds(blocked,['test'],[listing()]),false);
});
test('export contains only public metadata with honest verification labels', () => {
 const data=catalog.exportResearchSaved(['test'],[listing({profile:'SECRET',documentText:'SECRET',sourceUrl:'https://example.edu',lastCheckedAt:'2026-10-11'})],NOW);
 assert.equal(data.verification,'needs_reverification');
 assert.equal(data.entries.length,1);
 assert.ok(!JSON.stringify(data).includes('SECRET'));
 assert.equal(data.entries[0].title,'Award');
 assert.equal(data.entries[0].lastCheckedBy,null); // Unknown provenance is dropped, never guessed.
});

test('an automated read expires sooner than a human check and unknown provenance gets no human window',()=>{
 const now=new Date('2026-11-20T00:00:00Z');
 assert.equal(catalog.RESEARCH_RECHECK_DAYS.human_source_check,30);
 assert.equal(catalog.RESEARCH_RECHECK_DAYS.automated_source_read,14);
 assert.deepEqual(catalog.RESEARCH_CHECK_SOURCES,[...Object.keys(catalog.RESEARCH_RECHECK_DAYS)]);
 assert.equal(catalog.researchCheckedOn({lastCheckedAt:'2026-10-21'}),'2026-10-21');
 const human={lastCheckedAt:'2026-10-21',lastCheckedBy:'human_source_check'};
 assert.equal(catalog.researchFreshness(human,now),'fresh'); // 30 days.
 assert.equal(catalog.researchFreshness({...human,lastCheckedAt:'2026-10-20'},now),'stale'); // 31 days.
 const automated={lastCheckedAt:'2026-11-06',lastCheckedBy:'automated_source_read'};
 assert.ok(catalog.researchRecheckDays(automated)<catalog.researchRecheckDays(human));
 assert.equal(catalog.researchFreshness(automated,now),'fresh'); // 14 days.
 assert.equal(catalog.researchFreshness({...automated,lastCheckedAt:'2026-11-05'},now),'stale'); // 15 days.
 // A check with no recorded provenance is never granted the longer human window.
 assert.equal(catalog.researchRecheckDays({lastCheckedAt:'2026-10-21'}),14);
 assert.equal(catalog.researchFreshness({lastCheckedAt:'2026-10-21'},now),'stale');
 for(const value of [undefined,null,'','2026-02-30','not a date','2026-12-01'])assert.equal(catalog.researchFreshness({lastCheckedAt:value},now),'unknown',String(value));
 assert.equal(catalog.researchCheckedOn({}),null);
 assert.equal(catalog.researchCheckedBy({lastCheckedBy:'human_source_check'}),'human_source_check');
 assert.equal(catalog.researchCheckedBy({lastCheckedBy:'automated_source_read'}),'automated_source_read');
 for(const value of [undefined,null,'','someone','AUTOMATED_SOURCE_READ',42])assert.equal(catalog.researchCheckedBy({lastCheckedBy:value}),null,String(value));
});

test('the shipped export records an automated re-check that ages out inside the shorter window',()=>{
 for(const row of catalog.researchScholarships){
    const checked = Date.parse(row.lastCheckedAt + 'T00:00:00Z');
    const day = 86400000;
    assert.ok(Number.isFinite(checked),row.id);
    assert.equal(catalog.researchCheckedBy(row),'automated_source_read',row.id);
    assert.equal(catalog.researchRecheckDays(row),14,row.id);
    assert.equal(catalog.researchFreshness(row,new Date(checked)),'fresh',row.id);
    assert.equal(catalog.researchFreshness(row,new Date(checked+14*day)),'fresh',row.id);
    assert.equal(catalog.researchFreshness(row,new Date(checked+15*day)),'stale',row.id);
 }
});

test('researchNeedsRecheck returns exactly the rows that cannot prove freshness at a given date',()=>{
 // Every date here is fixed, so the deterministic suite behaves the same on any
 // day. The real-clock release gate is `check:research`, which `npm test` runs
 // after this suite and which names the stale rows itself.
 assert.deepEqual(catalog.researchNeedsRecheck([listing({lastCheckedAt:'2026-11-01'})],new Date('2026-11-22T00:00:00Z')).map(row=>row.id),['test']);
 assert.deepEqual(catalog.researchNeedsRecheck([listing({lastCheckedAt:'2026-11-19',lastCheckedBy:'human_source_check'})],new Date('2026-11-22T00:00:00Z')),[]);
 assert.deepEqual(catalog.researchNeedsRecheck([listing({lastCheckedAt:'2026-02-30'})],new Date('2026-11-22T00:00:00Z')).map(row=>row.id),['test']);
});

test('stale checks are labelled in the explorer and exports keep only validated check dates',async()=>{
 const fs=await import('node:fs');
 const explorer=fs.readFileSync(new URL('../src/research-explorer.js',import.meta.url),'utf8');
 assert.match(explorer,/researchCheckedOn\(row\)/);
 assert.match(explorer,/researchFreshness\(row\)/);
 assert.match(explorer,/data-freshness="stale"/);
 assert.match(explorer,/researchCheckedBy\(row\)/);
 assert.match(explorer,/data-checked-by=/);
 const {researchCopy}=await import('../src/research-copy.js');
 for(const lang of ['en','fa','ps']){assert.ok(researchCopy[lang].checkStale,lang);assert.ok(researchCopy[lang].checkAutomated,lang);assert.ok(researchCopy[lang].checkHuman,lang);}
 const data=catalog.exportResearchSaved(['bad'],[listing({id:'bad',lastCheckedAt:'2026-02-30'})],NOW);
 assert.equal(data.entries[0].lastCheckedAt,null);
});

test('country facets split destinations and keep regional descriptions out of options',()=>{
 const rows=catalog.researchScholarships;
 const countries=catalog.researchCountries(rows);
 for(const value of ['Canada','United States','Austria','Sweden','United Kingdom','Afghanistan'])assert.ok(countries.includes(value));
 assert.ok(countries.every(value=>!/[(),]/.test(value)&&!value.includes(' or ')));
 assert.equal(catalog.filterResearch(rows,{country:'Canada'},NOW)[0].id,'mmeg-us-canada');
 assert.ok(catalog.filterResearch(rows,{country:'Sweden'},NOW).some(row=>row.id==='mespom-2027'));
 assert.deepEqual(catalog.researchDestinations(rows.find(row=>row.id==='adb-jsp')),[]);
 assert.ok(!countries.includes('Japan')); // Regional text is not a complete country list.
});

test('funding facets never promote unknown research funding to confirmed support',()=>{
 const rows=[listing({id:'full',funding:'full'}),listing({id:'partial',funding:'partial'}),listing({id:'unknown'})];
 assert.deepEqual(catalog.filterResearch(rows,{funding:'full'},NOW).map(x=>x.id),['full']);
 assert.deepEqual(catalog.filterResearch(rows,{funding:'partial'},NOW).map(x=>x.id),['partial']);
 assert.deepEqual(catalog.filterResearch(rows,{funding:'unknown'},NOW).map(x=>x.id),['unknown']);
});

test('Farsi and Pashto search tolerates Arabic keyboard forms and diacritics',()=>{
 const rows=[listing({title:'Science Fellowship'}),listing({id:'uk',country:'United Kingdom',degrees:['phd']})];
 for(const q of ['آلمان ماستري','آلمان مَاستَری','جرمني ماسټري','Ｇｅｒｍａｎｙ science']){
  assert.deepEqual(catalog.filterResearch(rows,{q},NOW).map(x=>x.id),['test']);
 }
 // Searching must not change the public metadata or widen confirmed filters.
 assert.equal(rows[0].title,'Science Fellowship');
 assert.deepEqual(catalog.filterResearch(rows,{q:'آلمان ماستري',noFee:true},NOW),[]);
});

test('Afghan applicant eligibility is never assumed from a provider listing', () => {
 // Every shipped row leaves the question open, and the UI has to say so rather
 // than let a reader infer that a UK or German award accepts an Afghan passport.
 for(const row of catalog.researchScholarships) assert.equal(catalog.researchApplicantEligibility(row),'unreviewed');
 const reviewed=(status,extra={})=>listing({eligibilityReview:{status,reviewedAt:'2026-11-20',sourceExcerpt:'Open to applicants of any nationality.',...extra}});
 assert.equal(catalog.researchApplicantEligibility(reviewed('applicant_eligible')),'applicant_eligible');
 assert.equal(catalog.researchApplicantEligibility(reviewed('applicant_restricted')),'applicant_restricted');
 // A review is only evidence with a real date and the line it rests on.
 assert.equal(catalog.researchApplicantEligibility(reviewed('applicant_eligible',{reviewedAt:'2026-02-30'})),'unreviewed');
 assert.equal(catalog.researchApplicantEligibility(reviewed('applicant_eligible',{reviewedAt:undefined})),'unreviewed');
 assert.equal(catalog.researchApplicantEligibility(reviewed('applicant_eligible',{sourceExcerpt:'   '})),'unreviewed');
 assert.equal(catalog.researchApplicantEligibility(reviewed('probably_fine')),'unreviewed');
 assert.equal(catalog.researchApplicantEligibility({...listing(),eligibilityReview:'eligible'}),'unreviewed');
});

test('the research card states the eligibility question it cannot answer', () => {
 const explorer=readFileSync(new URL('../src/research-explorer.js',import.meta.url),'utf8');
 assert.match(explorer,/researchApplicantEligibility/);
 assert.match(explorer,/data-eligibility="\$\{esc\(eligibility\)\}"/);
 for(const key of ['eligibilityUnreviewed','eligibilityEligible','eligibilityRestricted'])assert.match(explorer,new RegExp(key));
 const copy=readFileSync(new URL('../src/research-copy.js',import.meta.url),'utf8');
 for(const key of ['eligibilityUnreviewed','eligibilityEligible','eligibilityRestricted'])assert.equal(copy.split(key).length-1,3,`${key} must exist in en, fa and ps`);
});

test('a row whose study level was never recorded says so instead of rendering a gap', () => {
 // `mmeg-us-canada` carries no recorded level. It must not print "Country · " and
 // it must never satisfy a specific level filter, but the card has to explain it.
 const unrecorded=catalog.researchScholarships.find(row=>row.id==='mmeg-us-canada');
 assert.ok(unrecorded,'the row still ships');
 assert.deepEqual(unrecorded.degrees,[]);
 assert.deepEqual(catalog.filterResearch([unrecorded],{degree:'master'},NOW),[]);
 assert.deepEqual(catalog.filterResearch([unrecorded],{degree:'all'},NOW).map(x=>x.id),['mmeg-us-canada']);
 const explorer=readFileSync(new URL('../src/research-explorer.js',import.meta.url),'utf8');
 assert.match(explorer,/row\.degrees\.length\?/,'an empty level list renders the unknown note, not an empty slot');
 const copy=readFileSync(new URL('../src/research-copy.js',import.meta.url),'utf8');
 assert.equal(copy.split('degreeUnknown').length-1,3,'degreeUnknown must exist in en, fa and ps');
});
