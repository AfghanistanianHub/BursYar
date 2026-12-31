import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadContract, ruleAppliesTo, validateContract, validateDeployment, vercelDeploymentTarget} from '../scripts/validate-auth-environment.mjs';
import {build, deploymentEnvironmentFor, runBuildGuard} from '../scripts/build.mjs';
import {checkConfiguration, configureStaging} from '../scripts/configure-staging-firebase.mjs';

import {pendingContract, pendingVercel, withPendingRoot} from './fixtures/mission57-pending-auth.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const vercel = pendingVercel();
const clone = value => JSON.parse(JSON.stringify(value));
const PRODUCTION = 'afghanistanian-scholarships';
const STAGING = 'bursyar-staging-review';
const configured = () => configureStaging({contract: pendingContract(), vercel, projectId: STAGING});

const productionEnv = {
 VITE_AUTH_ENVIRONMENT: 'production', VITE_FIREBASE_PROJECT_ID: PRODUCTION, VITE_FIREBASE_AUTH_DOMAIN: `${PRODUCTION}.firebaseapp.com`,
 VITE_AUTH_HANDLER_MODE: 'same-origin', VITE_PUBLIC_SITE_URL: 'https://bursyar.vercel.app', VITE_AUTH_AUTHORIZED_HOSTS: 'bursyar.vercel.app',
 VITE_FIREBASE_API_KEY: 'public-test-key', BURSYAR_ORIGIN: 'https://bursyar.vercel.app', FIREBASE_PROJECT_ID: PRODUCTION,
 FIREBASE_WEB_API_KEY: 'backend-test-key-123', BURSYAR_STORAGE_SCOPE: 'production', BURSYAR_ENROLLMENT_MODE: 'closed_pilot'
};
const stagingEnv = {
 VITE_AUTH_ENVIRONMENT: 'staging', VITE_FIREBASE_PROJECT_ID: STAGING, VITE_FIREBASE_AUTH_DOMAIN: `${STAGING}.firebaseapp.com`,
 VITE_AUTH_HANDLER_MODE: 'same-origin', VITE_PUBLIC_SITE_URL: 'https://staging.borsiyeh.com', VITE_AUTH_AUTHORIZED_HOSTS: 'staging.borsiyeh.com',
 VITE_FIREBASE_API_KEY: 'public-test-key', BURSYAR_ORIGIN: 'https://staging.borsiyeh.com', FIREBASE_PROJECT_ID: STAGING,
 FIREBASE_WEB_API_KEY: 'backend-staging-key-123', BURSYAR_STORAGE_SCOPE: 'review', BURSYAR_ENROLLMENT_MODE: 'closed_pilot',
 RENDER_EXTERNAL_URL: 'https://bursyar-release-review.onrender.com', BURSYAR_REVIEW_PILOT_UIDS_JSON: '["synthetic-staging-a"]'
};
const onVercel = (level, target, env = {}) => ({...env, VERCEL: '1', VERCEL_ENV: level, ...(target === undefined ? {} : {VERCEL_TARGET_ENV: target})});

test('the Vercel target is resolved from both variables and every contradiction resolves to nothing', () => {
 const cases = [
  ['production', undefined, 'production'], ['production', 'production', 'production'],
  ['preview', undefined, 'preview'], ['preview', 'preview', 'preview'], ['preview', 'staging', 'staging'],
  ['development', undefined, 'local'], ['development', 'development', 'local'],
  // Contradictions and unknown names.
  ['production', 'staging', null], ['production', 'preview', null], ['preview', 'production', null], ['preview', 'development', null],
  ['development', 'staging', null], ['preview', 'staging-2', null], ['preview', 'qa', null], ['staging', 'staging', null],
  ['staging', undefined, null], ['other', undefined, null], ['', 'staging', null], ['', 'production', null], [undefined, undefined, null]
 ];
 for (const [level, target, expected] of cases) {
  const env = onVercel(level, target);
  assert.equal(vercelDeploymentTarget(env).environment, expected, `${level} / ${target}`);
  if (expected === null) {
   assert.ok(vercelDeploymentTarget(env).reason, `${level} / ${target} says why`);
   const spawn = () => assert.fail('Vite must not run');
   assert.equal(build({root, env: {...env, ...productionEnv}, spawn}).status, 1, `${level} / ${target} stops the build`);
  }
 }
 assert.equal(deploymentEnvironmentFor(onVercel('preview', 'staging')), 'staging', 'an undeclared staging build is guarded as staging');
});

test('a real Vercel staging build passes with staging settings, and only then', () => {
 const {contract} = configured();
 const failures = (environment, env) => validateDeployment({contract, environment, env}).failures;
 assert.deepEqual(failures('staging', onVercel('preview', 'staging', stagingEnv)), []);
 // The same settings on an ordinary preview, on production, or on a renamed target.
 for (const [level, target] of [['preview', undefined], ['preview', 'preview'], ['production', undefined], ['production', 'production'], ['production', 'staging'], ['preview', 'production'], ['preview', 'other'], ['', 'staging']]) {
  assert.ok(failures('staging', onVercel(level, target, stagingEnv)).length > 0, `staging settings refused on ${level} / ${target}`);
 }
 // Production settings may not be built as staging or by calling a preview production.
 for (const [level, target] of [['preview', 'staging'], ['preview', undefined], ['preview', 'production'], ['production', 'staging']]) {
  assert.ok(failures('production', onVercel(level, target, productionEnv)).length > 0, `production settings refused on ${level} / ${target}`);
  assert.ok(failures('staging', onVercel(level, target, {...productionEnv, VITE_AUTH_ENVIRONMENT: 'staging'})).length > 0, `relabelled production settings refused on ${level} / ${target}`);
 }
 assert.deepEqual(failures('production', onVercel('production', 'production', productionEnv)), []);
});

test('until the project exists, staging stays closed even with a correct Vercel target', () => {
 const verdict = withPendingRoot(root, pending => runBuildGuard({root: pending, env: onVercel('preview', 'staging', stagingEnv)}));
 assert.equal(pendingContract().environments.staging.status, 'owner_action_required');
 assert.equal(verdict.ok, false);
 assert.ok(verdict.failures.some(label => /owner action required/.test(label)));
});

test('preview sign-in is off: a clean preview builds and any Firebase setting stops it', () => {
 const contract = loadContract(root);
 assert.equal(contract.environments.preview.status, 'auth_disabled');
 assert.equal(contract.environments.preview.googleSignIn, false);
 assert.equal(contract.environments.preview.emailSignIn, false);
 const clean = runBuildGuard({root, env: onVercel('preview', 'preview')});
 assert.deepEqual(clean.failures, []);
 assert.equal(clean.environment, 'preview');
 for (const key of ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_AUTH_DOMAIN', 'FIREBASE_PROJECT_ID', 'FIREBASE_WEB_API_KEY']) {
  for (const value of [productionEnv[key], stagingEnv[key]]) {
   const verdict = runBuildGuard({root, env: onVercel('preview', 'preview', {[key]: value})});
   assert.ok(verdict.failures.some(label => label.startsWith(`${key} is unset`)), key);
   assert.ok(!verdict.failures.join(' ').includes(value), 'values are never printed');
  }
 }
 for (const extra of [{VITE_AUTH_AUTHORIZED_HOSTS: 'x.vercel.app'}, {BURSYAR_ORIGIN: 'https://bursyar.vercel.app'}, {VITE_AUTH_ENVIRONMENT: 'production'}, {VITE_AUTH_HANDLER_MODE: 'same-origin'}]) {
  assert.equal(runBuildGuard({root, env: onVercel('preview', 'preview', extra)}).ok, false, JSON.stringify(extra));
 }
 for (const patch of [{emailSignIn: true}, {googleSignIn: true}, {firebaseProjectId: STAGING}]) {
  const drift = clone(contract); Object.assign(drift.environments.preview, patch);
  assert.ok(validateContract(drift).failures.length > 0, JSON.stringify(patch));
 }
});

test('the configurator gives each host only its own Firebase project', () => {
 const next = configured();
 const verdict = checkConfiguration({root, ...next});
 assert.deepEqual(verdict.failures, []);
 const served = (host, pathname) => next.vercel.headers.filter(rule => ruleAppliesTo(rule, {host, pathname})).flatMap(rule => rule.headers).filter(header => header.key === 'Content-Security-Policy').map(header => header.value);
 for (const pathname of ['/', '/index.html', '/__/auth/handler', '/__/auth/iframe']) {
  const staging = served('staging.borsiyeh.com', pathname);
  const production = served('bursyar.vercel.app', pathname);
  assert.equal(staging.length, 1, pathname); assert.equal(production.length, 1, pathname);
  assert.ok(staging[0].includes(`https://${STAGING}.firebaseapp.com`) && !staging[0].includes(PRODUCTION), pathname);
  assert.ok(production[0].includes(`https://${PRODUCTION}.firebaseapp.com`) && !production[0].includes(STAGING), pathname);
 }
 // Production's own policy text and rewrites are untouched.
 const policies = config => config.headers.filter(rule => !rule.has).flatMap(rule => rule.headers.map(header => header.value));
 assert.deepEqual(policies(next.vercel), policies(vercel));
 for (const row of vercel.rewrites) assert.ok(next.vercel.rewrites.some(other => JSON.stringify(other) === JSON.stringify(row)));
 assert.deepEqual(next.contract.environments.production, loadContract(root).environments.production);
 assert.deepEqual(next.contract.environments.preview, loadContract(root).environments.preview, 'preview sign-in stays off');
 // Running it again changes nothing.
 assert.deepEqual(configureStaging({...next, projectId: STAGING}), next);
});

test('the configurator refuses unsafe projects and the validator refuses hidden or crossed policies', () => {
 const contract = loadContract(root);
 for (const projectId of [PRODUCTION, 'demo-bursyar', '', undefined, 'Bad_ID', 'https://x.firebaseapp.com', 'short', 'ends-with-']) {
  assert.throws(() => configureStaging({contract, vercel, projectId}), Error, String(projectId));
 }
 const next = configured();
 assert.throws(() => configureStaging({...next, projectId: 'another-staging-project'}), /already names/);
 const isStagingCsp = rule => rule.has?.[0]?.value === 'staging.borsiyeh.com' && rule.headers.some(header => header.key === 'Content-Security-Policy');
 const mutate = change => { const config = clone(next.vercel); change(config); return checkConfiguration({root, contract: next.contract, vercel: config}).failures; };
 assert.ok(mutate(config => { config.headers = config.headers.filter(rule => !isStagingCsp(rule)); }).length > 0, 'staging without a policy');
 assert.ok(mutate(config => { for (const rule of config.headers) delete rule.missing; }).length > 0, 'two policies on staging');
 assert.ok(mutate(config => { const rule = config.headers.find(isStagingCsp); rule.headers[0].value = rule.headers[0].value.replaceAll(STAGING, PRODUCTION); }).length > 0, 'staging naming production');
 assert.ok(mutate(config => { config.headers.find(isStagingCsp).has = [{type: 'cookie', key: 'x'}]; }).length > 0, 'a condition that is not a host');
 assert.ok(mutate(config => { config.headers.find(isStagingCsp).has[0].value = '(.*)'; }).length > 0, 'a pattern in place of an exact host');
});

test('checked-in staging contract uses the separate real project; guard passes only with its own settings', () => {
 const contract = loadContract(root);
 const active = contract.environments.staging;
 assert.equal(active.status, 'active');
 assert.equal(active.firebaseProjectId, 'bursyar-staging');
 assert.notEqual(active.firebaseProjectId, contract.environments.production.firebaseProjectId);
 const env = {...stagingEnv, VITE_FIREBASE_PROJECT_ID: active.firebaseProjectId, VITE_FIREBASE_AUTH_DOMAIN: active.firebaseAuthDomain, FIREBASE_PROJECT_ID: active.firebaseProjectId};
 assert.deepEqual(runBuildGuard({root, env: onVercel('preview', 'staging', env)}).failures, []);
 assert.equal(runBuildGuard({root, env: onVercel('preview', 'staging', stagingEnv)}).ok, false);
 assert.deepEqual(checkConfiguration({root, contract, vercel: JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))}).failures, []);
});
