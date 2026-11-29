// Proves the suite watchdogs from the outside: a slow-but-healthy child must
// finish, and a child past its deadline must be stopped and reported. A stub
// entry point keeps Chromium out of the unit job.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';

const root = new URL('..', import.meta.url).pathname;
const stub = join(root, 'verification/fixtures/browser-child-stub.mjs');

function runSuite({childMs, timeoutMs}) {
 const dir = mkdtempSync(join(tmpdir(), 'bursyar-budget-'));
 try {
  const result = spawnSync(process.execPath, ['verification/browser-parallel.mjs'], {
   cwd: root,
   encoding: 'utf8',
   timeout: 90_000,
   env: {
    ...process.env,
    BROWSER_CHILD_ENTRY: stub,
    BROWSER_CHILD_TIMEOUT_MS: String(timeoutMs),
    BROWSER_SUITE_BUDGET_MS: '60000',
    BROWSER_PARALLEL_N: '3',
    STUB_CHILD_MS: String(childMs),
    BROWSER_REPORT: join(dir, 'merged.json'),
    BROWSER_REPORT_DIR: dir
   }
  });
  const merged = (() => {
   try { return JSON.parse(readFileSync(join(dir, 'merged.json'), 'utf8')); }
   catch { return null; }
  })();
  return {result, merged};
 } finally {
  rmSync(dir, {recursive: true, force: true});
 }
}

test('a slow run inside its deadline is not terminated', () => {
 const {result, merged} = runSuite({childMs: 2500, timeoutMs: 9000});
 assert.equal(result.status, 0, result.stderr);
 assert.doesNotMatch(result.stderr, /browser_child_timeout|browser_suite_budget_exceeded/);
 assert.equal(merged?.cases.length, 15);
});

test('a run past its deadline is stopped and reported', () => {
 const {result} = runSuite({childMs: 15000, timeoutMs: 1500});
 assert.equal(result.status, 1);
 assert.match(result.stderr, /browser_child_timeout/);
 assert.match(result.stderr, /"code":\s*124/);
});
