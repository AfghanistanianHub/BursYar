// Pure helpers for BursYar's official-source research monitor.
//
// This extends the existing research tools (research-recheck-lib.mjs,
// engine/source-fetch.js, src/research-catalog.js). It never writes the
// catalog, never advances a check date, and never treats external page text or
// an AI interpretation as a verified fact.
import {createHash} from 'node:crypto';
import {
  researchDeadlineOn,
  researchDeadlineState,
  researchLabel
} from '../src/research-catalog.js';
import {researchNotes} from '../src/research-notes.js';
import {findDeadlineEvidence,isIsoDay} from './research-recheck-lib.mjs';

export const ALLOWED_VERIFICATION_METHODS=Object.freeze(['automated_source_read','human_source_check']);
export const RETRYABLE_SOURCE_CODES=Object.freeze(['timeout','busy']);
export const MAX_RETRY_ATTEMPTS=3;
export const CONFIDENCE_LEVELS=Object.freeze(['high','medium','low']);

const PUBLIC_ROW_FIELDS=Object.freeze([
  'id','title','provider','country','degrees','funding','deadline','sourceUrl',
  'lastCheckedAt','lastCheckedBy','reviewStatus','applicationFee','feeVerified',
  'ieltsRequired','englishVerified','eligibilityReview','status'
]);
const PRIVATE_KEY_PATTERN=/(documenttext|documentcontent|studentname|studentemail|email|password|secret|token|phone|address|passportnumber|nationalid|profile|guardian)/i;
const MONTHS=Object.freeze({
  january:1,february:2,march:3,april:4,may:5,june:6,july:7,august:8,
  september:9,october:10,november:11,december:12
});

export function sha256(value){
  return createHash('sha256').update(String(value)).digest('hex');
}

// Only public catalog fields enter the monitor. Student profiles, documents or
// contact details are dropped even if a caller passes a wider object.
export function sanitizePublicRow(row){
  const clean={};
  for(const key of PUBLIC_ROW_FIELDS){
    if(!row||!Object.prototype.hasOwnProperty.call(row,key)||row[key]===undefined)continue;
    if(key==='degrees')clean.degrees=Array.isArray(row.degrees)?[...row.degrees]:[];
    else if(key==='eligibilityReview'&&row[key]&&typeof row[key]==='object')clean.eligibilityReview={...row[key]};
    else clean[key]=row[key];
  }
  return Object.freeze(clean);
}

export function safeOfficialUrl(value){
  try{
    const url=new URL(value);
    if(url.protocol!=='https:'||url.username||url.password||url.port||url.hash||
       url.href.length>2048||url.hostname.endsWith('.')||url.hostname.includes('%')||
       url.hostname==='localhost'||url.hostname.endsWith('.localhost')||
       /^[0-9.]+$/.test(url.hostname)||!url.hostname.includes('.'))return null;
    return url;
  }catch{return null;}
}

function hostMatches(host,allowed){
  const h=String(host??'').toLowerCase();
  const a=String(allowed??'').toLowerCase();
  if(!h||!a||!h.includes('.')||!a.includes('.'))return false;
  if(h===a)return true;
  const hs=h.replace(/^www\./,''),as=a.replace(/^www\./,'');
  if(hs===as)return true;
  if(h.split('.').length>=2&&hs.endsWith('.'+as))return true;
  return false;
}

export function isAllowedOfficialUrl(value,officialUrls=[]){
  const url=safeOfficialUrl(value);
  if(!url)return false;
  const allowed=officialUrls.map(safeOfficialUrl).filter(Boolean).map(item=>item.hostname);
  if(!allowed.length)return false;
  return allowed.some(host=>hostMatches(url.hostname,host));
}

// External pages are untrusted data. These patterns are flagged so a human (or
// a future guarded model step) sees instruction-like content; the monitor never
// executes or obeys text from a source page.
const INJECTION_PATTERNS=Object.freeze([
  ['ignore_instructions',/\b(ignore|disregard|forget)\b[\s\S]{0,40}\b(previous|prior|above|system)\b[\s\S]{0,20}\b(instruction|prompt|rule)s?\b/i],
  ['system_prompt',/\bsystem prompt\b/i],
  ['role_override',/\byou are now\b|\bact as (an? )?(ai|assistant|system)\b/i],
  ['assistant_marker',/\b(assistant|system)\s*:/i],
  ['secret_exfiltration',/\b(reveal|print|send|share|leak)\b[^.\n]{0,40}\b(api key|password|token|secret|credential)s?\b/i],
  ['new_instructions',/\b(new|updated) instructions\b/i],
  ['active_content_marker',/<\s*(script|iframe|object|embed)\b/i]
]);
export function scanUntrustedText(text){
  if(typeof text!=='string')return Object.freeze({flagged:false,signals:Object.freeze([]),controlCharacters:false});
  const signals=[];
  for(const [name,pattern] of INJECTION_PATTERNS)if(pattern.test(text))signals.push(name);
  const controlCharacters=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(text);
  return Object.freeze({flagged:signals.length>0||controlCharacters,signals:Object.freeze(signals),controlCharacters});
}

export function extractRequirementLines(text){
  if(typeof text!=='string')return Object.freeze([]);
  const lines=text.replace(/\r\n?/g,'\n').split('\n')
    .flatMap(line=>line.split(/(?<=[.!?])\s+/u))
    .map(line=>line.replace(/\s+/gu,' ').trim())
    .filter(line=>line.length>=20&&line.length<=400)
    .filter(line=>/\b(eligib\w*|citizen\w*|national\w*|must|required?|only open|women|female|full[- ]time|in[- ]person|visa|bachelor|master|phd|proficiency|deadline|apply|applications?)\b/i.test(line))
    .filter(line=>!scanUntrustedText(line).flagged);
  return Object.freeze([...new Set(lines)].slice(0,12));
}

// Extracted table cells can glue a label to a day number (for example
// "deadline3 January 2027"). Add a boundary before date-like text so the
// existing exact-date matcher can verify the printed date without guessing it.
function separateGluedDates(text){
  if(typeof text!=='string')return '';
  const months='January|February|March|April|May|June|July|August|September|October|November|December';
  return text.replace(new RegExp(`([A-Za-z])(\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${months})\\b)`,'gi'),'$1 $2');
}

export function extractDateCandidates(text){
  if(typeof text!=='string')return Object.freeze([]);
  text=separateGluedDates(text);
  const found=new Set();
  const add=(year,month,day)=>{
    const iso=String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
    if(isIsoDay(iso))found.add(iso);
  };
  for(const match of text.matchAll(/\b(20\d{2})-(\d{2})-(\d{2})\b/g))add(match[1],match[2],match[3]);
  const monthNames='January|February|March|April|May|June|July|August|September|October|November|December';
  for(const match of text.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthNames})\\s*,?\\s*(20\\d{2})\\b`,'gi'))){
    add(match[3],MONTHS[match[2].toLowerCase()],match[1]);
  }
  for(const match of text.matchAll(new RegExp(`\\b(${monthNames})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*,?\\s*(20\\d{2})\\b`,'gi'))){
    add(match[3],MONTHS[match[1].toLowerCase()],match[2]);
  }
  return Object.freeze([...found].sort().slice(0,30));
}

function findPrivateKey(value,path=''){
  if(!value||typeof value!=='object')return null;
  for(const [key,item] of Object.entries(value)){
    if(PRIVATE_KEY_PATTERN.test(key)&&!['documentation'].includes(key))return path?`${path}.${key}`:key;
    const nested=findPrivateKey(item,path?`${path}.${key}`:key);
    if(nested)return nested;
  }
  return null;
}

// Validate the structured evidence ledger before the monitor or a test trusts
// it. Failures are explicit so invented excerpts, AI-generated "facts", unsafe
// URLs, future dates and private fields cannot pass validation.
export function validateVerificationLedger(ledger,{rows=[],now=new Date()}={}){
  const errors=[];
  const fail=message=>{if(errors.length<100)errors.push(message);};
  if(!ledger||typeof ledger!=='object'||ledger.schemaVersion!==1||!Array.isArray(ledger.records)){
    fail('ledger must have schemaVersion 1 and a records array');
    return Object.freeze({valid:false,errors:Object.freeze(errors)});
  }
  const rowIds=new Set(rows.map(row=>row?.id).filter(Boolean));
  const seen=new Set();
  const today=Number.isFinite(now?.getTime?.())?now.toISOString().slice(0,10):null;
  for(const record of ledger.records){
    const label=record?.id??'(no id)';
    if(typeof record?.id!=='string'||!record.id)fail('a record has no id');
    else if(seen.has(record.id))fail(`${label}: duplicate record id`);
    else seen.add(record.id);
    if(rowIds.size&&!rowIds.has(record?.id))fail(`${label}: id is not in the catalog`);
    if(!isIsoDay(record?.verifiedOn))fail(`${label}: verifiedOn is not a real ISO day`);
    else if(today&&record.verifiedOn>today)fail(`${label}: verifiedOn ${record.verifiedOn} is in the future`);
    if(!ALLOWED_VERIFICATION_METHODS.includes(record?.verificationMethod))fail(`${label}: verificationMethod ${JSON.stringify(record?.verificationMethod)} is not an allowed source-read method`);
    if(record?.aiInterpretationUsed!==false)fail(`${label}: AI interpretations are never recorded as verified facts`);
    if(record?.requiresHumanReview!==true)fail(`${label}: requiresHumanReview must stay true`);
    if(!CONFIDENCE_LEVELS.includes(record?.confidence))fail(`${label}: confidence ${JSON.stringify(record?.confidence)} is not high, medium or low`);
    if(!Array.isArray(record?.uncertainties)||record.uncertainties.some(item=>typeof item!=='string'||!item.trim()))fail(`${label}: uncertainties must be a list of non-empty strings`);
    const privateKey=findPrivateKey(record);
    if(privateKey)fail(`${label}: private or personal field ${privateKey} is not allowed in the research ledger`);
    const sources=record?.sources;
    if(!Array.isArray(sources)||!sources.length)fail(`${label}: at least one official source excerpt is required`);
    else for(const [index,source] of sources.entries()){
      const at=`${label} source[${index}]`;
      if(!source||typeof source!=='object'||Array.isArray(source)){fail(`${at}: must be an object`);continue;}
      const extraKeys=Object.keys(source).filter(key=>!['url','role','excerpt','excerptDigest','readOn'].includes(key));
      if(extraKeys.length)fail(`${at}: unexpected field(s) ${extraKeys.join(', ')}`);
      if(source.readOn!==undefined&&(!isIsoDay(source.readOn)||source.readOn>record.verifiedOn))fail(`${at}: readOn must be a real ISO day no later than verifiedOn`);
      if(!safeOfficialUrl(source.url))fail(`${at}: url must be an absolute public https URL`);
      if(typeof source.excerpt!=='string'||source.excerpt.trim().length<4||source.excerpt.length>400)fail(`${at}: excerpt must be a short non-empty exact quote (4-400 characters)`);
      else{
        if(!/^[0-9a-f]{64}$/.test(String(source.excerptDigest??''))||source.excerptDigest!==sha256(source.excerpt))fail(`${at}: excerptDigest does not match the excerpt`);
      }
      if(typeof source.role!=='string'||!source.role.trim())fail(`${at}: role is required`);
    }
    const checks=record?.checks;
    if(!checks||typeof checks!=='object'||Array.isArray(checks))fail(`${label}: checks object is required`);
    else for(const name of ['deadline','availability','funding','degreeLevels','nationalityEligibility','documentation']){
      const check=checks[name];
      if(!check||typeof check!=='object'||Array.isArray(check)){fail(`${label}: checks.${name} is required`);continue;}
      if(!['supported','uncertain','restricted','not_recorded'].includes(check.status))fail(`${label}: checks.${name}.status ${JSON.stringify(check.status)} is not allowed`);
      if(typeof check.note!=='string'||!check.note.trim())fail(`${label}: checks.${name}.note is required`);
    }
  }
  return Object.freeze({valid:errors.length===0,errors:Object.freeze(errors)});
}

export function assertValidVerificationLedger(ledger,options){
  const result=validateVerificationLedger(ledger,options);
  if(!result.valid)throw new Error('Invalid research verification ledger:\n  - '+result.errors.join('\n  - '));
  return ledger;
}

// Any AI-drafted interpretation is marked non-authoritative. It can never
// become a verified fact or advance a freshness date by itself.
export function evaluateAiInterpretation(interpretation){
  return Object.freeze({
    acceptedAsFact:false,
    treatedAsVerified:false,
    requiresHumanReview:true,
    verificationMethod:null,
    reason:interpretation? 'ai_interpretation_requires_exact_source_excerpt_and_human_review':'no interpretation supplied'
  });
}

function resultForDeadline(row,pages=[]){
  const valid=pages.filter(page=>page&&!page.error&&typeof page.text==='string');
  if(!valid.length)return {status:'unreachable',matched:null,excerpt:'',sourceUrl:null};
  const recorded=researchDeadlineOn(row);
  if(!recorded)return {status:'no_recorded_deadline',matched:null,excerpt:'',sourceUrl:null};
  for(const page of valid){
    const evidence=findDeadlineEvidence(separateGluedDates(page.text),recorded);
    if(evidence.found)return {
      status:'deadline_found',
      matched:evidence.matched,
      excerpt:evidence.excerpt,
      sourceUrl:page.requestedUrl??page.finalUrl??null
    };
  }
  return {status:'deadline_not_found',matched:null,excerpt:'',sourceUrl:null};
}

// Evaluate one row from fetched pages. `pages` holds one entry per official URL;
// pages[0] must be the recorded row.sourceUrl. Every external page is untrusted
// input; any instruction-like content forces human review.
export function evaluateRow({row,pages=[],officialUrls=[],now=new Date()}){
  const checkedAt=Number.isFinite(now?.getTime?.())?now.toISOString():new Date().toISOString();
  const primaryUrl=row?.sourceUrl;
  const permitted=officialUrls.map(safeOfficialUrl).filter(Boolean).map(url=>url.href);
  if(primaryUrl&&!permitted.includes(primaryUrl))permitted.unshift(primaryUrl);
  const sourceResults=[];
  const requirements=[];
  const injectionSignals=[];
  let primaryDeadline={status:'unreachable',matched:null,excerpt:'',sourceUrl:null};
  const officialPages=[];
  let primaryPage=null;
  let dateCandidates=[];

  for(const [index,page] of pages.entries()){
    const requestedUrl=page?.url??(index===0?primaryUrl:page?.finalUrl??'');
    if(page?.error||typeof page?.text!=='string'){
      sourceResults.push({
        requestedUrl,
        finalUrl:null,
        status:'unreachable',
        code:page?.error?.code??page?.code??'inaccessible',
        attempts:page?.error?.attempts??page?.attempts??1,
        pageDigest:null
      });
      continue;
    }
    const finalUrl=page.finalUrl??requestedUrl;
    if(!isAllowedOfficialUrl(finalUrl,permitted)){
      sourceResults.push({
        requestedUrl,
        finalUrl:null,
        status:'blocked_source',
        code:'final_url_not_official',
        attempts:page.attempts??1,
        pageDigest:null
      });
      continue;
    }
    const injection=scanUntrustedText(page.text);
    if(injection.flagged)injectionSignals.push(...injection.signals.map(signal=>`${requestedUrl}:${signal}`));
    const pageDigest=sha256(page.text);
    const isPrimary=requestedUrl===primaryUrl;
    officialPages.push({requestedUrl,finalUrl,text:page.text});
    if(isPrimary){
      primaryPage=page;
      dateCandidates=[...extractDateCandidates(page.text)];
    }
    for(const line of extractRequirementLines(page.text))if(!requirements.includes(line))requirements.push(line);
    sourceResults.push({
      requestedUrl,
      finalUrl,
      status:injection.flagged?'untrusted_content':'reachable',
      code:injection.flagged?'prompt_injection_risk':null,
      attempts:page.attempts??1,
      pageDigest,
      rawDigest:page.rawDigest??null
    });
  }

  if(primaryPage)primaryDeadline=resultForDeadline(row,officialPages);
  const primarySource=sourceResults.find(source=>source.requestedUrl===primaryUrl);
  if(primarySource&&primarySource.status==='reachable'){
    primarySource.status=primaryDeadline.status==='deadline_found'&&primaryDeadline.sourceUrl!==primaryUrl
      ?'deadline_not_found'
      :primaryDeadline.status;
  }
  if(primaryDeadline.status==='deadline_found'){
    const matchedSource=sourceResults.find(source=>source.requestedUrl===primaryDeadline.sourceUrl);
    if(matchedSource&&matchedSource.status==='reachable')matchedSource.status='deadline_found';
  }

  const primary=sourceResults.find(source=>source.requestedUrl===primaryUrl)??sourceResults[0]??{
    requestedUrl:primaryUrl??'',finalUrl:null,status:'unreachable',code:'no_source',attempts:0,pageDigest:null
  };
  if(!sourceResults.some(source=>source.requestedUrl===primaryUrl)&&primary.status==='unreachable')primaryDeadline={status:'unreachable',matched:null,excerpt:'',sourceUrl:null};
  if(primary.requestedUrl===primaryUrl){
    if(primary.status==='unreachable')primaryDeadline={status:'unreachable',matched:null,excerpt:'',sourceUrl:null};
    else if(primary.status==='blocked_source')primaryDeadline={status:'unreachable',matched:null,excerpt:'',sourceUrl:null};
    else if(primary.status==='untrusted_content')primaryDeadline=resultForDeadline(row,officialPages);
  }

  const deadlineValue=researchDeadlineOn(row);
  const expired=researchDeadlineState(row,now)==='past';
  const injectionFlagged=injectionSignals.length>0;
  const secondaryUnreachable=sourceResults.some(source=>source.requestedUrl!==primaryUrl&&source.status==='unreachable');
  let status,confidence,requiresHumanReview,reason=null;
  if(primary.status==='unreachable'){
    status='unreachable';confidence='low';requiresHumanReview=true;reason='primary_source_unreachable';
  }else if(sourceResults.some(source=>source.status==='blocked_source')){
    status='blocked_source';confidence='low';requiresHumanReview=true;reason='final_url_not_official';
  }else if(injectionFlagged){
    status='needs_human_review';confidence='low';requiresHumanReview=true;reason='untrusted_instruction_like_content';
  }else if(primaryDeadline.status==='deadline_not_found'){
    status='needs_human_review';confidence='low';requiresHumanReview=true;reason='recorded_deadline_not_found';
  }else if(secondaryUnreachable){
    status='needs_human_review';confidence='low';requiresHumanReview=true;reason='secondary_source_unreachable';
  }else if(primaryDeadline.status==='deadline_found'){
    status='verified_automated';confidence='high';requiresHumanReview=false;
  }else{
    status='automated_read_no_deadline';confidence='medium';requiresHumanReview=false;
  }

  const sourceDigests=Object.fromEntries(sourceResults.map(source=>[source.requestedUrl,source.pageDigest??null]));
  const combinedDigest=sha256(JSON.stringify({
    sources:sourceResults.map(source=>({url:source.requestedUrl,status:source.status,digest:source.pageDigest})),
    deadline:primaryDeadline.status,
    matched:primaryDeadline.matched,
    requirements,
    expired,
    status
  }));
  const signals=[...new Set(injectionSignals)];
  return Object.freeze({
    id:row.id,
    checkedAt,
    status,
    confidence,
    requiresHumanReview,
    reason,
    expired,
    deadlineValue,
    deadline:Object.freeze({...primaryDeadline}),
    dateCandidates:Object.freeze(dateCandidates.slice(0,30)),
    requirements:Object.freeze(requirements),
    injection:Object.freeze({flagged:injectionFlagged,signals:Object.freeze(signals)}),
    sources:Object.freeze(sourceResults.map(source=>Object.freeze({...source}))),
    sourceDigests:Object.freeze(sourceDigests),
    combinedDigest
  });
}

export async function runWithRetry(task,{maxAttempts=MAX_RETRY_ATTEMPTS,baseDelayMs=50,sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms)),retryableCodes=RETRYABLE_SOURCE_CODES}={}){
  const parsed=Number.isInteger(maxAttempts)?maxAttempts:1;
  const attemptsAllowed=Math.min(Math.max(1,parsed),MAX_RETRY_ATTEMPTS);
  let lastError;
  let attemptsMade=0;
  for(let attempt=1;attempt<=attemptsAllowed;attempt++){
    attemptsMade=attempt;
    try{
      return {value:await task(attempt),attempts:attempt};
    }catch(error){
      lastError=error;
      const code=error?.code;
      if(attempt===attemptsAllowed||!retryableCodes.includes(code))break;
      await sleep(baseDelayMs*2**(attempt-1));
    }
  }
  const failure=new Error(lastError?.message??'source fetch failed');
  failure.code=lastError?.code;
  failure.attempts=attemptsMade;
  throw failure;
}

function addEvent(events,current,previous,kind,detail,evidence,now){
  const eventId=sha256([current.id,kind,previous?.combinedDigest??'',current.combinedDigest,detail].join('|'));
  events.push(Object.freeze({
    id:current.id,
    kind,
    eventId,
    detectedAt:Number.isFinite(now?.getTime?.())?now.toISOString():new Date().toISOString(),
    requiresHumanReview:true,
    evidence:Object.freeze(evidence)
  }));
}

export function detectChanges(previous,current,{now=new Date()}={}){
  const events=[];
  if(!previous||typeof previous!=='object')return Object.freeze(events);
  const previousDeadline=previous.deadline??{};
  const currentDeadline=current.deadline??{};
  if(previousDeadline.status!==currentDeadline.status||(previousDeadline.matched??null)!==(currentDeadline.matched??null)){
    const detail=`${currentDeadline.status}:${currentDeadline.matched??''}`;
    addEvent(events,current,previous,'deadline_changed',detail,{
      previous:{status:previousDeadline.status??null,matched:previousDeadline.matched??null,sourceUrl:previousDeadline.sourceUrl??null,excerpt:(previousDeadline.excerpt??'').slice(0,400)},
      current:{status:currentDeadline.status??null,matched:currentDeadline.matched??null,sourceUrl:currentDeadline.sourceUrl??null,excerpt:(currentDeadline.excerpt??'').slice(0,400)}
    },now);
  }
  const before=Array.isArray(previous.requirements)?previous.requirements:[];
  const after=Array.isArray(current.requirements)?current.requirements:[];
  if(JSON.stringify(before)!==JSON.stringify(after)){
    const added=after.filter(line=>!before.includes(line)).slice(0,5);
    const removed=before.filter(line=>!after.includes(line)).slice(0,5);
    addEvent(events,current,previous,'eligibility_requirements_changed',`${added.length}:${removed.length}:${sha256(added.join('|'))}`,{added,removed},now);
  }
  if(Boolean(previous.expired)!==Boolean(current.expired)){
    addEvent(events,current,previous,current.expired?'deadline_expired':'deadline_expiry_cleared',`${current.deadlineValue??'unknown'}`,{
      deadline:current.deadlineValue??null,
      expired:Boolean(current.expired)
    },now);
  }
  if(previous.status!==current.status||previous.confidence!==current.confidence||(previous.reason??null)!==(current.reason??null)){
    addEvent(events,current,previous,'review_status_changed',`${current.status}:${current.confidence}:${current.reason??''}`,{
      previous:{status:previous.status??null,confidence:previous.confidence??null,reason:previous.reason??null},
      current:{status:current.status,confidence:current.confidence,reason:current.reason??null}
    },now);
  }
  const previousDigests=previous.sourceDigests??{};
  const currentDigests=current.sourceDigests??{};
  const changedUrls=Object.keys(currentDigests).filter(url=>Object.prototype.hasOwnProperty.call(previousDigests,url)&&previousDigests[url]!==currentDigests[url]);
  if(changedUrls.length&&events.length===0){
    addEvent(events,current,previous,'content_changed',changedUrls.join(','),{
      changedUrls,
      previousDigests:Object.fromEntries(changedUrls.map(url=>[url,previousDigests[url]??null])),
      currentDigests:Object.fromEntries(changedUrls.map(url=>[url,currentDigests[url]??null]))
    },now);
  }
  if(!current.deadlineValue){
    const today=Number.isFinite(now?.getTime?.())?now.toISOString().slice(0,10):null;
    const beforeDates=new Set(Array.isArray(previous.dateCandidates)?previous.dateCandidates:[]);
    const addedDates=(current.dateCandidates??[]).filter(date=>!beforeDates.has(date)&&(!today||date>=today));
    if(addedDates.length){
      addEvent(events,current,previous,'deadline_candidate_added',addedDates.join(','),{added:addedDates},now);
    }
  }
  return Object.freeze(events);
}

const STOP_WORDS=new Set(['the','and','of','for','a','an','in','to','on','at','by','with','scholarship','scholarships','program','programme','2026','2027','2028','2029','intake','admission','admissions','fall','spring']);
function tokens(value){
  return String(value??'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/gu,'')
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).filter(token=>token.length>1&&!STOP_WORDS.has(token));
}
function jaccard(left,right){
  const a=new Set(left),b=new Set(right);
  if(!a.size&&!b.size)return 0;
  let shared=0;
  for(const token of a)if(b.has(token))shared++;
  return shared/(a.size+b.size-shared);
}
function canonicalUrl(value){
  try{
    const url=new URL(value);
    url.hash='';url.search='';
    return (url.hostname.replace(/^www\./,'')+url.pathname.replace(/\/+$/,'')).toLowerCase();
  }catch{return '';}
}
function normalizedPhrase(value){
  return tokens(value).join(' ');
}

// Candidate duplicate pairs for human review. Nothing is merged automatically.
export function detectDuplicates(rows=[],{threshold=0.55}={}){
  const pairs=[];
  for(let i=0;i<rows.length;i++){
    for(let j=i+1;j<rows.length;j++){
      const left=rows[i],right=rows[j];
      if(!left?.id||!right?.id||left.id===right.id)continue;
      const reasons=[];
      let score=0;
      const leftUrl=canonicalUrl(left.sourceUrl),rightUrl=canonicalUrl(right.sourceUrl);
      if(leftUrl&&leftUrl===rightUrl){score=1;reasons.push('same_source_url');}
      const titleScore=jaccard(tokens(left.title),tokens(right.title));
      if(titleScore>=threshold){score=Math.max(score,titleScore);reasons.push('similar_title');}
      const leftProvider=normalizedPhrase(left.provider),rightProvider=normalizedPhrase(right.provider);
      const providerScore=leftProvider&&rightProvider?jaccard(tokens(left.provider),tokens(right.provider)):0;
      const sameDeadline=Boolean(left.deadline)&&left.deadline===right.deadline;
      const leftDegrees=new Set(Array.isArray(left.degrees)?left.degrees:[]);
      const degreeOverlap=[...(Array.isArray(right.degrees)?right.degrees:[])].some(degree=>leftDegrees.has(degree));
      if(providerScore>=0.8&&sameDeadline){score=Math.max(score,0.75);reasons.push('same_provider_and_deadline');}
      if(providerScore>=0.8&&degreeOverlap&&titleScore>=0.3){score=Math.max(score,0.6);reasons.push('same_provider_degree_overlap');}
      if(score>=threshold){
        pairs.push(Object.freeze({
          ids:Object.freeze([left.id,right.id]),
          score:Number(score.toFixed(2)),
          reasons:Object.freeze([...new Set(reasons)]),
          requiresHumanReview:true,
          action:'review_only_do_not_merge_automatically'
        }));
      }
    }
  }
  return Object.freeze(pairs.sort((a,b)=>b.score-a.score||a.ids[0].localeCompare(b.ids[0])));
}

// Discovery leads are never verified catalog rows. Only candidates on an
// explicit list of trusted institutional hosts are accepted; duplicates are
// reported to a reviewer and nothing is published.
export function discoverScholarships({candidates=[],knownRows=[],trustedHosts=[],now=new Date()}={}){
  const leads=[],rejected=[],duplicates=[];
  const hosts=Array.isArray(trustedHosts)?trustedHosts.filter(Boolean):[];
  const knownUrls=new Set(knownRows.map(row=>canonicalUrl(row.sourceUrl)).filter(Boolean));
  const knownTitles=new Set(knownRows.map(row=>normalizedPhrase(row.title)).filter(Boolean));
  const discoveredOn=Number.isFinite(now?.getTime?.())?now.toISOString().slice(0,10):new Date().toISOString().slice(0,10);
  for(const [index,candidate] of (Array.isArray(candidates)?candidates:[]).entries()){
    const label=`candidate[${index}]`;
    if(!candidate||typeof candidate!=='object'){rejected.push({label,reason:'not_an_object'});continue;}
    const url=safeOfficialUrl(candidate.sourceUrl);
    if(!url){rejected.push({label,reason:'unsafe_or_non_https_source_url'});continue;}
    if(!hosts.length||!hosts.some(host=>hostMatches(url.hostname,host))){rejected.push({label,url:url.href,reason:'host_not_in_trusted_institution_list'});continue;}
    if(typeof candidate.title!=='string'||candidate.title.trim().length<3||candidate.title.length>240){rejected.push({label,url:url.href,reason:'invalid_title'});continue;}
    const excerpt=typeof candidate.evidenceExcerpt==='string'?candidate.evidenceExcerpt.trim():'';
    if(excerpt.length&&(excerpt.length<4||excerpt.length>400)){rejected.push({label,url:url.href,reason:'invalid_evidence_excerpt'});continue;}
    const leadId='lead-'+sha256(canonicalUrl(url.href)+'|'+normalizedPhrase(candidate.title)).slice(0,12);
    const canonical=canonicalUrl(url.href);
    const duplicateOf=knownUrls.has(canonical)||knownTitles.has(normalizedPhrase(candidate.title));
    const lead=Object.freeze({
      id:leadId,
      title:candidate.title.trim(),
      provider:typeof candidate.provider==='string'?candidate.provider.trim().slice(0,160):null,
      country:typeof candidate.country==='string'?candidate.country.trim().slice(0,120):null,
      degrees:Object.freeze(Array.isArray(candidate.degrees)?candidate.degrees.filter(degree=>['bachelor','master','phd'].includes(degree)):[]),
      funding:['full','partial','unknown'].includes(candidate.funding)?candidate.funding:'unknown',
      deadline:isIsoDay(candidate.deadline)?candidate.deadline:null,
      sourceUrl:url.href,
      lastCheckedAt:null,
      lastCheckedBy:null,
      reviewStatus:'needs_reverification',
      verificationMethod:'discovery_lead_unverified',
      requiresHumanReview:true,
      discoveredOn,
      provenance:Object.freeze({
        sourceUrl:url.href,
        excerpt:excerpt||null,
        excerptDigest:excerpt?sha256(excerpt):null,
        trust:'untrusted_public_web_data'
      })
    });
    if(duplicateOf){
      duplicates.push(Object.freeze({id:leadId,title:lead.title,sourceUrl:lead.sourceUrl,reason:'matches_existing_catalog_lead',requiresHumanReview:true}));
      continue;
    }
    if(leads.some(item=>item.id===leadId)){duplicates.push(Object.freeze({id:leadId,title:lead.title,sourceUrl:lead.sourceUrl,reason:'duplicate_of_earlier_discovery_candidate',requiresHumanReview:true}));continue;}
    leads.push(lead);
  }
  return Object.freeze({leads:Object.freeze(leads),rejected:Object.freeze(rejected),duplicates:Object.freeze(duplicates)});
}

// Prepare English source content and translator slots for Dari and Pashto.
// No machine translation is produced or claimed; fa/ps stay UNREVIEWED and
// reuse only existing reviewed-aware catalog glossary labels.
export function prepareMultilingualContent({rows=[],notes=researchNotes}={}){
  const englishNotes=notes?.en??{};
  return Object.freeze(rows.map(row=>{
    const note=typeof englishNotes[row.id]==='string'?englishNotes[row.id]:'';
    const english=Object.freeze({title:row.title??'',note,status:'source_language_ready'});
    const pending=Object.freeze({title:null,note:null,status:'UNREVIEWED'});
    return Object.freeze({
      id:row.id,
      sourceUrl:row.sourceUrl,
      requiresHumanTranslator:true,
      aiTranslationUsed:false,
      languages:Object.freeze({en:english,fa:pending,ps:pending}),
      languageKeys:Object.freeze(Object.keys(english)),
      glossary:Object.freeze({
        country:Object.freeze({
          en:row.country??'',
          fa:researchLabel(row.country??'','fa'),
          ps:researchLabel(row.country??'','ps')
        }),
        degrees:Object.freeze((Array.isArray(row.degrees)?row.degrees:[]).map(degree=>Object.freeze({
          degree,
          en:degree,
          fa:researchLabel(degree,'fa'),
          ps:researchLabel(degree,'ps')
        })))
      })
    });
  }));
}

export function buildReviewQueue({results=[],events=[],duplicates=[],discoveries=[],expiredIds=[],uncertainties=[],now=new Date()}={}){
  const createdAt=Number.isFinite(now?.getTime?.())?now.toISOString():new Date().toISOString();
  const items=[];
  const push=(item)=>items.push(Object.freeze({status:'open',requiresHumanReview:true,createdAt,...item}));
  for(const result of results){
    const failureCode=result.sources?.[0]?.code??null;
    if(result.status==='unreachable')push({id:result.id,kind:'unreachable_source',reason:result.reason??'primary_source_unreachable',confidence:result.confidence,failureCode});
    else if(result.status==='blocked_source')push({id:result.id,kind:'blocked_source',reason:result.reason??'final_url_not_official',confidence:result.confidence,failureCode});
    else if(result.status==='needs_human_review')push({id:result.id,kind:'needs_human_review',reason:result.reason??'requires_review',confidence:result.confidence,failureCode});
    if(result.expired)push({id:result.id,kind:'expired_opportunity',reason:'recorded_deadline_is_in_the_past',deadline:result.deadlineValue??null});
  }
  for(const event of events)push({id:event.id,kind:'change_event',changeKind:event.kind,eventId:event.eventId,reason:'official_source_changed',evidence:event.evidence});
  for(const id of expiredIds)push({id,kind:'expired_opportunity',reason:'recorded_deadline_is_in_the_past'});
  for(const pair of duplicates)push({id:pair.ids.join(' + '),kind:'possible_duplicate',ids:pair.ids,reason:pair.reasons.join(', '),score:pair.score});
  for(const lead of discoveries.leads??[])push({id:lead.id,kind:'discovery_lead',reason:'unverified_discovery_requires_review',sourceUrl:lead.sourceUrl});
  for(const duplicate of discoveries.duplicates??[])push({id:duplicate.id,kind:'discovery_duplicate',reason:duplicate.reason,sourceUrl:duplicate.sourceUrl});
  for(const uncertainty of uncertainties){
    if(!uncertainty?.text)continue;
    push({id:uncertainty.id,kind:'source_uncertainty',rowId:uncertainty.id,reason:uncertainty.text});
  }
  const seen=new Set();
  const unique=items.filter(item=>{
    const key=[item.kind,item.id,item.eventId??'',item.reason??''].join('|');
    if(seen.has(key))return false;
    seen.add(key);return true;
  });
  return Object.freeze(unique);
}

function summarizeStateRow(result){
  return Object.freeze({
    checkedAt:result.checkedAt,
    status:result.status,
    confidence:result.confidence,
    requiresHumanReview:result.requiresHumanReview,
    reason:result.reason,
    expired:result.expired,
    deadlineValue:result.deadlineValue,
    deadline:result.deadline,
    dateCandidates:result.dateCandidates,
    requirements:result.requirements,
    injection:result.injection,
    sources:result.sources,
    sourceDigests:result.sourceDigests,
    combinedDigest:result.combinedDigest
  });
}

// Orchestrate one monitoring run. `fetchPage(url,row)` is injected so tests can
// simulate failures and changed pages without the network; the CLI injects the
// existing SSRF-guarded source fetcher.
export async function runMonitor({
  rows=[],
  fetchPage,
  state={schemaVersion:1,rows:{}},
  now=new Date(),
  urlsForRow=row=>[row.sourceUrl],
  officialUrlsForRow,
  verification=null,
  retry={},
  discover=[],
  trustedDiscoveryHosts=[],
  concurrency=2
}={}){
  if(typeof fetchPage!=='function')throw new Error('runMonitor requires a fetchPage function');
  const publicRows=rows.map(row=>sanitizePublicRow(row));
  const previousRows=state?.rows&&typeof state.rows==='object'?state.rows:{};
  const nextRows={...previousRows};
  const results=[];
  let cursor=0;

  async function loadPage(url,row){
    try{
      const {value,attempts}=await runWithRetry(async()=>{
        const response=await fetchPage(url,row);
        if(!response||response.error){
          const error=new Error('source fetch failed');
          error.code=response?.error?.code??response?.code??'inaccessible';
          throw error;
        }
        if(typeof response.text!=='string'||response.text.length<30){
          const error=new Error('empty source text');
          error.code='empty_content';
          throw error;
        }
        return response;
      },retry);
      return {url,text:value.text,finalUrl:value.finalUrl??value.url??url,rawDigest:value.rawDigest??null,attempts};
    }catch(error){
      return {url,error:{code:error?.code??'inaccessible',message:String(error?.message??'source fetch failed').slice(0,200),attempts:error?.attempts??1}};
    }
  }

  async function worker(){
    while(cursor<publicRows.length){
      const row=publicRows[cursor++];
      const requested=typeof urlsForRow==='function'?urlsForRow(row):[row.sourceUrl];
      const urls=(Array.isArray(requested)?requested:[row.sourceUrl]).filter(Boolean);
      const ordered=urls.includes(row.sourceUrl)?[row.sourceUrl,...urls.filter(url=>url!==row.sourceUrl)]:[row.sourceUrl,...urls];
      const pages=[];
      for(const url of [...new Set(ordered)]){
        if(!safeOfficialUrl(url)){pages.push({url,error:{code:'blocked_url',message:'unsafe official URL'},attempts:1});continue;}
        pages.push(await loadPage(url,row));
      }
      const officialUrls=typeof officialUrlsForRow==='function'?officialUrlsForRow(row):ordered;
      const result=evaluateRow({row,pages,officialUrls,now});
      const previous=previousRows[row.id];
      const events=detectChanges(previous,result,{now});
      nextRows[row.id]=summarizeStateRow(result);
      results.push({result,events,previous:previous??null});
    }
  }
  await Promise.all(Array.from({length:Math.min(Math.max(1,concurrency),publicRows.length||1)},()=>worker()));
  results.sort((a,b)=>publicRows.findIndex(row=>row.id===a.result.id)-publicRows.findIndex(row=>row.id===b.result.id));

  const events=results.flatMap(item=>item.events);
  const duplicates=detectDuplicates(publicRows);
  const discovery=discoverScholarships({candidates:discover,knownRows:publicRows,trustedHosts:trustedDiscoveryHosts,now});
  const processedIds=new Set(publicRows.map(row=>row.id));
  const uncertainties=(verification?.records??[])
    .filter(record=>processedIds.has(record.id))
    .flatMap(record=>(record.uncertainties??[]).map(text=>({id:record.id,text})));
  const queue=buildReviewQueue({
    results:results.map(item=>item.result),
    events,
    duplicates,
    discoveries:discovery,
    uncertainties,
    now
  });
  const checkedAt=Number.isFinite(now?.getTime?.())?now.toISOString():new Date().toISOString();
  const nextState=Object.freeze({
    schemaVersion:1,
    updatedAt:checkedAt,
    rows:Object.freeze(nextRows)
  });
  return Object.freeze({
    checkedAt,
    results:Object.freeze(results.map(item=>Object.freeze({
      ...item.result,
      unchanged:Boolean(item.previous&&item.previous.combinedDigest===item.result.combinedDigest),
      events:item.events
    }))),
    events:Object.freeze(events),
    queue,
    duplicates,
    discovery,
    state:nextState
  });
}
