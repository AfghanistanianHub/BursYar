// Pure, offline, deterministic eligibility rules. No I/O or model requests.
// "met" means the supplied fact meets one stated requirement, never issuer verification.
const UNKNOWN = 'unknown';
export const UNCERTAIN_FACT_REASON = 'uncertain_evidence_requires_confirmation';
export const uncertainFact = fact => !!fact && fact.uncertain === true;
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
const CREDENTIAL_DEGREE_LEVELS = new Map([
  ['grade_12_general',0],['grade_12_vocational',0],['class_14_vocational',0],
  ['bachelor',1],['master',2]
]);
const NON_ACADEMIC_CREDENTIALS = new Set(['bachelor_incomplete','medical_doctor','doctor_of_veterinary_medicine','foundation','bridging','transfer_credit']);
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
const DAY_MS=86400000;
const MIN_GREGORIAN_EMPLOYMENT_YEAR=1900;
const isoDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const isoClock=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s.replace('Z','.000Z');
let persianCalendarFormatter=null;
function solarHijriToGregorian(value) {
  const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof value==='string'?value:'');
  if (!match) return null;
  const jy=Number(match[1]), jm=Number(match[2]), jd=Number(match[3]);
  if (jy<1||jm<1||jm>12||jd<1||jd>31) return null;
  try {
    persianCalendarFormatter ??= new Intl.DateTimeFormat('en-u-ca-persian',{timeZone:'UTC',year:'numeric',month:'numeric',day:'numeric'});
  } catch { return null; }
  const parts=ms=>{
    const values=Object.fromEntries(persianCalendarFormatter.formatToParts(new Date(ms)).map(part=>[part.type,part.value]));
    return [Number(values.year),Number(values.month),Number(values.day)];
  };
  let low=Math.floor(Date.UTC(jy+620,0,1)/DAY_MS), high=Math.floor(Date.UTC(jy+623,0,1)/DAY_MS);
  if (!Number.isFinite(low)||!Number.isFinite(high)) return null;
  while (low<=high) {
    const mid=Math.floor((low+high)/2);
    const [year,month,day]=parts(mid*DAY_MS);
    if (year===jy&&month===jm&&day===jd) {
      const gregorian=new Date(mid*DAY_MS).toISOString().slice(0,10);
      return isoDate(gregorian)?gregorian:null;
    }
    const comparison=(year-jy)*10000+(month-jm)*100+(day-jd);
    if (comparison<0) low=mid+1; else high=mid-1;
  }
  return null;
}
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
function shiftMonths(date, months) {
  const d=new Date(date+'T00:00:00Z');
  const day=d.getUTCDate();
  d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);
  const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
  d.setUTCDate(Math.min(day,last));
  return d.toISOString().slice(0,10);
}
const subtractMonths=(date,months)=>shiftMonths(date,-months);
// Every real timezone lies between UTC-12 and UTC+14. When a rule has no
// reviewed anchor timezone, test every calendar date that instant can have.
function possibleLocalDates(clock) {
  const dates=[
    localCalendarDate(new Date(clock.getTime()-12*3600000),'UTC'),
    localCalendarDate(clock,'UTC'),
    localCalendarDate(new Date(clock.getTime()+14*3600000),'UTC')
  ];
  return [...new Set(dates.filter(isoDate))].sort();
}
function validityOutcome(testDate, anchor, months, inclusive) {
  if (testDate>anchor) return {status:UNKNOWN,reason:'future_test_date'};
  const cutoff=subtractMonths(anchor,months);
  const valid=inclusive ? testDate>=cutoff : testDate>cutoff;
  return valid ? {status:null} : {status:'not_met',reason:'test_score_expired'};
}
// Validity uses explicit calendar dates only. An anchor timezone resolves the
// local calendar date; without one, only dates whose result is the same in
// every possible timezone are decided, and a boundary day fails closed.
function validityCheck(rule, value, options) {
  const w=rule.validityWindow;
  if (w===undefined) return {status:null};
  if (!w || typeof w!=='object' || Array.isArray(w) ||
      !Number.isInteger(w.monthsValid) || w.monthsValid<1 || w.monthsValid>120 ||
      !['submission_deadline','evaluation_date'].includes(w.anchorKind) || typeof w.boundaryInclusive!=='boolean' ||
      (w.anchorTimezone!==undefined && w.anchorTimezone!==null && !isValidTimezone(w.anchorTimezone))) return {status:UNKNOWN,reason:'unsupported_validity_window'};
  if (w.anchorKind==='submission_deadline') {
    if (!isoDate(w.anchorDate)) return {status:UNKNOWN,reason:'unsupported_validity_window'};
    if (!isoDate(value.testDate)) return {status:UNKNOWN,reason:'missing_test_date'};
    return validityOutcome(value.testDate,w.anchorDate,w.monthsValid,w.boundaryInclusive);
  }
  if (w.anchorDate!==undefined && !isoDate(w.anchorDate)) return {status:UNKNOWN,reason:'unsupported_validity_window'};
  const clock=explicitClock(options);
  if (!clock) return {status:UNKNOWN,reason:'evaluation_clock_unavailable'};
  if (!isoDate(value.testDate)) return {status:UNKNOWN,reason:'missing_test_date'};
  if (w.anchorTimezone!==undefined && w.anchorTimezone!==null) {
    const anchor=localCalendarDate(clock,w.anchorTimezone);
    if (!isoDate(anchor)) return {status:UNKNOWN,reason:'unsupported_validity_window'};
    return validityOutcome(value.testDate,anchor,w.monthsValid,w.boundaryInclusive);
  }
  const outcomes=possibleLocalDates(clock).map(anchor=>validityOutcome(value.testDate,anchor,w.monthsValid,w.boundaryInclusive));
  if (!outcomes.length) return {status:UNKNOWN,reason:'unsupported_validity_window'};
  const first=outcomes[0];
  if (outcomes.every(outcome=>outcome.status===first.status&&outcome.reason===first.reason)) return first;
  return {status:UNKNOWN,reason:'unresolved_validity_timezone'};
}
// A stored expiry date is used only when its meaning is decidable. A reported
// (unverified) expiry never becomes an automatic rejection, and no implicit
// clock is used.
function testExpiryCheck(profile, options, rule) {
  const raw=profile?.testExpiry;
  if (!raw || typeof raw!=='object' || raw.value===null || raw.value===undefined) return {status:null};
  const f=usableProfileFact(profile,'testExpiry');
  if (!f) return {status:UNKNOWN,reason:'conflicting_or_ambiguous'};
  if (uncertainFact(f)) return {status:UNKNOWN,reason:UNCERTAIN_FACT_REASON};
  if (!isoDate(f.value)) return {status:UNKNOWN,reason:'invalid_test_expiry'};
  const clock=explicitClock(options);
  if (!clock) return {status:UNKNOWN,reason:'evaluation_clock_unavailable'};
  const timezone=rule?.validityWindow?.anchorTimezone;
  let dates;
  if (timezone!==undefined && timezone!==null) {
    if (!isValidTimezone(timezone)) return {status:UNKNOWN,reason:'unsupported_validity_window'};
    const local=localCalendarDate(clock,timezone);
    if (!isoDate(local)) return {status:UNKNOWN,reason:'unsupported_validity_window'};
    dates=[local];
  } else {
    dates=possibleLocalDates(clock);
  }
  const outcomes=dates.map(day=>f.value<day?'expired':'valid');
  if (!outcomes.length) return {status:UNKNOWN,reason:'unsupported_validity_window'};
  if (!outcomes.every(outcome=>outcome===outcomes[0])) return {status:UNKNOWN,reason:'unresolved_validity_timezone'};
  if (outcomes[0]==='valid') return {status:null};
  const verified=['document_extracted','issuer_verified'].includes(f.origin)&&f.verificationStatus==='verified';
  if (!verified) return {status:UNKNOWN,reason:'unverified_test_expiry'};
  return {status:'not_met',reason:'test_score_expired'};
}
function normalizeEmploymentPeriod(period) {
  if (!period || typeof period!=='object' || Array.isArray(period)) return {reason:'invalid_employment_dates'};
  let calendar=period.calendar;
  const startCalendar=period.startCalendar, endCalendar=period.endCalendar;
  const calendars=['gregorian','solar_hijri'];
  if (calendar!==undefined && calendar!==null && !calendars.includes(calendar)) return {reason:'invalid_employment_calendar'};
  if (startCalendar!==undefined || endCalendar!==undefined) {
    if (!calendars.includes(startCalendar)||startCalendar!==endCalendar) return {reason:'invalid_employment_calendar'};
    if (calendar!==undefined&&calendar!==null&&calendar!==startCalendar) return {reason:'invalid_employment_calendar'};
    calendar=startCalendar;
  }
  const startRaw=period.startDate, endRaw=period.endDate;
  if (typeof startRaw!=='string'||typeof endRaw!=='string') return {reason:'invalid_employment_dates'};
  if (calendar==='solar_hijri') {
    const startDate=solarHijriToGregorian(startRaw), endDate=solarHijriToGregorian(endRaw);
    if (!startDate||!endDate||startDate>endDate) return {reason:'invalid_employment_dates'};
    return {startDate,endDate};
  }
  if (!isoDate(startRaw)||!isoDate(endRaw)||startRaw>endRaw) return {reason:'invalid_employment_dates'};
  if (Number(startRaw.slice(0,4))<MIN_GREGORIAN_EMPLOYMENT_YEAR||Number(endRaw.slice(0,4))<MIN_GREGORIAN_EMPLOYMENT_YEAR) {
    return {reason:calendar==='gregorian'?'invalid_employment_calendar':'ambiguous_employment_calendar'};
  }
  return {startDate:startRaw,endDate:endRaw};
}
// Merge overlapping inclusive [startDate, endDate] intervals after calendar
// normalisation, so the same job in two calendars is counted once. Whole
// calendar months preserve the existing definition for aligned intervals.
// Leftover days are never silently dropped: universal 28-31 day month bounds
// can decide clear cases, but an in-between total stays unknown because no
// month-counting policy has been approved.
function mergedExperienceDuration(periods) {
  const intervals=[];
  for (const p of periods) {
    if (!p || typeof p!=='object' || Array.isArray(p) || !isoDate(p.startDate) || !isoDate(p.endDate) || p.startDate>p.endDate) return null;
    intervals.push([Date.parse(p.startDate+'T00:00:00Z'), Date.parse(p.endDate+'T00:00:00Z')+DAY_MS, p.startDate, p.endDate]);
  }
  intervals.sort((a,b)=>a[0]-b[0]);
  const merged=[];
  for (const iv of intervals) {
    if (!merged.length || iv[0]>merged[merged.length-1][1]) merged.push([...iv]);
    else if (iv[1]>merged[merged.length-1][1]) merged[merged.length-1]=[merged[merged.length-1][0],iv[1],merged[merged.length-1][2],iv[3]];
  }
  let wholeMonths=0, leftoverDays=0, totalDays=0;
  for (const [startMs,endExclusiveMs,startDate] of merged) {
    totalDays+=(endExclusiveMs-startMs)/DAY_MS;
    const s=new Date(startMs), e=new Date(endExclusiveMs);
    const months=Math.max(0,(e.getUTCFullYear()-s.getUTCFullYear())*12+(e.getUTCMonth()-s.getUTCMonth())+(e.getUTCDate()>=s.getUTCDate()?0:-1));
    wholeMonths+=months;
    const anchorEndMs=Date.parse(shiftMonths(startDate,months)+'T00:00:00Z');
    leftoverDays+=Math.max(0,Math.round((endExclusiveMs-anchorEndMs)/DAY_MS));
  }
  return {wholeMonths,leftoverDays,totalDays};
}
function credentialDegreeConflict(profile,degree,credential,completion) {
  const hasValue=key=>!!profile&&own(profile,key)&&!!profile[key]&&typeof profile[key]==='object'&&profile[key].value!==null&&profile[key].value!==undefined;
  if ((hasValue('credentialType')&&!usableProfileFact(profile,'credentialType'))||
      (hasValue('completion')&&!usableProfileFact(profile,'completion'))) return true;
  if (credential===undefined||credential===null) return false;
  if (NON_ACADEMIC_CREDENTIALS.has(credential)) return true;
  const credentialLevel=CREDENTIAL_DEGREE_LEVELS.get(credential);
  if (credentialLevel===undefined) return true;
  const degreeLevel=rank[degree];
  if (credentialLevel===degreeLevel) return ['in_progress','interrupted'].includes(completion);
  if (credentialLevel>degreeLevel) return !['in_progress','interrupted'].includes(completion);
  return true;
}
// Date-sensitive employment always needs an explicit authoritative clock.
// Completeness flags are usable only on document- or issuer-verified histories;
// a self-declared flag never turns a short self-report into a rejection.
function evaluateWorkExperience(requirement, profile, options) {
 const raw=profile?.workExperience;
 if (uncertainFact(raw)) return {status:UNKNOWN,reason:UNCERTAIN_FACT_REASON};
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
    const normalized=normalizeEmploymentPeriod(period);
    if (normalized.reason) return {status:UNKNOWN,reason:normalized.reason};
    if (normalized.startDate>evalDay || normalized.endDate>evalDay) return {status:UNKNOWN,reason:'future_employment_evidence'};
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
    qualifying.push(normalized);
  }
  const duration=mergedExperienceDuration(qualifying);
  if (duration===null) return {status:UNKNOWN,reason:'invalid_employment_dates'};
  const minimum=requirement.minimumMonths;
  if (duration.wholeMonths>=minimum && (f.value.length>0 || minimum===0))
    return {status:'met',reason:'work_experience_met'};
  // Incomplete histories stay unknown unless verified evidence establishes completeness.
  const verifiedHistory=['document_extracted','issuer_verified'].includes(f.origin)&&f.verificationStatus==='verified';
  const historyComplete=verifiedHistory && (f.historyComplete===true || f.complete===true || f.completeness==='complete');
  if (!historyComplete) return {status:UNKNOWN,reason:'incomplete_work_experience_history'};
  // Aligned whole-month intervals keep their exact existing comparison.
  if (duration.leftoverDays===0) return {status:'not_met',reason:'work_experience_not_met'};
  // Leftover days are checked only against universal calendar-month bounds,
  // not an unapproved day-to-month conversion policy.
  if (duration.totalDays<minimum*28) return {status:'not_met',reason:'work_experience_not_met'};
  if (duration.totalDays>=minimum*31) return {status:'met',reason:'work_experience_met'};
  return {status:UNKNOWN,reason:'employment_duration_policy_unresolved'};
}
const components=['reading','listening','writing','speaking'];
// Acknowledged audit A-1 / LIM-V4-01: when a reviewed rule sets both a uniform
// minimum and a per-section/band map, the stricter value applies via Math.max.
// Invalid or wrong-family threshold shapes still fail closed above.
function thresholds(rule, toefl) {
  const [uniform,map,valid]=toefl ? ['eachSectionMin','sectionMins',boundedToeflSection] : ['eachBandMin','bandMins',boundedScore];
  if (own(rule,toefl?'eachBandMin':'eachSectionMin') || own(rule,toefl?'bandMins':'sectionMins')) return null;
  if (own(rule,uniform) && !valid(rule[uniform])) return null;
  if (!own(rule,map) && !own(rule,uniform)) return null;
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
    if (uncertainFact(f)) return result(id,UNKNOWN,UNCERTAIN_FACT_REASON,f.claimIds??[]);
    return result(id,f.value?'not_met':'met',f.value?'explicit_exclusion_applies':'exclusion_not_reported',f.claimIds??[]);
  }
  if (requirement.type==='minimum_degree') {
    if (!own(rank,requirement.minimum)) return result(id,UNKNOWN,'unsupported_degree');
    const f=usableProfileFact(profile,'degree');
    if (!f || typeof f.value!=='string' || !own(rank,f.value)) return result(id,UNKNOWN,'missing_or_unsupported_degree');
    if (uncertainFact(f)) return result(id,UNKNOWN,UNCERTAIN_FACT_REASON,f.claimIds??[]);
    const credentialFact = usableProfileFact(profile,'credentialType');
    const completionFact = usableProfileFact(profile,'completion');
    if (uncertainFact(credentialFact) || uncertainFact(completionFact)) return result(id,UNKNOWN,UNCERTAIN_FACT_REASON,f.claimIds??[]);
    const credential = credentialFact?.value;
    const completion = completionFact?.value;
    // Highest award and most recent study are separate fields, not linked records.
    // Cross-check an Afghan credential type when it is present: a first
    // professional degree, vocational/partial credential or conflicting award
    // level cannot establish a definitive academic degree comparison.
    if (credentialDegreeConflict(profile,f.value,credential,completion)) {
      return result(id,UNKNOWN,'conflicting_or_ambiguous');
    }
    return result(id,rank[f.value]>=rank[requirement.minimum]?'met':'not_met','degree_comparison',f.claimIds??[]);
  }
  if (requirement.type==='minimum_gpa') {
    if (!Number.isFinite(requirement.gpaMin) || ![4,5].includes(requirement.scale) || requirement.gpaMin<=0 || requirement.gpaMin>requirement.scale)
      return result(id,UNKNOWN,'unsupported_gpa_rule');
    const f=usableProfileFact(profile,'gpa');
    if (!f) return result(id,UNKNOWN,'missing_or_unsupported_gpa');
    if (uncertainFact(f)) return result(id,UNKNOWN,UNCERTAIN_FACT_REASON,f.claimIds??[]);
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
    if (uncertainFact(f)) return result(id,UNKNOWN,UNCERTAIN_FACT_REASON,f.claimIds??[]);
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
    if (!pass) return result(id,'not_met','test_thresholds_not_met',f.claimIds??[]);
    const expiry=testExpiryCheck(profile,options,requirement);
    if (expiry.status) return result(id,expiry.status,expiry.reason,f.claimIds??[]);
    return result(id,'met','test_thresholds_met',f.claimIds??[]);
  }
  const minimum=thresholds(requirement,false);
  if (requirement.test!=='IELTS Academic' || !boundedScore(requirement.overallMin) || !minimum)
    return result(id,UNKNOWN,'unsupported_test_rule');
  const f=usableProfileFact(profile,'languageTest');
  if (!f) return result(id,UNKNOWN,'missing_language_test');
  if (uncertainFact(f)) return result(id,UNKNOWN,UNCERTAIN_FACT_REASON,f.claimIds??[]);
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
  if (!pass) return result(id,'not_met','test_thresholds_not_met',f.claimIds??[]);
  const expiry=testExpiryCheck(profile,options,requirement);
  if (expiry.status) return result(id,expiry.status,expiry.reason,f.claimIds??[]);
  return result(id,'met','test_thresholds_met',f.claimIds??[]);
}
export function assessRequirement(requirement,profile,options) {
  const evaluated=evaluateRequirement(requirement,profile,options);
  const key=requirement?.type==='minimum_degree'?'degree':['ielts_academic','toefl_ibt'].includes(requirement?.type)?'languageTest':requirement?.type==='minimum_gpa'?'gpa':requirement?.type==='work_experience'?'workExperience':requirement?.field;
  const used=key?usableProfileFact(profile,key):null;
  // Mark the used fact uncertain when the primary fact is uncertain or when a
  // dependent fact (credential, completion, test expiry) caused the unknown.
  const uncertainUsed=uncertainFact(used)||evaluated.reason===UNCERTAIN_FACT_REASON;
  return {...evaluated,usedFacts:used?[{field:key,origin:used.origin,claimIds:Array.isArray(used.claimIds)?used.claimIds:[],verificationStatus:used.verificationStatus??'not_verified',sourceDocumentId:used.sourceDocumentId??null,...(uncertainUsed?{uncertain:true}:{})}]:[],source:{url:requirement?.sourceUrl??null,excerpt:requirement?.sourceExcerpt??null,provenance:requirement?.provenance??null}};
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
