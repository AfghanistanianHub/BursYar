import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAssessmentPlan} from '../src/assessment-plan.js';
import {
 MAX_HISTORY, MAX_NOTES, PLAN_RECORD_SCHEMA, addNote, applicationUrgency, createPlanRecord, isCalendarDate, isPlanRecord,
 migrateLegacyEntry, removeNote, sortByDeadline, withConflict, withDeadline, withReassessment, withStatus, withStep
} from '../src/plan-record.js';

const now = new Date('2026-11-30T10:00:00.000Z');

const planFor = (scholarshipId = 'clarendon', evaluatedAt = '2026-11-29T00:00:00.000Z', status = 'unknown') => buildAssessmentPlan({
 scholarshipId,
 sourceUrl: 'https://example.edu/award',
 sourceDigest: 'a'.repeat(64),
 evaluatedAt,
 summary: status,
 results: [
  {requirementId: 'degree', status, reason: status === 'met' ? 'degree_comparison' : 'missing_or_unsupported_degree', source: {url: 'https://example.edu/award', excerpt: 'Applicants must hold a bachelor degree.'}},
  {requirementId: 'english', status: 'unknown', reason: 'missing_language_test', source: {url: 'https://example.edu/award', excerpt: 'IELTS Academic 6.5 overall.'}}
 ]
});

test('a new record starts as preparing, with no invented deadline or status', () => {
 const record = createPlanRecord(planFor(), {now});
 assert.equal(record.schema, PLAN_RECORD_SCHEMA);
 assert.equal(record.status, 'preparing');
 assert.equal(record.statusSetAt, null);
 assert.equal(record.deadline, null);
 assert.deepEqual(record.notes, []);
 assert.equal(record.history[0].kind, 'assessed');
 assert.deepEqual(record.done, []);
 assert.ok(isPlanRecord(record));
 assert.equal(createPlanRecord({version: 1}, {now}), null);
});

test('status is the student’s own record and is stamped once', () => {
 const record = createPlanRecord(planFor(), {now});
 const submitted = withStatus(record, 'submitted', {now});
 assert.equal(submitted.status, 'submitted');
 assert.equal(submitted.statusSetAt, now.toISOString());
 assert.deepEqual(submitted.history.at(-1), {...submitted.history.at(-1), kind: 'status', detail: 'submitted'});
 assert.equal(withStatus(submitted, 'submitted', {now}), submitted);
 assert.equal(withStatus(record, 'accepted', {now}), record);
});

test('notes are trimmed, bounded and removable by id', () => {
 let record = createPlanRecord(planFor(), {now});
 record = addNote(record, '  Ask admissions about the transcript scale  ', {now, id: 'note-1'});
 assert.equal(record.notes.length, 1);
 assert.equal(record.notes[0].text, 'Ask admissions about the transcript scale');
 assert.equal(addNote(record, '   ', {now}), record);
 for (let index = 2; index <= MAX_NOTES + 1; index += 1) record = addNote(record, 'note ' + index, {now, id: 'note-' + index});
 assert.equal(record.notes.length, MAX_NOTES);
 const removed = removeNote(record, 'note-1', {now});
 assert.equal(removed.notes.length, MAX_NOTES - 1);
 assert.equal(removeNote(removed, 'note-1', {now}), removed);
});

test('a deadline must be a real calendar date and is never inferred', () => {
 const record = createPlanRecord(planFor(), {now});
 assert.equal(isCalendarDate('2026-02-30'), false);
 assert.equal(isCalendarDate('2026-02-28'), true);
 assert.equal(isCalendarDate('2026-1-4'), false);
 assert.equal(withDeadline(record, {date: '2026-02-30', source: 'student'}, {now}), record);
 const student = withDeadline(record, {date: '2027-01-15', source: 'student'}, {now});
 assert.equal(student.deadline.date, '2027-01-15');
 assert.equal(student.deadline.source, 'student');
 assert.equal(student.deadline.sourceUrl, null);
 // A catalog deadline without a page is not a catalog deadline.
 assert.equal(withDeadline(record, {date: '2027-01-15', source: 'catalog', sourceUrl: null}, {now}).deadline.source, 'catalog');
 assert.equal(withDeadline(record, {date: '2027-01-15', source: 'catalog', sourceUrl: 'http://example.edu'}, {now}), record);
 assert.equal(withDeadline(record, {date: '2027-01-15', source: 'ai_guess'}, {now}), record);
 assert.equal(withDeadline(student, null, {now}).deadline, null);
});

test('only listed preparation steps can change, and history stays bounded', () => {
 const record = createPlanRecord(planFor(), {now});
 const step = record.plan.steps[0];
 assert.equal(withStep(record, 'not-a-step', true, {now}), record);
 const done = withStep(record, step.id, true, {now});
 assert.deepEqual(done.done, [step.id]);
 assert.deepEqual(withStep(done, step.id, false, {now}).done, []);
 let history = record;
 for (let index = 0; index < MAX_HISTORY + 10; index += 1) history = withStatus(history, index % 2 ? 'submitted' : 'preparing', {now});
 assert.equal(history.history.length, MAX_HISTORY);
});

test('a reassessment replaces the evaluation and keeps the previous statuses', () => {
 const record = createPlanRecord(planFor('clarendon', '2026-11-20T00:00:00.000Z'), {now});
 const next = withReassessment(record, planFor('clarendon', '2026-11-29T00:00:00.000Z', 'met'), {now});
 assert.equal(next.plan.evaluatedAt, '2026-11-29T00:00:00.000Z');
 assert.deepEqual(next.previous.statuses, {degree: 'unknown', english: 'unknown'});
 assert.equal(next.previous.digest, 'a'.repeat(64));
 assert.equal(next.history.at(-1).kind, 'reassessed');
 // A different scholarship cannot replace this record.
 assert.equal(withReassessment(record, planFor('other'), {now}), record);
});

test('a conflict marker records the account value without replacing local state', () => {
 const record = createPlanRecord(planFor(), {now});
 const marker = withConflict(record, {field: 'status', accountValue: 'submitted'}, {now});
 assert.equal(marker.conflict.field, 'status');
 assert.equal(marker.conflict.accountValue, 'submitted');
 assert.equal(marker.status, 'preparing');
 assert.equal(withConflict(marker, null, {now}).conflict, null);
});

test('a legacy entry keeps its steps and previous evaluation when migrated', () => {
 const plan = planFor();
 const legacy = {plan, done: [plan.steps[0].id], previousStatuses: {degree: 'unknown'}, previousDigest: 'b'.repeat(64), previousAt: '2026-11-01T00:00:00.000Z'};
 const record = migrateLegacyEntry(legacy, {now});
 assert.equal(record.done.length, 1);
 assert.deepEqual(record.previous.statuses, {degree: 'unknown'});
 assert.equal(record.previous.digest, 'b'.repeat(64));
 assert.equal(record.history.some(item => item.kind === 'reassessed'), true);
 assert.equal(migrateLegacyEntry({plan: {version: 1}, done: []}, {now}), null);
});

test('deadline urgency is arithmetic on the recorded date, never an estimate', () => {
 const record = createPlanRecord(planFor(), {now});
 assert.equal(applicationUrgency(record, {now}), 'undated');
 const at = date => applicationUrgency(withDeadline(record, {date, source: 'student'}, {now}), {now});
 assert.equal(at('2026-11-29'), 'passed');
 assert.equal(at('2026-11-30'), 'soon');
 assert.equal(at('2026-12-14'), 'soon');
 assert.equal(at('2026-12-15'), 'upcoming');
 assert.equal(at('2027-01-29'), 'upcoming');
 assert.equal(at('2027-01-30'), 'later');
});

test('the application list is ordered by recorded deadline with undated plans last', () => {
 const make = (id, date) => {
  const record = createPlanRecord(planFor(id), {now});
  return {record: date ? withDeadline(record, {date, source: 'student'}, {now}) : record, version: 0, serverUpdatedAt: null, base: null};
 };
 const entries = [make('undated-a'), make('later', '2027-06-01'), make('passed', '2026-10-01'), make('soon', '2026-12-02'), make('undated-b')];
 const ordered = sortByDeadline(entries, {now}).map(entry => entry.record.scholarshipId);
 assert.deepEqual(ordered.slice(0, 3), ['passed', 'soon', 'later']);
 assert.deepEqual(ordered.slice(3).sort(), ['undated-a', 'undated-b']);
 // The caller's array is not mutated.
 assert.equal(entries[0].record.scholarshipId, 'undated-a');
});

// --- Student-owned preparation tasks -------------------------------------
import {MAX_TASKS, addTask, isTaskList, tasksOf, updateTask} from '../src/plan-record.js';

const later = new Date('2026-12-01T10:00:00.000Z');

test('a record saved before personal tasks is valid, has none, and can gain one', () => {
 const record = createPlanRecord(planFor(), {now});
 assert.equal('tasks' in record, false);
 assert.deepEqual(tasksOf(record), []);
 const next = addTask(record, {title: 'Portfolio PDF'}, {now: later, id: 'task-portfolio'});
 assert.deepEqual(tasksOf(next).map(task => [task.id, task.title, task.state, task.note]), [['task-portfolio', 'Portfolio PDF', 'open', '']]);
 assert.equal(isPlanRecord(next), true);
 assert.equal('tasks' in record, false, 'the original record is not mutated');
});

test('a task is open, in progress or done with an editable progress note and a stable id', () => {
 let record = addTask(createPlanRecord(planFor(), {now}), {title: '  Portfolio   PDF ', state: 'in_progress', note: '8 of 12 pages drafted'}, {now, id: 'task-portfolio'});
 assert.equal(tasksOf(record)[0].title, 'Portfolio PDF');
 record = updateTask(record, 'task-portfolio', {note: '10 of 12 pages drafted'}, {now: later});
 record = updateTask(record, 'task-portfolio', {state: 'done'}, {now: later});
 const [task] = tasksOf(record);
 assert.deepEqual([task.id, task.state, task.note, task.createdAt, task.updatedAt], ['task-portfolio', 'done', '10 of 12 pages drafted', now.toISOString(), later.toISOString()]);
 // Editing with nothing changed returns the same record, so no write is queued.
 assert.equal(updateTask(record, 'task-portfolio', {note: '10 of 12 pages drafted'}, {now: later}), record);
 assert.equal(updateTask(record, 'task-missing', {note: 'x'}, {now: later}), record);
});

test('invalid tasks are refused and the limits hold', () => {
 const record = createPlanRecord(planFor(), {now});
 assert.equal(addTask(record, {title: '   '}, {now}), record);
 assert.equal(addTask(record, {title: 'x'.repeat(101)}, {now}), record);
 assert.equal(addTask(record, {title: 'ok', state: 'finished'}, {now}), record);
 assert.equal(addTask(record, {title: 'ok', note: 'x'.repeat(301)}, {now}), record);
 assert.equal(addTask(record, {title: 'bad\u0000title'}, {now}), record);
 assert.equal(addTask(record, {title: 'ok'}, {now, id: 'step:with-colon'}), record, 'a task id cannot look like a generated step id');
 let full = record;
 for (let i = 0; i < MAX_TASKS; i += 1) full = addTask(full, {title: `Task ${i}`}, {now, id: `task-${i}`});
 assert.equal(tasksOf(full).length, MAX_TASKS);
 assert.equal(addTask(full, {title: 'one more'}, {now, id: 'task-extra'}), full);
 assert.equal(isTaskList([{id: 'task-a', title: 'A', state: 'open', note: '', createdAt: now.toISOString(), updatedAt: now.toISOString()}, {id: 'task-a', title: 'B', state: 'open', note: '', createdAt: now.toISOString(), updatedAt: now.toISOString()}]), false);
 assert.equal(isPlanRecord({...record, tasks: [{id: 'task-a', title: 'A', state: 'blocked', note: '', createdAt: now.toISOString(), updatedAt: now.toISOString()}]}), false);
});

test('a task never reaches the assessment, the generated steps or the done list', () => {
 const record = addTask(createPlanRecord(planFor(), {now}), {title: 'Housing research'}, {now, id: 'task-housing'});
 const done = updateTask(record, 'task-housing', {state: 'done', note: 'shortlist made'}, {now: later});
 assert.deepEqual(done.plan, record.plan);
 assert.deepEqual(done.done, record.done);
 assert.equal(done.history.length, record.history.length);
 // A task id is not a preparation step, so it cannot be completed as one.
 assert.equal(withStep(done, 'task-housing', true, {now: later}), done);
});

test('a reassessment that changes the generated actions keeps every task and its progress', () => {
 let record = addTask(createPlanRecord(planFor('clarendon', '2026-11-29T00:00:00.000Z', 'unknown'), {now}), {title: 'Portfolio PDF', state: 'in_progress', note: '8 of 12 pages drafted'}, {now, id: 'task-portfolio'});
 record = addTask(record, {title: 'Housing research', state: 'done'}, {now, id: 'task-housing'});
 const stepBefore = record.plan.steps.map(step => step.id);
 const next = withReassessment(record, planFor('clarendon', '2026-12-02T00:00:00.000Z', 'met'), {now: later});
 assert.notDeepEqual(next.plan.steps.map(step => step.id), stepBefore, 'the generated actions changed');
 assert.deepEqual(next.tasks, record.tasks);
 assert.equal(next.previous.statuses.degree, 'unknown');
});
