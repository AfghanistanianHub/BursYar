// The management surface of one application record.
//
// Everything here is the student's own bookkeeping: a deadline copied from the
// page they read, a status they set, notes they wrote, a history of what
// changed. BursYar submits nothing and confirms nothing; the copy says so
// beside the status control.
import {
 PLAN_STATUSES, addNote, applicationUrgency, isCalendarDate, isDeadline, removeNote, withDeadline, withStatus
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
  date.textContent = formatDate(record.deadline.date + 'T00:00:00.000Z', language);
  shown.append(date, ' ');
  const source = document.createElement('span');
  source.textContent = record.deadline.source === 'catalog' ? t.planDeadlineCatalog : t.planDeadlineStudent;
  shown.append(source);
  if (record.deadline.sourceUrl) {
   const link = document.createElement('a');
   link.className = 'dashboard-plan-source';
   link.href = record.deadline.sourceUrl;
   link.target = '_blank';
   link.rel = 'noopener noreferrer';
   link.textContent = t.leadsSource;
   shown.append(' ', link);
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
 dateInput.value = record.deadline?.date ?? '';
 const urlInput = document.createElement('input');
 urlInput.type = 'url';
 urlInput.id = urlId;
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
  input.value = '';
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
 const index = {done: 0, status: 1, statusSetAt: 2, deadline: 3, notes: 4, plan: 5, delete: 6, deleted: 6}[record.conflict.field] ?? 0;
 const fieldLabel = Array.isArray(t.planConflictField) ? t.planConflictField[index] : String(t.planConflictField);
 text.textContent = `${t.planSyncConflict} (${fieldLabel})`;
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
 wrapper.append(
  statusSelect(record, options),
  deadlineBlock(record, options),
  notesBlock(record, options),
  historyBlock(record, options)
 );
 container.append(wrapper);
 return wrapper;
}


