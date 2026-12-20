// NON-AUTHORITATIVE TEST REFERENCE — do not import this module from engine/,
// src/, scripts/, or any production path. Production decisions belong in
// engine/eligibility.js, engine/deterministic.js and owner-approved policy.
// Unapproved Phase C transitions remain disabled in production even where this
// reference demonstrates them. Do not port unapproved transitions as-is.
//
// Pure, offline, zero-dependency V4 reference evaluator delivered to Freebuff
// for reviewed integration into engine/eligibility.js and engine/deterministic.js.
//
// Core invariant: `unknown` strictly means insufficient, unreviewed, ambiguous,
// conflicting, or unsupported evidence or policy. Never weaken `unknown` to force
// a fixture match, and never call Date.now() implicitly inside rule evaluation.
export const V4_REFERENCE_AUTHORITY = 'non-authoritative';

const UNKNOWN = 'unknown';
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const ISO_UTC = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/;
const ISO_DAY = /^\d{4}-\d\d-\d\d$/;
const ISO_COUNTRY = /^[A-Z]{2}$/;
const DEGREE_RANK = Object.freeze({secondary: 0, bachelor: 1, master: 2, doctorate: 3});
const IELTS_BAND_NAMES = Object.freeze(['listening', 'reading', 'writing', 'speaking']);
const TOEFL_SECTION_NAMES = Object.freeze(['reading', 'listening', 'speaking', 'writing']);
const ALLOWED_COHORT_KEYS = new Set(['residencyGroups', 'fundingTypes']);
const UNSUPPORTED_ROUND_OPENING_KEYS = Object.freeze(['openingDate', 'opensOn', 'openingWindow', 'opensAtLocal']);

const BLOCKED_REVIEW = new Set(['pending', 'rejected', 'conflicting', 'disputed']);
const BLOCKED_VERIFICATION = new Set(['unreviewed', 'missing', 'pending', 'rejected', 'conflicting', 'disputed']);
const BLOCKED_READABILITY = new Set(['illegible', 'partial']);
const VALID_ORIGINS = new Set(['user_declared', 'document_extracted', 'issuer_verified']);

export const DEFAULT_POLICY_FLAGS = Object.freeze({
 allowDeclaredUnavailabilityNotMet: false,
 allowUnsubmittedExpiredDeadlineNotMet: false, // RULE-10 is unresolved: default off
 allowUserDeclaredNationalityForTrack: false
});
const CREDENTIAL_DEGREE_LEVELS = new Map([
 ['grade_12_general',0],['grade_12_vocational',0],['class_14_vocational',0],
 ['bachelor',1],['master',2]
]);
const NON_ACADEMIC_CREDENTIALS = new Set(['bachelor_incomplete','medical_doctor','doctor_of_veterinary_medicine','foundation','bridging','transfer_credit']);

// Versioned, trusted UNESCO ISCED-F 2013 taxonomy table (V4-INT-06).
// Ancestry is derived strictly from this table, never from applicant-supplied parentCodes.
export const TRUSTED_ACADEMIC_TAXONOMIES = Object.freeze({
 isced_f_2013: Object.freeze({
  version: '2013',
  nodes: Object.freeze({
   '02': Object.freeze({level: 'broad', label: 'Arts and humanities', parents: Object.freeze([])}),
   '022': Object.freeze({level: 'narrow', label: 'Humanities (except languages)', parents: Object.freeze(['02'])}),
   '0222': Object.freeze({level: 'detailed', label: 'History and archaeology', parents: Object.freeze(['022', '02'])}),
   '04': Object.freeze({level: 'broad', label: 'Business, administration and law', parents: Object.freeze([])}),
   '041': Object.freeze({level: 'narrow', label: 'Business and administration', parents: Object.freeze(['04'])}),
   '0413': Object.freeze({level: 'detailed', label: 'Management and administration', parents: Object.freeze(['041', '04'])}),
   '042': Object.freeze({level: 'narrow', label: 'Law', parents: Object.freeze(['04'])}),
   '0421': Object.freeze({level: 'detailed', label: 'Law', parents: Object.freeze(['042', '04'])}),
   '05': Object.freeze({level: 'broad', label: 'Natural sciences, mathematics and statistics', parents: Object.freeze([])}),
   '051': Object.freeze({level: 'narrow', label: 'Biological and related sciences', parents: Object.freeze(['05'])}),
   '0511': Object.freeze({level: 'detailed', label: 'Biology', parents: Object.freeze(['051', '05'])}),
   '053': Object.freeze({level: 'narrow', label: 'Physical sciences', parents: Object.freeze(['05'])}),
   '0531': Object.freeze({level: 'detailed', label: 'Chemistry', parents: Object.freeze(['053', '05'])}),
   '0533': Object.freeze({level: 'detailed', label: 'Physics', parents: Object.freeze(['053', '05'])}),
   '054': Object.freeze({level: 'narrow', label: 'Mathematics and statistics', parents: Object.freeze(['05'])}),
   '0541': Object.freeze({level: 'detailed', label: 'Mathematics', parents: Object.freeze(['054', '05'])}),
   '0542': Object.freeze({level: 'detailed', label: 'Statistics', parents: Object.freeze(['054', '05'])}),
   '06': Object.freeze({level: 'broad', label: 'Information and Communication Technologies (ICTs)', parents: Object.freeze([])}),
   '061': Object.freeze({level: 'narrow', label: 'Information and Communication Technologies (ICTs)', parents: Object.freeze(['06'])}),
   '0613': Object.freeze({level: 'detailed', label: 'Software and applications development and analysis', parents: Object.freeze(['061', '06'])}),
   '07': Object.freeze({level: 'broad', label: 'Engineering, manufacturing and construction', parents: Object.freeze([])}),
   '071': Object.freeze({level: 'narrow', label: 'Engineering and engineering trades', parents: Object.freeze(['07'])}),
   '0711': Object.freeze({level: 'detailed', label: 'Chemical engineering and processes', parents: Object.freeze(['071', '07'])}),
   '0712': Object.freeze({level: 'detailed', label: 'Environmental protection technology', parents: Object.freeze(['071', '07'])}),
   '0713': Object.freeze({level: 'detailed', label: 'Electricity and energy', parents: Object.freeze(['071', '07'])}),
   '0714': Object.freeze({level: 'detailed', label: 'Electronics and automation', parents: Object.freeze(['071', '07'])}),
   '0715': Object.freeze({level: 'detailed', label: 'Mechanics and metal trades', parents: Object.freeze(['071', '07'])}),
   '0716': Object.freeze({level: 'detailed', label: 'Motor vehicles, ships and aircraft', parents: Object.freeze(['071', '07'])}),
   '073': Object.freeze({level: 'narrow', label: 'Architecture and construction', parents: Object.freeze(['07'])}),
   '0731': Object.freeze({level: 'detailed', label: 'Architecture and town planning', parents: Object.freeze(['073', '07'])}),
   '0732': Object.freeze({level: 'detailed', label: 'Building and civil engineering', parents: Object.freeze(['073', '07'])}),
   '08': Object.freeze({level: 'broad', label: 'Agriculture, forestry, fisheries and veterinary', parents: Object.freeze([])}),
   '081': Object.freeze({level: 'narrow', label: 'Agriculture', parents: Object.freeze(['08'])}),
   '0811': Object.freeze({level: 'detailed', label: 'Crop and livestock production', parents: Object.freeze(['081', '08'])}),
   '09': Object.freeze({level: 'broad', label: 'Health and welfare', parents: Object.freeze([])}),
   '091': Object.freeze({level: 'narrow', label: 'Health', parents: Object.freeze(['09'])}),
   '0912': Object.freeze({level: 'detailed', label: 'Medicine', parents: Object.freeze(['091', '09'])})
  })
 })
});

function isUtcTimestamp(value) {
 return typeof value === 'string' && ISO_UTC.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString() === value.replace('Z', '.000Z');
}

function isCalendarDay(value) {
 if (typeof value !== 'string' || !ISO_DAY.test(value)) return false;
 const [y, m, d] = value.split('-').map(Number);
 const dt = new Date(Date.UTC(y, m - 1, d));
 return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function isValidTimezone(tz) {
 if (typeof tz !== 'string' || !tz.trim()) return false;
 try {
  new Intl.DateTimeFormat('en-US', {timeZone: tz});
  return true;
 } catch {
  return false;
 }
}

function subtractCalendarMonths(isoDay, months) {
 const [y, m, d] = isoDay.split('-').map(Number);
 const totalMonths = y * 12 + (m - 1) - months;
 const targetYear = Math.floor(totalMonths / 12);
 const targetMonth = ((totalMonths % 12) + 12) % 12;
 const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
 const clampedDay = Math.min(d, lastDay);
 return new Date(Date.UTC(targetYear, targetMonth, clampedDay)).toISOString().slice(0, 10);
}
function localCalendarDay(timestamp, timeZone) {
 if (!isUtcTimestamp(timestamp) || !isValidTimezone(timeZone)) return null;
 const parts = new Intl.DateTimeFormat('en-US', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(new Date(timestamp));
 const part = type => parts.find(p => p.type === type)?.value;
 const value = `${part('year')}-${part('month')}-${part('day')}`;
 return isCalendarDay(value) ? value : null;
}
function possibleLocalDays(timestamp) {
 const t = Date.parse(timestamp);
 const days = [
  new Date(t - 12 * 3600000).toISOString().slice(0, 10),
  timestamp.slice(0, 10),
  new Date(t + 14 * 3600000).toISOString().slice(0, 10)
 ];
 return [...new Set(days)].filter(isCalendarDay).sort();
}
let persianCalendarFormatter = null;
function solarHijriToGregorian(value) {
 const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof value === 'string' ? value : '');
 if (!match) return null;
 const jy = Number(match[1]), jm = Number(match[2]), jd = Number(match[3]);
 if (jy < 1 || jm < 1 || jm > 12 || jd < 1 || jd > 31) return null;
 try {
  persianCalendarFormatter ??= new Intl.DateTimeFormat('en-u-ca-persian', {timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric'});
 } catch { return null; }
 const parts = ms => {
  const values = Object.fromEntries(persianCalendarFormatter.formatToParts(new Date(ms)).map(part => [part.type, part.value]));
  return [Number(values.year), Number(values.month), Number(values.day)];
 };
 const dayMs = 86400000;
 let low = Math.floor(Date.UTC(jy + 620, 0, 1) / dayMs), high = Math.floor(Date.UTC(jy + 623, 0, 1) / dayMs);
 if (!Number.isFinite(low) || !Number.isFinite(high)) return null;
 while (low <= high) {
  const mid = Math.floor((low + high) / 2);
  const [year, month, day] = parts(mid * dayMs);
  if (year === jy && month === jm && day === jd) {
   const gregorian = new Date(mid * dayMs).toISOString().slice(0, 10);
   return isCalendarDay(gregorian) ? gregorian : null;
  }
  if ((year - jy) * 10000 + (month - jm) * 100 + (day - jd) < 0) low = mid + 1; else high = mid - 1;
 }
 return null;
}
function normalizeEmploymentPeriod(period) {
 if (!isPlainObject(period)) return {reason: 'invalid_employment_dates'};
 let calendar = period.calendar;
 const startCalendar = period.startCalendar, endCalendar = period.endCalendar;
 const calendars = ['gregorian', 'solar_hijri'];
 if (calendar !== undefined && calendar !== null && !calendars.includes(calendar)) return {reason: 'invalid_employment_calendar'};
 if (startCalendar !== undefined || endCalendar !== undefined) {
  if (!calendars.includes(startCalendar) || startCalendar !== endCalendar) return {reason: 'invalid_employment_calendar'};
  if (calendar !== undefined && calendar !== null && calendar !== startCalendar) return {reason: 'invalid_employment_calendar'};
  calendar = startCalendar;
 }
 const startRaw = period.startDate, endRaw = period.endDate;
 if (typeof startRaw !== 'string' || typeof endRaw !== 'string') return {reason: 'invalid_employment_dates'};
 if (calendar === 'solar_hijri') {
  const startDate = solarHijriToGregorian(startRaw), endDate = solarHijriToGregorian(endRaw);
  if (!startDate || !endDate || startDate > endDate) return {reason: 'invalid_employment_dates'};
  return {startDate, endDate};
 }
 if (!isCalendarDay(startRaw) || !isCalendarDay(endRaw) || startRaw > endRaw) return {reason: 'invalid_employment_dates'};
 if (Number(startRaw.slice(0, 4)) < 1900 || Number(endRaw.slice(0, 4)) < 1900) {
  return {reason: calendar === 'gregorian' ? 'invalid_employment_calendar' : 'ambiguous_employment_calendar'};
 }
 return {startDate: startRaw, endDate: endRaw};
}

export function isConflictingFact(fact) {
 if (!fact || typeof fact !== 'object') return false;
 return fact.reviewStatus === 'conflicting' || fact.reviewStatus === 'disputed' ||
  fact.verificationStatus === 'conflicting' || fact.verificationStatus === 'disputed' ||
  fact.contradicted === true || fact.conflicting === true ||
  (Array.isArray(fact.conflicts) && fact.conflicts.length > 0);
}

export function isHypotheticalFact(fact) {
 if (!fact || typeof fact !== 'object') return false;
 return fact.hypothetical === true || fact.isHypothetical === true ||
  fact.simulated === true || fact.whatIf === true ||
  fact.origin === 'hypothetical' || fact.origin === 'simulated' ||
  (typeof fact.scenario === 'string' && fact.scenario !== 'actual');
}

export function hasFalseIssuerVerificationClaim(fact) {
 if (!fact || typeof fact !== 'object') return false;
 const claimsIssuer = fact.issuerAuthenticated === true ||
  fact.issuerVerified === true ||
  fact.verifiedByIssuer === true ||
  (isPlainObject(fact.value) && (fact.value.issuerAuthenticated === true || fact.value.issuerVerified === true));
 if (claimsIssuer && (fact.origin !== 'issuer_verified' || fact.verificationStatus !== 'verified')) return true;
 if (fact.origin === 'issuer_verified' && (fact.verificationStatus === 'not_verified' || fact.verificationStatus === undefined)) return true;
 if (fact.origin === 'user_declared' && (fact.verificationClaim === 'issuer_verified' || fact.issuerVerificationClaim === true)) {
  return true;
 }
 return false;
}

// Hardened V4 provenance gate (fixes DEF-V4-01 and blocks hypothetical & false issuer claims).
export function usableProfileFactV4(profile, key, options = {}) {
 if (profile?.hypothetical === true || profile?.__hypothetical === true) return null;
 const f = profile?.[key];
 if (!f || typeof f !== 'object' || !own(f, 'value') || f.value === null || f.value === undefined) return null;
 if (isHypotheticalFact(f)) return null;
 if (isConflictingFact(f)) return null;
 if (hasFalseIssuerVerificationClaim(f)) return null;
 if (!VALID_ORIGINS.has(f.origin)) return null;
 if (BLOCKED_REVIEW.has(f.reviewStatus)) return null;
 if (BLOCKED_VERIFICATION.has(f.verificationStatus)) return null;
 if (BLOCKED_READABILITY.has(f.readability)) return null;
 if (Array.isArray(options.allowedOrigins) && !options.allowedOrigins.includes(f.origin)) return null;
 if (options.requireVerified === true && f.verificationStatus !== 'verified') return null;
 return f;
}

function makeResult(rule, status, reason, extra = {}) {
 return {
  requirementId: rule.id ?? 'rule',
  type: rule.type ?? 'unknown',
  status,
  reason,
  issuerAuthenticated: false,
  ...extra
 };
}

function factPrecheckFailure(rule, profile, key, extra = {}) {
 if (profile?.hypothetical === true || profile?.__hypothetical === true) {
  return makeResult(rule, UNKNOWN, 'hypothetical_fact_disallowed', extra);
 }
 const raw = profile?.[key];
 if (!raw || typeof raw !== 'object') return null;
 if (isHypotheticalFact(raw)) return makeResult(rule, UNKNOWN, 'hypothetical_fact_disallowed', extra);
 if (isConflictingFact(raw)) {
  const conflicts = Array.isArray(raw.conflicts) ? raw.conflicts : [];
  return makeResult(rule, UNKNOWN, 'conflicting_applicant_evidence', {
   ...extra,
   ...(conflicts.length >= 2 ? {conflictingEvidenceCount: conflicts.length} : {})
  });
 }
 if (hasFalseIssuerVerificationClaim(raw)) return makeResult(rule, UNKNOWN, 'false_issuer_verification_claim', extra);
 return null;
}

function isValidNestedRuleObject(candidate) {
 return isPlainObject(candidate) && typeof candidate.type === 'string' && candidate.type.trim().length > 0;
}

function validityOutcomeForAnchor(testDate, anchorDate, months, inclusive) {
 if (testDate > anchorDate) return {status: UNKNOWN, reason: 'inconsistent_test_date'};
 const cutoff = subtractCalendarMonths(anchorDate, months);
 return inclusive ? (testDate >= cutoff ? {ok: true, checked: true} : {status: 'not_met', reason: 'test_score_expired'})
  : (testDate > cutoff ? {ok: true, checked: true} : {status: 'not_met', reason: 'test_score_expired'});
}
function checkValidityWindow(testDate, validityWindow, evaluationNow) {
 if (validityWindow === undefined || validityWindow === null) return {ok: true, checked: false};
 if (!isPlainObject(validityWindow)) return {status: UNKNOWN, reason: 'invalid_validity_window'};
 const months = validityWindow.monthsValid;
 if (!Number.isInteger(months) || months <= 0) return {status: UNKNOWN, reason: 'invalid_validity_window'};
 if (!['submission_deadline', 'evaluation_date'].includes(validityWindow.anchorKind)) {
  return {status: UNKNOWN, reason: 'invalid_validity_window'};
 }
 if (validityWindow.anchorTimezone !== undefined && validityWindow.anchorTimezone !== null &&
     !isValidTimezone(validityWindow.anchorTimezone)) {
  return {status: UNKNOWN, reason: 'invalid_validity_window'};
 }
 if (validityWindow.boundaryInclusive !== undefined && typeof validityWindow.boundaryInclusive !== 'boolean') {
  return {status: UNKNOWN, reason: 'invalid_validity_window'};
 }
 let anchors;
 if (validityWindow.anchorKind === 'evaluation_date') {
  if (!isUtcTimestamp(evaluationNow)) return {status: UNKNOWN, reason: 'missing_validity_anchor'};
  if (validityWindow.anchorTimezone !== undefined && validityWindow.anchorTimezone !== null) {
   const local = localCalendarDay(evaluationNow, validityWindow.anchorTimezone);
   if (!local) return {status: UNKNOWN, reason: 'invalid_validity_window'};
   anchors = [local];
  } else {
   anchors = possibleLocalDays(evaluationNow);
  }
 } else {
  if (validityWindow.anchorDate === null || validityWindow.anchorDate === undefined) {
   return {status: UNKNOWN, reason: 'missing_validity_anchor'};
  }
  if (!isCalendarDay(validityWindow.anchorDate)) {
   return {status: UNKNOWN, reason: 'invalid_validity_window'};
  }
  anchors = [validityWindow.anchorDate];
 }
 if (testDate === null || testDate === undefined) return {status: UNKNOWN, reason: 'missing_test_date'};
 if (!isCalendarDay(testDate)) return {status: UNKNOWN, reason: 'invalid_test_date'};
 if (isUtcTimestamp(evaluationNow) && testDate > evaluationNow.slice(0, 10)) {
  return {status: UNKNOWN, reason: 'inconsistent_test_date'};
 }
 const inclusive = validityWindow.boundaryInclusive !== false;
 const outcomes = anchors.map(anchor => validityOutcomeForAnchor(testDate, anchor, months, inclusive));
 if (!outcomes.length) return {status: UNKNOWN, reason: 'missing_validity_anchor'};
 const first = outcomes[0];
 if (outcomes.every(outcome => outcome.ok === first.ok && outcome.status === first.status && outcome.reason === first.reason)) return first;
 return {status: UNKNOWN, reason: 'unresolved_validity_timezone'};
}
function checkStoredTestExpiry(profile, rule, evaluationNow) {
 const raw = profile?.testExpiry;
 if (!raw || typeof raw !== 'object' || raw.value === null || raw.value === undefined) return {ok: true, checked: false};
 if (isHypotheticalFact(raw) || isConflictingFact(raw) || hasFalseIssuerVerificationClaim(raw) ||
     !VALID_ORIGINS.has(raw.origin) || BLOCKED_REVIEW.has(raw.reviewStatus) ||
     BLOCKED_VERIFICATION.has(raw.verificationStatus) || BLOCKED_READABILITY.has(raw.readability)) {
  return {status: UNKNOWN, reason: 'conflicting_or_ambiguous'};
 }
 if (!isCalendarDay(raw.value)) return {status: UNKNOWN, reason: 'invalid_test_expiry'};
 if (!isUtcTimestamp(evaluationNow)) return {status: UNKNOWN, reason: 'missing_evaluation_clock'};
 const timezone = rule?.validityWindow?.anchorTimezone;
 let days;
 if (timezone !== undefined && timezone !== null) {
  if (!isValidTimezone(timezone)) return {status: UNKNOWN, reason: 'invalid_validity_window'};
  const local = localCalendarDay(evaluationNow, timezone);
  if (!local) return {status: UNKNOWN, reason: 'invalid_validity_window'};
  days = [local];
 } else {
  days = possibleLocalDays(evaluationNow);
 }
 const outcomes = days.map(day => raw.value < day ? 'expired' : 'valid');
 if (!outcomes.length) return {status: UNKNOWN, reason: 'missing_validity_anchor'};
 if (!outcomes.every(outcome => outcome === outcomes[0])) return {status: UNKNOWN, reason: 'unresolved_validity_timezone'};
 if (outcomes[0] === 'valid') return {ok: true, checked: true};
 const verified = ['document_extracted', 'issuer_verified'].includes(raw.origin) && raw.verificationStatus === 'verified';
 if (!verified) return {status: UNKNOWN, reason: 'unverified_test_expiry'};
 return {status: 'not_met', reason: 'test_score_expired'};
}

function boundedIelts(v) {
 return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 9 && Number.isInteger(v * 2);
}

function boundedToeflOverall(v) {
 return Number.isInteger(v) && v >= 0 && v <= 120;
}

function boundedToeflSection(v) {
 return Number.isInteger(v) && v >= 0 && v <= 30;
}

function boundedGreScore(v) {
 return Number.isInteger(v) && v >= 130 && v <= 170;
}

function boundedGreAw(v) {
 return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 6 && Number.isInteger(v * 2);
}

function validateThresholdMap(map, allowedKeys, boundFn) {
 if (map === undefined || map === null) return {ok: true, values: {}};
 if (!isPlainObject(map)) return {ok: false};
 const allowed = new Set(allowedKeys);
 const values = {};
 for (const key of Object.keys(map)) {
  if (!allowed.has(key)) return {ok: false};
  if (!boundFn(map[key])) return {ok: false};
  values[key] = map[key];
 }
 return {ok: true, values};
}

function isSupportedScale(scale, allowed) {
 return scale === undefined || scale === null || allowed.includes(scale);
}

function evaluateIelts(rule, profile, ctx) {
 const precheck = factPrecheckFailure(rule, profile, 'languageTest');
 if (precheck) return precheck;
 if (!isSupportedScale(rule.scale, ['0-9', 9]) || !isSupportedScale(rule.scoreScale, ['0-9', 9])) {
  return makeResult(rule, UNKNOWN, 'unsupported_score_scale');
 }
 if (rule.test !== 'IELTS Academic' || !boundedIelts(rule.overallMin) || !boundedIelts(rule.eachBandMin)) {
  return makeResult(rule, UNKNOWN, 'unsupported_test_rule');
 }
 const bandMinsCheck = validateThresholdMap(rule.bandMins, IELTS_BAND_NAMES, boundedIelts);
 if (!bandMinsCheck.ok) return makeResult(rule, UNKNOWN, 'invalid_test_threshold_rule');

 const f = usableProfileFactV4(profile, 'languageTest');
 if (!f) return makeResult(rule, UNKNOWN, 'missing_language_test');
 const v = f.value;
 if (!isPlainObject(v) || v.test !== 'IELTS Academic' || !boundedIelts(v.overall) || !isPlainObject(v.bands)) {
  return makeResult(rule, UNKNOWN, 'unsupported_or_incomplete_test');
 }
 if (!isSupportedScale(v.scale, ['0-9', 9]) || !isSupportedScale(v.scoreScale, ['0-9', 9])) {
  return makeResult(rule, UNKNOWN, 'unsupported_score_scale');
 }
 if (!IELTS_BAND_NAMES.every(n => boundedIelts(v.bands[n]))) return makeResult(rule, UNKNOWN, 'missing_or_invalid_band');
 const avg = IELTS_BAND_NAMES.reduce((sum, n) => sum + v.bands[n], 0) / 4;
 if (v.overall !== Math.round(avg * 2) / 2) return makeResult(rule, UNKNOWN, 'inconsistent_test_scores');

 const validity = checkValidityWindow(v.testDate, rule.validityWindow, ctx.evaluationNow);
 if (!validity.ok) return makeResult(rule, validity.status, validity.reason);

 const bandMins = bandMinsCheck.values;
 const pass = v.overall >= rule.overallMin && IELTS_BAND_NAMES.every(n => {
  const min = own(bandMins, n) ? Math.max(rule.eachBandMin, bandMins[n]) : rule.eachBandMin;
  return v.bands[n] >= min;
 });
 if (!pass) return makeResult(rule, 'not_met', 'test_thresholds_not_met');
 const expiry = checkStoredTestExpiry(profile, rule, ctx.evaluationNow);
 if (expiry.status) return makeResult(rule, expiry.status, expiry.reason);
 return makeResult(
  rule,
  'met',
  validity.checked ? 'test_thresholds_and_validity_met' : 'test_thresholds_met'
 );
}

function evaluateToefl(rule, profile, ctx) {
 const precheck = factPrecheckFailure(rule, profile, 'languageTest');
 if (precheck) return precheck;
 if (!isSupportedScale(rule.scale, ['0-120', 120]) || !isSupportedScale(rule.scoreScale, ['0-120', 120])) {
  return makeResult(rule, UNKNOWN, 'unsupported_score_scale');
 }
 const eachMin = rule.eachSectionMin === undefined || rule.eachSectionMin === null ? 0 : rule.eachSectionMin;
 if (rule.test !== 'TOEFL iBT' || !boundedToeflOverall(rule.overallMin)) {
  return makeResult(rule, UNKNOWN, 'unsupported_test_rule');
 }
 if (!boundedToeflSection(eachMin)) {
  return makeResult(rule, UNKNOWN, 'invalid_test_threshold_rule');
 }
 const sectionMinsCheck = validateThresholdMap(rule.sectionMins, TOEFL_SECTION_NAMES, boundedToeflSection);
 if (!sectionMinsCheck.ok) return makeResult(rule, UNKNOWN, 'invalid_test_threshold_rule');

 const f = usableProfileFactV4(profile, 'languageTest');
 if (!f) return makeResult(rule, UNKNOWN, 'missing_language_test');
 const v = f.value;
 if (!isPlainObject(v) || v.test !== 'TOEFL iBT' || !boundedToeflOverall(v.overall) || !isPlainObject(v.sections)) {
  return makeResult(rule, UNKNOWN, 'unsupported_or_incomplete_test');
 }
 if (!isSupportedScale(v.scale, ['0-120', 120]) || !isSupportedScale(v.scoreScale, ['0-120', 120])) {
  return makeResult(rule, UNKNOWN, 'unsupported_score_scale');
 }
 if (!TOEFL_SECTION_NAMES.every(n => boundedToeflSection(v.sections[n]))) return makeResult(rule, UNKNOWN, 'missing_or_invalid_section');
 if (TOEFL_SECTION_NAMES.reduce((sum, n) => sum + v.sections[n], 0) !== v.overall) return makeResult(rule, UNKNOWN, 'inconsistent_test_scores');

 const validity = checkValidityWindow(v.testDate, rule.validityWindow, ctx.evaluationNow);
 if (!validity.ok) return makeResult(rule, validity.status, validity.reason);

 const sectionMins = sectionMinsCheck.values;
 const pass = v.overall >= rule.overallMin && TOEFL_SECTION_NAMES.every(n => {
  const min = own(sectionMins, n) ? Math.max(eachMin, sectionMins[n]) : eachMin;
  return v.sections[n] >= min;
 });
 if (!pass) return makeResult(rule, 'not_met', 'test_thresholds_not_met');
 const expiry = checkStoredTestExpiry(profile, rule, ctx.evaluationNow);
 if (expiry.status) return makeResult(rule, expiry.status, expiry.reason);
 return makeResult(
  rule,
  'met',
  validity.checked ? 'test_thresholds_and_validity_met' : 'test_thresholds_met'
 );
}

function credentialDegreeConflict(credential, completion, degree) {
 if (credential === undefined || credential === null) return false;
 if (NON_ACADEMIC_CREDENTIALS.has(credential)) return true;
 const credentialLevel = CREDENTIAL_DEGREE_LEVELS.get(credential);
 if (credentialLevel === undefined) return true;
 const degreeLevel = DEGREE_RANK[degree];
 if (credentialLevel === degreeLevel) return ['in_progress', 'interrupted'].includes(completion);
 if (credentialLevel > degreeLevel) return !['in_progress', 'interrupted'].includes(completion);
 return true;
}

function evaluateMinimumDegree(rule, profile) {
 for (const key of ['degree', 'credentialType', 'completion']) {
  const precheck = factPrecheckFailure(rule, profile, key);
  if (precheck) return precheck;
 }
 if (!own(DEGREE_RANK, rule.minimum)) return makeResult(rule, UNKNOWN, 'unsupported_degree');
 const f = usableProfileFactV4(profile, 'degree');
 if (!f || typeof f.value !== 'string' || !own(DEGREE_RANK, f.value)) {
  return makeResult(rule, UNKNOWN, 'missing_or_unsupported_degree');
 }
 const credential = usableProfileFactV4(profile, 'credentialType')?.value;
 const completion = usableProfileFactV4(profile, 'completion')?.value;
 // Cross-check a present credential type before any definitive comparison.
 const hasRawCredential = profile?.credentialType && typeof profile.credentialType === 'object' && profile.credentialType.value !== null && profile.credentialType.value !== undefined;
 if ((hasRawCredential && !usableProfileFactV4(profile, 'credentialType')) || credentialDegreeConflict(credential, completion, f.value)) {
  return makeResult(rule, UNKNOWN, 'conflicting_or_ambiguous');
 }
 return makeResult(rule, DEGREE_RANK[f.value] >= DEGREE_RANK[rule.minimum] ? 'met' : 'not_met', 'degree_comparison');
}

function evaluateMinimumGpa(rule, profile) {
 const precheck = factPrecheckFailure(rule, profile, 'gpa');
 if (precheck) return precheck;
 if (typeof rule.gpaMin !== 'number' || !Number.isFinite(rule.gpaMin) || ![4, 5].includes(rule.scale) || rule.gpaMin <= 0 || rule.gpaMin > rule.scale) {
  return makeResult(rule, UNKNOWN, 'unsupported_gpa_rule');
 }
 const f = usableProfileFactV4(profile, 'gpa');
 if (!f) return makeResult(rule, UNKNOWN, 'missing_or_unsupported_gpa');
 const v = f.value;
 if (!isPlainObject(v) || v.scale !== rule.scale) return makeResult(rule, UNKNOWN, 'unsupported_gpa_scale');
 if (typeof v.gpa !== 'number' || !Number.isFinite(v.gpa) || v.gpa < 0 || v.gpa > rule.scale) {
  return makeResult(rule, UNKNOWN, 'missing_or_unsupported_gpa');
 }
 return makeResult(rule, v.gpa >= rule.gpaMin ? 'met' : 'not_met', 'gpa_comparison');
}

function evaluateFieldOfStudy(rule, profile) {
 const precheck = factPrecheckFailure(rule, profile, 'fieldOfStudy');
 if (precheck) return precheck;
 if (typeof rule.taxonomy !== 'string' || !Array.isArray(rule.acceptedCodes) || !rule.acceptedCodes.length) {
  return makeResult(rule, UNKNOWN, 'unsupported_field_rule');
 }
 if (!own(TRUSTED_ACADEMIC_TAXONOMIES, rule.taxonomy)) {
  return makeResult(rule, UNKNOWN, 'unsupported_field_taxonomy');
 }
 const taxonomy = TRUSTED_ACADEMIC_TAXONOMIES[rule.taxonomy];
 if (rule.acceptedCodes.some(c => typeof c !== 'string' || !own(taxonomy.nodes, c))) {
  return makeResult(rule, UNKNOWN, 'unknown_taxonomy_code');
 }
 if (rule.exactMatchOnlyCodes !== undefined) {
  if (!Array.isArray(rule.exactMatchOnlyCodes) || rule.exactMatchOnlyCodes.some(c => typeof c !== 'string' || !own(taxonomy.nodes, c))) {
   return makeResult(rule, UNKNOWN, 'unsupported_field_rule');
  }
 }

 const f = usableProfileFactV4(profile, 'fieldOfStudy');
 if (!f) return makeResult(rule, UNKNOWN, 'missing_field_of_study');
 const v = f.value;
 if (!isPlainObject(v) || v.taxonomy !== rule.taxonomy || typeof v.code !== 'string' || !v.code.trim() ||
     !['human_reviewed_alias', 'issuer_coded'].includes(v.mappingReviewStatus)) {
  return makeResult(rule, UNKNOWN, 'unmapped_field_of_study');
 }
 // V4-INT-06: Validate applicant code against the trusted versioned taxonomy and derive ancestry from it.
 if (!own(taxonomy.nodes, v.code)) {
  return makeResult(rule, UNKNOWN, 'unknown_taxonomy_code');
 }
 const trustedParents = taxonomy.nodes[v.code].parents;
 if (v.parentCodes !== undefined) {
  if (!Array.isArray(v.parentCodes) || v.parentCodes.some(p => typeof p !== 'string' || !trustedParents.includes(p))) {
   return makeResult(rule, UNKNOWN, 'conflicting_taxonomy_ancestry');
  }
 }

 if (rule.acceptedCodes.includes(v.code)) {
  return makeResult(rule, 'met', 'field_exact_match', {conditionality: 'unconditional'});
 }
 const exactOnly = new Set(Array.isArray(rule.exactMatchOnlyCodes) ? rule.exactMatchOnlyCodes : []);
 if (rule.allowSubsumption === true && trustedParents.some(p => rule.acceptedCodes.includes(p) && !exactOnly.has(p))) {
  return makeResult(rule, 'met', 'field_taxonomy_subsumed', {conditionality: 'unconditional'});
 }
 if (rule.closedList === true) {
  return makeResult(rule, 'not_met', 'field_outside_accepted_taxonomy');
 }
 return makeResult(rule, UNKNOWN, 'field_equivalency_requires_review');
}

function validateGreRule(rule) {
 if (!isSupportedScale(rule.scale, ['130-170', 'revised_general']) ||
     !isSupportedScale(rule.scoreScale, ['130-170', 'revised_general'])) {
  return {ok: false, reason: 'unsupported_score_scale'};
 }
 const hasQuant = rule.quantitativeMin !== null && rule.quantitativeMin !== undefined;
 const hasVerbal = rule.verbalMin !== null && rule.verbalMin !== undefined;
 const hasAw = rule.analyticalWritingMin !== null && rule.analyticalWritingMin !== undefined;
 if (!hasQuant && !hasVerbal && !hasAw) return {ok: false, reason: 'invalid_gre_rule'};
 if (hasQuant && !boundedGreScore(rule.quantitativeMin)) return {ok: false, reason: 'invalid_gre_rule'};
 if (hasVerbal && !boundedGreScore(rule.verbalMin)) return {ok: false, reason: 'invalid_gre_rule'};
 if (hasAw && !boundedGreAw(rule.analyticalWritingMin)) return {ok: false, reason: 'invalid_gre_rule'};
 if (rule.submissionCutoff !== undefined && rule.submissionCutoff !== null && !isUtcTimestamp(rule.submissionCutoff)) {
  return {ok: false, reason: 'invalid_gre_rule'};
 }
 if (rule.validityWindow !== undefined && rule.validityWindow !== null) {
  if (!isPlainObject(rule.validityWindow) || !Number.isInteger(rule.validityWindow.monthsValid) || rule.validityWindow.monthsValid <= 0) {
   return {ok: false, reason: 'invalid_validity_window'};
  }
 }
 return {ok: true, hasQuant, hasVerbal, hasAw};
}

function evaluateGreScore(rule, profile, ctx) {
 const precheck = factPrecheckFailure(rule, profile, 'greTest');
 if (precheck) return precheck;
 // V4-INT-04: Validate GRE rule thresholds, types, required fields, and ranges before comparison.
 const ruleCheck = validateGreRule(rule);
 if (!ruleCheck.ok) return makeResult(rule, UNKNOWN, ruleCheck.reason);

 const f = usableProfileFactV4(profile, 'greTest');
 if (!f) return makeResult(rule, UNKNOWN, 'missing_gre_score');
 const v = f.value;
 if (!isPlainObject(v)) return makeResult(rule, UNKNOWN, 'missing_gre_score');
 if (!isSupportedScale(v.scale, ['130-170', 'revised_general']) ||
     !isSupportedScale(v.scoreScale, ['130-170', 'revised_general'])) {
  return makeResult(rule, UNKNOWN, 'unsupported_score_scale');
 }

 const hasAnyScore = (v.quantitative !== null && v.quantitative !== undefined) ||
  (v.verbal !== null && v.verbal !== undefined) ||
  (v.analyticalWriting !== null && v.analyticalWriting !== undefined);

 if (!hasAnyScore) {
  if (v.availability === 'cannot_obtain_before_cutoff') {
   if (rule.noSubstitution === true && isUtcTimestamp(rule.submissionCutoff) && ctx.policyFlags.allowDeclaredUnavailabilityNotMet === true) {
    return makeResult(rule, 'not_met', 'mandatory_test_unavailable_before_cutoff');
   }
   return makeResult(rule, UNKNOWN, 'gre_unavailable_policy_pending');
  }
  return makeResult(rule, UNKNOWN, 'missing_gre_score');
 }

 const validity = checkValidityWindow(v.testDate, rule.validityWindow, ctx.evaluationNow);
 if (!validity.ok) return makeResult(rule, validity.status, validity.reason);

 if (ruleCheck.hasQuant) {
  if (!boundedGreScore(v.quantitative)) return makeResult(rule, UNKNOWN, 'missing_or_invalid_gre_quantitative');
  if (v.quantitative < rule.quantitativeMin) return makeResult(rule, 'not_met', 'gre_threshold_not_met');
 }
 if (ruleCheck.hasVerbal) {
  if (!boundedGreScore(v.verbal)) return makeResult(rule, UNKNOWN, 'missing_or_invalid_gre_verbal');
  if (v.verbal < rule.verbalMin) return makeResult(rule, 'not_met', 'gre_threshold_not_met');
 }
 if (ruleCheck.hasAw) {
  if (!boundedGreAw(v.analyticalWriting)) return makeResult(rule, UNKNOWN, 'missing_or_invalid_gre_aw');
  if (v.analyticalWriting < rule.analyticalWritingMin) return makeResult(rule, 'not_met', 'gre_threshold_not_met');
 }
 return makeResult(rule, 'met', 'gre_thresholds_met');
}

function evaluateTrackScopedRule(rule, profile, ctx, depth) {
 const precheck = factPrecheckFailure(rule, profile, 'targetTrack');
 if (precheck) return precheck;
 if (!Array.isArray(rule.tracks) || !rule.tracks.length) {
  return makeResult(rule, UNKNOWN, 'malformed_nested_rule');
 }
 const seenTrackIds = new Set();
 for (const t of rule.tracks) {
  if (!isPlainObject(t) || typeof t.trackId !== 'string' || !t.trackId.trim() || !isValidNestedRuleObject(t.rule)) {
   return makeResult(rule, UNKNOWN, 'malformed_nested_rule');
  }
  if (t.labels !== undefined && (!Array.isArray(t.labels) || t.labels.some(l => typeof l !== 'string' || !l.trim()))) {
   return makeResult(rule, UNKNOWN, 'malformed_nested_rule');
  }
  if (seenTrackIds.has(t.trackId)) {
   return makeResult(rule, UNKNOWN, 'ambiguous_overlapping_tracks');
  }
  seenTrackIds.add(t.trackId);
 }

 const trackFact = usableProfileFactV4(profile, 'targetTrack');
 if (!trackFact || typeof trackFact.value !== 'string' || !trackFact.value.trim()) {
  return makeResult(rule, UNKNOWN, 'missing_or_unmatched_track');
 }
 const matches = rule.tracks.filter(
  t => t.trackId === trackFact.value || (Array.isArray(t.labels) && t.labels.includes(trackFact.value))
 );
 if (matches.length === 0) return makeResult(rule, UNKNOWN, 'missing_or_unmatched_track');
 if (matches.length > 1) return makeResult(rule, UNKNOWN, 'ambiguous_overlapping_tracks');

 const matched = matches[0];
 const inner = evaluateV4Rule({...matched.rule, id: rule.id, sourceExcerpt: rule.sourceExcerpt}, profile, ctx, depth + 1);
 return {...inner, selectedTrackId: matched.trackId};
}

// Merge overlapping inclusive [startDate, endDate] intervals after calendar
// normalisation. Whole calendar months preserve aligned interval comparisons;
// leftover days use only universal 28-31 day bounds or fail closed.
function mergedExperienceDuration(periods) {
 const dayMs = 86400000;
 const intervals = [];
 for (const p of periods) {
  if (!isPlainObject(p) || !isCalendarDay(p.startDate) || !isCalendarDay(p.endDate) || p.startDate > p.endDate) return null;
  intervals.push([Date.parse(p.startDate + 'T00:00:00Z'), Date.parse(p.endDate + 'T00:00:00Z') + dayMs, p.startDate]);
 }
 intervals.sort((a, b) => a[0] - b[0]);
 const merged = [];
 for (const iv of intervals) {
  const last = merged[merged.length - 1];
  if (!last || iv[0] > last[1]) merged.push([...iv]);
  else if (iv[1] > last[1]) last[1] = iv[1];
 }
 let wholeMonths = 0, leftoverDays = 0, totalDays = 0;
 for (const [startMs, endExclusiveMs, startDate] of merged) {
  totalDays += (endExclusiveMs - startMs) / dayMs;
  const s = new Date(startMs), e = new Date(endExclusiveMs);
  const months = Math.max(0, (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + (e.getUTCMonth() - s.getUTCMonth()) +
   (e.getUTCDate() >= s.getUTCDate() ? 0 : -1));
  wholeMonths += months;
  const anchorEndMs = Date.parse(subtractCalendarMonths(startDate, -months) + 'T00:00:00Z');
  leftoverDays += Math.max(0, Math.round((endExclusiveMs - anchorEndMs) / dayMs));
 }
 return {wholeMonths, leftoverDays, totalDays, continuous: merged.length === 1};
}

function evaluateWorkExperience(rule, profile, ctx) {
 const raw = profile?.workExperience;
 if (raw && raw.verificationStatus === 'unreviewed') return makeResult(rule, UNKNOWN, 'unreviewed_employment_evidence');
 const precheck = factPrecheckFailure(rule, profile, 'workExperience');
 if (precheck) return precheck;
 if (typeof rule.minimumMonths !== 'number' || !Number.isFinite(rule.minimumMonths) || rule.minimumMonths < 0) {
  return makeResult(rule, UNKNOWN, 'unsupported_experience_rule');
 }
 if (raw && raw.origin === 'user_declared' && Array.isArray(raw.value) &&
     raw.value.some(p => isPlainObject(p) && p.employerLetterVerified === true)) {
  return makeResult(rule, UNKNOWN, 'false_issuer_verification_claim');
 }
 const requireDocOrigin = rule.requireVerifiedEmployerLetter === true && Array.isArray(raw?.value) && raw.value.length > 0;
 const f = usableProfileFactV4(profile, 'workExperience', {
  ...(requireDocOrigin ? {allowedOrigins: ['document_extracted', 'issuer_verified']} : {}),
  requireVerified: rule.requireVerifiedEmployerLetter === true
 });
 if (!f || !Array.isArray(f.value)) return makeResult(rule, UNKNOWN, 'missing_employment_evidence');

 const evalDay = isUtcTimestamp(ctx.evaluationNow) ? ctx.evaluationNow.slice(0, 10) : null;
 const qualifying = [];
 for (const period of f.value) {
  const normalized = normalizeEmploymentPeriod(period);
  if (normalized.reason) return makeResult(rule, UNKNOWN, normalized.reason);
  if (evalDay && (normalized.startDate > evalDay || normalized.endDate > evalDay)) {
   return makeResult(rule, UNKNOWN, 'future_employment_evidence');
  }
  if (rule.requireVerifiedEmployerLetter === true && period.employerLetterVerified !== true) {
   return makeResult(rule, UNKNOWN, 'unreviewed_employment_evidence');
  }
  if (rule.employmentType === 'full_time') {
   if (period.fullTime !== true) return makeResult(rule, UNKNOWN, 'ambiguous_employment_hours');
   if (Number.isFinite(rule.fullTimeWeeklyHoursMin) &&
       (typeof period.weeklyHours !== 'number' || !Number.isFinite(period.weeklyHours) || period.weeklyHours < rule.fullTimeWeeklyHoursMin)) {
    return makeResult(rule, UNKNOWN, 'ambiguous_employment_hours');
   }
  }
  if (rule.postGraduationOnly === true && period.postGraduation !== true) {
   if (period.postGraduation === false) continue;
   return makeResult(rule, UNKNOWN, 'ambiguous_post_graduation_status');
  }
  qualifying.push(normalized);
 }

 const duration = mergedExperienceDuration(qualifying);
 if (duration === null) return makeResult(rule, UNKNOWN, 'invalid_employment_dates');
 if (duration.wholeMonths >= rule.minimumMonths && (f.value.length > 0 || rule.minimumMonths === 0)) {
  return makeResult(rule, 'met', 'work_experience_met');
 }

 // V4-INT-07 / FIN-04: only verified histories may use a completeness flag to reject.
 const verifiedHistory = ['document_extracted', 'issuer_verified'].includes(f.origin) && f.verificationStatus === 'verified';
 const historyComplete = verifiedHistory && (f.historyComplete === true || f.complete === true || f.completeness === 'complete');
 if (!historyComplete) {
  return makeResult(rule, UNKNOWN, 'incomplete_work_experience_history');
 }
 if (duration.leftoverDays === 0) return makeResult(rule, 'not_met', 'work_experience_not_met');
 if (duration.totalDays < rule.minimumMonths * 28) return makeResult(rule, 'not_met', 'work_experience_not_met');
 // The >=31-day upper bound is limited to one continuous period. Separate
 // periods cannot count months by summed days without RULE-09 approval.
 if (duration.continuous && duration.totalDays >= rule.minimumMonths * 31) return makeResult(rule, 'met', 'work_experience_met');
 return makeResult(rule, UNKNOWN, 'employment_duration_policy_unresolved');
}

function evaluateNationalityGroupTrack(rule, profile, ctx, depth) {
 const precheck = factPrecheckFailure(rule, profile, 'nationality', {selectedTrackId: null});
 if (precheck) return precheck;

 const requireDoc = rule.requireDocumentedNationality !== false && !ctx.policyFlags.allowUserDeclaredNationalityForTrack;
 const natFact = usableProfileFactV4(profile, 'nationality', requireDoc
  ? {allowedOrigins: ['document_extracted', 'issuer_verified'], requireVerified: true}
  : {});
 if (!natFact || typeof natFact.value !== 'string' || !ISO_COUNTRY.test(natFact.value)) {
  return makeResult(rule, UNKNOWN, 'unverified_nationality_for_track', {selectedTrackId: null});
 }

 const tracks = Array.isArray(rule.tracks) ? rule.tracks : [];
 if (!tracks.length) {
  return makeResult(rule, UNKNOWN, 'unmatched_nationality_track', {selectedTrackId: null});
 }
 const seenTrackIds = new Set();
 const seenCountryCodes = new Set();
 let defaultTrackCount = 0;
 for (const t of tracks) {
  if (!isPlainObject(t) || typeof t.trackId !== 'string' || !t.trackId.trim() ||
      !Array.isArray(t.rules) || !t.rules.length || t.rules.some(r => !isValidNestedRuleObject(r))) {
   return makeResult(rule, UNKNOWN, 'malformed_nested_rule', {selectedTrackId: null});
  }
  if (seenTrackIds.has(t.trackId)) {
   return makeResult(rule, UNKNOWN, 'ambiguous_overlapping_tracks', {selectedTrackId: null});
  }
  seenTrackIds.add(t.trackId);
  if (t.defaultTrack === true) defaultTrackCount += 1;
  if (t.nationalityCodes !== undefined) {
   if (!Array.isArray(t.nationalityCodes) || t.nationalityCodes.some(c => typeof c !== 'string' || !ISO_COUNTRY.test(c))) {
    return makeResult(rule, UNKNOWN, 'malformed_nested_rule', {selectedTrackId: null});
   }
   for (const code of t.nationalityCodes) {
    if (seenCountryCodes.has(code)) {
     return makeResult(rule, UNKNOWN, 'ambiguous_overlapping_tracks', {selectedTrackId: null});
    }
    seenCountryCodes.add(code);
   }
  }
 }
 if (defaultTrackCount > 1) {
  return makeResult(rule, UNKNOWN, 'ambiguous_overlapping_tracks', {selectedTrackId: null});
 }

 const matched = tracks.find(t => Array.isArray(t.nationalityCodes) && t.nationalityCodes.includes(natFact.value))
  ?? tracks.find(t => t.defaultTrack === true);
 if (!matched) {
  return makeResult(rule, UNKNOWN, 'unmatched_nationality_track', {selectedTrackId: null});
 }
 const subResults = matched.rules.map(r => evaluateV4Rule({...r, sourceExcerpt: rule.sourceExcerpt}, profile, ctx, depth + 1));
 const summary = subResults.some(r => r.status === 'not_met')
  ? 'not_met'
  : subResults.every(r => r.status === 'met') ? 'met' : UNKNOWN;
 const benefits = Array.isArray(matched.derivedBenefits) ? matched.derivedBenefits.map(b => b.kind) : [];
 const firstUnresolved = subResults.find(r => r.status === UNKNOWN) ?? subResults[0];
 return makeResult(
  rule,
  summary,
  summary === 'met' ? 'track_requirements_met' : summary === 'not_met' ? 'track_requirements_not_met' : firstUnresolved.reason,
  {selectedTrackId: matched.trackId, derivedBenefits: benefits}
 );
}

function readRuleBindings(rule) {
 const fields = [
  ['programmeId', rule.submissionProgrammeId ?? rule.programmeId ?? rule.programId],
  ['scholarshipId', rule.scholarshipId],
  ['applicationCycle', rule.applicationCycle ?? rule.cycleId]
 ];
 const out = {};
 for (const [name, val] of fields) {
  if (val !== undefined && val !== null) {
   if (typeof val !== 'string' || !val.trim()) return {ok: false};
   out[name] = val.trim();
  }
 }
 return {ok: true, bindings: out};
}

function extractFactBindings(fact) {
 const out = {};
 const val = isPlainObject(fact?.value) ? fact.value : {};
 const pairs = [
  ['programmeId', fact?.programmeId ?? fact?.programId, val.programmeId ?? val.programId],
  ['scholarshipId', fact?.scholarshipId, val.scholarshipId],
  ['applicationCycle', fact?.applicationCycle ?? fact?.cycleId, val.applicationCycle ?? val.cycleId]
 ];
 for (const [name, metaVal, innerVal] of pairs) {
  const hasMeta = metaVal !== undefined && metaVal !== null;
  const hasInner = innerVal !== undefined && innerVal !== null;
  if (hasMeta && (typeof metaVal !== 'string' || !metaVal.trim())) return {ok: false, reason: 'conflicting_submission_binding'};
  if (hasInner && (typeof innerVal !== 'string' || !innerVal.trim())) return {ok: false, reason: 'conflicting_submission_binding'};
  if (hasMeta && hasInner && metaVal.trim() !== innerVal.trim()) return {ok: false, reason: 'conflicting_submission_binding'};
  const resolved = hasInner ? innerVal.trim() : hasMeta ? metaVal.trim() : null;
  if (resolved !== null) out[name] = resolved;
 }
 return {ok: true, bindings: out};
}

function bindingsMatchRule(ruleBindings, receiptBindings, {submitted = false} = {}) {
 const expectedEntries = Object.entries(ruleBindings);
 // IND-16: A submitted receipt that names a programme, scholarship or cycle
 // cannot satisfy a rule that declares no matching binding at all.
 if (submitted && expectedEntries.length === 0 && Object.keys(receiptBindings).length > 0) return false;
 for (const [key, expected] of expectedEntries) {
  if (receiptBindings[key] !== expected) return false;
 }
 return true;
}

function resolveSubmissionRecords(rule, profile) {
 const hasLegacyRaw = own(profile ?? {}, 'applicationSubmitted') && profile.applicationSubmitted !== undefined;
 const hasNewRaw = own(profile ?? {}, 'applicationSubmission') && profile.applicationSubmission !== undefined;

 const legacyFact = usableProfileFactV4(profile, 'applicationSubmitted');
 const newFact = usableProfileFactV4(profile, 'applicationSubmission');

 if (hasLegacyRaw && hasNewRaw && (!legacyFact || !newFact)) {
  return {status: 'error', reason: 'conflicting_submission_records', submissionComplete: null};
 }

 let legacyParsed = null;
 if (legacyFact) {
  const b = extractFactBindings(legacyFact);
  if (!b.ok) return {status: 'error', reason: b.reason, submissionComplete: null};
  if (typeof legacyFact.value !== 'string') {
   return {status: 'error', reason: 'invalid_submission_timestamp', submissionComplete: null};
  }
  legacyParsed = {state: 'submitted', submittedAt: legacyFact.value, bindings: b.bindings};
 }

 let newParsed = null;
 if (newFact) {
  if (!isPlainObject(newFact.value)) {
   return {status: 'error', reason: 'submission_state_unknown', submissionComplete: null};
  }
  const b = extractFactBindings(newFact);
  if (!b.ok) return {status: 'error', reason: b.reason, submissionComplete: null};
  newParsed = {state: newFact.value.state, submittedAt: newFact.value.submittedAt ?? null, bindings: b.bindings};
 }

 // Reconcile conflicting legacy and new submission records.
 if (legacyParsed && newParsed) {
  if (newParsed.state !== 'submitted' || legacyParsed.submittedAt !== newParsed.submittedAt) {
   return {status: 'error', reason: 'conflicting_submission_records', submissionComplete: null};
  }
  for (const key of ['programmeId', 'scholarshipId', 'applicationCycle']) {
   if (legacyParsed.bindings[key] && newParsed.bindings[key] && legacyParsed.bindings[key] !== newParsed.bindings[key]) {
    return {status: 'error', reason: 'conflicting_submission_records', submissionComplete: null};
   }
  }
  return {
   status: 'ok',
   record: {
    state: 'submitted',
    submittedAt: newParsed.submittedAt,
    bindings: {...legacyParsed.bindings, ...newParsed.bindings}
   }
  };
 }

 if (legacyParsed) return {status: 'ok', record: legacyParsed};
 if (newParsed) return {status: 'ok', record: newParsed};
 return {status: 'absent', record: null};
}

function evaluateDeadline(rule, profile, ctx) {
 for (const key of ['applicationSubmitted', 'applicationSubmission']) {
  const precheck = factPrecheckFailure(rule, profile, key, {windowStatus: UNKNOWN, submissionComplete: null});
  if (precheck) return precheck;
 }
 if (rule.deadlinePrecision !== undefined && !['minute', 'second'].includes(rule.deadlinePrecision)) {
  return makeResult(rule, UNKNOWN, 'unsupported_deadline_rule', {windowStatus: UNKNOWN, submissionComplete: null});
 }
 const ruleBindingCheck = readRuleBindings(rule);
 if (!ruleBindingCheck.ok) {
  return makeResult(rule, UNKNOWN, 'unsupported_deadline_rule', {windowStatus: UNKNOWN, submissionComplete: null});
 }
 if (!isUtcTimestamp(rule.deadline)) {
  return makeResult(rule, UNKNOWN, 'deadline_tbd_or_unbounded', {windowStatus: UNKNOWN, submissionComplete: null});
 }
 const deadlineMs = Date.parse(rule.deadline);
 let opensMs = null;
 if (own(rule, 'opensAt') && rule.opensAt !== undefined) {
  if (!isUtcTimestamp(rule.opensAt)) {
   return makeResult(rule, UNKNOWN, 'invalid_round_opening_metadata', {windowStatus: UNKNOWN, submissionComplete: null});
  }
  opensMs = Date.parse(rule.opensAt);
  if (opensMs >= deadlineMs) {
   return makeResult(rule, UNKNOWN, 'invalid_date_range', {windowStatus: UNKNOWN, submissionComplete: null});
  }
 }

 const nowMs = isUtcTimestamp(ctx.evaluationNow) ? Date.parse(ctx.evaluationNow) : null;
 const windowStatus = nowMs === null
  ? UNKNOWN
  : (opensMs !== null && nowMs < opensMs) ? 'upcoming' : (nowMs <= deadlineMs ? 'open' : 'closed');

 const resolved = resolveSubmissionRecords(rule, profile);
 if (resolved.status === 'error') {
  return makeResult(rule, UNKNOWN, resolved.reason, {windowStatus, submissionComplete: resolved.submissionComplete});
 }
 if (resolved.status === 'absent') {
  return makeResult(rule, UNKNOWN, 'submission_state_unknown', {windowStatus, submissionComplete: null});
 }

 const rec = resolved.record;
 // V4-INT-02: Enforce scholarship, programme, and cycle binding on both legacy and new receipts.
 // IND-16: Also reject a bound submitted receipt when the rule declares no bindings.
 if (!bindingsMatchRule(ruleBindingCheck.bindings, rec.bindings, {submitted: rec.state === 'submitted'})) {
  return makeResult(rule, UNKNOWN, 'submission_binding_mismatch', {windowStatus, submissionComplete: null});
 }

 if (rec.state === 'submitted') {
  if (!isUtcTimestamp(rec.submittedAt)) {
   return makeResult(rule, UNKNOWN, 'invalid_submission_timestamp', {windowStatus, submissionComplete: null});
  }
  const subMs = Date.parse(rec.submittedAt);
  if (nowMs !== null && subMs > nowMs) {
   return makeResult(rule, UNKNOWN, 'future_submission_timestamp', {windowStatus, submissionComplete: null});
  }
  if (opensMs !== null && subMs < opensMs) {
   return makeResult(rule, UNKNOWN, 'submission_before_window_open', {windowStatus, submissionComplete: null});
  }
  // Enforce minute-precision boundary guard on BOTH legacy and new receipts.
  if (rule.deadlinePrecision === 'minute' && subMs >= deadlineMs && subMs < deadlineMs + 60000) {
   return makeResult(rule, UNKNOWN, 'deadline_minute_boundary_uncertain', {windowStatus, submissionComplete: true});
  }
  return makeResult(
   rule,
   subMs <= deadlineMs ? 'met' : 'not_met',
   subMs <= deadlineMs ? 'submitted_before_deadline' : 'submitted_after_deadline',
   {windowStatus, submissionComplete: true}
  );
 }

 if (rec.state === 'not_submitted') {
  if (nowMs === null) return makeResult(rule, UNKNOWN, 'missing_evaluation_clock', {windowStatus: UNKNOWN, submissionComplete: false});
  if (opensMs !== null && nowMs < opensMs) {
   return makeResult(rule, UNKNOWN, 'application_window_not_yet_open', {windowStatus: 'upcoming', submissionComplete: false});
  }
  if (nowMs > deadlineMs && rule.lateSubmissionsAllowed === false && ctx.policyFlags.allowUnsubmittedExpiredDeadlineNotMet === true) {
   return makeResult(rule, 'not_met', 'deadline_passed_unsubmitted', {windowStatus: 'closed', submissionComplete: false});
  }
  return makeResult(rule, UNKNOWN, 'submission_pending_before_deadline', {windowStatus, submissionComplete: false});
 }

 return makeResult(rule, UNKNOWN, 'submission_state_unknown', {windowStatus, submissionComplete: null});
}

function validateRoundCohortSpec(cohort) {
 if (cohort === undefined || cohort === null) return true;
 if (!isPlainObject(cohort)) return false;
 for (const key of Object.keys(cohort)) {
  if (!ALLOWED_COHORT_KEYS.has(key)) return false;
  const arr = cohort[key];
  if (!Array.isArray(arr) || arr.some(v => typeof v !== 'string' || !v.trim())) return false;
 }
 return true;
}

// 3-valued cohort matching (V4-INT-01): 'match' | 'mismatch' | 'unknown'.
function evaluateCohortMatch(roundCohort, applicantCohort) {
 if (!roundCohort || typeof roundCohort !== 'object') return 'match';
 let hasMissingDimension = false;

 if (Array.isArray(roundCohort.residencyGroups) && roundCohort.residencyGroups.length) {
  const res = applicantCohort.residencyGroup;
  if (typeof res !== 'string' || !res.trim()) hasMissingDimension = true;
  else if (!roundCohort.residencyGroups.includes(res)) return 'mismatch';
 }
 if (Array.isArray(roundCohort.fundingTypes) && roundCohort.fundingTypes.length) {
  const fund = applicantCohort.fundingSought;
  if (typeof fund !== 'string' || !fund.trim()) hasMissingDimension = true;
  else if (!roundCohort.fundingTypes.includes(fund)) return 'mismatch';
 }
 return hasMissingDimension ? UNKNOWN : 'match';
}

function evaluateApplicationRounds(rule, profile, ctx) {
 for (const key of ['applicantCohort', 'applicationSubmission', 'applicationSubmitted']) {
  const precheck = factPrecheckFailure(rule, profile, key, {windowStatus: UNKNOWN, selectedRoundId: null});
  if (precheck) return precheck;
 }
 if (!Array.isArray(rule.rounds) || !rule.rounds.length) return makeResult(rule, UNKNOWN, 'unsupported_rounds_rule');
 if (rule.timezone !== undefined && rule.timezone !== null && !isValidTimezone(rule.timezone)) {
  return makeResult(rule, UNKNOWN, 'invalid_round_timezone', {windowStatus: UNKNOWN, selectedRoundId: null});
 }
 const ruleBindingCheck = readRuleBindings(rule);
 if (!ruleBindingCheck.ok) {
  return makeResult(rule, UNKNOWN, 'unsupported_rounds_rule', {windowStatus: UNKNOWN, selectedRoundId: null});
 }

 // V4-INT-08: Validate opening, closing, timezone, precision, and cohort metadata across all rounds.
 const seenRoundIds = new Set();
 for (const r of rule.rounds) {
  if (!isPlainObject(r) || typeof r.roundId !== 'string' || !r.roundId.trim() || seenRoundIds.has(r.roundId)) {
   return makeResult(rule, UNKNOWN, 'unsupported_rounds_rule', {windowStatus: UNKNOWN, selectedRoundId: null});
  }
  seenRoundIds.add(r.roundId);
  if (!validateRoundCohortSpec(r.cohort)) {
   return makeResult(rule, UNKNOWN, 'unsupported_rounds_rule', {windowStatus: UNKNOWN, selectedRoundId: null});
  }
  if (r.timezone !== undefined && r.timezone !== null && !isValidTimezone(r.timezone)) {
   return makeResult(rule, UNKNOWN, 'invalid_round_timezone', {windowStatus: UNKNOWN, selectedRoundId: null});
  }
  if (UNSUPPORTED_ROUND_OPENING_KEYS.some(k => own(r, k) && r[k] !== undefined)) {
   return makeResult(rule, UNKNOWN, 'unsupported_round_metadata', {windowStatus: UNKNOWN, selectedRoundId: null});
  }
  if (r.precision !== undefined && !['minute', 'second'].includes(r.precision)) {
   return makeResult(rule, UNKNOWN, 'unsupported_round_metadata', {windowStatus: UNKNOWN, selectedRoundId: null});
  }
  if (r.openingPrecision !== undefined && !['minute', 'second'].includes(r.openingPrecision)) {
   return makeResult(rule, UNKNOWN, 'unsupported_round_metadata', {windowStatus: UNKNOWN, selectedRoundId: null});
  }
  if (own(r, 'opensAt') && r.opensAt !== undefined) {
   if (!isUtcTimestamp(r.opensAt)) {
    return makeResult(rule, UNKNOWN, 'invalid_round_opening_metadata', {windowStatus: UNKNOWN, selectedRoundId: null});
   }
   if (isUtcTimestamp(r.cutoff) && Date.parse(r.opensAt) >= Date.parse(r.cutoff)) {
    return makeResult(rule, UNKNOWN, 'invalid_date_range', {windowStatus: UNKNOWN, selectedRoundId: null});
   }
  }
 }

 if (!isUtcTimestamp(ctx.evaluationNow)) return makeResult(rule, UNKNOWN, 'missing_evaluation_clock');
 const cohortFact = usableProfileFactV4(profile, 'applicantCohort');
 if (!cohortFact || !isPlainObject(cohortFact.value)) return makeResult(rule, UNKNOWN, 'missing_applicant_cohort');

 const eligibleRounds = [];
 const uncertainRounds = [];
 for (const r of rule.rounds) {
  const m = evaluateCohortMatch(r.cohort, cohortFact.value);
  if (m === 'match') eligibleRounds.push(r);
  else if (m === UNKNOWN) uncertainRounds.push(r);
 }

 // V4-INT-01: Incomplete cohort must return unknown, never infer exclusion (not_met).
 if (uncertainRounds.length > 0) {
  return makeResult(rule, UNKNOWN, 'incomplete_applicant_cohort', {windowStatus: UNKNOWN, selectedRoundId: null});
 }
 if (!eligibleRounds.length) {
  return makeResult(rule, 'not_met', 'no_eligible_round_for_cohort', {windowStatus: 'closed', selectedRoundId: null});
 }
 if (eligibleRounds.some(r => !isUtcTimestamp(r.cutoff))) {
  return makeResult(rule, UNKNOWN, 'deadline_tbd_or_unbounded', {windowStatus: UNKNOWN, selectedRoundId: null});
 }

 const nowMs = Date.parse(ctx.evaluationNow);
 const resolvedSub = resolveSubmissionRecords(rule, profile);
 if (resolvedSub.status === 'error') {
  return makeResult(rule, UNKNOWN, resolvedSub.reason, {windowStatus: UNKNOWN, selectedRoundId: null, submissionComplete: null});
 }
 let submissionComplete = null;
 if (resolvedSub.status === 'ok') {
  if (!bindingsMatchRule(ruleBindingCheck.bindings, resolvedSub.record.bindings, {submitted: resolvedSub.record.state === 'submitted'})) {
   return makeResult(rule, UNKNOWN, 'submission_binding_mismatch', {windowStatus: UNKNOWN, selectedRoundId: null, submissionComplete: null});
  }
  if (resolvedSub.record.state === 'submitted') {
   if (!isUtcTimestamp(resolvedSub.record.submittedAt)) {
    return makeResult(rule, UNKNOWN, 'invalid_submission_timestamp', {windowStatus: UNKNOWN, selectedRoundId: null, submissionComplete: null});
   }
   if (Date.parse(resolvedSub.record.submittedAt) > nowMs) {
    return makeResult(rule, UNKNOWN, 'future_submission_timestamp', {windowStatus: UNKNOWN, selectedRoundId: null, submissionComplete: null});
   }
   submissionComplete = true;
  } else if (resolvedSub.record.state === 'not_submitted') {
   submissionComplete = false;
  }
 }

 const openRounds = [];
 const upcomingRounds = [];
 for (const r of eligibleRounds) {
  const opensMs = r.opensAt ? Date.parse(r.opensAt) : null;
  const cutoffMs = Date.parse(r.cutoff);
  if (opensMs !== null && nowMs < opensMs) {
   upcomingRounds.push(r);
  } else if (nowMs <= cutoffMs) {
   openRounds.push(r);
  }
 }
 openRounds.sort((a, b) => Date.parse(a.cutoff) - Date.parse(b.cutoff));
 upcomingRounds.sort((a, b) => Date.parse(a.opensAt) - Date.parse(b.opensAt));

 if (openRounds.length > 0) {
  return makeResult(rule, 'met', 'applicable_round_open', {
   windowStatus: 'open',
   selectedRoundId: openRounds[0].roundId,
   submissionComplete
  });
 }
 // V4-INT-08: Never mark an upcoming round open before its opensAt date.
 if (upcomingRounds.length > 0) {
  return makeResult(rule, UNKNOWN, 'application_round_not_yet_open', {
   windowStatus: 'upcoming',
   selectedRoundId: upcomingRounds[0].roundId,
   submissionComplete
  });
 }
 if (submissionComplete === false && rule.lateSubmissionsAllowed === false && ctx.policyFlags.allowUnsubmittedExpiredDeadlineNotMet === true) {
  return makeResult(rule, 'not_met', 'all_eligible_rounds_closed', {
   windowStatus: 'closed',
   selectedRoundId: null,
   submissionComplete: false
  });
 }
 return makeResult(rule, UNKNOWN, 'submission_state_unknown', {windowStatus: 'closed', selectedRoundId: null, submissionComplete});
}

function evaluateDocumentAuthentication(rule, profile, ctx) {
 const precheck = factPrecheckFailure(rule, profile, 'documentAuthentication');
 if (precheck) return precheck;

 const accepted = rule.acceptedSubstitutes === undefined ? [] : rule.acceptedSubstitutes;
 const excluded = rule.excludedSubstitutes === undefined ? [] : rule.excludedSubstitutes;
 if (!Array.isArray(accepted) || accepted.some(s => typeof s !== 'string' || !s.trim()) ||
     !Array.isArray(excluded) || excluded.some(s => typeof s !== 'string' || !s.trim())) {
  return makeResult(rule, UNKNOWN, 'unsupported_authentication_rule');
 }
 if (accepted.some(item => excluded.includes(item))) {
  return makeResult(rule, UNKNOWN, 'conflicting_authentication_rule');
 }
 if (rule.cutoff !== undefined && rule.cutoff !== null && !isUtcTimestamp(rule.cutoff)) {
  return makeResult(rule, UNKNOWN, 'unsupported_authentication_rule');
 }

 const f = usableProfileFactV4(profile, 'documentAuthentication');
 if (!f || !isPlainObject(f.value)) return makeResult(rule, UNKNOWN, 'authentication_pending');
 const v = f.value;
 if (typeof rule.document === 'string' && typeof v.document === 'string' && v.document !== rule.document) {
  return makeResult(rule, UNKNOWN, 'authentication_document_mismatch');
 }

 const isDocumentedVerified = ['document_extracted', 'issuer_verified'].includes(f.origin) &&
  f.verificationStatus === 'verified';

 if (v.availability === 'obtained') {
  if (typeof rule.requiredMethod === 'string' && typeof v.method === 'string' && v.method !== rule.requiredMethod) {
   return makeResult(rule, UNKNOWN, 'authentication_method_mismatch');
  }
  if (isDocumentedVerified) {
   return makeResult(rule, 'met', 'authentication_documented');
  }
  return makeResult(rule, UNKNOWN, 'unverified_authentication_evidence');
 }

 if (v.availability === 'unavailable_before_cutoff') {
  const held = Array.isArray(v.heldSubstitutes) ? v.heldSubstitutes : [];
  const matchingSubstitutes = accepted.length > 0
   ? held.filter(item => accepted.includes(item) && !excluded.includes(item))
   : [];
  if (matchingSubstitutes.length > 0) {
   // V4-INT-05: A user-declared or unverified substitute must never be treated as verified documentary evidence.
   if (isDocumentedVerified && v.substituteEvidenceVerified !== false) {
    return makeResult(rule, 'met', 'accepted_substitute_documented');
   }
   return makeResult(rule, UNKNOWN, 'unverified_substitute_document');
  }
  if (rule.waiverPolicy === 'explicitly_prohibited' && accepted.length === 0) {
   // IND-17: Only documented/issuer-verified unavailability can satisfy the
   // policy-gated transition. A self-report cannot spoof verificationStatus.
   if (ctx.policyFlags.allowDeclaredUnavailabilityNotMet === true) {
    if (isDocumentedVerified) return makeResult(rule, 'not_met', 'non_waivable_authentication_unavailable');
    return makeResult(rule, UNKNOWN, 'unverified_authentication_evidence');
   }
   return makeResult(rule, UNKNOWN, 'authentication_barrier_policy_pending');
  }
  return makeResult(rule, UNKNOWN, 'authentication_waiver_policy_unconfirmed');
 }
 return makeResult(rule, UNKNOWN, 'authentication_pending');
}

function evaluateDocumentedExemption(rule, profile) {
 const precheck = factPrecheckFailure(rule, profile, rule.field);
 if (precheck) return precheck;
 const requireDoc = rule.requireDocumentedOrigin !== false;
 const requireVerified = rule.requireVerifiedStatus === true;
 const raw = profile?.[rule.field];
 const f = usableProfileFactV4(profile, rule.field, {
  ...(requireDoc ? {allowedOrigins: ['document_extracted', 'issuer_verified']} : {}),
  requireVerified
 });
 if (!f) {
  if (raw && raw.origin === 'user_declared' && requireDoc) {
   return makeResult(rule, UNKNOWN, 'unverified_exemption_claim');
  }
  return makeResult(rule, UNKNOWN, 'missing_exemption_evidence');
 }
 if (typeof f.value !== 'boolean') return makeResult(rule, UNKNOWN, 'missing_exemption_evidence');
 if (f.value !== rule.expected) return makeResult(rule, 'not_met', 'exemption_does_not_apply');
 if (rule.postExemptionObligation !== undefined && rule.postExemptionObligation !== null) {
  const obl = rule.postExemptionObligation;
  if (!isPlainObject(obl) || typeof obl.code !== 'string' || !obl.code.trim() ||
      typeof obl.description !== 'string' || !obl.description.trim()) {
   return makeResult(rule, UNKNOWN, 'incomplete_exemption_obligation');
  }
  return makeResult(rule, 'met', 'documented_exemption_conditional_met', {
   conditionality: 'conditional_followup_required',
   followUpConditions: [obl.code]
  });
 }
 return makeResult(rule, 'met', 'documented_exemption_met', {conditionality: 'unconditional'});
}

function evaluateConditionalAdmissionGate(rule, profile, ctx) {
 for (const key of ['completion', 'credentialType', 'expectedCompletionDate', 'documents', 'degree']) {
  const precheck = factPrecheckFailure(rule, profile, key);
  if (precheck) return precheck;
 }
 if (!own(DEGREE_RANK, rule.minimum)) return makeResult(rule, UNKNOWN, 'unsupported_degree');
 // IND-18: A conditional met needs documented facts, never self-declaration alone.
 const documented = {allowedOrigins: ['document_extracted', 'issuer_verified'], requireVerified: true};
 const completionFact = usableProfileFactV4(profile, 'completion', documented);
 if (!completionFact) {
  return usableProfileFactV4(profile, 'completion')
   ? makeResult(rule, UNKNOWN, 'unverified_conditional_evidence')
   : makeResult(rule, UNKNOWN, 'conditional_admission_unconfirmed');
 }
 const completion = completionFact.value;
 if (completion === 'interrupted') return makeResult(rule, UNKNOWN, 'interrupted_study_requires_review');
 if (completion === 'awarded') {
  return evaluateMinimumDegree({id: rule.id, type: 'minimum_degree', minimum: rule.minimum}, profile);
 }
 if (completion !== 'in_progress') return makeResult(rule, UNKNOWN, 'conditional_admission_unconfirmed');
 if (rule.allowInProgress !== true || !isCalendarDay(rule.mustAwardBefore)) {
  return makeResult(rule, UNKNOWN, 'conditional_admission_unconfirmed');
 }

 // Bind in-progress degree level to the rule's minimum degree level.
 const credentialFact = usableProfileFactV4(profile, 'credentialType', documented);
 if (!credentialFact) {
  return usableProfileFactV4(profile, 'credentialType')
   ? makeResult(rule, UNKNOWN, 'unverified_conditional_evidence')
   : makeResult(rule, UNKNOWN, 'missing_or_unsupported_degree');
 }
 const credentialType = credentialFact.value;
 if (typeof credentialType !== 'string' || !own(DEGREE_RANK, credentialType)) {
  return makeResult(rule, UNKNOWN, 'missing_or_unsupported_degree');
 }
 if (DEGREE_RANK[credentialType] < DEGREE_RANK[rule.minimum]) {
  return makeResult(rule, 'not_met', 'in_progress_degree_below_minimum');
 }

 const expectedFact = usableProfileFactV4(profile, 'expectedCompletionDate', documented);
 if (!expectedFact) {
  return usableProfileFactV4(profile, 'expectedCompletionDate')
   ? makeResult(rule, UNKNOWN, 'unverified_conditional_evidence')
   : makeResult(rule, UNKNOWN, 'missing_expected_completion_date');
 }
 const expectedDate = expectedFact.value;
 if (!isCalendarDay(expectedDate)) return makeResult(rule, UNKNOWN, 'missing_expected_completion_date');
 if (expectedDate > rule.mustAwardBefore) {
  return makeResult(rule, 'not_met', 'graduation_after_matriculation_cutoff');
 }
 // IND-10: With an explicit clock, an in-progress degree whose expected
 // completion or award cut-off is already past cannot be conditionally met.
 const evalDay = isUtcTimestamp(ctx.evaluationNow) ? ctx.evaluationNow.slice(0, 10) : null;
 if (evalDay && (expectedDate < evalDay || evalDay > rule.mustAwardBefore)) {
  return makeResult(rule, UNKNOWN, 'conditional_completion_date_passed');
 }
 const requiredDocs = Array.isArray(rule.requiredInterimEvidence) ? rule.requiredInterimEvidence : [];
 if (requiredDocs.length) {
  const docsFact = usableProfileFactV4(profile, 'documents', documented);
  const docs = docsFact?.value;
  if (!Array.isArray(docs) || !requiredDocs.every(d => docs.includes(d))) {
   const rawDocs = usableProfileFactV4(profile, 'documents')?.value;
   if (Array.isArray(rawDocs) && requiredDocs.every(d => rawDocs.includes(d))) {
    return makeResult(rule, UNKNOWN, 'unverified_interim_transcript');
   }
   return makeResult(rule, UNKNOWN, 'missing_interim_transcript');
  }
 }
 // Conditional admission must not return met without complete follow-up obligations.
 if (!Array.isArray(rule.followUpConditions) || !rule.followUpConditions.length ||
     rule.followUpConditions.some(c => !isPlainObject(c) || typeof c.code !== 'string' || !c.code.trim() || typeof c.description !== 'string' || !c.description.trim())) {
  return makeResult(rule, UNKNOWN, 'incomplete_conditional_followup_obligations');
 }
 const followUps = rule.followUpConditions.map(c => c.code);
 return makeResult(rule, 'met', 'conditional_application_gate_met', {
  conditionality: 'conditional_followup_required',
  followUpConditions: followUps
 });
}

function evaluatePathwayRouting(rule, profile, ctx, depth) {
 for (const key of ['institutionRecognition', 'credentialType', 'completion']) {
  const precheck = factPrecheckFailure(rule, profile, key, {pathwayKind: 'preparatory', directStatus: UNKNOWN, preparatoryStatus: UNKNOWN});
  if (precheck) return precheck;
 }
 if (rule.direct !== undefined && (!Array.isArray(rule.direct) || rule.direct.some(r => !isValidNestedRuleObject(r)))) {
  return makeResult(rule, UNKNOWN, 'malformed_nested_rule', {pathwayKind: 'direct', directStatus: UNKNOWN, preparatoryStatus: UNKNOWN});
 }
 const directRules = Array.isArray(rule.direct) ? rule.direct : [];
 const directResults = directRules.map(r => evaluateV4Rule({...r, id: `${rule.id}_direct`, sourceExcerpt: rule.sourceExcerpt}, profile, ctx, depth + 1));
 const directStatus = directResults.length === 0
  ? UNKNOWN
  : directResults.some(r => r.status === 'not_met') ? 'not_met' : directResults.every(r => r.status === 'met') ? 'met' : UNKNOWN;

 const prep = rule.preparatory;
 if (prep === undefined || prep === null) {
  return makeResult(rule, directStatus, 'direct_pathway_only', {pathwayKind: 'direct', directStatus, preparatoryStatus: UNKNOWN});
 }
 if (!isPlainObject(prep)) {
  return makeResult(rule, UNKNOWN, 'malformed_nested_rule', {pathwayKind: 'preparatory', directStatus, preparatoryStatus: UNKNOWN});
 }
 if (prep.rules !== undefined && (!Array.isArray(prep.rules) || prep.rules.some(r => !isValidNestedRuleObject(r)))) {
  return makeResult(rule, UNKNOWN, 'malformed_nested_rule', {pathwayKind: 'preparatory', directStatus, preparatoryStatus: UNKNOWN});
 }

 const recognition = usableProfileFactV4(profile, 'institutionRecognition', {allowedOrigins: ['issuer_verified', 'document_extracted'], requireVerified: true})?.value;
 const recognitionConfirmed = recognition?.pathway === 'preparatory' && recognition?.confirmed === true;
 // IND-11: Credential facts must be documented and verified, and recognition
 // cannot be assumed when the preparatory requirement is unstated.
 const documented = {allowedOrigins: ['document_extracted', 'issuer_verified'], requireVerified: true};
 const cred = usableProfileFactV4(profile, 'credentialType', documented)?.value;
 const completion = usableProfileFactV4(profile, 'completion', documented)?.value;
 const prepRule = Array.isArray(prep.rules) ? prep.rules[0] : null;
 const credAccepted = prepRule?.type === 'afghan_secondary_credential' &&
  Array.isArray(prepRule.acceptedCredentials) && prepRule.acceptedCredentials.includes(cred) && completion === 'awarded';

 let preparatoryStatus = UNKNOWN;
 if (prep.receivingInstitutionRecognitionRequired !== false && !recognitionConfirmed) {
  preparatoryStatus = UNKNOWN;
 } else if (credAccepted) {
  preparatoryStatus = 'met';
 }

 if (directStatus === 'met') {
  return makeResult(rule, 'met', 'direct_pathway_met', {pathwayKind: 'direct', directStatus, preparatoryStatus});
 }
 if (preparatoryStatus === 'met') {
  if (prep.fundingCoversPreparatory === false) {
   return makeResult(rule, 'not_met', 'preparatory_funding_excluded', {pathwayKind: 'preparatory', directStatus, preparatoryStatus});
  }
  if (prep.fundingCoversPreparatory === true) {
   // IND-12: A funded preparatory met must carry complete follow-up obligations.
   const rawFollowUps = Array.isArray(prep.followUpConditions) ? prep.followUpConditions : [];
   const validFollowUps = rawFollowUps.length > 0 && rawFollowUps.every(c =>
    isPlainObject(c) && typeof c.code === 'string' && c.code.trim() &&
    typeof c.description === 'string' && c.description.trim());
   if (!validFollowUps) {
    return makeResult(rule, UNKNOWN, 'incomplete_conditional_followup_obligations', {
     pathwayKind: 'preparatory',
     directStatus,
     preparatoryStatus
    });
   }
   const followUps = rawFollowUps.map(c => c.code);
   return makeResult(rule, 'met', 'preparatory_pathway_funded_met', {
    pathwayKind: 'preparatory',
    directStatus,
    preparatoryStatus,
    conditionality: 'conditional_followup_required',
    followUpConditions: followUps
   });
  }
  return makeResult(rule, UNKNOWN, 'preparatory_funding_unconfirmed', {pathwayKind: 'preparatory', directStatus, preparatoryStatus});
 }
 return makeResult(rule, UNKNOWN, 'preparatory_pathway_requires_recognition_and_funding_check', {
  pathwayKind: 'preparatory',
  directStatus,
  preparatoryStatus
 });
}

export function evaluateV4Rule(rule, profile, options = {}, depth = 0) {
 const ctx = {
  evaluationNow: options.evaluationNow ?? null,
  policyFlags: {...DEFAULT_POLICY_FLAGS, ...(options.policyFlags ?? {})}
 };
 if (!isPlainObject(rule) || depth > 3) return makeResult(rule ?? {}, UNKNOWN, 'unsupported_or_too_deep');

 // Conflicting official sources fail closed unless explicit written secretariat confirmation
 // exists AND is bound to the actual winning official source/rule.
 if (rule.conflicting === true) {
  const sources = Array.isArray(rule.conflictingSources) ? rule.conflictingSources : [];
  const confirmation = rule.precedenceConfirmation;
  const hasValidSources = sources.length >= 2 && sources.every(
   s => isPlainObject(s) && typeof s.label === 'string' && s.label.trim() && typeof s.excerpt === 'string' && s.excerpt.trim()
  );
  const validConfirmationShape = isPlainObject(confirmation) &&
   confirmation.confirmedBy === 'secretariat_written_confirmation' &&
   isCalendarDay(confirmation.confirmedOn) &&
   (!isUtcTimestamp(ctx.evaluationNow) || confirmation.confirmedOn <= ctx.evaluationNow.slice(0, 10)) &&
   Number.isInteger(confirmation.winningSourceIndex) &&
   confirmation.winningSourceIndex >= 0 &&
   confirmation.winningSourceIndex < sources.length;

  if (!hasValidSources || !validConfirmationShape) {
   return makeResult(rule, UNKNOWN, 'conflicting_official_sources', {
    conflictingSources: sources
   });
  }
  const winningSource = sources[confirmation.winningSourceIndex];
  const excerptBound = typeof rule.sourceExcerpt === 'string' &&
   winningSource.excerpt.trim() === rule.sourceExcerpt.trim();
  const ruleIdBound = confirmation.winningRuleId === undefined || confirmation.winningRuleId === rule.id;
  const ruleTypeBound = winningSource.ruleType === undefined || winningSource.ruleType === rule.type;
  if (!excerptBound || !ruleIdBound || !ruleTypeBound) {
   return makeResult(rule, UNKNOWN, 'unverified_source_precedence_binding', {
    conflictingSources: sources
   });
  }
  const inner = evaluateV4Rule({...rule, conflicting: false}, profile, ctx, depth + 1);
  return {
   ...inner,
   reason: inner.status === 'met' ? 'precedence_confirmed_pathway_met' : inner.reason,
   conflictingSources: sources
  };
 }
 if (rule.ambiguous === true) return makeResult(rule, UNKNOWN, 'conflicting_or_ambiguous');

 switch (rule.type) {
  case 'ielts_academic': return evaluateIelts(rule, profile, ctx);
  case 'toefl_ibt': return evaluateToefl(rule, profile, ctx);
  case 'minimum_degree': return evaluateMinimumDegree(rule, profile);
  case 'minimum_gpa': return evaluateMinimumGpa(rule, profile);
  case 'field_of_study': return evaluateFieldOfStudy(rule, profile);
  case 'gre_score': return evaluateGreScore(rule, profile, ctx);
  case 'track_scoped_rule': return evaluateTrackScopedRule(rule, profile, ctx, depth);
  case 'work_experience': return evaluateWorkExperience(rule, profile, ctx);
  case 'nationality_group_track': return evaluateNationalityGroupTrack(rule, profile, ctx, depth);
  case 'deadline': return evaluateDeadline(rule, profile, ctx);
  case 'application_rounds': return evaluateApplicationRounds(rule, profile, ctx);
  case 'document_authentication_constraint': return evaluateDocumentAuthentication(rule, profile, ctx);
  case 'documented_exemption': return evaluateDocumentedExemption(rule, profile);
  case 'conditional_admission_gate': return evaluateConditionalAdmissionGate(rule, profile, ctx);
  case 'pathway_routing': return evaluatePathwayRouting(rule, profile, ctx, depth);
  case 'any_of': {
   if (!Array.isArray(rule.alternatives) || !rule.alternatives.length || rule.alternatives.length > 10) {
    return makeResult(rule, UNKNOWN, 'unsupported_any_of');
   }
   if (rule.alternatives.some(alt => !isValidNestedRuleObject(alt))) {
    return makeResult(rule, UNKNOWN, 'malformed_nested_rule');
   }
   const sub = rule.alternatives.map(alt => evaluateV4Rule({...alt, id: rule.id, sourceExcerpt: rule.sourceExcerpt}, profile, ctx, depth + 1));
   const met = sub.find(r => r.status === 'met');
   if (met) return met;
   if (sub.every(r => r.status === 'not_met')) return makeResult(rule, 'not_met', 'all_alternatives_not_met');
   const preferredUnknown = sub.find(r => r.reason === 'unverified_exemption_claim') ?? sub.find(r => r.status === UNKNOWN);
   return makeResult(rule, UNKNOWN, preferredUnknown?.reason ?? 'alternatives_unresolved');
  }
  default:
   return makeResult(rule, UNKNOWN, 'unsupported_rule_type');
 }
}
