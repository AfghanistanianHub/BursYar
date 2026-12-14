import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {
 assertBrowserBudget,
 BROWSER_CHILD_TIMEOUT_MS,
 BROWSER_JOB_TIMEOUT_MINUTES,
 BROWSER_STEP_TIMEOUT_MINUTES,
 BROWSER_SUITE_BUDGET_MS,
 BROWSER_WAVES,
 childTimeoutFromEnv
} from '../verification/browser-budget.mjs';

const workflow = readFileSync(new URL('../.github/workflows/web-checks.yml', import.meta.url), 'utf8');
// Slice the browser job out of the workflow so a timeout in another job cannot
// satisfy the assertions by accident.
const start = workflow.indexOf('\n  browser:\n');
const rest = workflow.slice(start + 1);
const end = rest.search(/\n  [a-z0-9-]+:\n/);
const browserJob = end === -1 ? rest : rest.slice(0, end);

test('the four browser limits nest with room for two waves', () => {
 assert.ok(BROWSER_WAVES * BROWSER_CHILD_TIMEOUT_MS < BROWSER_SUITE_BUDGET_MS,
  'a queued language must get a full child deadline inside the suite budget');
 assert.ok(BROWSER_SUITE_BUDGET_MS < BROWSER_STEP_TIMEOUT_MINUTES * 60_000,
  'the parent budget must expire before the CI step does');
 assert.ok(BROWSER_STEP_TIMEOUT_MINUTES * 60_000 < BROWSER_JOB_TIMEOUT_MINUTES * 60_000,
  'the suite step must finish before the job limit');
 assert.equal(assertBrowserBudget(), true);
});

test('a single child gets a margin over the observed runtime', () => {
 // Observed about 4.5 minutes per language on the CI runner; a healthy slow run
 // keeps more than double that before the watchdog fires.
 assert.ok(BROWSER_CHILD_TIMEOUT_MS >= 8 * 60_000);
});

test('the workflow declares the same step and job limits as the budget module', () => {
 const jobTimeout = browserJob.match(/^    timeout-minutes: (\d+)$/m);
 assert.ok(jobTimeout, 'the browser job needs an explicit job-level timeout');
 assert.equal(Number(jobTimeout[1]), BROWSER_JOB_TIMEOUT_MINUTES);
 const suiteStep = browserJob.match(/- name: Run the multilingual browser suite\n\s+timeout-minutes: (\d+)/);
 assert.ok(suiteStep, 'the suite step keeps its own timeout');
 assert.equal(Number(suiteStep[1]), BROWSER_STEP_TIMEOUT_MINUTES);
});

test('an invalid or non-numeric child deadline override is rejected', () => {
 assert.equal(childTimeoutFromEnv(undefined), BROWSER_CHILD_TIMEOUT_MS);
 assert.equal(childTimeoutFromEnv('5000'), 5000);
 assert.throws(() => childTimeoutFromEnv('soon'), /integer >= 1000/);
 assert.throws(() => childTimeoutFromEnv('0'), /integer >= 1000/);
 assert.throws(() => childTimeoutFromEnv('12.5'), /integer >= 1000/);
 assert.throws(() => assertBrowserBudget({childMs: 11 * 60_000, suiteMs: 20 * 60_000}), /two waves|waves of/);
});
