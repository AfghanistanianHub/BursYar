import assert from 'node:assert/strict';
import test from 'node:test';
import {buildReadiness, degreeLevel, profileFacts, recommendLeads} from '../src/dashboard-progress.js';
import {researchScholarships} from '../src/research-catalog.js';

const fact = value => ({value, origin: 'document', verificationStatus: 'unverified'});

test('degree wording normalises to catalog levels', () => {
 assert.equal(degreeLevel('Master of Science'), 'master');
 assert.equal(degreeLevel('M.Sc'), 'master');
 assert.equal(degreeLevel('Bachelor of Arts'), 'bachelor');
 assert.equal(degreeLevel('PhD'), 'doctorate');
 assert.equal(degreeLevel('Diploma in English'), null);
 assert.equal(degreeLevel(''), null);
});

test('only stated profile values count as saved facts', () => {
 const facts = profileFacts({degree: fact('BSc'), gpa: fact(''), test: null, other: fact(3.7)});
 assert.deepEqual(facts.map(item => item.key), ['degree', 'other']);
 assert.deepEqual(profileFacts(null), []);
});

test('readiness stays unknown until the document list answers', () => {
 const pending = buildReadiness({profile: {degree: fact('BSc')}, documents: undefined, assessment: false, savedCount: 0});
 assert.equal(pending.steps[1].state, 'unknown');
 // Loading document state must never read as "add a document"; the assessment
 // is a legitimate step the reader can take while the list answers.
 assert.equal(pending.next, 'assessment');
 // An unanswered profile request is unknown too, not "no profile".
 const loadingProfile = buildReadiness({profile: {}, profileState: 'loading', documents: {total: 0, pending: 0}, assessment: false, savedCount: 0});
 assert.equal(loadingProfile.steps[0].state, 'unknown');
 const empty = buildReadiness({profile: {}, documents: {total: 0, pending: 0}, assessment: false, savedCount: 0});
 assert.equal(empty.next, 'profile');
 assert.equal(empty.done, 0);
 // Reviewing the pending document is what fills the empty profile, so it wins.
 const reviewFirst = buildReadiness({profile: {}, documents: {total: 1, pending: 1}, assessment: false, savedCount: 0});
 assert.equal(reviewFirst.next, 'documents');
 assert.equal(reviewFirst.steps[0].state, 'not_started');
});

test('the first unfinished step is the next action and review outranks a ready assessment', () => {
 const ready = buildReadiness({
  profile: {degree: fact('BSc'), gpa: fact('3.5')},
  documents: {total: 2, pending: 0},
  assessment: true,
  savedCount: 1
 });
 assert.equal(ready.next, null);
 assert.equal(ready.done, 4);
 const review = buildReadiness({profile: {degree: fact('BSc')}, documents: {total: 2, pending: 1}, assessment: true, savedCount: 0});
 assert.equal(review.next, 'documents');
 assert.equal(review.steps[1].state, 'next');
 const assess = buildReadiness({profile: {degree: fact('BSc')}, documents: {total: 1, pending: 0}, assessment: false, savedCount: 0});
 assert.equal(assess.next, 'assessment');
});

test('leads match only the saved level and drop past deadlines', () => {
 const now = new Date('2026-11-29T00:00:00Z');
 const leads = recommendLeads(researchScholarships, {degree: fact('MSc')}, {now, limit: 3});
 assert.equal(leads.level, 'master');
 assert.ok(leads.rows.length > 0);
 assert.ok(leads.rows.length <= 3);
 for (const row of leads.rows) {
  const source = researchScholarships.find(item => item.id === row.id);
  assert.ok(source.degrees.includes('master'));
  assert.notEqual(row.deadlineState, 'past');
 }
 const past = recommendLeads(researchScholarships.map(row => ({
  ...row, degrees: ['master'], deadline: '2020-01-01', lastCheckedAt: '2026-11-01'
 })), {degree: fact('MSc')}, {now});
 assert.equal(past.total, 0, 'an expired lead is never recommended');
 assert.equal(past.rows.length, 0);
});

test('a doctorate profile matches catalog rows written as phd', () => {
 const now = new Date('2026-11-29T00:00:00Z');
 const leads = recommendLeads(researchScholarships, {degree: fact('PhD')}, {now, limit: 10});
 assert.equal(leads.level, 'doctorate');
 assert.ok(leads.rows.length > 0, 'a doctorate must not lose every lead to a spelling difference');
 assert.ok(leads.rows.some(row => researchScholarships.find(item => item.id === row.id).degrees.includes('phd')));
});

test('without a stated level there are no leads, not a guessed list', () => {
 const leads = recommendLeads(researchScholarships, {gpa: fact('3.9')});
 assert.equal(leads.level, null);
 assert.deepEqual(leads.rows, []);
 assert.equal(leads.total, 0);
});

test('a failed profile or document request reads as unavailable, not as still checking', () => {
 const failed = buildReadiness({profile: null, documents: null, assessment: false, savedCount: 0, profileState: 'error'});
 assert.equal(failed.steps[0].state, 'unavailable');
 assert.equal(failed.steps[1].state, 'unavailable');
 assert.equal(failed.unavailable, true);
 assert.equal(failed.next, 'assessment', 'an unavailable step is never offered as the next action');
 assert.equal(buildReadiness({profile: null, documents: undefined, profileState: 'loading'}).steps[0].state, 'unknown');
 assert.equal(buildReadiness({profile: null, documents: undefined, profileState: 'unavailable'}).steps[0].state, 'unavailable');
});
