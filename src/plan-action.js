// The next step an assessment writes into PathFinder, and the actions that turn
// it into part of the student's own plan. A task added here is the student's
// to-do entry: it is never evidence and never changes a requirement.
import {awaitAccount} from './account-scope.js';
import {planEntry, updatePlan} from './plan-store.js';
import {addTask, MAX_TASK_NOTE, MAX_TASKS, tasksOf} from './plan-record.js';

// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).
export const planActionCopy = {
 en: {
  add: 'Add this step to my plan', open: 'Open your application plan',
  added: 'Added to your own tasks. Saved on this device; not synced yet.',
  exists: 'This step is already in your own tasks.',
  full: 'Your plan already has 20 tasks. Remove one before adding another.',
  failed: 'This step could not be added. Open your plan and try again.',
  tasks: {met: 'Confirm the current requirements', not_met: 'Ask about the requirement I do not meet', unknown: 'Resolve missing or unclear evidence'}
 },
 fa: {
  add: 'افزودن این گام به پلان من', open: 'باز کردن پلان درخواست',
  added: 'به کارهای خودتان اضافه شد. در این دستگاه ذخیره است؛ هنوز همگام نشده.',
  exists: 'این گام از قبل در کارهای شما هست.',
  full: 'پلان شما ۲۰ کار دارد. پیش از افزودن، یکی را حذف کنید.',
  failed: 'این گام اضافه نشد. پلان را باز کنید و دوباره تلاش کنید.',
  tasks: {met: 'تأیید شرایط فعلی', not_met: 'پرسش دربارهٔ شرطی که برآورده نکرده‌ام', unknown: 'رفع شواهد ناقص یا نامشخص'}
 },
 ps: {
  add: 'دا ګام زما پلان ته زیات کړئ', open: 'د غوښتنلیک پلان پرانیزئ',
  added: 'ستاسو خپلو کارونو ته زیات شو. په دې وسیله ساتل شوی؛ لا همغږی شوی نه دی.',
  exists: 'دا ګام مخکې ستاسو په کارونو کې شته.',
  full: 'ستاسو پلان ۲۰ کارونه لري. د زیاتولو مخکې یو لرې کړئ.',
  failed: 'دا ګام زیات نه شو. پلان پرانیزئ او بیا هڅه وکړئ.',
  tasks: {met: 'اوسني رسمي شرطونه تایید کړئ', not_met: 'د هغه شرط پوښتنه چې نه یې پوره کوم', unknown: 'نیمګړي یا ناڅرګند شواهد حل کړئ'}
 }
};

const deviceStorage = () => { try { return localStorage; } catch { return null; } };
// "Next:" labels the sentence on screen; inside a task note it is noise.
export const stepNote = text => String(text).replace(/^[^:؛.]{1,20}:\s*/u, '').slice(0, MAX_TASK_NOTE);

export async function addStepToPlan(scholarshipId, text, language = 'en') {
 const t = planActionCopy[language] ?? planActionCopy.en;
 const owner = await awaitAccount();
 const entry = owner ? planEntry(deviceStorage(), owner, scholarshipId) : null;
 if (!entry) return 'failed';
 const summary = entry.record.plan.summary;
 const title = t.tasks[summary] ?? t.tasks.unknown;
 const tasks = tasksOf(entry.record);
 // The same step in another language is still the same step.
 const titles = Object.values(planActionCopy).map(copy => copy.tasks[summary] ?? copy.tasks.unknown);
 if (tasks.some(task => titles.includes(task.title))) return 'exists';
 if (tasks.length >= MAX_TASKS) return 'full';
 const result = updatePlan(deviceStorage(), owner, scholarshipId, record => addTask(record, {title, note: stepNote(text)}));
 if (!result.ok) return 'failed';
 document.dispatchEvent(new CustomEvent('bursyar:plan'));
 return 'added';
}

export function mountPlanAction(root, {scholarshipId, text, language}) {
 const t = planActionCopy[language] ?? planActionCopy.en;
 const row = document.createElement('div');
 row.className = 'local-actions plan-action';
 const add = document.createElement('button');
 add.type = 'button';
 add.className = 'primary-link';
 add.textContent = t.add;
 const open = document.createElement('a');
 open.className = 'local-link';
 open.href = '#dashboard/assessments';
 open.textContent = t.open;
 open.addEventListener('click', () => document.dispatchEvent(new CustomEvent('bursyar:open-plan', {detail: scholarshipId})));
 const status = document.createElement('p');
 status.setAttribute('role', 'status');
 add.addEventListener('click', async () => {
  status.textContent = t[await addStepToPlan(scholarshipId, text, language)];
 });
 row.append(add, open);
 root.append(row, status);
}
