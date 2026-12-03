import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {
  DEFAULT_ALLOWED_BRANCHES,
  PROTECTED_BRANCHES,
  allowedBranches,
  evaluatePrePush,
  evaluatePush,
  normalizeBranch
} from '../scripts/dev/push-guard.mjs';

const ALLOWED = [...DEFAULT_ALLOWED_BRANCHES];

test('an implicit destination is refused', () => {
  for (const destination of [undefined, null, '', '   ']) {
    const decision = evaluatePush({destination, allowed: ALLOWED});
    assert.equal(decision.ok, false);
    assert.equal(decision.code, 'branch_required');
  }
});

test('every protected branch is refused even when it is explicitly allowlisted', () => {
  for (const branch of PROTECTED_BRANCHES) {
    for (const destination of [branch, `refs/heads/${branch}`]) {
      const decision = evaluatePush({destination, allowed: [...ALLOWED, branch]});
      assert.equal(decision.ok, false);
      assert.equal(decision.code, 'protected_branch');
    }
  }
});

test('a destination outside the authorized allowlist fails closed', () => {
  for (const destination of ['mian', 'work/typo', 'feature/anything', 'refs/heads/main']) {
    const decision = evaluatePush({destination, allowed: ALLOWED});
    assert.equal(decision.ok, false);
  }
  assert.equal(evaluatePush({destination: 'mian', allowed: ALLOWED}).code, 'branch_not_authorized');
  assert.equal(evaluatePush({destination: 'refs/heads/main', allowed: ALLOWED}).code, 'protected_branch');
});

test('invalid names, deletions and force pushes are refused', () => {
  const branch = 'work/academic-profile-workspace';
  assert.equal(evaluatePush({destination: '-upload', allowed: ALLOWED}).code, 'invalid_branch');
  assert.equal(evaluatePush({destination: 'work/../main', allowed: ALLOWED}).code, 'invalid_branch');
  assert.equal(evaluatePush({destination: branch, deleting: true, allowed: ALLOWED}).code, 'delete_refused');
  assert.equal(evaluatePush({destination: branch, force: true, allowed: ALLOWED}).code, 'force_refused');
});

test('authorized fast-forward destinations pass and refs/heads is normalized', () => {
  for (const branch of ALLOWED) {
    for (const destination of [branch, `refs/heads/${branch}`]) {
      const decision = evaluatePush({destination, head: 'freebuff/workspace', allowed: ALLOWED});
      assert.equal(decision.ok, true);
      assert.equal(decision.branch, branch);
    }
  }
  assert.equal(normalizeBranch('refs/heads/work/academic-profile-workspace'), 'work/academic-profile-workspace');
});

test('the allowlist can only be widened explicitly through the environment', () => {
  assert.deepEqual(allowedBranches({}), ALLOWED);
  assert.deepEqual(allowedBranches({BURSYAR_ALLOWED_PUSH_BRANCHES: ' work/one , work/two,work/one '}), ['work/one', 'work/two']);
});

test('pre-push rejects tags, deletions, malformed refs and non-fast-forwards', () => {
  const branch = ALLOWED[0];
  assert.equal(evaluatePrePush('', {allowed: ALLOWED}).code, 'no_refs');
  assert.equal(evaluatePrePush('not-a-ref', {allowed: ALLOWED}).code, 'malformed_ref');
  assert.equal(evaluatePrePush(`refs/tags/v1 ${'a'.repeat(40)} refs/tags/v1 ${'0'.repeat(40)}`, {allowed: ALLOWED}).code, 'not_a_branch');
  assert.equal(evaluatePrePush(`refs/heads/${branch} ${'0'.repeat(40)} refs/heads/${branch} ${'b'.repeat(40)}`, {allowed: ALLOWED}).code, 'delete_refused');
  assert.equal(evaluatePrePush(`refs/heads/freebuff/x ${'a'.repeat(40)} refs/heads/main ${'0'.repeat(40)}`, {allowed: ALLOWED}).code, 'protected_branch');
});

test('the tracked pre-push hook blocks a real push to main and allows an authorized branch', () => {
  const directory = mkdtempSync(join(tmpdir(), 'bursyar-push-guard-'));
  const git = (...args) => execFileSync('git', args, {cwd: directory, encoding: 'utf8'}).trim();
  try {
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 'guard@example.invalid');
    git('config', 'user.name', 'Guard Test');
    execFileSync('sh', ['-c', 'printf one > file'], {cwd: directory});
    git('add', 'file');
    git('commit', '-qm', 'one');
    const base = git('rev-parse', 'HEAD');
    git('checkout', '-qb', 'work/candidate');
    execFileSync('sh', ['-c', 'printf two >> file'], {cwd: directory});
    git('commit', '-qam', 'two');
    const head = git('rev-parse', 'HEAD');
    const hook = join(process.cwd(), '.githooks', 'pre-push');

    const run = (localRef, remoteRef, remoteSha) => spawnSync('sh', [hook, 'origin', 'git@example.invalid:repo.git'], {
      cwd: directory,
      input: `${localRef} ${head} ${remoteRef} ${remoteSha}\n`,
      encoding: 'utf8',
      env: {...process.env, BURSYAR_ALLOWED_PUSH_BRANCHES: 'work/candidate'}
    });

    const allowed = run('refs/heads/work/candidate', 'refs/heads/work/candidate', '0'.repeat(40));
    assert.equal(allowed.status, 0, allowed.stderr);

    const protectedPush = run('refs/heads/work/candidate', 'refs/heads/main', '0'.repeat(40));
    assert.notEqual(protectedPush.status, 0);
    assert.match(protectedPush.stderr, /protected_branch/);

    const implicit = run('refs/heads/work/candidate', 'refs/heads/work/candidate', '0'.repeat(40));
    assert.equal(implicit.status, 0);

    // A remote commit that is not an ancestor is a rewrite, even without --force.
    git('checkout', '-q', 'main');
    execFileSync('sh', ['-c', 'printf divergent > other'], {cwd: directory});
    git('add', 'other');
    git('commit', '-qm', 'divergent');
    const divergent = git('rev-parse', 'HEAD');
    git('checkout', '-q', 'work/candidate');
    const rewritten = run('refs/heads/work/candidate', 'refs/heads/work/candidate', divergent);
    assert.notEqual(rewritten.status, 0);
    assert.match(rewritten.stderr, /non_fast_forward/);
    assert.notEqual(base, head);
  } finally {
    rmSync(directory, {recursive: true, force: true});
  }
});

test('the CLI refuses a missing or protected branch', () => {
  const missing = spawnSync(process.execPath, ['scripts/dev/push-guard.mjs'], {encoding: 'utf8'});
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /branch_required/);
  const main = spawnSync(process.execPath, ['scripts/dev/push-guard.mjs', '--branch', 'main'], {encoding: 'utf8'});
  assert.notEqual(main.status, 0);
  assert.match(main.stderr, /protected_branch/);
});
