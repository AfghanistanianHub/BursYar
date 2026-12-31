// One durable application record per assessed scholarship.
//
// The assessment plan itself is immutable: it is the snapshot of what the
// reviewed source said and what the student's evidence met at that moment. The
// record around it is what changes as the student prepares: preparation steps,
// a self-reported application status, a recorded deadline, their own notes and
// an append-only history. Nothing here submits an application, and a status is
// always the student's own statement, never an institutional confirmation.
import {isAssessmentPlan, planProgress} from './assessment-plan.js';

export const PLAN_RECORD_SCHEMA = 1;
export const PLAN_STATUSES = Object.freeze(['preparing', 'submitted', 'admission_confirmed']);
export const MAX_NOTES = 20;
export const MAX_HISTORY = 40;
export const MAX_NOTE_LENGTH = 1000;
// Student-owned preparation tasks. They are the student's own to-do list: a
// task is never an assessment action and never evidence. A record without the
// `tasks` field is a valid older record that simply has none.
export const TASK_STATES = Object.freeze(['open', 'in_progress', 'done']);
export const MAX_TASKS = 20;
// Bounded so twenty tasks stay well inside the 32 KB account record even when
// every character takes two bytes.
export const MAX_TASK_TITLE = 100;
export const MAX_TASK_NOTE = 300;
export const MAX_RECORD_BYTES = 32 * 1024;

const ID = /^[a-zA-Z0-9_-]{1,80}$/;
// Generated step ids contain a colon and task ids never do, so the two kinds
// of id cannot collide.
const TASK_ID = /^task-[a-zA-Z0-9_-]{1,70}$/;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/u;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DATE = Date.UTC(2200, 0, 1);

function randomId() {
 try {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
 } catch { /* a non-secure context has no randomUUID */ }
 return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

const iso = value => typeof value === 'string' && value.length >= 20 && value.length <= 40 && Number.isFinite(Date.parse(value));
const plain = value => !!value && typeof value === 'object' && !Array.isArray(value);

// A calendar date that exists. 2026-02-30 is rejected rather than rolled over.
export function isCalendarDate(value) {
 if (typeof value !== 'string' || !DATE.test(value)) return false;
 const [year, month, day] = value.split('-').map(Number);
 if (year < 2000 || Date.UTC(year, month - 1, day) >= MAX_DATE) return false;
 const date = new Date(Date.UTC(year, month - 1, day));
 return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function safeHttps(value) {
 if (typeof value !== 'string') return null;
 try {
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
 } catch { return null; }
}

function historyEntry(kind, { now, at, detail } = {}) {
 const entry = { id: randomId(), kind, at: iso(at) ? at : now.toISOString() };
 if (typeof detail === 'string' && detail) entry.detail = detail.slice(0, 200);
 return entry;
}

function trimHistory(history) {
 return history.length <= MAX_HISTORY ? history : history.slice(history.length - MAX_HISTORY);
}

function baseRecord(plan, now) {
 return {
  schema: PLAN_RECORD_SCHEMA,
  scholarshipId: plan.scholarshipId,
  plan: structuredClone(plan),
  done: [],
  // "Preparing" is the only honest default: the student has not told us more.
  status: 'preparing',
  statusSetAt: null,
  deadline: null,
  notes: [],
  history: [historyEntry('assessed', { now, at: plan.evaluatedAt })],
  conflict: null,
  createdAt: now.toISOString(),
  updatedAt: now.toISOString()
 };
}

export function createPlanRecord(plan, { now = new Date() } = {}) {
 if (!isAssessmentPlan(plan)) return null;
 return baseRecord(plan, now);
}

// A v1 entry kept `{plan, done, previousStatuses, previousDigest, previousAt}`.
// The migration preserves every field the student can see, including the
// previous evaluation used for the "since your last assessment" delta.
export function migrateLegacyEntry(entry, { now = new Date() } = {}) {
 if (!plain(entry) || !isAssessmentPlan(entry.plan)) return null;
 const record = baseRecord(entry.plan, now);
 record.done = Array.isArray(entry.done) ? entry.done.filter(id => typeof id === 'string' && id.length <= 160) : [];
 if (plain(entry.previousStatuses) && Object.keys(entry.previousStatuses).length) {
  record.previous = {
   statuses: structuredClone(entry.previousStatuses),
   digest: typeof entry.previousDigest === 'string' ? entry.previousDigest : null,
   at: iso(entry.previousAt) ? entry.previousAt : null
  };
  record.history.push(historyEntry('reassessed', { now, at: record.previous.at ?? entry.plan.evaluatedAt }));
 }
 return record;
}

export function isPlanRecord(value) {
 if (!plain(value) || value.schema !== PLAN_RECORD_SCHEMA) return false;
 if (typeof value.scholarshipId !== 'string' || !ID.test(value.scholarshipId)) return false;
 if (!isAssessmentPlan(value.plan) || value.plan.scholarshipId !== value.scholarshipId) return false;
 if (!Array.isArray(value.done) || value.done.length > 100 || !value.done.every(id => typeof id === 'string' && id.length <= 160)) return false;
 if (!PLAN_STATUSES.includes(value.status)) return false;
 if (value.statusSetAt !== null && !iso(value.statusSetAt)) return false;
 if (!isDeadline(value.deadline)) return false;
 if (!Array.isArray(value.notes) || value.notes.length > MAX_NOTES) return false;
 if (!value.notes.every(note => plain(note) && typeof note.id === 'string' && ID.test(note.id) && typeof note.text === 'string' && note.text.length > 0 && note.text.length <= MAX_NOTE_LENGTH && iso(note.createdAt))) return false;
 if (!Array.isArray(value.history) || value.history.length > MAX_HISTORY) return false;
 if (!value.history.every(item => plain(item) && typeof item.id === 'string' && ID.test(item.id) && iso(item.at) && typeof item.kind === 'string')) return false;
 if (value.conflict !== null && (!plain(value.conflict) || typeof value.conflict.field !== 'string' || !iso(value.conflict.detectedAt))) return false;
 if (value.tasks !== undefined && !isTaskList(value.tasks)) return false;
 if (!iso(value.createdAt) || !iso(value.updatedAt)) return false;
 return true;
}

export function isTask(value) {
 return plain(value) && typeof value.id === 'string' && TASK_ID.test(value.id) &&
  typeof value.title === 'string' && value.title.length > 0 && value.title.length <= MAX_TASK_TITLE && value.title === value.title.trim() && !CONTROL.test(value.title) &&
  TASK_STATES.includes(value.state) &&
  typeof value.note === 'string' && value.note.length <= MAX_TASK_NOTE && !CONTROL.test(value.note) &&
  iso(value.createdAt) && iso(value.updatedAt);
}

export function isTaskList(value) {
 return Array.isArray(value) && value.length <= MAX_TASKS && value.every(isTask) && new Set(value.map(task => task.id)).size === value.length;
}

// An absent field means "no tasks", never "tasks were removed".
export const tasksOf = record => (Array.isArray(record?.tasks) ? record.tasks : []);

export function recordBytes(record) {
 try { return new TextEncoder().encode(JSON.stringify(record)).length; } catch { return Number.POSITIVE_INFINITY; }
}

// The history is the only part of a record that can be shortened without
// losing the student's work. A merge or an older client's write can push a
// record past the account's size limit; dropping the oldest entries brings it
// back under rather than refusing the write.
export function fitRecord(record) {
 if (!plain(record) || !Array.isArray(record.history)) return record;
 let history = record.history;
 let next = record;
 while (recordBytes(next) > MAX_RECORD_BYTES && history.length > 1) {
  history = history.slice(1);
  next = { ...record, history };
 }
 // The account's copy carried on a conflict marker is a convenience for
 // "Use the account version". It gives way before the student's own work does.
 if (recordBytes(next) > MAX_RECORD_BYTES && plain(next.conflict) && next.conflict.accountValue !== null) {
  next = { ...next, conflict: { ...next.conflict, accountValue: null } };
 }
 return next;
}

export function isDeadline(value) {
 if (value === null) return true;
 if (!plain(value) || !isCalendarDate(value.date)) return false;
 if (value.source === 'catalog') {
  if (value.sourceUrl !== null && typeof value.sourceUrl !== 'string') return false;
  if (typeof value.sourceUrl === 'string' && !safeHttps(value.sourceUrl)) return false;
 } else if (value.source !== 'student') return false;
 return iso(value.recordedAt);
}

const touch = (record, now) => ({ ...record, updatedAt: now.toISOString() });

// Status is the student's own report. "Submitted" here never means that BursYar
// or the institution confirmed a submission.
export function withStatus(record, status, { now = new Date() } = {}) {
 if (!isPlanRecord(record) || !PLAN_STATUSES.includes(status) || record.status === status) return record;
 return {
  ...touch(record, now),
  status,
  statusSetAt: now.toISOString(),
  history: trimHistory([...record.history, historyEntry('status', { now, detail: status })])
 };
}

export function addNote(record, text, { now = new Date(), id = randomId() } = {}) {
 const value = typeof text === 'string' ? text.trim() : '';
 if (!isPlanRecord(record) || !value || value.length > MAX_NOTE_LENGTH || record.notes.length >= MAX_NOTES) return record;
 const next = {
  ...touch(record, now),
  notes: [...record.notes, { id, text: value, createdAt: now.toISOString() }],
  history: trimHistory([...record.history, historyEntry('note', { now })])
 };
 return recordBytes(fitRecord(next)) > MAX_RECORD_BYTES ? record : fitRecord(next);
}

export function removeNote(record, noteId, { now = new Date() } = {}) {
 if (!isPlanRecord(record) || !record.notes.some(note => note.id === noteId)) return record;
 return {...touch(record, now), notes: record.notes.filter(note => note.id !== noteId)};
}

// A deadline is recorded, never computed. `source: 'catalog'` is only accepted
// with the reviewed page it came from; otherwise the student is the source.
export function withDeadline(record, deadline, { now = new Date() } = {}) {
 if (!isPlanRecord(record)) return record;
 if (deadline !== null && !isDeadline({...deadline, recordedAt: now.toISOString()})) return record;
 const next = deadline === null ? null : {...deadline, recordedAt: now.toISOString(), sourceUrl: deadline.source === 'catalog' ? safeHttps(deadline.sourceUrl) : null};
 return {
  ...touch(record, now),
  deadline: next,
  history: trimHistory([...record.history, historyEntry('deadline', { now, detail: next ? next.date : 'cleared' })])
 };
}

const squash = value => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');
const cleanNote = value => (typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : '');

// Adding, editing or completing a task touches only `tasks`. It does not read
// or write the assessment, the generated steps or the history of requirement
// changes, so no task state can supply evidence for a requirement.
export function addTask(record, { title, note = '', state = 'open' } = {}, { now = new Date(), id = 'task-' + randomId() } = {}) {
 if (!isPlanRecord(record)) return record;
 const task = { id, title: squash(title), state, note: cleanNote(note), createdAt: now.toISOString(), updatedAt: now.toISOString() };
 const tasks = [...tasksOf(record), task];
 if (!isTaskList(tasks)) return record;
 const next = { ...touch(record, now), tasks };
 return recordBytes(next) > MAX_RECORD_BYTES ? record : next;
}

export function updateTask(record, taskId, patch = {}, { now = new Date() } = {}) {
 if (!isPlanRecord(record) || !plain(patch)) return record;
 const current = tasksOf(record).find(task => task.id === taskId);
 if (!current) return record;
 const merged = {
  ...current,
  ...(patch.title !== undefined ? { title: squash(patch.title) } : {}),
  ...(patch.state !== undefined ? { state: patch.state } : {}),
  ...(patch.note !== undefined ? { note: cleanNote(patch.note) } : {})
 };
 if (merged.title === current.title && merged.state === current.state && merged.note === current.note) return record;
 const tasks = tasksOf(record).map(task => (task.id === taskId ? { ...merged, updatedAt: now.toISOString() } : task));
 if (!isTaskList(tasks)) return record;
 const next = { ...touch(record, now), tasks };
 return recordBytes(next) > MAX_RECORD_BYTES ? record : next;
}

export function withStep(record, stepId, done, { now = new Date() } = {}) {
 if (!isPlanRecord(record)) return record;
 if (!record.plan.steps.some(step => step.id === stepId)) return record;
 const set = new Set(record.done);
 if (done) set.add(stepId); else set.delete(stepId);
 if (set.size === record.done.length) return record;
 return {
  ...touch(record, now),
  done: [...set],
  history: trimHistory([...record.history, historyEntry('step', { now, detail: `${done ? 'done' : 'open'}:${stepId}` })])
 };
}

// A recheck replaces the evaluation only when the new one is valid and belongs
// to the same scholarship. The previous statuses are kept for the delta, and
// the record's own preparation state is untouched.
export function withReassessment(record, plan, { now = new Date() } = {}) {
 if (!isPlanRecord(record) || !isAssessmentPlan(plan) || plan.scholarshipId !== record.scholarshipId) return record;
 // Re-saving the very same evaluation must not collapse the earlier delta into
 // "no change": the previous snapshot is carried forward untouched. The
 // comparison is over the evaluated result, not the clock, so a re-run that
 // genuinely changed an answer is still recorded.
 // The signature covers the preparation steps too: a reassessment can leave
 // every requirement status untouched and still change what the reviewed
 // guidance asks for, and that change must be recorded rather than ignored.
 const signature = value => JSON.stringify([
  value.sourceDigest ?? null, value.summary ?? null,
  value.requirements.map(requirement => [requirement.id, requirement.status]),
  (value.steps ?? []).map(step => [step.id, step.condition ?? step.requiredEvidence ?? null])
 ]);
 if (signature(plan) === signature(record.plan)) return record;
 const previous = {
  statuses: Object.fromEntries(record.plan.requirements.map(requirement => [requirement.id, requirement.status])),
  digest: record.plan.sourceDigest ?? null,
  at: record.plan.evaluatedAt
 };
 const next = {
  ...touch(record, now),
  plan: structuredClone(plan),
  previous
 };
 // A completed step only stays completed while the step means the same thing.
 // A reassessment that drops an action, or changes the evidence it requires,
 // reopens it instead of carrying a stale tick forward. Requirement steps keep
 // their existing behaviour because their id already encodes the action.
 const before = new Map((record.plan.steps ?? []).map(step => [step.id, step.condition ?? null]));
 const kept = record.done.filter(id => {
  const step = plan.steps.find(candidate => candidate.id === id);
  if (!step) {
   // Requirement steps keep their existing behaviour: a completed preparation
   // step stays recorded even when the requirement becomes met. Guidance steps
   // are reopened when the reviewed action disappears.
   const previous = (record.plan.steps ?? []).find(candidate => candidate.id === id);
   return !!previous && !previous.condition && !/^(qualification|language):/.test(id);
  }
  return (before.get(id) ?? null) === (step.condition ?? null);
 });
 next.done = kept;
 const history = [...record.history, historyEntry('reassessed', { now, at: plan.evaluatedAt })];
 if (kept.length !== record.done.length) {
  // The change is visible: nothing was silently un-ticked.
  history.push(historyEntry('reassessed', { now, detail: `reopened:${record.done.length - kept.length}` }));
 }
 return {...next, history: trimHistory(history)};
}

export function withConflict(record, conflict, { now = new Date() } = {}) {
 if (!isPlanRecord(record)) return record;
 const marker = conflict === null ? null : {
  field: String(conflict.field).slice(0, 40),
  accountValue: conflict.accountValue ?? null,
  detectedAt: now.toISOString()
 };
 return {
  ...touch(record, now),
  conflict: marker,
  history: marker ? trimHistory([...record.history, historyEntry('conflict', { now, detail: marker.field })]) : record.history
 };
}

// An imported record keeps its preparation state but starts a new history, so a
// local migration is visible without pretending it was an assessment event.
export function withImportedAt(record, { now = new Date() } = {}) {
 if (!isPlanRecord(record)) return record;
 return {
  ...record,
  history: trimHistory([...record.history, historyEntry('imported', { now })]),
  updatedAt: now.toISOString()
 };
}

// How urgent a recorded deadline is. This is arithmetic on a date the student
// or the reviewed source supplied; it is never an estimate of a deadline and
// "passed" does not claim the opportunity closed.
export function applicationUrgency(record, { now = new Date() } = {}) {
 const date = record?.deadline?.date;
 if (!date || !isCalendarDate(date)) return 'undated';
 const today = now.toISOString().slice(0, 10);
 if (date < today) return 'passed';
 const days = Math.round((Date.parse(date + 'T00:00:00.000Z') - Date.parse(today + 'T00:00:00.000Z')) / 86400000);
 if (days <= 14) return 'soon';
 if (days <= 60) return 'upcoming';
 return 'later';
}

const URGENCY_ORDER = {passed: 0, soon: 1, upcoming: 2, later: 3, undated: 4};

// Deadline-driven order for the application list: the nearest recorded date
// first, undated applications last. Plans without a deadline keep their own
// recency order instead of being hidden.
export function sortByDeadline(entries, { now = new Date() } = {}) {
 return [...(Array.isArray(entries) ? entries : [])].sort((a, b) => {
  const left = applicationUrgency(a?.record, {now});
  const right = applicationUrgency(b?.record, {now});
  if (left !== right) return URGENCY_ORDER[left] - URGENCY_ORDER[right];
  const leftDate = a?.record?.deadline?.date ?? '';
  const rightDate = b?.record?.deadline?.date ?? '';
  if (leftDate !== rightDate) return leftDate < rightDate ? -1 : 1;
  return Date.parse(b?.record?.plan?.evaluatedAt ?? 0) - Date.parse(a?.record?.plan?.evaluatedAt ?? 0);
 });
}

export function recordProgress(record) {
 return planProgress(record?.plan, record?.done ?? []);
}

export function sameRecordContent(a, b) {
 if (!a || !b) return false;
 const strip = value => {
  const {updatedAt, ...rest} = value;
  return JSON.stringify(rest);
 };
 return strip(a) === strip(b);
}

// Fields a three-way merge may combine. The evaluated plan is deliberately not
// in this list: a newer evaluation replaces an older one whole.
export const MERGEABLE_FIELDS = Object.freeze(['done', 'status', 'statusSetAt', 'deadline', 'notes', 'tasks']);
