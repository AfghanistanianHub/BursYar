// Mission 52B dashboard and application-plan regression tests (M52-11, M52-12,
// M52-13, M52-15, M52-17, M52-18, M52-22, M52-23).
// Pure logic and static contract checks; the rendered layout is covered by
// verification/mission52b-dashboard-browser.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildAssessmentPlan} from '../src/assessment-plan.js';
import {planTaskHeading} from '../src/plan-details.js';
import {dashboardCopy} from '../src/dashboard-copy.js';
import {journeyNavCopy} from '../src/journey-navigation.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const planSource = read('src/student-dashboard.js');
const detailsSource = read('src/plan-details.js');
const css = read('src/mission52b-dashboard.css');

function samplePlan() {
  return buildAssessmentPlan({
    scholarshipId: 'mission52b-sample',
    title: 'Sample Scholarship',
    evaluatedAt: '2026-12-28T10:00:00.000Z',
    results: [
      {requirementId: 'deadline', status: 'unknown', type: 'deadline', reason: 'missing_submission_deadline', source: {excerpt: 'Applications close on 31 January 2027.'}},
      {requirementId: 'english', status: 'not_met', type: 'ielts_academic', reason: 'test_thresholds_not_met', source: {excerpt: 'IELTS Academic 7.0 overall with 6.5 in each band.'}},
      {requirementId: 'degree', status: 'unknown', type: 'minimum_degree', reason: 'missing_or_unsupported_degree', source: {excerpt: 'A bachelor degree is required.'}},
      {requirementId: 'deferred', status: 'unknown', type: 'boolean_exclusion', reason: 'missing_exclusion_evidence', source: {excerpt: 'Applicants who hold a deferred graduate offer are not eligible.'}},
      {requirementId: 'continuing', status: 'unknown', type: 'boolean_exclusion', reason: 'missing_exclusion_evidence', source: {excerpt: 'Applicants who continue the same degree are not eligible.'}},
      {requirementId: 'grades', status: 'unknown', type: 'academic_minimum', reason: 'missing_or_unsupported_gpa', source: {excerpt: 'A grade average of 80 percent is required.'}}
    ]
  });
}

test('M52-22: every application-plan barrier gets a non-empty evidence-specific heading', () => {
  const plan = samplePlan();
  assert.ok(plan && plan.barriers.length >= 5);
  for (const language of ['en', 'fa', 'ps']) {
    const t = dashboardCopy[language];
    const headings = plan.barriers.map(barrier => planTaskHeading(barrier, plan, {t}));
    assert.ok(headings.every(text => typeof text === 'string' && text.trim().length > 0));
    const kinds = new Set(plan.barriers.map(barrier => barrier.evidenceKind));
    assert.ok(kinds.size >= 4, 'sample plan must exercise several evidence kinds');
    for (const barrier of plan.barriers) {
      const heading = planTaskHeading(barrier, plan, {t});
      assert.ok(heading.includes(t.planTaskHeadings[barrier.evidenceKind]), `${language}:${barrier.id} names its evidence kind`);
    }
    // Same evidence kind (the two exclusions) still gets distinct, truthful headings.
    assert.equal(new Set(headings).size, headings.length, `${language}: headings are distinct`);
  }
});

test('M52-22: adding task headings does not change requirement data or statuses', () => {
  const plan = samplePlan();
  const before = structuredClone(plan);
  const t = dashboardCopy.en;
  for (const barrier of plan.barriers) planTaskHeading(barrier, plan, {t});
  assert.deepEqual(plan, before, 'headings must be derived, never written into the plan');
  assert.equal(plan.barriers.find(item => item.id === 'english').status, 'not_met');
  assert.equal(plan.barriers.find(item => item.id === 'deadline').actionCode, 'confirm_submission_deadline');
  assert.match(planSource, /const taskHeading = document\.createElement\('h4'\);[\s\S]*?item\.append\(taskHeading\);/);
  assert.match(planSource, /taskHeading\.textContent = planTaskHeading\(barrier, plan, \{t, number\}\);/);
});

test('M52-22: headings fall back safely when a barrier has no excerpt or unknown evidence kind', () => {
  const plan = {barriers: [{evidenceKind: 'unknown_kind'}, {evidenceKind: 'unknown_kind'}]};
  const t = dashboardCopy.en;
  const first = planTaskHeading(plan.barriers[0], plan, {t});
  const second = planTaskHeading(plan.barriers[1], plan, {t});
  assert.equal(first, `${t.planTaskHeadings.requirement_confirmation} · 1`);
  assert.equal(second, `${t.planTaskHeadings.requirement_confirmation} · 2`);
});

test('M52-11: deadline values wrap as units and the date-only value stays on its calendar day', () => {
  assert.match(detailsSource, /date\.textContent = formatDate\(record\.deadline\.date, language\);/);
  assert.doesNotMatch(detailsSource, /record\.deadline\.date \+ 'T00:00:00\.000Z'/);
  assert.match(detailsSource, /source\.className = 'dashboard-plan-deadline-kind';/);
  assert.match(planSource, /class="dashboard-tag dashboard-deadline-tag"><time datetime=/);
  assert.match(planSource, /class="dashboard-deadline-note"/);
  assert.match(css, /\.dashboard-plan-deadline-value\s*\{[\s\S]*?flex-wrap:\s*wrap;/);
  assert.match(css, /\.dashboard-deadline-tag\s*\{[\s\S]*?flex-wrap:\s*wrap;/);
  assert.match(css, /\.dashboard-deadline-note\s*\{[\s\S]*?overflow-wrap:\s*anywhere;/);
});

test('M52-12: English scholarship titles are isolated LTR and start-aligned on RTL pages', () => {
  assert.match(planSource, /title\.className = 'dashboard-scholarship-title';[\s\S]*?title\.lang = 'en';[\s\S]*?title\.dir = 'ltr';/);
  assert.match(planSource, /label\.className = 'dashboard-scholarship-title';[\s\S]*?label\.lang = 'en';[\s\S]*?label\.dir = 'ltr';/);
  assert.match(planSource, /<h3 class="dashboard-scholarship-title" lang="en" dir="ltr">/);
  assert.match(css, /\.dashboard-scholarship-title\s*\{[\s\S]*?direction:\s*ltr;[\s\S]*?unicode-bidi:\s*isolate;[\s\S]*?text-align:\s*start;/);
});

test('M52-13: dashboard dates continue through the shared localized formatter', () => {
  assert.match(planSource, /import \{formatLocalizedDate\} from '\.\/localized-date\.js';/);
  assert.match(planSource, /formatLocalizedDate\(row\.deadline, language\)/);
  assert.match(planSource, /formatLocalizedDate\(item\.uploadedAt, language, \{time: true\}\)/);
  assert.match(planSource, /formatDate: formatLocalizedDate/);
  assert.match(detailsSource, /date\.dir = 'ltr';/);
});

test('M52-15/M52-17: dashboard CSS raises the text floor and the mobile touch target floor', () => {
  assert.match(css, /#student-dashboard\s*\{\s*--text-micro:\s*0\.75rem;\s*\}/);
  assert.match(css, /html:is\(\[lang="fa"\], \[lang="ps"\]\) #student-dashboard\s*\{\s*--text-micro:\s*0\.8125rem;\s*\}/);
  assert.match(css, /#student-dashboard \.dashboard-nav-link\s*\{\s*font-size:\s*max\(0\.75rem, 12px\);\s*\}/);
  assert.match(css, /@media \(max-width: 760px\), \(pointer: coarse\)\s*\{[\s\S]*?min-block-size:\s*44px;/);
  assert.match(css, /\.dashboard-plan-recheck,/);
  assert.match(css, /\.dashboard-plan-action-evidence > summary,/);
  assert.match(css, /\.dashboard-plan-step,/);
});

test('M52-18: dashboard sync and erasure copy uses plain student wording in all languages', () => {
  for (const language of ['en', 'fa', 'ps']) {
    const t = dashboardCopy[language];
    assert.ok(t.savedReconcileBody.includes('{date}'), `${language} keeps the deletion date placeholder`);
    for (const value of Object.values(t.planTaskHeadings)) assert.ok(value.trim().length > 4);
  }
  const en = dashboardCopy.en;
  for (const key of ['savedSyncSynced','savedSyncLocal','savedSyncOffline','savedSyncUnsupported','savedSyncFailed','savedSyncDone','savedReconcileBody','savedReconcileKeep','savedReconcileKeepNote','savedReconcileDiscard','savedReconcileDiscardNote','planSyncSynced','planSyncLocal','planSyncOffline','planSyncUnsupported','planSyncStorageFull','planSyncNow','planSyncing','planSyncDone','planSyncFailed','planSyncCapacity','planUnavailableStorage','planTaskAdded','planTaskSaved']) {
    assert.doesNotMatch(en[key], /\b(sync|synced|syncing|erasure|local storage|storage is full|server)\b/i, `en.${key}`);
  }
  assert.match(en.savedReconcileBody, /deleted/i, 'deletion reason stays explicit');
  assert.match(en.accessNotEnrolledBody, /not enrolled in the invitation-only pilot/i, 'access denial reason stays explicit');
  // Persian copy must keep دانشگاه as the university term and never use پوهنتون.
  for (const value of Object.values(dashboardCopy.fa).flatMap(item => typeof item === 'string' ? [item] : typeof item === 'object' && item ? Object.values(item).filter(part => typeof part === 'string') : [])) {
    assert.doesNotMatch(value, /پوهنتون/);
  }
});

test('M52-06: mobile dashboard targets use the same page terms for Home and Assessments', () => {
  for (const language of ['en', 'fa', 'ps']) {
    const t = dashboardCopy[language];
    assert.equal(t.mobileHome, t.home, `${language} Home tab matches the Home page term`);
    assert.equal(t.mobileAssessments, t.assessments, `${language} Assessments tab matches the Assessments page term`);
  }
  assert.match(planSource, /const navigation = Object\.entries\(routes\)\.map/);
});

test('M52-18: journey steps avoid demo and AI jargon while keeping the accuracy note', () => {
  for (const language of ['en', 'fa', 'ps']) {
    const t = journeyNavCopy[language];
    assert.doesNotMatch(t.label, /demo|نسخه نمایشی|ازمایښتي/i);
    assert.ok(t.note.length > 20, `${language} keeps the accuracy note`);
  }
  assert.doesNotMatch(journeyNavCopy.en.offline, /\bAI\b/i);
  assert.equal(journeyNavCopy.en.label, 'Assessment steps');
  assert.equal(journeyNavCopy.en.offline, 'Use offline assessment');
});

test('M52-23: dashboard CSS isolates and wraps long email addresses', () => {
  assert.match(css, /\.account-email bdi\s*\{[\s\S]*?direction:\s*ltr;[\s\S]*?unicode-bidi:\s*isolate;/);
  assert.match(css, /#student-dashboard \.account-email,\s*#student-dashboard \.account-email bdi,[\s\S]*?overflow-wrap:\s*anywhere;/);
  assert.match(planSource, /mountAccountSecurity\(panel\.querySelector\('\[data-account-security\]'\), \{language\}\)/);
});
