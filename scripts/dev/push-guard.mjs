#!/usr/bin/env node
// Fail-closed branch safety guard (BY-PUSH-GUARD).
//
// Why this exists: a `cloud_git push` without an explicit branch pushed HEAD to
// the repository's *starting* branch, `main`, which Vercel deploys to
// production. The destination was implicit, so nothing could reject it.
//
// This guard makes the destination explicit and allowlisted, and refuses
// protected branches, deletions, force pushes and non-fast-forwards. It is used
// two ways:
//   1. `git push` through the tracked `.githooks/pre-push` hook.
//   2. `npm run guard:push -- --branch work/<name>` before a tool-mediated push.
//
// The allowlist is deliberately not "any non-main branch": a typo such as
// `mian` or an unrelated branch must fail closed too. Add a branch only when it
// is an authorized integration destination.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

export const PROTECTED_BRANCHES = Object.freeze(['main', 'master', 'production', 'prod']);

// Both branches are the repository's authorized integration destinations:
// the release base and the PR #130 candidate head.
export const DEFAULT_ALLOWED_BRANCHES = Object.freeze([
  'work/restore-approved-ai-studio-hero',
  'work/academic-profile-workspace'
]);

export function allowedBranches(env = process.env) {
  const raw = (env.BURSYAR_ALLOWED_PUSH_BRANCHES ?? '').trim();
  const configured = raw
    ? raw.split(',').map(value => value.trim()).filter(Boolean)
    : [...DEFAULT_ALLOWED_BRANCHES];
  return [...new Set(configured)];
}

export function normalizeBranch(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed.startsWith('refs/heads/') ? trimmed.slice('refs/heads/'.length) : trimmed;
}

const INVALID = /(^[.-])|(\.\.)|([\s~^:?*[\\])|(\.lock$)|(\/\/)|(\/$)/;

function fail(code, reason) {
  return {ok: false, code, reason};
}

// Evaluate one intended branch destination. `head` is informational only: a
// workspace may commit on a local candidate branch and push HEAD to the
// authorized integration branch, which is the supported delivery path.
export function evaluatePush({
  destination,
  head = null,
  force = false,
  deleting = false,
  allowed = allowedBranches()
} = {}) {
  const branch = normalizeBranch(destination);
  if (!branch) return fail('branch_required', 'An explicit destination branch is required; implicit pushes are refused.');
  if (INVALID.test(branch)) return fail('invalid_branch', `The destination "${branch}" is not a valid branch name.`);
  if (PROTECTED_BRANCHES.includes(branch)) return fail('protected_branch', `Pushes to protected branch "${branch}" are refused. Open a pull request instead.`);
  if (deleting) return fail('delete_refused', `Deleting "${branch}" is refused; deletion is a repository action, not a development push.`);
  if (force) return fail('force_refused', 'Force pushes are refused. Add a commit instead of rewriting shared history.');
  if (!allowed.includes(branch)) return fail('branch_not_authorized', `"${branch}" is not an authorized integration branch. Allowed: ${allowed.join(', ')}.`);
  if (head !== null && normalizeBranch(head) === '') return fail('invalid_head', 'The local source branch is unknown.');
  return {ok: true, branch, head: head === null ? null : normalizeBranch(head)};
}

function git(args, options = {}) {
  return execFileSync('git', args, {encoding: 'utf8', ...options}).trim();
}

function isAncestor(ancestor, descendant) {
  try {
    git(['merge-base', '--is-ancestor', ancestor, descendant]);
    return true;
  } catch {
    return false;
  }
}

const ZERO = /^0{40,64}$/;

// Read git's pre-push stdin: `<local ref> <local sha> <remote ref> <remote sha>`.
// Every remote ref must be an authorized branch, fast-forward, and not a
// deletion. Tags, mirrors and all-refs pushes therefore fail closed.
export function evaluatePrePush(stdin, {allowed = allowedBranches()} = {}) {
  const lines = String(stdin ?? '').split('\n').map(line => line.trim()).filter(Boolean);
  if (!lines.length) return fail('no_refs', 'No refs were supplied to the pre-push guard.');
  for (const line of lines) {
    const [localRef, localSha, remoteRef, remoteSha] = line.split(/\s+/);
    if (!localRef || !localSha || !remoteRef || !remoteSha) return fail('malformed_ref', 'The pre-push ref line is malformed.');
    if (!remoteRef.startsWith('refs/heads/')) return fail('not_a_branch', `Refusing non-branch destination "${remoteRef}".`);
    const destination = normalizeBranch(remoteRef);
    const deleting = ZERO.test(localSha);
    const decision = evaluatePush({destination, head: localRef, deleting, allowed});
    if (!decision.ok) return decision;
    if (!ZERO.test(remoteSha)) {
      if (!isAncestor(remoteSha, localSha)) {
        return fail('non_fast_forward', `The push to "${destination}" would rewrite remote history; force pushes are refused.`);
      }
    }
  }
  return {ok: true, branches: lines.map(line => normalizeBranch(line.split(/\s+/)[2]))};
}

function currentHead() {
  try {
    const branch = git(['symbolic-ref', '--quiet', '--short', 'HEAD']);
    return branch || null;
  } catch {
    return null;
  }
}

function main(argv) {
  const args = [...argv];
  if (args[0] === '--pre-push') {
    // Read the hook's stdin directly. execFileSync defaults stdin to a pipe,
    // so a `cat` child would receive an empty stream, not the ref list.
    const stdin = readFileSync(0, 'utf8');
    const decision = evaluatePrePush(stdin);
    if (!decision.ok) {
      console.error(`push-guard: ${decision.code}: ${decision.reason}`);
      return 1;
    }
    console.log(JSON.stringify(decision));
    return 0;
  }
  const index = args.indexOf('--branch');
  if (index === -1) {
    console.error('push-guard: branch_required: pass --branch <explicit authorized branch>.');
    return 1;
  }
  const destination = args[index + 1];
  const decision = evaluatePush({
    destination,
    head: currentHead(),
    force: args.includes('--force') || args.includes('--force-with-lease'),
    deleting: args.includes('--delete')
  });
  if (!decision.ok) {
    console.error(`push-guard: ${decision.code}: ${decision.reason}`);
    return 1;
  }
  console.log(JSON.stringify({...decision, command: `push HEAD:${decision.branch}`}));
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.exitCode = main(process.argv.slice(2));
}
