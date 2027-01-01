import {appendUkStudyVisaNotice} from './visa-guidance.js';
// The management surface of one application record.
//
// Everything here is the student's own bookkeeping: a deadline copied from the
// page they read, a status they set, notes they wrote, a history of what
// changed. BursYar submits nothing and confirms nothing; the copy says so
// beside the status control.
import {
 MAX_TASKS, MAX_TASK_NOTE, MAX_TASK_TITLE, PLAN_STATUSES, TASK_STATES, addNote, addTask, applicationUrgency,
 isCalendarDate, isDeadline, isTaskList, removeNote, tasksOf, updateTask, withDeadline, withStatus
} from './plan-record.js';

const escape = value => String(value ?? '');

function labelFor(text, target) {
 const label = document.createElement('label');
 label.textContent = text;
 label.htmlFor = target;
 return label;
}

function accountValueFor(record) {
 const {field, accountValue} = record.conflict;
 if (field === 'status' && PLAN_STATUSES.includes(accountValue)) return {status: accountValue, statusSetAt: null};
 if (field === 'deadline' && (accountValue === null || isDeadline(accountValue))) return {deadline: accountValue};
 if ((field === 'done' || field === 'notes') && Array.isArray(accountValue)) return {[field]: accountValue};
 if (field === 'tasks' && isTaskList(accountValue)) {
  // The marker carries only the tasks that disagreed, so taking the account's
  // version replaces those tasks and leaves every other task alone.
  const theirs = new Map(accountValue.map(task => [task.id, task]));
  return {tasks: tasksOf(record).map(task => theirs.get(task.id) ?? task)};
 }
 return null;
}

function statusSelect(record, {t, commit}) {
 const id = `plan-status-${record.scholarshipId}`;
 const field = document.createElement('p');
 field.className = 'dashboard-plan-field';
 field.append(labelFor(t.planStatusLabel, id));
 const select = document.createElement('select');
 select.id = id;
 for (const status of PLAN_STATUSES) {
  const option = document.createElement('option');
  option.value = status;
  option.textContent = status === 'preparing' ? t.planStatusPreparing : status === 'submitted' ? t.planStatusSubmitted : t.planStatusAdmission;
  option.selected = record.status === status;
  select.append(option);
 }
 select.addEventListener('change', () => commit(current => withStatus(current, select.value)));
 field.append(select);
 const note = document.createElement('span');
 note.className = 'dashboard-plan-field-note';
 note.textContent = t.planStatusNote;
 field.append(note);
 return field;
}

function deadlineBlock(record, {t, language, formatDate, commit, now = new Date()}) {
 const wrapper = document.createElement('div');
 wrapper.className = 'dashboard-plan-field dashboard-plan-deadline';
 const title = document.createElement('p');
 title.className = 'dashboard-plan-field-title';
 title.textContent = t.planDeadlineLabel;
 wrapper.append(title);
 if (record.deadline) {
  const shown = document.createElement('p');
  shown.className = 'dashboard-plan-deadline-value';
  const date = document.createElement('time');
  date.dateTime = record.deadline.date;
  date.dir = 'ltr';
  // A calendar date is formatted as a date-only value in UTC. Appending a
  // midnight timestamp shifted the shown day in western time zones.
  date.textContent = formatDate(record.deadline.date, language);
  const source = document.createElement('span');
  source.className = 'dashboard-plan-deadline-kind';
  source.textContent = record.deadline.source === 'catalog' ? t.planDeadlineCatalog : t.planDeadlineStudent;
  shown.append(date, source);
  if (record.deadline.sourceUrl) {
   const link = document.createElement('a');
   link.className = 'dashboard-plan-source';
   link.href = record.deadline.sourceUrl;
   link.target = '_blank';
   link.rel = 'noopener noreferrer';
   link.textContent = t.leadsSource;
   shown.append(link);
  }
  wrapper.append(shown);
  const urgency = applicationUrgency(record, {now});
  if (urgency === 'passed' || urgency === 'soon') {
   const warning = document.createElement('p');
   warning.className = 'dashboard-plan-field-note dashboard-plan-deadline-warning';
   warning.textContent = urgency === 'passed' ? t.planDeadlinePassed : t.planDeadlineSoon;
   wrapper.append(warning);
  }
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'dashboard-plan-remove';
  clear.textContent = t.planDeadlineClear;
  clear.addEventListener('click', () => commit(current => withDeadline(current, null)));
  wrapper.append(clear);
 } else {
  const none = document.createElement('p');
  none.className = 'dashboard-note';
  none.textContent = t.planDeadlineNone;
  wrapper.append(none);
 }
 // Recording a deadline is always an explicit act. The form stays available
 // after one is recorded so a changed date from the same page can replace it.
 const form = document.createElement('div');
 form.className = 'dashboard-plan-deadline-form';
 const dateId = `plan-deadline-${record.scholarshipId}`;
 const urlId = `plan-deadline-source-${record.scholarshipId}`;
 const dateInput = document.createElement('input');
 dateInput.type = 'date';
 dateInput.id = dateId;
 dateInput.dir = 'ltr';
 dateInput.value = record.deadline?.date ?? '';
 const urlInput = document.createElement('input');
 urlInput.type = 'url';
 urlInput.id = urlId;
 urlInput.dir = 'ltr';
 urlInput.inputMode = 'url';
 urlInput.placeholder = 'https://';
 urlInput.value = record.deadline?.sourceUrl ?? '';
 const hint = document.createElement('p');
 hint.className = 'dashboard-plan-field-note';
 hint.textContent = t.planDeadlineHint;
 const error = document.createElement('p');
 error.className = 'dashboard-plan-field-error';
 error.setAttribute('role', 'alert');
 error.hidden = true;
 const save = document.createElement('button');
 save.type = 'button';
 save.className = 'dashboard-plan-recheck';
 save.textContent = t.planDeadlineSave;
 save.addEventListener('click', () => {
  const value = dateInput.value;
  if (!isCalendarDate(value)) {
   error.textContent = t.planDeadlineInvalid;
   error.hidden = false;
   dateInput.focus();
   return;
  }
  let source = 'student';
  let sourceUrl = null;
  if (urlInput.value.trim()) {
   try {
    const url = new URL(urlInput.value.trim());
    if (url.protocol !== 'https:' || url.username || url.password) throw Error('unsafe');
    source = 'catalog';
    sourceUrl = url.href;
   } catch {
    error.textContent = t.planDeadlineInvalid;
    error.hidden = false;
    urlInput.focus();
    return;
   }
  }
  error.hidden = true;
  commit(current => withDeadline(current, {date: value, source, sourceUrl}));
 });
 form.append(labelFor(t.planDeadlineDate, dateId), dateInput, labelFor(t.planDeadlineSource, urlId), urlInput, hint, save, error);
 wrapper.append(form);
 return wrapper;
}

const TASK_STATE_KEYS = {open: 'planTaskStateOpen', in_progress: 'planTaskStateProgress', done: 'planTaskStateDone'};

// M52-22: each requirement task gets its own evidence-specific heading. The
// heading is derived from the reviewed requirement only; it never changes the
// requirement, its status, its rule or the assessed evidence. When two tasks
// need the same kind of evidence, the quoted requirement gives each heading a
// distinct, truthful cue instead of repeating one generic title.
export function planTaskHeading(barrier, plan, {t = {}, number} = {}) {
 const headings = t.planTaskHeadings ?? {};
 const base = headings[barrier?.evidenceKind] ?? headings.requirement_confirmation ?? 'Institution confirmation';
 const barriers = Array.isArray(plan?.barriers) ? plan.barriers : [];
 const sameKind = barriers.filter(item => item.evidenceKind === barrier?.evidenceKind);
 if (sameKind.length <= 1) return base;
 const excerpt = String(barrier?.excerpt ?? '').replace(/\s+/g, ' ').trim();
 if (excerpt) {
  const cue = excerpt.length > 54 ? `${excerpt.slice(0, 52).trimEnd()}…` : excerpt;
  return `${base}: ${cue}`;
 }
 const position = Math.max(0, sameKind.indexOf(barrier));
 const ordinal = number?.format ? number.format(position + 1) : String(position + 1);
 return `${base} · ${ordinal}`;
}

function taskStateLabel(t, state) {
 return t[TASK_STATE_KEYS[state]] ?? t.planTaskStateOpen;
}

// Personal tasks are the student's own to-do list for this application. They
// are rendered from the record alone and are never mixed with the actions the
// assessment generated; completing one is a note, not evidence.
function tasksBlock(record, {t, commit}) {
 const wrapper = document.createElement('div');
 wrapper.className = 'dashboard-plan-field dashboard-plan-tasks';
 const headingId = `plan-tasks-${record.scholarshipId}`;
 const title = document.createElement('p');
 title.className = 'dashboard-plan-field-title';
 title.id = headingId;
 title.textContent = t.planTasksLabel;
 const hint = document.createElement('p');
 hint.className = 'dashboard-plan-field-note';
 hint.textContent = t.planTasksNote;
 wrapper.append(title, hint);
 const tasks = tasksOf(record);
 if (!tasks.length) {
  const empty = document.createElement('p');
  empty.className = 'dashboard-note';
  empty.textContent = t.planTaskEmpty;
  wrapper.append(empty);
 } else {
  const list = document.createElement('ul');
  list.className = 'dashboard-plan-task-list';
  list.setAttribute('aria-labelledby', headingId);
  for (const task of tasks) list.append(taskItem(record, task, {t, commit}));
  wrapper.append(list);
 }
 const form = document.createElement('div');
 form.className = 'dashboard-plan-task-form';
 const nameId = `plan-task-new-${record.scholarshipId}`;
 const noteId = `plan-task-new-note-${record.scholarshipId}`;
 const name = document.createElement('input');
 name.type = 'text';
 name.id = nameId;
 name.dir = 'auto';
 name.maxLength = MAX_TASK_TITLE;
 const note = document.createElement('input');
 note.type = 'text';
 note.id = noteId;
 note.dir = 'auto';
 note.maxLength = MAX_TASK_NOTE;
 const add = document.createElement('button');
 add.type = 'button';
 add.className = 'dashboard-plan-recheck';
 add.textContent = t.planTaskAdd;
 const error = document.createElement('p');
 error.className = 'dashboard-plan-field-error';
 error.setAttribute('role', 'alert');
 error.hidden = true;
 add.addEventListener('click', () => {
  if (!name.value.trim()) {
   error.textContent = t.planTaskNameRequired;
   error.hidden = false;
   name.focus();
   return;
  }
  if (tasks.length >= MAX_TASKS) {
   error.textContent = t.planTaskLimit;
   error.hidden = false;
   return;
  }
  error.hidden = true;
  commit(current => addTask(current, {title: name.value, note: note.value}), t.planTaskAdded, `#${CSS.escape(nameId)}`);
 });
 form.append(labelFor(t.planTaskName, nameId), name, labelFor(t.planTaskProgress, noteId), note, add, error);
 wrapper.append(form);
 return wrapper;
}

function taskItem(record, task, {t, commit}) {
 const item = document.createElement('li');
 item.className = 'dashboard-plan-task';
 item.dataset.taskId = task.id;
 item.dataset.state = task.state;
 const summary = document.createElement('div');
 summary.className = 'dashboard-plan-task-summary';
 const name = document.createElement('p');
 name.className = 'dashboard-plan-task-title';
 name.dir = 'auto';
 name.textContent = task.title;
 // The state is always spelled out; color and position never carry it alone.
 const state = document.createElement('span');
 state.className = 'dashboard-tag dashboard-plan-task-state';
 state.dataset.state = task.state;
 state.textContent = taskStateLabel(t, task.state);
 summary.append(name, state);
 item.append(summary);
 if (task.note) {
  const progress = document.createElement('p');
  progress.className = 'dashboard-plan-task-note';
  progress.dir = 'auto';
  progress.textContent = task.note;
  item.append(progress);
 }
 const toggle = document.createElement('button');
 toggle.type = 'button';
 toggle.className = 'dashboard-plan-note-remove dashboard-plan-task-toggle';
 toggle.dataset.taskKey = `${task.id}:toggle`;
 toggle.textContent = task.state === 'done' ? t.planTaskMarkOpen : t.planTaskMarkDone;
 toggle.setAttribute('aria-label', `${toggle.textContent}: ${task.title.slice(0, 60)}`);
 toggle.addEventListener('click', () => commit(
  current => updateTask(current, task.id, {state: task.state === 'done' ? 'open' : 'done'}),
  t.planTaskSaved, `[data-task-key="${task.id}:toggle"]`
 ));
 const edit = document.createElement('details');
 edit.className = 'dashboard-plan-task-edit';
 const editSummary = document.createElement('summary');
 editSummary.textContent = t.planTaskEdit;
 editSummary.setAttribute('aria-label', `${t.planTaskEdit}: ${task.title.slice(0, 60)}`);
 const base = `plan-task-${task.id}`;
 const nameInput = document.createElement('input');
 nameInput.type = 'text';
 nameInput.id = `${base}-name`;
 nameInput.dir = 'auto';
 nameInput.maxLength = MAX_TASK_TITLE;
 nameInput.value = task.title;
 const select = document.createElement('select');
 select.id = `${base}-state`;
 for (const value of TASK_STATES) {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = taskStateLabel(t, value);
  option.selected = task.state === value;
  select.append(option);
 }
 const noteInput = document.createElement('input');
 noteInput.type = 'text';
 noteInput.id = `${base}-note`;
 noteInput.dir = 'auto';
 noteInput.maxLength = MAX_TASK_NOTE;
 noteInput.value = task.note;
 const error = document.createElement('p');
 error.className = 'dashboard-plan-field-error';
 error.setAttribute('role', 'alert');
 error.hidden = true;
 const save = document.createElement('button');
 save.type = 'button';
 save.className = 'dashboard-plan-recheck';
 save.textContent = t.planTaskSave;
 save.addEventListener('click', () => {
  if (!nameInput.value.trim()) {
   error.textContent = t.planTaskNameRequired;
   error.hidden = false;
   nameInput.focus();
   return;
  }
  error.hidden = true;
  commit(
   current => updateTask(current, task.id, {title: nameInput.value, state: select.value, note: noteInput.value}),
   t.planTaskSaved, `[data-task-key="${task.id}:toggle"]`
  );
 });
 edit.append(editSummary, labelFor(t.planTaskName, nameInput.id), nameInput, labelFor(t.planTaskStatus, select.id), select,
  labelFor(t.planTaskProgress, noteInput.id), noteInput, save, error);
 item.append(toggle, edit);
 return item;
}

function notesBlock(record, {t, language, formatDate, commit}) {
 const wrapper = document.createElement('div');
 wrapper.className = 'dashboard-plan-field dashboard-plan-notes';
 const title = document.createElement('p');
 title.className = 'dashboard-plan-field-title';
 title.textContent = t.planNotesLabel;
 wrapper.append(title);
 if (!record.notes.length) {
  const empty = document.createElement('p');
  empty.className = 'dashboard-note';
  empty.textContent = t.planNoteEmpty;
  wrapper.append(empty);
 } else {
  const list = document.createElement('ul');
  list.className = 'dashboard-plan-note-list';
  for (const note of record.notes) {
   const item = document.createElement('li');
   const text = document.createElement('p');
   text.dir = 'auto';
   text.textContent = note.text;
   const meta = document.createElement('span');
   meta.className = 'dashboard-plan-field-note';
   meta.textContent = formatDate(note.createdAt, language);
   const remove = document.createElement('button');
   remove.type = 'button';
   remove.className = 'dashboard-plan-note-remove';
   remove.textContent = t.planNoteRemove;
   remove.setAttribute('aria-label', `${t.planNoteRemove}: ${note.text.slice(0, 60)}`);
   remove.addEventListener('click', () => commit(current => removeNote(current, note.id)));
   item.append(text, meta, remove);
   list.append(item);
  }
  wrapper.append(list);
 }
 const form = document.createElement('div');
 form.className = 'dashboard-plan-note-form';
 const noteId = `plan-note-${record.scholarshipId}`;
 const input = document.createElement('textarea');
 input.id = noteId;
 input.dir = 'auto';
 input.rows = 2;
 input.maxLength = 1000;
 input.placeholder = t.planNotePlaceholder;
 const add = document.createElement('button');
 add.type = 'button';
 add.className = 'dashboard-plan-recheck';
 add.textContent = t.planNoteAdd;
 const status = document.createElement('p');
 status.className = 'dashboard-plan-field-error';
 status.setAttribute('role', 'status');
 status.hidden = true;
 add.addEventListener('click', () => {
  const value = input.value.trim();
  if (!value) { input.focus(); return; }
  if (record.notes.length >= 20) { status.textContent = t.planNoteLimit; status.hidden = false; return; }
  status.hidden = true;
  // The text stays in the field until the note is saved: a refused or failed
  // save must not lose what the student wrote. A saved note settles the draft.
  commit(current => addNote(current, value));
 });
 form.append(labelFor(t.planNotesLabel, noteId), input, add, status);
 wrapper.append(form);
 return wrapper;
}

function historyBlock(record, {t, language, formatDate}) {
 const details = document.createElement('details');
 details.className = 'dashboard-plan-history';
 const summary = document.createElement('summary');
 summary.textContent = `${t.planHistoryLabel} (${escape(record.history.length)})`;
 details.append(summary);
 const list = document.createElement('ol');
 const kinds = {
  assessed: t.planHistoryAssessed, reassessed: t.planHistoryReassessed, step: t.planHistoryStep,
  status: t.planHistoryStatus, deadline: t.planHistoryDeadline, note: t.planHistoryNote,
  conflict: t.planHistoryConflict, imported: t.planHistoryImported
 };
 for (const entry of [...record.history].reverse().slice(0, 10)) {
  const item = document.createElement('li');
  const when = document.createElement('time');
  when.dateTime = entry.at;
  when.textContent = formatDate(entry.at, language);
  item.append(when, ` ${kinds[entry.kind] ?? t.planHistoryLabel}`);
  if (entry.kind === 'status' && entry.detail) {
   item.append(`: ${t[entry.detail === 'submitted' ? 'planStatusSubmitted' : entry.detail === 'admission_confirmed' ? 'planStatusAdmission' : 'planStatusPreparing']}`);
  }
  list.append(item);
 }
 details.append(list);
 return details;
}

function conflictBlock(record, {t, language, formatDate, commit}) {
 if (!record.conflict) return null;
 const banner = document.createElement('div');
 banner.className = 'dashboard-plan-conflict';
 banner.setAttribute('role', 'status');
 const text = document.createElement('p');
 const index = {done: 0, status: 1, statusSetAt: 2, deadline: 3, notes: 4, plan: 5, delete: 6, deleted: 6, tasks: 7}[record.conflict.field] ?? 0;
 const fieldLabel = Array.isArray(t.planConflictField) ? t.planConflictField[index] : String(t.planConflictField);
 text.textContent = record.conflict.field === 'capacity' && t.planSyncCapacity ? t.planSyncCapacity : `${t.planSyncConflict} (${fieldLabel})`;
 const meta = document.createElement('p');
 meta.className = 'dashboard-plan-field-note';
 meta.textContent = formatDate(record.conflict.detectedAt, language);
 banner.append(text, meta);
 const apply = accountValueFor(record);
 if (apply) {
  const use = document.createElement('button');
  use.type = 'button';
  use.className = 'dashboard-plan-recheck';
  use.textContent = t.planConflictUse;
  use.addEventListener('click', () => commit(current => ({...current, ...apply, conflict: null, updatedAt: new Date().toISOString()})));
  banner.append(use);
 }
 const keep = document.createElement('button');
 keep.type = 'button';
 keep.className = 'dashboard-plan-note-remove';
 // "Keep mine" on a deleted plan is not a merge: it is the explicit choice to
 // re-create the record in the account, which updatePlan marks confirmNew.
 keep.textContent = record.conflict.field === 'deleted' ? t.planConflictRevive : t.planConflictKeep;
 keep.addEventListener('click', () => commit(current => ({...current, conflict: null, updatedAt: new Date().toISOString()})));
 banner.append(keep);
 return banner;
}

export function renderPlanManagement(container, entry, options) {
 const record = entry.record;
 const wrapper = document.createElement('div');
 wrapper.className = 'dashboard-plan-manage';
 const conflict = conflictBlock(record, options);
 if (conflict) wrapper.append(conflict);
 appendUkStudyVisaNotice(wrapper,record.scholarshipId,options.language);
 wrapper.append(
  statusSelect(record, options),
  deadlineBlock(record, options),
  tasksBlock(record, options),
  notesBlock(record, options),
  historyBlock(record, options)
 );
 container.append(wrapper);
 return wrapper;
}


