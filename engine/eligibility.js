// Pure, offline, deterministic eligibility rules. No I/O or model requests.
// "met" means the supplied fact meets one stated requirement, never issuer verification.
const UNKNOWN = 'unknown';
const statuses = new Set(['met','not_met',UNKNOWN]);
const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
function result(id,status,reason,evidence=[]) {
  if (!statuses.has(status)) throw new Error('internal status');
  return {requirementId:id,status,reason,evidence};
}
function validRequirement(r) {
  if (!r || typeof r!=='object' || typeof r.id!=='string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(r.id)) return false;
  return ['minimum_degree','ielts_academic','boolean_exclusion','minimum_gpa','toefl_ibt','work_experience'].includes(r.type);
}
const rank = {secondary:0,bachelor:1,master:2,doctorate:3};
export function usableProfileFact(profile,key) {
  if (!profile || !own(profile,key)) return null;
  const f=profile[key];
  if (!f || typeof f!=='object' || !own(f,'value') || f.value===null || f.value===undefined) return null;
  // Explicitly refuse facts without provenance, including hypothetical data accidentally placed in the real profile.
  if (!['user_declared','document_extracted','issuer_verified'].includes(f.origin)) return null;
  // A disputed, rejected or unresolved extracted fact cannot establish either
 // eligibility or ineligibility. Keep the requirement UNKNOWN until reviewed.
  // Any explicit unresolved, unreadable or rejected status fails closed.
  if (Array.isArray(f) || f.contradicted || f.conflicting || f.disputed || f.unresolved ||
      (own(f,'conflicts') && (!Array.isArray(f.conflicts) || f.conflicts.length)) ||
      (own(f,'readability') && !['clear','readable','legible'].includes(f.readability)) ||
      (own(f,'reviewStatus') && !['confirmed_by_user','corrected_by_user','accepted_by_user','mapped_from_document','verified','reviewed'].includes(f.reviewStatus)) ||
      (own(f,'verificationStatus') && !['verified','not_verified'].includes(f.verificationStatus))) return null;
  if (f.origin==='issuer_verified' && own(f,'verificationStatus') && f.verificationStatus!=='verified') return null;
  return f;
}
function sourceUrlValid(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
function boundedScore(v) {
  return typeof v==='number' && Number.isFinite(v) && v>=0 && v<=9 && Number.isInteger(v*2);
}
function boundedToeflOverall(v) {
  return Number.isInteger(v) && v>=0 && v<=120;
}
function boundedToeflSection(v) {
  return Number.isInteger(v) && v>=0 && v<=30;
}
const isoDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const isoClock=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s.replace('Z','.000Z');
function explicitClock(options) {
  const raw=options?.evaluationNow ?? options?.now;
  if (!isoClock(raw)) return null;
  return new Date(raw);
}
function isValidTimezone(tz) {
  if (typeof tz!=='string' || !tz.trim()) return false;
  try { new Intl.DateTimeFormat('en-US', {timeZone: tz}); return true; } catch { return false; }
}
function localCalendarDate(clock, timeZone) {
  const parts=new Intl.DateTimeFormat('en-US', {timeZone, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(clock);
  const part=type=>parts.find(p=>p.type===type)?.value;
  const y=part('year'), m=part('month'), d=part('day');
  const date=`${y}-${m}-${d}`;
  return isoDate(date) ? date : null;
}
function subtractMonths(date, months) {
  const d=new Date(date+'T00:00:00Z');
  const day=d.getUTCDate();
  d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-months);
  const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
  d.setUTCDate(Math.min(day,last));
  return d.toISOString().slice(0,10);
}
// Validity uses explicit calendar dates only. An optional reviewed anchor timezone
// selects the local calendar date; an invalid or unresolved timezone fails closed.
function validityCheck(rule, value, options) {
  const w=rule.validityWindow;
  if (w===undefined) return {status:null};
  if (!w || typeof w!=='object' || Array.isArray(w) ||
      !Number.isInteger(w.monthsValid) || w.monthsValid<1 || w.monthsValid>120 ||
      !['submission_deadline','evaluation_date'].includes(w.anchorKind) || typeof w.boundaryInclusive!=='boolean' ||
      (w.anchorTimezone!==undefined && w.anchorTimezone!==null && !isValidTimezone(w.anchorTimezone))) return {status:UNKNOWN,reason:'unsupported_validity_window'};
  let anchor=w.anchorDate;
  if (w.anchorKind==='submission_deadline') { if (!isoDate(anchor)) return {status:UNKNOWN,reason:'unsupported_validity_window'}; }
  else {
    if (w.anchorDate!==undefined && !isoDate(w.anchorDate)) return {status:UNKNOWN,reason:'unsupported_validity_window'};
    const clock=explicitClock(options);
    if (!clock) return {status:UNKNOWN,reason:'evaluation_clock_unavailable'};
    anchor=w.anchorTimezone!==undefined && w.anchorTimezone!==null
      ? localCalendarDate(clock,w.anchorTimezone)
      : clock.toISOString().slice(0,10);
    if (!isoDate(anchor)) return {status:UNKNOWN,reason:'unsupported_validity_window'};
  }
  if (!isoDate(value.testDate)) return {status:UNKNOWN,reason:'missing_test_date'};
  if (value.testDate>anchor) return {status:UNKNOWN,reason:'future_test_date'};
  const cutoff=subtractMonths(anchor,w.monthsValid);
  const valid=w.boundaryInclusive ? value.testDate>=cutoff : value.testDate>cutoff;
  return valid ? {status:null} : {status:'not_met',reason:'test_score_expired'};
}
// Merge overlapping inclusive [startDate, endDate] intervals and sum whole calendar months.
function mergedExperienceMonths(periods) {
  const intervals=[];
  for (const p of periods) {
    if (!p || typeof p!=='object' || Array.isArray(p) || !isoDate(p.startDate) || !isoDate(p.endDate) || p.startDate>p.endDate) return null;
    intervals.push([Date.parse(p.startDate+'T00:00:00Z'), Date.parse(p.endDate+'T00:00:00Z')+86400000]);
  }
  intervals.sort((a,b)=>a[0]-b[0]);
  const merged=[];
  for (const iv of intervals) {
    if (!merged.length || iv[0]>merged[merged.length-1][1]) merged.push([...iv]);
    else merged[merged.length-1][1]=Math.max(merged[merged.length-1][1],iv[1]);
  }
  let totalMonths=0;
  for (const [startMs,endExclusiveMs] of merged) {
    const s=new Date(startMs), e=new Date(endExclusiveMs);
    const months=(e.getUTCFullYear()-s.getUTCFullYear())*12+(e.getUTCMonth()-s.getUTCMonth())+(e.getUTCDate()>=s.getUTCDate()?0:-1);
    totalMonths+=Math.max(0,months);
  }
  return totalMonths;
}
// Date-sensitive employment always needs an explicit authoritative clock.
function evaluateWorkExperience(requirement, profile, options) {
  const raw=profile?.workExperience;
  if (raw && typeof raw==='object' && raw.verificationStatus==='unreviewed') return {status:UNKNOWN,reason:'unreviewed_employment_evidence'};
  if (typeof requirement.minimumMonths!=='number' || !Number.isFinite(requirement.minimumMonths) || requirement.minimumMonths<0 ||
      (requirement.employmentType!==undefined && requirement.employmentType!=='full_time') ||
      (requirement.requireVerifiedEmployerLetter!==undefined && typeof requirement.requireVerifiedEmployerLetter!=='boolean') ||
      (requirement.postGraduationOnly!==undefined && typeof requirement.postGraduationOnly!=='boolean') ||
      (requirement.fullTimeWeeklyHoursMin!==undefined && (typeof requirement.fullTimeWeeklyHoursMin!=='number' || !Number.isFinite(requirement.fullTimeWeeklyHoursMin) || requirement.fullTimeWeeklyHoursMin<=0)))
    return {status:UNKNOWN,reason:'unsupported_experience_rule'};
  if (raw && raw.origin==='user_declared' && Array.isArray(raw.value) &&
      raw.value.some(p=>p && typeof p==='object' && p.employerLetterVerified===true)) return {status:UNKNOWN,reason:'false_issuer_verification_claim'};
  if (requirement.requireVerifiedEmployerLetter===true && raw && Array.isArray(raw.value) && raw.value.length>0 &&
      !['document_extracted','issuer_verified'].includes(raw.origin)) return {status:UNKNOWN,reason:'unreviewed_employment_evidence'};
  const f=usableProfileFact(profile,'workExperience');
  if (!f || !Array.isArray(f.value)) return {status:UNKNOWN,reason:'missing_employment_evidence'};
  if (requirement.requireVerifiedEmployerLetter===true && f.verificationStatus!=='verified') return {status:UNKNOWN,reason:'unreviewed_employment_evidence'};
  const clock=explicitClock(options);
  if (!clock) return {status:UNKNOWN,reason:'evaluation_clock_unavailable'};
  const evalDay=clock.toISOString().slice(0,10);
  const qualifying=[];
  for (const period of f.value) {
    if (!period || typeof period!=='object' || Array.isArray(period) || !isoDate(period.startDate) || !isoDate(period.endDate) || period.startDate>period.endDate)
      return {status:UNKNOWN,reason:'invalid_employment_dates'};
    if (period.startDate>evalDay || period.endDate>evalDay) return {status:UNKNOWN,reason:'future_employment_evidence'};
    if (requirement.requireVerifiedEmployerLetter===true && period.employerLetterVerified!==true)
      return {status:UNKNOWN,reason:'unreviewed_employment_evidence'};
    if (requirement.employmentType==='full_time') {
      if (period.fullTime!==true) return {status:UNKNOWN,reason:'ambiguous_employment_hours'};
      if (requirement.fullTimeWeeklyHoursMin!==undefined &&
          (typeof period.weeklyHours!=='number' || !Number.isFinite(period.weeklyHours) || period.weeklyHours<requirement.fullTimeWeeklyHoursMin))
        return {status:UNKNOWN,reason:'ambiguous_employment_hours'};
    }
    if (requirement.postGraduationOnly===true && period.postGraduation!==true) {
      if (period.postGraduation===false) continue;
      return {status:UNKNOWN,reason:'ambiguous_post_graduation_status'};
    }
    qualifying.push(period);
  }
  const months=mergedExperienceMonths(qualifying);
  if (months===null) return {status:UNKNOWN,reason:'invalid_employment_dates'};
  if (months>=requirement.minimumMonths && (f.value.length>0 || requirement.minimumMonths===0))
    return {status:'met',reason:'work_experience_met'};
  // Incomplete histories stay unknown unless completeness is explicitly established.
  const historyComplete=f.historyComplete===true || f.complete===true || f.completeness==='complete';
  if (!historyComplete) return {status:UNKNOWN,reason:'incomplete_work_experience_history'};
  return {status:'not_met',reason:'work_experience_not_met'};
}
const components=['reading','listening','writing','speaking'];
function thresholds(rule, toefl) {
  const [uniform,map,valid]=toefl ? ['eachSectionMin','sectionMins',boundedToeflSection] : ['eachBandMin','bandMins',boundedScore];
  if (own(rule,toefl?'eachBandMin':'eachSectionMin') || own(rule,toefl?'bandMins':'sectionMins')) return null;
  if (own(rule,uniform) && !valid(rule[uniform])) return null;
  if (!own(rule,map) && !own(rule,uniform)) return null;
  if (own(rule,map) && own(rule,uniform)) return null;
  const parts=rule[map];
  if (own(rule,map) && (!parts || typeof parts!=='object' || Array.isArray(parts) || !Object.keys(parts).length ||
      Object.entries(parts).some(([key,value])=>!components.includes(key)||!valid(value)))) return null;
  return key=>Math.max(rule[uniform]??0,parts?.[key]??0);
}
function evaluateRequirement(requirement,profile,options) {
  const id=requirement?.id ?? 'invalid';
  if (!validRequirement(requirement) || requirement.ambiguous!==false || typeof requirement.sourceExcerpt!=='string' || !requirement.sourceExcerpt.trim() || typeof requirement.sourceUrl!=='string' || !sourceUrlValid(requirement.sourceUrl))
    return result(id,UNKNOWN,'unreviewed_or_unsupported_requirement');
  if (requirement.conflicting || requirement.conflictingSources?.length) return result(id,UNKNOWN,'conflicting_or_ambiguous');
  if(requirement.type==='boolean_exclusion'){
    if(!['deferredOffer','continuingSameDegree'].includes(requirement.field)||requirement.excludedValue!==true)return result(id,UNKNOWN,'unsupported_exclusion');
    const f=usableProfileFact(profile,requirement.field);if(!f||typeof f.value!=='boolean')return result(id,UNKNOWN,'missing_exclusion_evidence');
    return result(id,f.value?'not_met':'met',f.value?'explicit_exclusion_applies':'exclusion_not_reported',f.claimIds??[]);
  }
  if (requirement.type==='minimum_degree') {
    if (!own(rank,requirement.minimum)) return result(id,UNKNOWN,'unsupported_degree');
    const f=usableProfileFact(profile,'degree');
    if (!f || typeof f.value!=='string' || !own(rank,f.value)) return result(id,UNKNOWN,'missing_or_unsupported_degree');
    const credential = usableProfileFact(profile,'credentialType')?.value;
    const completion = usableProfileFact(profile,'completion')?.value;
    // Highest award and most recent study are separate fields, not linked records.
    // A partial credential at the claimed award level needs clarification; it
    // does not prove the student lacks an earlier, separate award.
    if ((credential==='bachelor_incomplete' && f.value==='bachelor') ||
        (credential===f.value && ['interrupted','in_progress'].includes(completion))) {
      return result(id,UNKNOWN,'conflicting_or_ambiguous');
    }
    return result(id,rank[f.value]>=rank[requirement.minimum]?'met':'not_met','degree_comparison',f.claimIds??[]);
  }
  if (requirement.type==='minimum_gpa') {
    if (!Number.isFinite(requirement.gpaMin) || ![4,5].includes(requirement.scale) || requirement.gpaMin<=0 || requirement.gpaMin>requirement.scale)
      return result(id,UNKNOWN,'unsupported_gpa_rule');
    const f=usableProfileFact(profile,'gpa');
    if (!f) return result(id,UNKNOWN,'missing_or_unsupported_gpa');
    const v=f.value;
    if (!v || typeof v!=='object' || v.scale!==requirement.scale) return result(id,UNKNOWN,'unsupported_gpa_scale');
    if (typeof v.gpa!=='number' || !Number.isFinite(v.gpa) || v.gpa<0 || v.gpa>requirement.scale) return result(id,UNKNOWN,'missing_or_unsupported_gpa');
    return result(id,v.gpa>=requirement.gpaMin?'met':'not_met','gpa_comparison',f.claimIds??[]);
  }
  if (requirement.type==='work_experience') {
    const outcome=evaluateWorkExperience(requirement,profile,options);
    return result(id,outcome.status,outcome.reason,usableProfileFact(profile,'workExperience')?.claimIds??[]);
  }
  if (requirement.type==='toefl_ibt') {
    const minimum=thresholds(requirement,true);
    if (requirement.test!=='TOEFL iBT' || !boundedToeflOverall(requirement.overallMin) || !minimum)
      return result(id,UNKNOWN,'unsupported_test_rule');
    const f=usableProfileFact(profile,'languageTest');
    if (!f) return result(id,UNKNOWN,'missing_language_test');
    const v=f.value;
    if (!v || v.test!=='TOEFL iBT' || !boundedToeflOverall(v.overall) || !v.sections || typeof v.sections!=='object')
      return result(id,UNKNOWN,'unsupported_or_incomplete_test');
    const names=['reading','listening','speaking','writing'];
    if (!names.every(n=>boundedToeflSection(v.sections[n]))) return result(id,UNKNOWN,'missing_or_invalid_section');
    // TOEFL iBT total on the 0–120 scale is the sum of four 0–30 sections.
    // A mismatched report is inconsistent evidence, not a failed threshold.
    if(names.reduce((sum,n)=>sum+v.sections[n],0)!==v.overall)return result(id,UNKNOWN,'inconsistent_test_scores');
    const validity=validityCheck(requirement,v,options);
    if (validity.status) return result(id,validity.status,validity.reason,f.claimIds??[]);
    const pass=v.overall>=requirement.overallMin && names.every(n=>v.sections[n]>=minimum(n));
    return result(id,pass?'met':'not_met',pass?'test_thresholds_met':'test_thresholds_not_met',f.claimIds??[]);
  }
  const minimum=thresholds(requirement,false);
  if (requirement.test!=='IELTS Academic' || !boundedScore(requirement.overallMin) || !minimum)
    return result(id,UNKNOWN,'unsupported_test_rule');
  const f=usableProfileFact(profile,'languageTest');
  if (!f) return result(id,UNKNOWN,'missing_language_test');
  const v=f.value;
  if (!v || v.test!=='IELTS Academic' || !boundedScore(v.overall) || !v.bands || typeof v.bands!=='object')
    return result(id,UNKNOWN,'unsupported_or_incomplete_test');
  const names=['listening','reading','writing','speaking'];
  if (!names.every(n=>boundedScore(v.bands[n]))) return result(id,UNKNOWN,'missing_or_invalid_band');
  // IELTS Academic reports the mean of the four band scores rounded to
  // the nearest half band; quarter-band ties round upwards.
  const bandAverage=names.reduce((sum,n)=>sum+v.bands[n],0)/names.length;
  const expectedOverall=Math.round(bandAverage*2)/2;
  if(v.overall!==expectedOverall)return result(id,UNKNOWN,'inconsistent_test_scores');
  const validity=validityCheck(requirement,v,options);
  if (validity.status) return result(id,validity.status,validity.reason,f.claimIds??[]);
  const pass=v.overall>=requirement.overallMin && names.every(n=>v.bands[n]>=minimum(n));
  return result(id,pass?'met':'not_met',pass?'test_thresholds_met':'test_thresholds_not_met',f.claimIds??[]);
}
export function assessRequirement(requirement,profile,options) {
  const evaluated=evaluateRequirement(requirement,profile,options);
  const key=requirement?.type==='minimum_degree'?'degree':['ielts_academic','toefl_ibt'].includes(requirement?.type)?'languageTest':requirement?.type==='minimum_gpa'?'gpa':requirement?.type==='work_experience'?'workExperience':requirement?.field;
  const used=key?usableProfileFact(profile,key):null;
  return {...evaluated,usedFacts:used?[{field:key,origin:used.origin,claimIds:Array.isArray(used.claimIds)?used.claimIds:[],verificationStatus:used.verificationStatus??'not_verified',sourceDocumentId:used.sourceDocumentId??null}]:[],source:{url:requirement?.sourceUrl??null,excerpt:requirement?.sourceExcerpt??null,provenance:requirement?.provenance??null}};
}
export function assessScholarship(requirements,profile,options) {
  if (!Array.isArray(requirements) || !profile || typeof profile!=='object') throw new TypeError('Invalid assessment input');
  const results=requirements.map(r=>assessRequirement(r,profile,options));
  const summary=results.length===0?'unknown':results.some(r=>r.status==='not_met')?'not_met':results.some(r=>r.status==='unknown')?'unknown':'met';
  // Meets enumerated requirements only, not an admission or scholarship award guarantee.
  return {summary,results};
}
export function simulate(requirements,profile,overrides) {
  if (!overrides || typeof overrides!=='object' || Array.isArray(overrides)) throw new TypeError('Invalid overrides');
  const allowed=new Set(['degree','languageTest','gpa','deferredOffer','continuingSameDegree']);
  if (Object.keys(overrides).some(k=>!allowed.has(k))) throw new Error('Unsupported override');
  const hypothetical=structuredClone(profile);
  for(const [key,value] of Object.entries(overrides)){
    if (value===null || (['deferredOffer','continuingSameDegree'].includes(key)?typeof value!=='boolean':key==='degree'?typeof value!=='string':typeof value!=='object'||Array.isArray(value))) throw new TypeError('Invalid override value');
    hypothetical[key]={value:structuredClone(value),origin:'user_declared',claimIds:[]};
  }
  return {hypothetical:true,base:assessScholarship(requirements,profile),scenario:assessScholarship(requirements,hypothetical)};
}
