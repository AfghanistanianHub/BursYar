import {researchData} from './research-data.js';
export const researchScholarships = Object.freeze(researchData.map(row => Object.freeze({...row,degrees:Object.freeze([...row.degrees])})));
// Explicit mappings preserve the original display metadata. Regional coverage
// is deliberately not expanded into an invented complete country list.
const destinations = {
 'United States or Canada':['United States','Canada'],
 'Austria, Sweden, United Kingdom, Greece':['Austria','Sweden','United Kingdom','Greece'],
 'Afghanistan (online, international accreditation)':['Afghanistan'],
 'Asia and the Pacific (17 of the 27 designated institutions are in Japan)':[]
};
export function researchDestinations(row){return destinations[row.country]??(row.country?[row.country]:[]);}
export function researchCountries(rows=researchScholarships){return [...new Set(rows.flatMap(researchDestinations))].sort();}
const countryNames = {
 'Canada':['کانادا','کاناډا'],
 'United States':['ایالات متحده','متحده ایالات'],
 'Austria':['اتریش','اتریش'],
 'Sweden':['سوئد','سویډن'],
 'Greece':['یونان','یونان'],
 'Afghanistan':['افغانستان','افغانستان'],
 'Germany': ['آلمان','جرمني'],
 'United Kingdom': ['بریتانیا','بریتانیا'],
 'United Arab Emirates': ['امارات متحدهٔ عربی','متحده عربي امارات'],
 'Bangladesh': ['بنگلادش','بنګله دېش'],
 'Saudi Arabia': ['عربستان سعودی','سعودي عربستان'],
 'China': ['چین','چین'],
 'Netherlands': ['هلند','هالنډ'],
 'United States or Canada': ['ایالات متحده یا کانادا','متحده ایالات یا کاناډا'],
 'Austria, Sweden, United Kingdom, Greece': ['اتریش، سوئد، بریتانیا، یونان','اتریش، سویډن، بریتانیا، یونان'],
 'Afghanistan (online, international accreditation)': ['افغانستان (آنلاین، اعتبار بین‌المللی)','افغانستان (انلاین، نړیوال اعتبار)'],
 'Asia and the Pacific (17 of the 27 designated institutions are in Japan)': ['آسیا و اقیانوسیه (۱۷ نهاد از ۲۷ نهاد در جاپان)','اسیا او ارام سمندر (له ۲۷ ادارو ۱۷ په جاپان کې دي)']
};
const degreeNames={bachelor:['لیسانس','لېسانس'],master:['ماستری','ماسټري'],phd:['دوکتورا','دوکتورا']};
// English degree levels read as words a student would write, not data keys.
const degreeEnglish={bachelor:'Bachelor’s',master:'Master’s',phd:'PhD'};
export function researchLabel(value,language='en') {
 const pair=countryNames[value]??degreeNames[value];
 if(pair&&['fa','ps'].includes(language))return pair[language==='fa'?0:1];
 return degreeEnglish[value]??value;
}
export function researchSourceUrl(value) {
 try {const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;} catch {return null;}
}
const isoDay=value=>{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const date=new Date(value+'T00:00:00Z');
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value?value:null;
};
// Whether an Afghan applicant may apply is the fact every reader needs and the
// one no shipped row establishes. A row can only leave 'unreviewed' by carrying
// a dated review with the source line it rests on; anything missing or malformed
// fails closed, and nothing is inferred from a provider's nationality wording.
export function researchApplicantEligibility(row) {
 const review=row?.eligibilityReview;
 if(!review||typeof review!=='object'||Array.isArray(review))return 'unreviewed';
 const reviewedAt=isoDay(review.reviewedAt);
 const excerpt=typeof review.sourceExcerpt==='string'?review.sourceExcerpt.trim():'';
 if(!reviewedAt||!excerpt)return 'unreviewed';
 return review.status==='applicant_eligible'||review.status==='applicant_restricted'?review.status:'unreviewed';
}
export function researchDeadlineOn(row){return isoDay(row?.deadline);}
// A source can say that a round is over without printing the exact day. Such a
// row has no deadline to compare, so without this it would read as 'unknown' and
// could be offered as if it were open. It needs a dated record and the source
// line it rests on; anything malformed is ignored.
export function researchCycleClosed(row,now=new Date()) {
 const record=row?.cycleClosed;
 if(!record||typeof record!=='object'||Array.isArray(record))return false;
 const day=isoDay(record.recordedOn);
 return !!day&&typeof record.sourceExcerpt==='string'&&!!record.sourceExcerpt.trim()&&Number.isFinite(now?.getTime?.())&&day<=now.toISOString().slice(0,10);
}
export function researchDeadlineState(row,now=new Date()) {
 if(researchCycleClosed(row,now))return 'past';
 const value=researchDeadlineOn(row);
 if(!value||!Number.isFinite(now?.getTime?.()))return 'unknown';
 return value<now.toISOString().slice(0,10)?'past':'unconfirmed';
}
// A recorded check date is the export's claim about when a source was last
// read, never a live verification, so it ages out explicitly.
export function researchCheckedOn(row){return isoDay(row?.lastCheckedAt);}
// Who read the source is part of the claim: an automated fetch must never be
// presented as a human check. This one table is the list of accepted
// provenance values and the recheck window each one earns. An automated read
// only proves the page was reachable and still printed the recorded details,
// while a human read also judged them, so the weaker claim expires sooner.
// Unknown provenance is dropped, not guessed, and inherits the shorter window.
export const RESEARCH_RECHECK_DAYS=Object.freeze({human_source_check:30,automated_source_read:14});
export const RESEARCH_CHECK_SOURCES=Object.freeze(Object.keys(RESEARCH_RECHECK_DAYS));
export function researchCheckedBy(row){const value=row?.lastCheckedBy;return RESEARCH_CHECK_SOURCES.includes(value)?value:null;}
export function researchRecheckDays(row){return RESEARCH_RECHECK_DAYS[researchCheckedBy(row)]??RESEARCH_RECHECK_DAYS.automated_source_read;}
export function researchFreshness(row,now=new Date()) {
 const value=researchCheckedOn(row);
 if(!value||!Number.isFinite(now?.getTime?.()))return 'unknown';
 const age=Math.floor((now.getTime()-Date.parse(value+'T00:00:00Z'))/86400000);
 if(age<0)return 'unknown';
 return age>researchRecheckDays(row)?'stale':'fresh';
}
// Expiry must force work, not just paint a badge: anything not provably fresh
// (stale, unknown or undateable) is returned so a caller can block on it.
export function researchNeedsRecheck(rows,now=new Date()){return rows.filter(row=>researchFreshness(row,now)!=='fresh');}
// Nearest upcoming deadline among saved references; past and unknown dates are
// not "next", so they are ignored rather than shown as an upcoming date.
export function nextResearchDeadline(rows, ids, now = new Date()) {
 const saved = new Set(ids);
 return rows
  .filter(row => saved.has(row.id) && researchDeadlineState(row, now) === 'unconfirmed')
  .map(row => row.deadline)
  .sort()[0] ?? null;
}
// Normalize search only; keep displayed titles and evidence unchanged.
const searchText=value=>String(value??'').normalize('NFKC').toLocaleLowerCase().replace(/[يى]/gu,'ی').replace(/ك/gu,'ک').replace(/[\u064b-\u065f\u0670\u0640]/gu,'').replace(/[\u200c\u200d]/gu,' ');
// Pure discovery filters; no student data, eligibility score, or exclusion for
// missing credentials. "No IELTS" never means no English requirement.
export function filterResearch(rows,{q='',country='all',degree='all',funding='all',noFee=false,noIelts=false,hidePast=false}={},now=new Date()) {
 const words=searchText(q).trim().split(/\s+/).filter(Boolean);
 return rows.filter(row=>{
  if(country!=='all'&&!researchDestinations(row).includes(country))return false;
  if(funding!=='all'&&(row.funding??'unknown')!==funding)return false;
  if(degree!=='all'&&!row.degrees.includes(degree))return false;
  if(noFee&&!(row.feeVerified===true&&row.applicationFee===0))return false;
  if(noIelts&&!(row.englishVerified===true&&row.ieltsRequired===false))return false;
  if(hidePast&&researchDeadlineState(row,now)==='past')return false;
  const haystack=searchText([row.id,row.title,row.provider,row.country,...row.degrees,...['fa','ps'].flatMap(lang=>[researchLabel(row.country,lang),...row.degrees.map(d=>researchLabel(d,lang))])].join(' '));
  return words.every(word=>haystack.includes(word));
 });
}
const SAVED_KEY='bursyar:research-saved:v1';
const knownIds=(ids,rows)=>[...new Set(Array.isArray(ids)?ids.filter(id=>typeof id==='string'&&rows.some(row=>row.id===id)):[])];
export function loadResearchSaved(storage,rows=researchScholarships) {
 try{return knownIds(JSON.parse(storage.getItem(SAVED_KEY)??'[]'),rows);}catch{return [];}
}
export function saveResearchIds(storage,ids,rows=researchScholarships) {
 try{storage.setItem(SAVED_KEY,JSON.stringify(knownIds(ids,rows)));return true;}catch{return false;}
}
export function exportResearchSaved(ids,rows=researchScholarships,now=new Date()) {
 const known=new Set(knownIds(ids,rows));
 return {format:'bursyar-public-research-v1',exportedAt:Number.isFinite(now?.getTime?.())?now.toISOString():null,verification:'needs_reverification',entries:rows.filter(row=>known.has(row.id)).map(row=>({
  id:row.id,title:row.title,provider:row.provider,country:row.country,degrees:[...row.degrees],sourceUrl:researchSourceUrl(row.sourceUrl),lastCheckedAt:researchCheckedOn(row),lastCheckedBy:researchCheckedBy(row),deadline:researchDeadlineOn(row),reviewStatus:'needs_reverification'
 }))};
}
