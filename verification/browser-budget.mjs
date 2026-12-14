// Timeout budget for the multilingual browser suite.
//
// The suite runs three languages two at a time, so the slowest legitimate
// schedule is two waves of children. That is why the limits are more than one
// deadline copied three times: every level must leave room for the level below
// it, or a slow-but-healthy run gets killed by the wrong timer.
//
//   child  <  suite budget  <  CI step  <  CI job
//   10 min     22 min          25 min      40 min
//
// Measured on the reference runner: each language takes about 4.5 minutes and
// the whole browser job took 9m09s on 2026-11-29. The budget therefore allows a
// language to run more than twice as slowly as observed before it is stopped.
export const BROWSER_CHILD_TIMEOUT_MS = 10 * 60 * 1000;
export const BROWSER_SUITE_BUDGET_MS = 22 * 60 * 1000;
export const BROWSER_STEP_TIMEOUT_MINUTES = 25;
export const BROWSER_JOB_TIMEOUT_MINUTES = 40;
// Three languages, two at a time.
export const BROWSER_WAVES = 2;

// Called at startup so a bad override or a drifted constant fails immediately
// with the reason, instead of surfacing as a truncated report hours later.
export function assertBrowserBudget({
 childMs = BROWSER_CHILD_TIMEOUT_MS,
 suiteMs = BROWSER_SUITE_BUDGET_MS,
 stepMinutes = BROWSER_STEP_TIMEOUT_MINUTES,
 jobMinutes = BROWSER_JOB_TIMEOUT_MINUTES,
 waves = BROWSER_WAVES
} = {}) {
 if (!Number.isSafeInteger(childMs) || childMs < 60 * 1000)
  throw new Error(`browser child deadline must be a whole number of ms >= 60000, got ${childMs}`);
 if (!Number.isSafeInteger(waves) || waves < 1)
  throw new Error(`browser wave count must be a positive integer, got ${waves}`);
 const stepMs = stepMinutes * 60 * 1000;
 const jobMs = jobMinutes * 60 * 1000;
 if (!(waves * childMs < suiteMs))
  throw new Error(`suite budget ${suiteMs}ms must exceed ${waves} waves of ${childMs}ms children`);
 if (!(suiteMs < stepMs))
  throw new Error(`CI step (${stepMinutes} min) must exceed the suite budget (${suiteMs}ms)`);
 if (!(stepMs < jobMs))
  throw new Error(`CI job (${jobMinutes} min) must exceed the suite step (${stepMinutes} min)`);
 return true;
}

// An explicit override is allowed for local diagnosis, but it has to be a real
// duration; silently falling back to the default would hide a broken budget.
export function childTimeoutFromEnv(value = process.env.BROWSER_CHILD_TIMEOUT_MS) {
 if (value === undefined || value === '') return BROWSER_CHILD_TIMEOUT_MS;
 const parsed = Number(value);
 if (!Number.isSafeInteger(parsed) || parsed < 1000)
  throw new Error('BROWSER_CHILD_TIMEOUT_MS must be an integer >= 1000');
 return parsed;
}
