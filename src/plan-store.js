// Application plans live on this device, namespaced per account. The device is
// the privacy boundary: nothing here is uploaded, and a second account on the
// same browser cannot read the first account's plans because the storage key
// differs. `accountId` is the signed-in uid, which the browser already holds;
// it scopes storage and is never sent anywhere by this module.
import {isAssessmentPlan} from './assessment-plan.js';

export const PLAN_STORAGE_PREFIX = 'bursyar:application-plans:v1:';
export const MAX_PLANS = 12;

const isStorage = storage => storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function';
export function planStorageKey(accountId) {
 if (typeof accountId !== 'string' || !accountId.trim()) return null;
 return PLAN_STORAGE_PREFIX + encodeURIComponent(accountId);
}

const isDone = value => Array.isArray(value) && value.every(id => typeof id === 'string' && id.length <= 160);

function isEntry(entry) {
 if (!entry || typeof entry !== 'object') return false;
 if (!isAssessmentPlan(entry.plan)) return false;
 if (!isDone(entry.done)) return false;
 const previous = entry.previousStatuses;
 if (previous !== undefined) {
  if (!previous || typeof previous !== 'object' || Array.isArray(previous)) return false;
  // Only the engine's three statuses are admissible; an invented status would
  // let a corrupted entry invent a requirement outcome.
  if (!Object.values(previous).every(status => ['met', 'not_met', 'unknown'].includes(status))) return false;
 }
 return true;
}

function read(storage, accountId) {
 const key = planStorageKey(accountId);
 if (!key || !isStorage(storage)) return {entries: [], state: 'unavailable'};
 let raw;
 try { raw = storage.getItem(key); }
 catch { return {entries: [], state: 'unavailable'}; }
 if (raw === null || raw === undefined) return {entries: [], state: 'empty'};
 try {
  const parsed = JSON.parse(raw);
  // A foreign or future-shaped record is left untouched, not overwritten.
  if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.entries)) return {entries: [], state: 'invalid'};
  return {entries: parsed.entries.filter(isEntry).slice(0, MAX_PLANS), state: 'ok'};
 } catch {
  return {entries: [], state: 'invalid'};
 }
}

function write(storage, accountId, entries) {
 const key = planStorageKey(accountId);
 if (!key || !isStorage(storage)) return false;
 try {
  storage.setItem(key, JSON.stringify({version: 1, entries: entries.slice(0, MAX_PLANS)}));
  return true;
 } catch {
  // Quota or a blocked storage partition: the caller keeps its in-memory view
  // and the interface says the plan could not be saved.
  return false;
 }
}

export function loadPlans(storage, accountId) {
 const {entries, state} = read(storage, accountId);
 return {entries: entries.map(entry => structuredClone(entry)), state};
}

const statusMap = plan => Object.fromEntries(plan.requirements.map(requirement => [requirement.id, requirement.status]));

// Saving an assessment keeps the previous statuses so the interface can say
// what changed. Re-saving the very same evaluation must not collapse that
// history into "no change", so the earlier snapshot is carried forward.
export function savePlan(storage, accountId, plan) {
 if (!isAssessmentPlan(plan)) return {ok: false, entries: read(storage, accountId).entries};
 const {entries} = read(storage, accountId);
 const index = entries.findIndex(entry => entry.plan.scholarshipId === plan.scholarshipId);
 const existing = index >= 0 ? entries[index] : null;
 const sameEvaluation = existing?.plan.evaluatedAt === plan.evaluatedAt;
 const stepIds = new Set(plan.steps.map(step => step.id));
 const entry = {
  plan: structuredClone(plan),
  done: (existing?.done ?? []).filter(id => stepIds.has(id)),
  previousStatuses: sameEvaluation ? existing?.previousStatuses : existing ? statusMap(existing.plan) : undefined,
  previousDigest: sameEvaluation ? existing?.previousDigest : existing?.plan.sourceDigest ?? undefined,
  previousAt: sameEvaluation ? existing?.previousAt : existing?.plan.evaluatedAt
 };
 const next = [entry, ...entries.filter((_, position) => position !== index)];
 const ok = write(storage, accountId, next);
 return {ok, replaced: !!existing, previous: existing?.plan ?? null, entries: next};
}

export function removePlan(storage, accountId, scholarshipId) {
 const {entries} = read(storage, accountId);
 const next = entries.filter(entry => entry.plan.scholarshipId !== scholarshipId);
 const ok = write(storage, accountId, next);
 return {ok, removed: next.length !== entries.length, entries: next};
}

export function clearPlans(storage, accountId) {
 const {entries} = read(storage, accountId);
 const ok = write(storage, accountId, []);
 return {ok, removed: entries.length, entries: []};
}

// A preparation step is a note the student made. Unknown steps and foreign
// plate ids are ignored rather than creating state for a plan that no longer
// lists that requirement.
export function setPlanStep(storage, accountId, scholarshipId, stepId, done) {
 const {entries} = read(storage, accountId);
 let changed = false;
 const next = entries.map(entry => {
  if (entry.plan.scholarshipId !== scholarshipId) return entry;
  if (!entry.plan.steps.some(step => step.id === stepId)) return entry;
  const set = new Set(entry.done);
  if (done) set.add(stepId); else set.delete(stepId);
  changed = set.size !== entry.done.length;
  return {...entry, done: [...set]};
 });
 if (!changed) return {ok: false, entries};
 return {ok: write(storage, accountId, next), entries: next};
}

export function planEntry(storage, accountId, scholarshipId) {
 return read(storage, accountId).entries.find(entry => entry.plan.scholarshipId === scholarshipId) ?? null;
}
