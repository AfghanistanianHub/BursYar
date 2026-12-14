// Pure helpers behind the dashboard home. They only read what the account has
// already saved: profile facts, the private document list, the local assessment
// and browser-saved research IDs. Nothing here scores, ranks or infers
// eligibility, and a missing fact stays unknown instead of becoming a "no".
import {researchDeadlineOn, researchDeadlineState, researchFreshness} from './research-catalog.js';

// Degree wording arrives from two places: facts extracted from a document
// ("Master of Science") and the reader's own declaration. Normalise both to the
// catalog's three levels so a match never depends on spelling.
const degreeWords = {
 bachelor: ['bachelor', 'bachelors', 'undergraduate', 'bsc', 'b.sc', 'ba', 'b.a', 'bs', 'b.s'],
 master: ['master', 'masters', 'postgraduate', 'msc', 'm.sc', 'ma', 'm.a', 'mba'],
 doctorate: ['phd', 'ph.d', 'doctorate', 'doctoral', 'doctor']
};
const escape = word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const degreePatterns = Object.entries(degreeWords).map(([level, words]) => [
 level,
 new RegExp(`(^|[^a-z])(${words.map(escape).join('|')})([^a-z]|$)`)
]);
export function degreeLevel(value) {
 const text = String(value ?? '').normalize('NFKC').toLocaleLowerCase('en');
 if (!text.trim()) return null;
 for (const [level, pattern] of degreePatterns) if (pattern.test(text)) return level;
 return null;
}

// A profile fact counts only when it states a value. An empty string, null or
// an object without `value` is an unanswered field, not a saved one.
export function profileFacts(profile) {
 if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return [];
 return Object.entries(profile)
  .filter(([, fact]) => {
   const value = fact && typeof fact === 'object' ? fact.value : fact;
   return value !== undefined && value !== null && String(value).trim() !== '';
  })
  .map(([key, fact]) => ({key, value: fact?.value ?? fact, fact}));
}

export const readinessOrder = ['profile', 'documents', 'assessment', 'shortlist'];

// `documents` is undefined until the library has answered once; that is shown
// as unknown, never as "no documents". The first actionable step becomes the
// primary next action.
export function buildReadiness({profile, documents, assessment, savedCount, profileState = 'ready'} = {}) {
 const facts = profileFacts(profile);
 const total = Number.isFinite(Number(documents?.total)) ? Math.max(0, Number(documents.total)) : null;
 const pending = Number.isFinite(Number(documents?.pending)) ? Math.max(0, Number(documents.pending)) : null;
 const saved = Math.max(0, Number(savedCount) || 0);
 const steps = [
  // Until the profile request answers, an empty fact list means unknown, not an
  // empty profile: claiming "not started" would misdescribe a returning student.
  // A failed or refused request is "unavailable", which the student can retry;
  // it is never shown as still checking or as an empty account.
  {key: 'profile', state: profileState === 'error' || profileState === 'unavailable' ? 'unavailable' : profileState !== 'ready' ? 'unknown' : facts.length ? 'done' : 'not_started', count: facts.length},
  {key: 'documents', state: documents === null ? 'unavailable' : total === null ? 'unknown' : total === 0 ? 'not_started' : pending ? 'next' : 'done', count: total, pending},
  {key: 'assessment', state: assessment ? 'done' : 'not_started'},
  {key: 'shortlist', state: saved ? 'done' : 'not_started', count: saved}
 ];
 // A document waiting for review is the one action that can fill the profile,
  // so it outranks "complete your profile" instead of sending the reader back
  // to the review queue later. Everything else follows the checklist order.
  const next = steps[1].state === 'next'
   ? 'documents'
   : steps.find(step => step.state === 'next' || step.state === 'not_started')?.key ?? null;
 return {
  steps,
  next,
  done: steps.filter(step => step.state === 'done').length,
  started: steps.filter(step => !['not_started', 'unknown', 'unavailable'].includes(step.state)).length,
  unavailable: steps.some(step => step.state === 'unavailable'),
  leadCount: Math.min(facts.filter(fact => ['degree', 'targetDegree'].includes(fact.key)).length, 1)
 };
}

// Research leads are matched by level only. Deadline state is passed through so
// the interface can say "not confirmed" instead of inventing a date, and a
// stale source keeps its warning instead of being presented as current.
export function recommendLeads(rows, profile, {limit = 3, now = new Date()} = {}) {
 const facts = profileFacts(profile);
 const stated = facts.find(fact => fact.key === 'targetDegree')?.value ?? facts.find(fact => fact.key === 'degree')?.value;
 const level = degreeLevel(stated);
 if (!level) return {level: null, rows: [], total: 0};
 // Catalog degrees are written for display ("phd") while a profile states a
 // level ("doctorate"). Compare canonical levels, or a doctorate holder never
 // matches the very rows that accept a doctorate.
 const matching = (Array.isArray(rows) ? rows : []).filter(row =>
  Array.isArray(row?.degrees) && row.degrees.some(value => degreeLevel(value) === level) && researchDeadlineState(row, now) !== 'past');
 matching.sort((a, b) => {
  const left = researchDeadlineOn(a);
  const right = researchDeadlineOn(b);
  if (left && right) return left.localeCompare(right);
  if (left) return -1;
  if (right) return 1;
  return String(a.title ?? '').localeCompare(String(b.title ?? ''));
 });
 const size = Number.isSafeInteger(limit) && limit > 0 ? limit : 3;
 return {
  level,
  total: matching.length,
  rows: matching.slice(0, size).map(row => ({
   id: row.id,
   title: row.title,
   country: row.country,
   provider: row.provider,
   sourceUrl: row.sourceUrl,
   deadline: researchDeadlineOn(row),
   deadlineState: researchDeadlineState(row, now),
   freshness: researchFreshness(row, now)
  }))
 };
}
