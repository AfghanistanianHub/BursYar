// Turns one reviewed-catalog evaluation into a durable, evidence-grounded plan.
// Pure and offline: no I/O, no model call, and no claim that a requirement's
// status is an offer, an award or an issuer-verified fact.
//
// Statuses are the engine's own three values. A requirement that is not `met`
// becomes a barrier, and every barrier keeps the exact source line it rests on
// plus the evidence a student would need to resolve it. Nothing is inferred
// from a missing document beyond "unknown".

export const SOURCE_PLAN_PREFIX = 'reviewed-source-';
const ID = /^[a-zA-Z0-9_-]{1,80}$/;
const STATUSES = new Set(['met', 'not_met', 'unknown']);
// Guidance step ids are `kind:code`. The code comes from the reviewed engine
// vocabulary (qualificationActions, languageGuidance), never from free text, and
// the id is stable across reassessments so a completed step stays completed
// while its meaning is unchanged.
const GUIDANCE_CODE = /^[a-z0-9_]{1,60}$/i;
const GUIDANCE_STEP = /^[a-zA-Z0-9_:-]{1,160}$/;
export const GUIDANCE_PREFIXES = Object.freeze({qualification: 'qualification:', language: 'language:'});

export function requirementState(requirement) {
 if (requirement?.status === 'not_met') return 'not_met';
 if (requirement?.status === 'met') return 'match';
 if (requirement?.reason === 'conflicting_or_ambiguous') return 'ask_provider';
 if (requirement?.type === 'document_available' || requirement?.reason === 'missing_language_test') return 'need_document';
 if (/^(missing_|unsupported_gpa_scale|unsupported_or_incomplete_test|inconsistent_test_scores|uncertain_evidence_requires_confirmation)/.test(requirement?.reason ?? '')) return 'needs_review';
 return 'not_assessed';
}

// Lower runs first. A stated exclusion can change the whole decision, so it is
// read before anything else; a degree shortfall follows because it decides
// whether the programme is reachable at all. Evidence the student can actually
// supply outranks ambiguity in the reviewed source, and a measured threshold
// shortfall is last because it is the least actionable of the six.
export const ACTION_PRIORITY = Object.freeze({
 confirm_submission_deadline: 1,
 review_exclusion: 1,
 check_degree_route: 2,
 gather_evidence: 3,
 clarify_evidence: 4,
 check_stated_minimum: 5,
 confirm_accepted_tests: 6
});

const GATHER = new Set([
 'missing_exclusion_evidence',
 'missing_language_test',
 'missing_or_unsupported_degree',
 'missing_or_unsupported_gpa',
 'missing_or_invalid_band',
 'missing_or_invalid_section'
]);

// The action is chosen from the reason the engine recorded, then from the
// requirement type, then fails closed to "clarify with the institution".
export function actionFor(reason, status, type) {
 if (status === 'met') return null;
 if (type === 'deadline') return 'confirm_submission_deadline';
 if (status === 'not_met') {
  if (reason === 'explicit_exclusion_applies') return 'review_exclusion';
  if (reason === 'degree_comparison') return 'check_degree_route';
  if (reason === 'test_thresholds_not_met') return 'confirm_accepted_tests';
  if (reason === 'gpa_comparison' || type === 'academic_minimum') return 'check_stated_minimum';
 }
 if (reason === 'unsupported_gpa_scale') return 'clarify_evidence';
 if (type === 'document_available' || type === 'funding_condition') return 'gather_evidence';
 if (type === 'academic_minimum') return 'gather_evidence';
 if (GATHER.has(reason)) return 'gather_evidence';
 return 'clarify_evidence';
}

// What a student would have to obtain. A label, never a promise that the
// institution accepts it.
export function evidenceFor(reason, type, document) {
 // A reviewed rule that names the document it needs is more precise than the
 // generic reason string, so it wins.
 if (type === 'deadline') return 'submission_receipt';
 if (document === 'transcripts') return 'academic_record';
 if (document === 'language_certificate') return 'language_test';
 if (reason === 'explicit_exclusion_applies' || reason === 'missing_exclusion_evidence') return 'status_document';
 if (/language|test|band|section/.test(String(reason)) || type === 'ielts_academic' || type === 'toefl_ibt' || type === 'any_of') return 'language_test';
 if (/degree/.test(String(reason)) || type === 'minimum_degree') return 'degree_document';
 if (/gpa|academic/.test(String(reason)) || type === 'academic_minimum') return 'academic_record';
 return 'requirement_confirmation';
}

function safeUrl(value) {
 try {
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
 } catch {
  return null;
 }
}

function excerptOf(value) {
 return typeof value === 'string' ? value.trim().slice(0, 2000) : '';
}

const shortText = (value, max = 120) => typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null;

// One step per reviewed guidance action. `condition` is the part of the action
// that must still be true for a completed checkbox to mean anything; a
// reassessment that changes the evidence or the trigger starts the step over.
export function guidanceSteps({qualificationActions, languageGuidance} = {}) {
 const steps = [];
 const add = (kind, code, action) => {
  if (typeof code !== 'string' || !GUIDANCE_CODE.test(code)) return;
  const id = GUIDANCE_PREFIXES[kind] + code;
  if (!GUIDANCE_STEP.test(id) || steps.some(step => step.id === id)) return;
  const requiredEvidence = shortText(action.requiredEvidence);
  const reassessWhen = shortText(action.reassessWhen);
  steps.push({
   id,
   requirementId: null,
   actionCode: code,
   kind,
   sourceUrl: safeUrl(action.sourceUrl ?? action.source?.url),
   requiredEvidence,
   reassessWhen,
   condition: [code, requiredEvidence, reassessWhen].join('|')
  });
 };
 for (const action of Array.isArray(qualificationActions) ? qualificationActions.slice(0, 16) : []) {
  if (action && typeof action === 'object') add('qualification', action.code, action);
 }
 if (languageGuidance && typeof languageGuidance === 'object' && !Array.isArray(languageGuidance)) {
  add('language', languageGuidance.barrier, languageGuidance);
 }
 return steps;
}

function isoDay(value, now) {
 if (typeof value === 'string' && Number.isFinite(Date.parse(value))) return new Date(value).toISOString();
 return now.toISOString();
}

function statusesOf(plan) {
 return plan.requirements.map(requirement => [requirement.id, requirement.status]);
}

// `evaluatedAt` can be supplied by the caller, but an unparsable value must not
// produce an "Invalid Date" that later breaks date formatting.
export function buildAssessmentPlan(input, { now = new Date() } = {}) {
 const { scholarshipId, title, results, summary, coverage, evaluatedAt, sourceDigest } = input ?? {};
 if (typeof scholarshipId !== 'string' || !ID.test(scholarshipId)) return null;
 if (!Array.isArray(results) || results.length === 0 || results.length > 100) return null;
 const requirements = [];
 for (const [index, result] of results.entries()) {
  if (!result || typeof result !== 'object') return null;
  const id = result.requirementId;
  if (typeof id !== 'string' || !ID.test(id)) return null;
  if (!STATUSES.has(result.status)) return null;
  const reason = typeof result.reason === 'string' ? result.reason.slice(0, 120) : 'reviewed_rule_comparison';
  const type = typeof result.type === 'string' ? result.type.slice(0, 40) : null;
  const actionCode = actionFor(reason, result.status, type);
  requirements.push({
   id,
   status: result.status,
   reason,
   type,
   sourceUrl: safeUrl(result.source?.url ?? input.sourceUrl),
   excerpt: excerptOf(result.source?.excerpt),
   actionCode,
   evidenceKind: actionCode ? evidenceFor(reason, type, result.document ?? null) : null,
   uncertain: result.status === 'unknown',
   order: index
  });
 }
 const bars = requirements
  .filter(requirement => requirement.actionCode)
  .sort((a, b) =>
   (ACTION_PRIORITY[a.actionCode] ?? 99) - (ACTION_PRIORITY[b.actionCode] ?? 99) ||
   a.order - b.order)
  .map(({ order, ...barrier }) => ({
   ...barrier,
   priority: ACTION_PRIORITY[barrier.actionCode] ?? 99
  }));
 const counts = {
  total: requirements.length,
  met: requirements.filter(requirement => requirement.status === 'met').length,
  notMet: requirements.filter(requirement => requirement.status === 'not_met').length,
  unknown: requirements.filter(requirement => requirement.status === 'unknown').length
 };
 const computed = counts.notMet ? 'not_met' : counts.unknown ? 'unknown' : 'met';
 const guidance = guidanceSteps(input);
 return {
  version: 1,
  scholarshipId,
  title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 200) : null,
  sourceUrl: safeUrl(input.sourceUrl) ?? requirements.find(requirement => requirement.sourceUrl)?.sourceUrl ?? null,
  sourceDigest: typeof sourceDigest === 'string' && /^[a-f0-9]{64}$/.test(sourceDigest) ? sourceDigest : null,
  evaluatedAt: isoDay(evaluatedAt, now),
  // A coverage downgrade from the catalog is preserved: an enumerated "met"
  // that the catalog marks incomplete stays unknown for the student too.
  summary: STATUSES.has(summary) ? summary : computed,
  enumeratedSummary: computed,
  coverage: typeof coverage === 'string' ? coverage.slice(0, 60) : null,
  counts,
  requirements,
  barriers: bars,
  nextAction: bars[0]?.id ?? null,
  // Requirement preparation steps and durable guidance steps share one list so
  // progress, storage and sync treat them identically. Guidance ids are
  // namespaced by kind, so a requirement and a qualification action can never
  // collide even when they share a code.
  steps: [
   ...bars.map(barrier => ({ id: barrier.id + ':' + barrier.actionCode, requirementId: barrier.id, actionCode: barrier.actionCode })),
   ...guidance
  ],
  guidance: {
   qualification: guidance.filter(step => step.kind === 'qualification').length,
   language: guidance.filter(step => step.kind === 'language').length
  },
  requiresHumanReview: true
 };
}

// Compares two evaluations without assuming they describe the same source. A
// changed digest is reported separately so a "newly met" claim is never
// attached to a requirement the institution has since rewritten.
export function reassess(previous, next) {
 const before = previous && (Array.isArray(previous.results)
  ? new Map(previous.results.filter(item => item && typeof item.requirementId === 'string').map(item => [item.requirementId, item.status]))
  : new Map(Object.entries(previous.statuses ?? {})));
 const after = next && (Array.isArray(next.requirements)
  ? new Map(statusesOf(next))
  : new Map(Array.isArray(next.results)
   ? next.results.filter(item => item && typeof item.requirementId === 'string').map(item => [item.requirementId, item.status])
   : Object.entries(next.statuses ?? {})));
 const improved = [];
 const worsened = [];
 const unchanged = [];
 const added = [];
 for (const [id, status] of after) {
  if (!before.has(id)) { added.push(id); continue; }
  const was = before.get(id);
  if (was === status) unchanged.push(id);
  else if (status === 'met') improved.push(id);
  // Any other change needs the student's attention: met to anything, unknown
  // to not_met (a barrier is now established) and not_met to unknown (the
  // evidence no longer settles it).
  else worsened.push(id);
 }
 const removed = [...before.keys()].filter(id => !after.has(id));
 const previousDigest = previous?.sourceDigest ?? null;
 const nextDigest = next?.sourceDigest ?? null;
 return {
  improved,
  worsened,
  added,
  removed,
  unchanged,
  sourceChanged: !!(previousDigest && nextDigest && previousDigest !== nextDigest),
  changed: improved.length + worsened.length + added.length + removed.length > 0
 };
}

// Steps are the preparation record. Nothing is submitted from here, so a
// completed step is a note the student made, never proof of an application.
export function planProgress(plan, done = []) {
 const finished = new Set(Array.isArray(done) ? done.filter(id => typeof id === 'string') : []);
 const steps = Array.isArray(plan?.steps) ? plan.steps : [];
 const completed = steps.filter(step => finished.has(step.id)).length;
 return { completed, total: steps.length, complete: steps.length > 0 && completed === steps.length };
}

// A stored plan is only as trustworthy as its shape. Anything malformed is
// rejected whole rather than rendered with a missing barrier.
export function isAssessmentPlan(plan) {
 if (!plan || typeof plan !== 'object' || Array.isArray(plan)) return false;
 if (plan.version !== 1) return false;
 if (typeof plan.scholarshipId !== 'string' || !ID.test(plan.scholarshipId)) return false;
 if (!Number.isFinite(Date.parse(plan.evaluatedAt))) return false;
 if (!Array.isArray(plan.requirements) || !plan.requirements.length) return false;
 if (!plan.requirements.every(requirement => requirement && typeof requirement.id === 'string' &&
  STATUSES.has(requirement.status) && Array.isArray(plan.barriers))) return false;
 if (!Array.isArray(plan.steps)) return false;
 if (!plan.counts || plan.counts.total !== plan.requirements.length) return false;
 return true;
}
