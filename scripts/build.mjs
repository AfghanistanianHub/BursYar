#!/usr/bin/env node
// Production build entry point. The environment contract is checked before
// Vite builds: static repository invariants always, and the deployment-mode
// contract whenever this is an actual deployment build (Vercel sets VERCEL=1)
// or the build declares a VITE_AUTH_ENVIRONMENT. Invalid or missing deployment
// settings fail closed with variable names only; secret values are never
// printed. Local and CI builds without a declared deployment environment still
// run the static contract checks and then build normally.
import {spawnSync} from 'node:child_process';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {PREVIEW_AUTH_DISABLED, loadContract, validateDeployment, validateRepository, vercelDeploymentTarget} from './validate-auth-environment.mjs';

const rootDefault = dirname(dirname(fileURLToPath(import.meta.url)));
const DEPLOYABLE = new Set(['production', 'staging', 'preview', 'local']);
// Vercel sets VERCEL=1 and Render sets RENDER=true on hosted builds. Both must
// satisfy the deployment contract; a Render static site that builds every main
// commit can no longer fall through to the static-only path (C50-06).
export function isHostedBuild(env = process.env) {
 return String(env.VERCEL ?? '') === '1' || (Boolean(String(env.RENDER ?? '').trim()) && String(env.RENDER).trim().toLowerCase() !== 'false');
}

export function deploymentEnvironmentFor(env = process.env) {
 const declared = String(env.VITE_AUTH_ENVIRONMENT ?? '').trim().toLowerCase();
 if (declared) return declared;
 if (String(env.VERCEL ?? '') === '1') {
  return vercelDeploymentTarget(env).environment;
 }
 return null;
}

export function runBuildGuard({root = rootDefault, env = process.env} = {}) {
 // A declared VITE_AUTH_ENVIRONMENT or any Vercel deployment build (including
 // previews) must satisfy the deployment contract. Nothing is invented when a
 // credential is missing: the missing variable names are reported and the
 // build stops.
 const isHosted = isHostedBuild(env);
 const declared = Boolean(String(env.VITE_AUTH_ENVIRONMENT ?? '').trim());
 const repository = validateRepository({root});
 if (repository.failures.length > 0) {
  return {ok: false, mode: 'static', environment: null, failures: repository.failures, checks: repository.checks, ownerActions: repository.ownerActions};
 }
 if (!isHosted && !declared) {
  return {ok: true, mode: 'static', environment: null, failures: [], checks: repository.checks, ownerActions: repository.ownerActions};
 }
 const environment = deploymentEnvironmentFor(env);
 if (!environment || !DEPLOYABLE.has(environment)) {
  return {
   ok: false,
   mode: 'deployment',
   environment: environment ?? null,
   failures: ['VITE_AUTH_ENVIRONMENT (or VERCEL_ENV) must name production, staging or preview for a hosted deployment build'],
   checks: repository.checks,
   ownerActions: repository.ownerActions
  };
 }
 let contract;
 try {
  contract = loadContract(root);
 } catch (error) {
  return {ok: false, mode: 'deployment', environment, failures: [`auth environment contract parses (${error.message})`], checks: repository.checks, ownerActions: repository.ownerActions};
 }
 const deployment = validateDeployment({contract, environment, env});
 const failures = [...new Set([...repository.failures, ...deployment.failures])];
 return {
  ok: failures.length === 0,
  authDisabled: contract.environments?.[environment]?.status === PREVIEW_AUTH_DISABLED,
  mode: 'deployment',
  environment,
  failures,
  checks: [...repository.checks, ...deployment.checks],
  ownerActions: [...new Set([...repository.ownerActions, ...deployment.ownerActions])]
 };
}

function report(verdict) {
 console.log(`Build auth environment guard: ${verdict.mode}${verdict.environment ? ` (${verdict.environment})` : ''}`);
 if (verdict.ok) {
  console.log(`PASS ${verdict.checks.length} auth environment checks.`);
  return;
 }
 for (const failure of verdict.failures) console.log(`FAIL ${failure}`);
 for (const action of verdict.ownerActions ?? []) console.log(`OWNER ACTION ${action}`);
 console.log(`\nBuild stopped: ${verdict.failures.length} auth environment check${verdict.failures.length === 1 ? '' : 's'} failed.`);
}

export function build({root = rootDefault, env = process.env, spawn = spawnSync} = {}) {
 const verdict = runBuildGuard({root, env});
 report(verdict);
 if (!verdict.ok) return {status: 1, verdict};
 const vite = resolve(root, 'node_modules/vite/bin/vite.js');
 // The contract, not a dashboard setting, decides whether a bundle has sign-in off.
 const buildEnv = {...env};
 delete buildEnv.VITE_AUTH_DISABLED;
 if (verdict.authDisabled) buildEnv.VITE_AUTH_DISABLED = 'true';
 const result = spawn(process.execPath, [vite, 'build'], {cwd: root, env: buildEnv, stdio: 'inherit'});
 return {status: result.status ?? 1, verdict};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
 process.exitCode = build().status;
}
