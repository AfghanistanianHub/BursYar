// Pure, offline, zero-dependency V4 reference evaluator delivered to Freebuff
// for reviewed integration into engine/eligibility.js and engine/deterministic.js.
//
// Core invariant: `unknown` strictly means insufficient, unreviewed, ambiguous,
// conflicting, or unsupported evidence or policy. Never weaken `unknown` to force
// a fixture match, and never call Date.now() implicitly inside rule evaluation.

const UNKNOWN = 'unknown';
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const ISO_UTC = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/;
const ISO_DAY = /^\d{4}-\d\d-\d\d$/;
const ISO_COUNTRY = /^[A-Z]{2}$/;
const DEGREE_RANK = Object.freeze({secondary: 0, bachelor: 1, master: 2, doctorate: 3});

const BLOCKED_REVIEW = new Set(['pending', 'rejected', 'conflicting', 'disputed']);
const BLOCKED_VERIFICATION = new Set(['unreviewed', 'missing', 'pending', 'rejected', 'conflicting', 'disputed']);
const BLOCKED_READABILITY = new Set(['illegible', 'partial']);
const VALID_ORIGINS = new Set(['user_declared', 'document_extracted', 'issuer_verified']);

export const DEFAULT_POLICY_FLAGS = Object.freeze({
 allowDeclaredUnavailabilityNotMet: false,
 allowUnsubmittedExpiredDeadlineNotMet: true,
 allowUserDeclaredNationalityForTrack: false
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

function subtractCalendarMonths(isoDay, months) {
 const [y, m, d] = isoDay.split('-').map(Number);
 const totalMonths = y * 12 + (m - 1) - months;
 const targetYear = Math.floor(totalMonths / 12);
 const targetMonth = ((totalMonths % 12) + 12) % 12;
 const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
 const clampedDay = Math.min(d, lastDay);
 return new Date(Date.UTC(targetYear, targetMonth, clampedDay)).toISOString().slice(0, 10);
}

export function isConflictingFact(fact) {
 if (!fact || typeof fact !== 'object') return false;
 return fact.reviewStatus === 'conflicting' || fact.reviewStatus === 'disputed' ||
  fact.verificationStatus === 'conflicting' || fact.verificationStatus === 'disputed' ||
  fact.contradicted === true || fact.conflicting === true ||
  (Array.isArray(fact.conflicts) && fact.conflicts.length > 0);
}

// Hardened V4 provenance gate (fixes DEF-V4-01).
export function usableProfileFactV4(profile, key, options = {}) {
 const f = profile?.[key];
 if (!f || typeof f !== 'object' || !own(f, 'value') || f.value === null || f.value === undefined) return null;
 if (!VALID_ORIGINS.has(f.origin)) return null;
 if (BLOCKED_REVIEW.has(f.reviewStatus)) return null;
 if (BLOCKED_VERIFICATION.has(f.verificationStatus)) return null;
 if (BLOCKED_READABILITY.has(f.readability)) return null;
 if (isConflictingFact(f)) return null;
 if (Array.isArray(options.allowedOrigins) && !options.allowedOrigins.includes(f.origin)) return null;
 if (options.requireVerified === true && f.verificationStatus !== 'verified') return null;
 return f;
}

function checkValidityWindow(testDate, validityWindow, evaluationNow) {
 if (!validityWindow) return {ok: true, checked: false};
 const months = validityWindow.monthsValid;
 if (!Number.isInteger(months) || months <= 0) return {status: UNKNOWN, reason: 'invalid_validity_window'};
 const anchorDate = validityWindow.anchorKind === 'evaluation_date'
  ? (isUtcTimestamp(evaluationNow) ? evaluationNow.slice(0, 10) : null)
  : validityWindow.anchorDate;
 if (!isCalendarDay(anchorDate)) return {status: UNKNOWN, reason: 'missing_validity_anchor'};
 if (!isCalendarDay(testDate)) return {status: UNKNOWN, reason: 'missing_test_date'};
 if (testDate > anchorDate) return {status: UNKNOWN, reason: 'inconsistent_test_date'};
 const cutoff = subtractCalendarMonths(anchorDate, months);
 const inclusive = validityWindow.boundaryInclusive !== false;
 const valid = inclusive ? testDate >= cutoff : testDate > cutoff;
 return valid ? {ok: true, checked: true} : {status: 'not_met', reason: 'test_score_expired'};
}

function makeResult(rule, status, reason, extra = {}) {
 return {
  requirementId: rule.id ?? 'rule',
  type: rule.type ?? 'unknown',
  status,
  reason,
  ...extra
 };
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

function evaluateIelts(rule, profile, ctx) {
 if (isConflictingFact(profile?.languageTest)) return makeResult(rule, UNKNOWN, 'conflicting_applicant_evidence');
 if (rule.test !== 'IELTS Academic' || !boundedIelts(rule.overallMin) || !boundedIelts(rule.eachBandMin)) {
  return makeResult(rule, UNKNOWN, 'unsupported_test_rule');
 }
 const f = usableProfileFactV4(profile, 'languageTest');
 if (!f) return makeResult(rule, UNKNOWN, 'missing_language_test');
 const v = f.value;
 if (!v || v.test !== 'IELTS Academic' || !boundedIelts(v.overall) || !v.bands || typeof v.bands !== 'object') {
  return makeResult(rule, UNKNOWN, 'unsupported_or_incomplete_test');
 }
 const names = ['listening', 'reading', 'writing', 'speaking'];
 if (!names.every(n => boundedIelts(v.bands[n]))) return makeResult(rule, UNKNOWN, 'missing_or_invalid_band');
 const avg = names.reduce((sum, n) => sum + v.bands[n], 0) / 4;
 if (v.overall !== Math.round(avg * 2) / 2) return makeResult(rule, UNKNOWN, 'inconsistent_test_scores');

 const validity = checkValidityWindow(v.testDate, rule.validityWindow, ctx.evaluationNow);
 if (!validity.ok) return makeResult(rule, validity.status, validity.reason);

 const bandMins = rule.bandMins ?? {};
 const pass = v.overall >= rule.overallMin && names.every(n => {
  const min = boundedIelts(bandMins[n]) ? Math.max(rule.eachBandMin, bandMins[n]) : rule.eachBandMin;
  return v.bands[n] >= min;
 });
 return makeResult(
  rule,
  pass ? 'met' : 'not_met',
  pass ? (validity.checked ? 'test_thresholds_and_validity_met' : 'test_thresholds_met') : 'test_thresholds_not_met'
 );
}

function evaluateToefl(rule, profile, ctx) {
 if (isConflictingFact(profile?.languageTest)) return makeResult(rule, UNKNOWN, 'conflicting_applicant_evidence');
 const eachMin = rule.eachSectionMin ?? 0;
 if (rule.test !== 'TOEFL iBT' || !boundedToeflOverall(rule.overallMin) || !boundedToeflSection(eachMin)) {
  return makeResult(rule, UNKNOWN, 'unsupported_test_rule');
 }
 const f = usableProfileFactV4(profile, 'languageTest');
 if (!f) return makeResult(rule, UNKNOWN, 'missing_language_test');
 const v = f.value;
 if (!v || v.test !== 'TOEFL iBT' || !boundedToeflOverall(v.overall) || !v.sections || typeof v.sections !== 'object') {
  return makeResult(rule, UNKNOWN, 'unsupported_or_incomplete_test');
 }
 const names = ['reading', 'listening', 'speaking', 'writing'];
 if (!names.every(n => boundedToeflSection(v.sections[n]))) return makeResult(rule, UNKNOWN, 'missing_or_invalid_section');
 if (names.reduce((sum, n) => sum + v.sections[n], 0) !== v.overall) return makeResult(rule, UNKNOWN, 'inconsistent_test_scores');

 const validity = checkValidityWindow(v.testDate, rule.validityWindow, ctx.evaluationNow);
 if (!validity.ok) return makeResult(rule, validity.status, validity.reason);

 const sectionMins = rule.sectionMins ?? {};
 const pass = v.overall >= rule.overallMin && names.every(n => {
  const min = boundedToeflSection(sectionMins[n]) ? Math.max(eachMin, sectionMins[n]) : eachMin;
  return v.sections[n] >= min;
 });
 return makeResult(
  rule,
  pass ? 'met' : 'not_met',
  pass ? (validity.checked ? 'test_thresholds_and_validity_met' : 'test_thresholds_met') : 'test_thresholds_not_met'
 );
}

function evaluateMinimumDegree(rule, profile) {
 if (isConflictingFact(profile?.degree)) return makeResult(rule, UNKNOWN, 'conflicting_applicant_evidence');
 if (!own(DEGREE_RANK, rule.minimum)) return makeResult(rule, UNKNOWN, 'unsupported_degree');
 const f = usableProfileFactV4(profile, 'degree');
 if (!f || typeof f.value !== 'string' || !own(DEGREE_RANK, f.value)) {
  return makeResult(rule, UNKNOWN, 'missing_or_unsupported_degree');
 }
 return makeResult(rule, DEGREE_RANK[f.value] >= DEGREE_RANK[rule.minimum] ? 'met' : 'not_met', 'degree_comparison');
}

function evaluateMinimumGpa(rule, profile) {
 const raw = profile?.gpa;
 if (isConflictingFact(raw)) {
  const conflicts = Array.isArray(raw?.conflicts) ? raw.conflicts : [];
  return makeResult(rule, UNKNOWN, 'conflicting_applicant_evidence', {
   ...(conflicts.length >= 2 ? {conflictingEvidenceCount: conflicts.length} : {})
  });
 }
 if (!Number.isFinite(rule.gpaMin) || ![4, 5].includes(rule.scale) || rule.gpaMin <= 0 || rule.gpaMin > rule.scale) {
  return makeResult(rule, UNKNOWN, 'unsupported_gpa_rule');
 }
 const f = usableProfileFactV4(profile, 'gpa');
 if (!f) return makeResult(rule, UNKNOWN, 'missing_or_unsupported_gpa');
 const v = f.value;
 if (!v || typeof v !== 'object' || v.scale !== rule.scale) return makeResult(rule, UNKNOWN, 'unsupported_gpa_scale');
 if (typeof v.gpa !== 'number' || !Number.isFinite(v.gpa) || v.gpa < 0 || v.gpa > rule.scale) {
  return makeResult(rule, UNKNOWN, 'missing_or_unsupported_gpa');
 }
 return makeResult(rule, v.gpa >= rule.gpaMin ? 'met' : 'not_met', 'gpa_comparison');
}

function evaluateFieldOfStudy(rule, profile) {
 if (isConflictingFact(profile?.fieldOfStudy)) return makeResult(rule, UNKNOWN, 'conflicting_applicant_evidence');
 if (typeof rule.taxonomy !== 'string' || !Array.isArray(rule.acceptedCodes) || !rule.acceptedCodes.length) {
  return makeResult(rule, UNKNOWN, 'unsupported_field_rule');
 }
 const f = usableProfileFactV4(profile, 'fieldOfStudy');
 if (!f) return makeResult(rule, UNKNOWN, 'missing_field_of_study');
 const v = f.value;
 if (!v || v.taxonomy !== rule.taxonomy || typeof v.code !== 'string' || !v.code.trim() ||
     !['human_reviewed_alias', 'issuer_coded'].includes(v.mappingReviewStatus)) {
  return makeResult(rule, UNKNOWN, 'unmapped_field_of_study');
 }
 if (rule.acceptedCodes.includes(v.code)) {
  return makeResult(rule, 'met', 'field_exact_match', {conditionality: 'unconditional'});
 }
 const exactOnly = new Set(Array.isArray(rule.exactMatchOnlyCodes) ? rule.exactMatchOnlyCodes : []);
 const parents = Array.isArray(v.parentCodes) ? v.parentCodes : [];
 if (rule.allowSubsumption === true && parents.some(p => rule.acceptedCodes.includes(p) && !exactOnly.has(p))) {
  return makeResult(rule, 'met', 'field_taxonomy_subsumed', {conditionality: 'unconditional'});
 }
 if (rule.closedList === true) {
  return makeResult(rule, 'not_met', 'field_outside_accepted_taxonomy');
 }
 return makeResult(rule, UNKNOWN, 'field_equivalency_requires_review');
}

function evaluateGreScore(rule, profile, ctx) {
 if (isConflictingFact(profile?.greTest)) return makeResult(rule, UNKNOWN, 'conflicting_applicant_evidence');
 const f = usableProfileFactV4(profile, 'greTest');
 if (!f) return makeResult(rule, UNKNOWN, 'missing_gre_score');
 const v = f.value;
 if (!v || typeof v !== 'object') return makeResult(rule, UNKNOWN, 'missing_gre_score');

 const hasAnyScore = v.quantitative !== null && v.quantitative !== undefined ||
  v.verbal !== null && v.verbal !== undefined ||
  v.analyticalWriting !== null && v.analyticalWriting !== undefined;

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

 if (rule.quantitativeMin !== null && rule.quantitativeMin !== undefined) {
  if (!boundedGreScore(v.quantitative)) return makeResult(rule, UNKNOWN, 'missing_or_invalid_gre_quantitative');
  if (v.quantitative < rule.quantitativeMin) return makeResult(rule, 'not_met', 'gre_threshold_not_met');
 }
 if (rule.verbalMin !== null && rule.verbalMin !== undefined) {
  if (!boundedGreScore(v.verbal)) return makeResult(rule, UNKNOWN, 'missing_or_invalid_gre_verbal');
  if (v.verbal < rule.verbalMin) return makeResult(rule, 'not_met', 'gre_threshold_not_met');
 }
 if (rule.analyticalWritingMin !== null && rule.analyticalWritingMin !== undefined) {
  if (!boundedGreAw(v.analyticalWriting)) return makeResult(rule, UNKNOWN, 'missing_or_invalid_gre_aw');
  if (v.analyticalWriting < rule.analyticalWritingMin) return makeResult(rule, 'not_met', 'gre_threshold_not_met');
 }
 return makeResult(rule, 'met', 'gre_thresholds_met');
}

function evaluateTrackScopedRule(rule, profile, ctx, depth) {
 const trackFact = usableProfileFactV4(profile, 'targetTrack');
 if (!trackFact || typeof trackFact.value !== 'string' || !Array.isArray(rule.tracks)) {
  return makeResult(rule, UNKNOWN, 'missing_or_unmatched_track');
 }
 const matched = rule.tracks.find(t => t.trackId === trackFact.value || (Array.isArray(t.labels) && t.labels.includes(trackFact.value)));
 if (!matched || !matched.rule) return makeResult(rule, UNKNOWN, 'missing_or_unmatched_track');
 const inner = evaluateV4Rule({...matched.rule, id: rule.id, sourceExcerpt: rule.sourceExcerpt}, profile, ctx, depth + 1);
 return {...inner, selectedTrackId: matched.trackId};
}

// Merge overlapping inclusive [startDate, endDate] intervals and sum whole calendar months.
function mergedExperienceMonths(periods) {
 const intervals = [];
 for (const p of periods) {
  if (!isCalendarDay(p.startDate) || !isCalendarDay(p.endDate) || p.startDate > p.endDate) return null;
  intervals.push([Date.parse(p.startDate + 'T00:00:00Z'), Date.parse(p.endDate + 'T00:00:00Z') + 86400000]);
 }
 intervals.sort((a, b) => a[0] - b[0]);
 const merged = [];
 for (const iv of intervals) {
  if (!merged.length || iv[0] > merged[merged.length - 1][1]) merged.push([...iv]);
  else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], iv[1]);
 }
 let totalMonths = 0;
 for (const [startMs, endExclusiveMs] of merged) {
  const s = new Date(startMs);
  const e = new Date(endExclusiveMs);
  const months = (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + (e.getUTCMonth() - s.getUTCMonth()) +
   (e.getUTCDate() >= s.getUTCDate() ? 0 : -1);
  totalMonths += Math.max(0, months);
 }
 return totalMonths;
}

function evaluateWorkExperience(rule, profile) {
 const raw = profile?.workExperience;
 if (raw && raw.verificationStatus === 'unreviewed') return makeResult(rule, UNKNOWN, 'unreviewed_employment_evidence');
 if (isConflictingFact(raw)) return makeResult(rule, UNKNOWN, 'conflicting_applicant_evidence');
 const f = usableProfileFactV4(profile, 'workExperience', {
  requireVerified: rule.requireVerifiedEmployerLetter === true
 });
 if (!f || !Array.isArray(f.value)) return makeResult(rule, UNKNOWN, 'missing_employment_evidence');
 if (!Number.isFinite(rule.minimumMonths) || rule.minimumMonths < 0) return makeResult(rule, UNKNOWN, 'unsupported_experience_rule');

 const qualifying = [];
 for (const period of f.value) {
  if (rule.requireVerifiedEmployerLetter === true && period.employerLetterVerified !== true) {
   return makeResult(rule, UNKNOWN, 'unreviewed_employment_evidence');
  }
  if (rule.employmentType === 'full_time') {
   if (period.fullTime !== true) return makeResult(rule, UNKNOWN, 'ambiguous_employment_hours');
   if (Number.isFinite(rule.fullTimeWeeklyHoursMin) && (!Number.isFinite(period.weeklyHours) || period.weeklyHours < rule.fullTimeWeeklyHoursMin)) {
    return makeResult(rule, UNKNOWN, 'ambiguous_employment_hours');
   }
  }
  if (rule.postGraduationOnly === true && period.postGraduation !== true) {
   if (period.postGraduation === false) continue;
   return makeResult(rule, UNKNOWN, 'ambiguous_post_graduation_status');
  }
  qualifying.push(period);
 }
 const months = mergedExperienceMonths(qualifying);
 if (months === null) return makeResult(rule, UNKNOWN, 'invalid_employment_dates');
 return makeResult(rule, months >= rule.minimumMonths ? 'met' : 'not_met', months >= rule.minimumMonths ? 'work_experience_met' : 'work_experience_not_met');
}

function evaluateNationalityGroupTrack(rule, profile, ctx, depth) {
 const requireDoc = rule.requireDocumentedNationality !== false && !ctx.policyFlags.allowUserDeclaredNationalityForTrack;
 const natFact = usableProfileFactV4(profile, 'nationality', requireDoc
  ? {allowedOrigins: ['document_extracted', 'issuer_verified'], requireVerified: true}
  : {});
 if (!natFact || typeof natFact.value !== 'string' || !ISO_COUNTRY.test(natFact.value)) {
  return makeResult(rule, UNKNOWN, 'unverified_nationality_for_track', {selectedTrackId: null});
 }
 const tracks = Array.isArray(rule.tracks) ? rule.tracks : [];
 const matched = tracks.find(t => Array.isArray(t.nationalityCodes) && t.nationalityCodes.includes(natFact.value))
  ?? tracks.find(t => t.defaultTrack === true);
 if (!matched || !Array.isArray(matched.rules) || !matched.rules.length) {
  return makeResult(rule, UNKNOWN, 'unmatched_nationality_track', {selectedTrackId: null});
 }
 const subResults = matched.rules.map(r => evaluateV4Rule({...r, sourceExcerpt: rule.sourceExcerpt}, profile, ctx, depth + 1));
 const summary = subResults.some(r => r.status === 'not_met')
  ? 'not_met'
  : subResults.every(r => r.status === 'met') ? 'met' : UNKNOWN;
 const benefits = Array.isArray(matched.derivedBenefits) ? matched.derivedBenefits.map(b => b.kind) : [];
 return makeResult(
  rule,
  summary,
  summary === 'met' ? 'track_requirements_met' : summary === 'not_met' ? 'track_requirements_not_met' : subResults[0].reason,
  {selectedTrackId: matched.trackId, derivedBenefits: benefits}
 );
}

function evaluateDeadline(rule, profile, ctx) {
 if (!isUtcTimestamp(rule.deadline)) return makeResult(rule, UNKNOWN, 'deadline_tbd_or_unbounded', {windowStatus: UNKNOWN, submissionComplete: null});
 const deadlineMs = Date.parse(rule.deadline);
 const nowMs = isUtcTimestamp(ctx.evaluationNow) ? Date.parse(ctx.evaluationNow) : null;
 const windowStatus = nowMs === null ? UNKNOWN : (nowMs <= deadlineMs ? 'open' : 'closed');

 const submission = usableProfileFactV4(profile, 'applicationSubmission');
 const legacySubmitted = usableProfileFactV4(profile, 'applicationSubmitted');

 if (legacySubmitted && isUtcTimestamp(legacySubmitted.value)) {
  const subMs = Date.parse(legacySubmitted.value);
  if (rule.deadlinePrecision === 'minute' && subMs >= deadlineMs && subMs < deadlineMs + 60000) {
   return makeResult(rule, UNKNOWN, 'deadline_minute_boundary_uncertain', {windowStatus, submissionComplete: true});
  }
  return makeResult(rule, subMs <= deadlineMs ? 'met' : 'not_met', subMs <= deadlineMs ? 'submitted_before_deadline' : 'submitted_after_deadline', {windowStatus, submissionComplete: true});
 }

 if (!submission || typeof submission.value !== 'object') {
  return makeResult(rule, UNKNOWN, 'submission_state_unknown', {windowStatus, submissionComplete: null});
 }
 if (submission.value.state === 'submitted' && isUtcTimestamp(submission.value.submittedAt)) {
  const subMs = Date.parse(submission.value.submittedAt);
  return makeResult(rule, subMs <= deadlineMs ? 'met' : 'not_met', subMs <= deadlineMs ? 'submitted_before_deadline' : 'submitted_after_deadline', {windowStatus, submissionComplete: true});
 }
 if (submission.value.state === 'not_submitted') {
  if (nowMs === null) return makeResult(rule, UNKNOWN, 'missing_evaluation_clock', {windowStatus: UNKNOWN, submissionComplete: false});
  if (nowMs > deadlineMs && rule.lateSubmissionsAllowed === false && ctx.policyFlags.allowUnsubmittedExpiredDeadlineNotMet === true) {
   return makeResult(rule, 'not_met', 'deadline_passed_unsubmitted', {windowStatus: 'closed', submissionComplete: false});
  }
  return makeResult(rule, UNKNOWN, 'submission_pending_before_deadline', {windowStatus, submissionComplete: false});
 }
 return makeResult(rule, UNKNOWN, 'submission_state_unknown', {windowStatus, submissionComplete: null});
}

function cohortMatches(roundCohort, applicantCohort) {
 if (!roundCohort || typeof roundCohort !== 'object') return true;
 if (Array.isArray(roundCohort.residencyGroups) && roundCohort.residencyGroups.length) {
  if (!roundCohort.residencyGroups.includes(applicantCohort.residencyGroup)) return false;
 }
 if (Array.isArray(roundCohort.fundingTypes) && roundCohort.fundingTypes.length) {
  if (!roundCohort.fundingTypes.includes(applicantCohort.fundingSought)) return false;
 }
 return true;
}

function evaluateApplicationRounds(rule, profile, ctx) {
 if (!Array.isArray(rule.rounds) || !rule.rounds.length) return makeResult(rule, UNKNOWN, 'unsupported_rounds_rule');
 if (!isUtcTimestamp(ctx.evaluationNow)) return makeResult(rule, UNKNOWN, 'missing_evaluation_clock');
 const cohortFact = usableProfileFactV4(profile, 'applicantCohort');
 if (!cohortFact || typeof cohortFact.value !== 'object') return makeResult(rule, UNKNOWN, 'missing_applicant_cohort');

 const eligibleRounds = rule.rounds.filter(r => cohortMatches(r.cohort, cohortFact.value));
 if (!eligibleRounds.length) return makeResult(rule, 'not_met', 'no_eligible_round_for_cohort', {windowStatus: 'closed', selectedRoundId: null});
 if (eligibleRounds.some(r => !isUtcTimestamp(r.cutoff))) return makeResult(rule, UNKNOWN, 'deadline_tbd_or_unbounded', {windowStatus: UNKNOWN, selectedRoundId: null});

 const nowMs = Date.parse(ctx.evaluationNow);
 const openRounds = eligibleRounds
  .filter(r => nowMs <= Date.parse(r.cutoff))
  .sort((a, b) => Date.parse(a.cutoff) - Date.parse(b.cutoff));

 const subFact = usableProfileFactV4(profile, 'applicationSubmission');
 const submissionComplete = subFact?.value?.state === 'submitted' ? true : subFact?.value?.state === 'not_submitted' ? false : null;

 if (openRounds.length > 0) {
  return makeResult(rule, 'met', 'applicable_round_open', {
   windowStatus: 'open',
   selectedRoundId: openRounds[0].roundId,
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
 const f = usableProfileFactV4(profile, 'documentAuthentication');
 if (!f || typeof f.value !== 'object') return makeResult(rule, UNKNOWN, 'authentication_pending');
 const v = f.value;
 if (v.availability === 'obtained' && ['document_extracted', 'issuer_verified'].includes(f.origin)) {
  return makeResult(rule, 'met', 'authentication_documented');
 }
 if (v.availability === 'unavailable_before_cutoff') {
  const accepted = Array.isArray(rule.acceptedSubstitutes) ? rule.acceptedSubstitutes : [];
  const held = Array.isArray(v.heldSubstitutes) ? v.heldSubstitutes : [];
  if (accepted.length > 0 && held.some(item => accepted.includes(item))) {
   return makeResult(rule, 'met', 'accepted_substitute_documented');
  }
  if (rule.waiverPolicy === 'explicitly_prohibited' && accepted.length === 0) {
   if (ctx.policyFlags.allowDeclaredUnavailabilityNotMet === true) {
    return makeResult(rule, 'not_met', 'non_waivable_authentication_unavailable');
   }
   return makeResult(rule, UNKNOWN, 'authentication_barrier_policy_pending');
  }
  return makeResult(rule, UNKNOWN, 'authentication_waiver_policy_unconfirmed');
 }
 return makeResult(rule, UNKNOWN, 'authentication_pending');
}

function evaluateDocumentedExemption(rule, profile) {
 const requireDoc = rule.requireDocumentedOrigin !== false;
 const requireVerified = rule.requireVerifiedStatus === true;
 const raw = profile?.[rule.field];
 if (isConflictingFact(raw)) return makeResult(rule, UNKNOWN, 'conflicting_applicant_evidence');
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
 if (rule.postExemptionObligation) {
  return makeResult(rule, 'met', 'documented_exemption_conditional_met', {
   conditionality: 'conditional_followup_required',
   followUpConditions: [rule.postExemptionObligation.code]
  });
 }
 return makeResult(rule, 'met', 'documented_exemption_met', {conditionality: 'unconditional'});
}

function evaluateConditionalAdmissionGate(rule, profile) {
 const completion = usableProfileFactV4(profile, 'completion')?.value;
 if (completion === 'interrupted') return makeResult(rule, UNKNOWN, 'interrupted_study_requires_review');
 if (completion === 'awarded') {
  return evaluateMinimumDegree({id: rule.id, type: 'minimum_degree', minimum: rule.minimum}, profile);
 }
 if (completion !== 'in_progress') return makeResult(rule, UNKNOWN, 'conditional_admission_unconfirmed');
 if (rule.allowInProgress !== true || !isCalendarDay(rule.mustAwardBefore)) {
  return makeResult(rule, UNKNOWN, 'conditional_admission_unconfirmed');
 }
 const expectedDate = usableProfileFactV4(profile, 'expectedCompletionDate')?.value;
 if (!isCalendarDay(expectedDate)) return makeResult(rule, UNKNOWN, 'missing_expected_completion_date');
 if (expectedDate > rule.mustAwardBefore) {
  return makeResult(rule, 'not_met', 'graduation_after_matriculation_cutoff');
 }
 const requiredDocs = Array.isArray(rule.requiredInterimEvidence) ? rule.requiredInterimEvidence : [];
 const docs = usableProfileFactV4(profile, 'documents')?.value;
 if (requiredDocs.length && (!Array.isArray(docs) || !requiredDocs.every(d => docs.includes(d)))) {
  return makeResult(rule, UNKNOWN, 'missing_interim_transcript');
 }
 const followUps = Array.isArray(rule.followUpConditions) ? rule.followUpConditions.map(c => c.code) : [];
 return makeResult(rule, 'met', 'conditional_application_gate_met', {
  conditionality: 'conditional_followup_required',
  followUpConditions: followUps
 });
}

function evaluatePathwayRouting(rule, profile, ctx, depth) {
 const directRules = Array.isArray(rule.direct) ? rule.direct : [];
 const directResults = directRules.map(r => evaluateV4Rule({...r, id: `${rule.id}_direct`, sourceExcerpt: rule.sourceExcerpt}, profile, ctx, depth + 1));
 const directStatus = directResults.length === 0
  ? UNKNOWN
  : directResults.some(r => r.status === 'not_met') ? 'not_met' : directResults.every(r => r.status === 'met') ? 'met' : UNKNOWN;

 const prep = rule.preparatory;
 if (!prep || typeof prep !== 'object') {
  return makeResult(rule, directStatus, 'direct_pathway_only', {pathwayKind: 'direct', directStatus, preparatoryStatus: UNKNOWN});
 }

 const recognition = usableProfileFactV4(profile, 'institutionRecognition', {allowedOrigins: ['issuer_verified', 'document_extracted'], requireVerified: true})?.value;
 const recognitionConfirmed = recognition?.pathway === 'preparatory' && recognition?.confirmed === true;
 const cred = usableProfileFactV4(profile, 'credentialType')?.value;
 const completion = usableProfileFactV4(profile, 'completion')?.value;
 const prepRule = Array.isArray(prep.rules) ? prep.rules[0] : null;
 const credAccepted = prepRule?.type === 'afghan_secondary_credential' &&
  Array.isArray(prepRule.acceptedCredentials) && prepRule.acceptedCredentials.includes(cred) && completion === 'awarded';

 let preparatoryStatus = UNKNOWN;
 if (prep.receivingInstitutionRecognitionRequired === true && !recognitionConfirmed) {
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
   const followUps = Array.isArray(prep.followUpConditions) ? prep.followUpConditions.map(c => c.code) : [];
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
 if (!rule || typeof rule !== 'object' || depth > 3) return makeResult(rule ?? {}, UNKNOWN, 'unsupported_or_too_deep');

 // Conflicting official sources fail closed unless explicit written secretariat confirmation exists.
 if (rule.conflicting === true) {
  const sources = Array.isArray(rule.conflictingSources) ? rule.conflictingSources : [];
  const confirmation = rule.precedenceConfirmation;
  const resolved = confirmation &&
   confirmation.confirmedBy === 'secretariat_written_confirmation' &&
   isCalendarDay(confirmation.confirmedOn) &&
   Number.isInteger(confirmation.winningSourceIndex) &&
   confirmation.winningSourceIndex >= 0 &&
   confirmation.winningSourceIndex < sources.length;
  if (!resolved) {
   return makeResult(rule, UNKNOWN, 'conflicting_official_sources', {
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
  case 'work_experience': return evaluateWorkExperience(rule, profile);
  case 'nationality_group_track': return evaluateNationalityGroupTrack(rule, profile, ctx, depth);
  case 'deadline': return evaluateDeadline(rule, profile, ctx);
  case 'application_rounds': return evaluateApplicationRounds(rule, profile, ctx);
  case 'document_authentication_constraint': return evaluateDocumentAuthentication(rule, profile, ctx);
  case 'documented_exemption': return evaluateDocumentedExemption(rule, profile);
  case 'conditional_admission_gate': return evaluateConditionalAdmissionGate(rule, profile);
  case 'pathway_routing': return evaluatePathwayRouting(rule, profile, ctx, depth);
  case 'any_of': {
   if (!Array.isArray(rule.alternatives) || !rule.alternatives.length || rule.alternatives.length > 10) {
    return makeResult(rule, UNKNOWN, 'unsupported_any_of');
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
