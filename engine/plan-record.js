// Server-side validation for a stored application-plan record.
//
// The server must never trust a client's shape: a malformed record could claim
// a deadline that does not exist, invent an application status, or smuggle an
// unbounded blob into the owner snapshot. This module is deliberately
// independent of the browser modules so the storage layer has no UI
// dependency, and it is intentionally stricter than the reader: anything it
// cannot verify is rejected whole.
export const PLAN_RECORD_SCHEMA = 1;
export const PLAN_STATUSES = Object.freeze(['preparing', 'submitted', 'admission_confirmed']);
export const MAX_PLAN_BYTES = 32 * 1024;
export const MAX_PLAN_NOTES = 20;
export const MAX_PLAN_HISTORY = 40;
export const MAX_ACTIVE_PLANS = 12;
// Plans share the owner snapshot with the documents. A single plan is bounded
// above; this bounds all live plans together so a plan write can never push the
// snapshot past the storage layer's hard ceiling.
export const MAX_PLANS_BYTES = 200 * 1024;
// A deletion is a tombstone another device can still observe. Pruning by count
// alone would let a long-offline device resurrect a plan the student deleted,
// so tombstones are kept for a retention window and only trimmed beyond it.
export const TOMBSTONE_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
export const MAX_TOMBSTONES = 40;
export const MAX_PLAN_TASKS = 20;
const TASK_STATES = ['open', 'in_progress', 'done'];
const TASK_ID = /^task-[a-zA-Z0-9_-]{1,70}$/;

const ID = /^[a-zA-Z0-9_-]{1,80}$/;
// Preparation step ids are `requirement:action` (see assessment-plan.js), so a
// colon is part of the grammar. Requirement ids keep the stricter form.
const STEP_ID = /^[a-zA-Z0-9_:-]{1,160}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[a-f0-9-]{36}$/;
const STATUS = new Set(['met', 'not_met', 'unknown']);
const HISTORY_KINDS = new Set(['assessed', 'reassessed', 'step', 'status', 'deadline', 'note', 'conflict', 'imported']);

const plain = value => !!value && typeof value === 'object' && !Array.isArray(value);
const iso = value => typeof value === 'string' && value.length >= 20 && value.length <= 40 && Number.isFinite(Date.parse(value));
const shortText = (value, max) => typeof value === 'string' && value.length > 0 && value.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/u.test(value);
const idList = value => Array.isArray(value) && value.length <= 100 && value.every(item => typeof item === 'string' && ID.test(item));
const stepIdList = value => Array.isArray(value) && value.length <= 100 && value.every(item => typeof item === 'string' && STEP_ID.test(item));

// A calendar date that actually exists: 2026-02-30 must not become 2 March.
export function isCalendarDate(value) {
 if (typeof value !== 'string' || !DATE.test(value)) return false;
 const [year, month, day] = value.split('-').map(Number);
 const date = new Date(Date.UTC(year, month - 1, day));
 return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function validPlan(plan, scholarshipId) {
 if (!plain(plan) || plan.version !== 1) return false;
 if (plan.scholarshipId !== scholarshipId) return false;
 if (!Array.isArray(plan.requirements) || plan.requirements.length === 0 || plan.requirements.length > 100) return false;
 if (!plan.requirements.every(item => plain(item) && typeof item.id === 'string' && ID.test(item.id) && STATUS.has(item.status))) return false;
 if (!Array.isArray(plan.steps) || !plan.steps.every(item => plain(item) && typeof item.id === 'string' && STEP_ID.test(item.id))) return false;
 if (!Array.isArray(plan.barriers)) return false;
 if (!plain(plan.counts) || plan.counts.total !== plan.requirements.length) return false;
 if (!iso(plan.evaluatedAt)) return false;
 return true;
}

const cleanText = value => typeof value === 'string' && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/u.test(value);

// Student-owned tasks are optional: a record without the field is a valid older
// record. They are the student's own to-do list and carry no assessment data.
function validTasks(tasks) {
 if (!Array.isArray(tasks) || tasks.length > MAX_PLAN_TASKS) return false;
 if (new Set(tasks.map(task => task?.id)).size !== tasks.length) return false;
 return tasks.every(task => plain(task) && typeof task.id === 'string' && TASK_ID.test(task.id) &&
  shortText(task.title, 100) && task.title === task.title.trim() &&
  TASK_STATES.includes(task.state) &&
  typeof task.note === 'string' && task.note.length <= 300 && cleanText(task.note) &&
  iso(task.createdAt) && iso(task.updatedAt));
}

function validDeadline(deadline) {
 if (deadline === null) return true;
 if (!plain(deadline)) return false;
 if (!isCalendarDate(deadline.date)) return false;
 // A deadline is either copied from the reviewed catalog row (which must carry
 // the page it came from) or entered by the student. There is deliberately no
 // third "inferred" source.
 if (deadline.source === 'catalog') {
  if (deadline.sourceUrl !== null && typeof deadline.sourceUrl !== 'string') return false;
  if (typeof deadline.sourceUrl === 'string') {
   try {
    const url = new URL(deadline.sourceUrl);
    if (url.protocol !== 'https:' || url.username || url.password) return false;
   } catch { return false; }
  }
 } else if (deadline.source !== 'student') return false;
 return iso(deadline.recordedAt);
}

export function isPlanRecord(record) {
 if (!plain(record) || record.schema !== PLAN_RECORD_SCHEMA) return false;
 if (typeof record.scholarshipId !== 'string' || !ID.test(record.scholarshipId)) return false;
 if (!validPlan(record.plan, record.scholarshipId)) return false;
 if (!stepIdList(record.done)) return false;
 if (!PLAN_STATUSES.includes(record.status)) return false;
 if (record.statusSetAt !== null && !iso(record.statusSetAt)) return false;
 if (!validDeadline(record.deadline)) return false;
 if (record.tasks !== undefined && !validTasks(record.tasks)) return false;
 if (!Array.isArray(record.notes) || record.notes.length > MAX_PLAN_NOTES) return false;
 if (!record.notes.every(note => plain(note) && typeof note.id === 'string' && ID.test(note.id) && shortText(note.text, 1000) && iso(note.createdAt))) return false;
 if (!Array.isArray(record.history) || record.history.length > MAX_PLAN_HISTORY) return false;
 if (!record.history.every(entry => plain(entry) && typeof entry.id === 'string' && ID.test(entry.id) && iso(entry.at) && HISTORY_KINDS.has(entry.kind))) return false;
 if (record.conflict !== null) {
  if (!plain(record.conflict) || typeof record.conflict.field !== 'string' || record.conflict.field.length > 40) return false;
  if (!iso(record.conflict.detectedAt)) return false;
  if (!('accountValue' in record.conflict)) return false;
 }
 if (!iso(record.createdAt) || !iso(record.updatedAt)) return false;
 return true;
}

// Idempotency keys and resource ids share one grammar so a route cannot accept
// a malformed identifier that storage later rejects differently.
export function isRequestId(value) {
 return typeof value === 'string' && UUID.test(value);
}

export function isPlanId(value) {
 return typeof value === 'string' && ID.test(value);
}

export function planRecordBytes(record) {
 try { return Buffer.byteLength(JSON.stringify(record)); } catch { return Number.POSITIVE_INFINITY; }
}
