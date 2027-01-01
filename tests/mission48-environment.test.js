import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
 CONTRACT_PATH,
 loadContract,
 parseHosts,
 validateContract,
 validateDeployment,
 validateRepository
} from '../scripts/validate-auth-environment.mjs';
import {hostnameAgreement} from '../scripts/release-check.mjs';
import {configureStaging} from '../scripts/configure-staging-firebase.mjs';

import {pendingContract, pendingVercel, withPendingRoot} from './fixtures/mission57-pending-auth.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = path => readFileSync(join(root, path), 'utf8');
const clone = value => JSON.parse(JSON.stringify(value));

function configuredStaging(contract) {
 const next = clone(contract);
 next.environments.staging = {
  ...next.environments.staging,
  status: 'active',
  firebaseProjectId: 'bursyar-staging-review',
  firebaseAuthDomain: 'bursyar-staging-review.firebaseapp.com'
 };
 next.environments.preview = {
  ...next.environments.preview,
  status: 'active',
  firebaseProjectId: 'bursyar-staging-review',
  firebaseAuthDomain: 'bursyar-staging-review.firebaseapp.com'
 };
 return next;
}

const productionEnv = {
 VITE_AUTH_ENVIRONMENT: 'production',
 VITE_FIREBASE_PROJECT_ID: 'afghanistanian-scholarships',
 VITE_FIREBASE_AUTH_DOMAIN: 'afghanistanian-scholarships.firebaseapp.com',
 VITE_AUTH_HANDLER_MODE: 'same-origin',
 VITE_PUBLIC_SITE_URL: 'https://bursyar.vercel.app',
 VITE_AUTH_AUTHORIZED_HOSTS: 'bursyar.vercel.app',
 VITE_FIREBASE_API_KEY: 'public-test-key',
 BURSYAR_ORIGIN: 'https://bursyar.vercel.app',
 FIREBASE_PROJECT_ID: 'afghanistanian-scholarships',
 FIREBASE_WEB_API_KEY: 'backend-test-key-123',
 BURSYAR_STORAGE_SCOPE: 'production',
 BURSYAR_ENROLLMENT_MODE: 'closed_pilot'
};

const stagingEnv = {
 VITE_AUTH_ENVIRONMENT: 'staging',
 VITE_FIREBASE_PROJECT_ID: 'bursyar-staging-review',
 VITE_FIREBASE_AUTH_DOMAIN: 'bursyar-staging-review.firebaseapp.com',
 VITE_AUTH_HANDLER_MODE: 'same-origin',
 VITE_PUBLIC_SITE_URL: 'https://staging.borsiyeh.com',
 VITE_AUTH_AUTHORIZED_HOSTS: 'staging.borsiyeh.com',
 VITE_FIREBASE_API_KEY: 'public-test-key',
 BURSYAR_ORIGIN: 'https://staging.borsiyeh.com',
 FIREBASE_PROJECT_ID: 'bursyar-staging-review',
 FIREBASE_WEB_API_KEY: 'backend-staging-key-123',
 BURSYAR_STORAGE_SCOPE: 'review',
 RENDER_EXTERNAL_URL: 'https://bursyar-release-review.onrender.com',
 BURSYAR_REVIEW_PILOT_UIDS_JSON: '["synthetic-staging-a"]'
};

const previewEnv = {
 VITE_AUTH_ENVIRONMENT: 'preview',
 VITE_FIREBASE_PROJECT_ID: 'bursyar-staging-review',
 VITE_FIREBASE_AUTH_DOMAIN: 'bursyar-staging-review.firebaseapp.com',
 VITE_AUTH_HANDLER_MODE: 'firebase-hosted',
 VITE_AUTH_AUTHORIZED_HOSTS: '',
 VITE_PUBLIC_SITE_URL: ''
};

const localEnv = {
 VITE_AUTH_ENVIRONMENT: 'local',
 VITE_FIREBASE_PROJECT_ID: 'demo-bursyar',
 VITE_FIREBASE_AUTH_DOMAIN: '127.0.0.1:9099',
 VITE_AUTH_HANDLER_MODE: 'firebase-hosted',
 VITE_PUBLIC_SITE_URL: 'http://localhost:5173',
 VITE_AUTH_AUTHORIZED_HOSTS: 'localhost,127.0.0.1',
 BURSYAR_ORIGIN: 'http://localhost:5173',
 FIREBASE_PROJECT_ID: 'demo-bursyar'
};

test('the checked-in auth environment contract is internally consistent and records open owner actions', () => {
 const contract = pendingContract();
 const verdict = validateContract(contract);
 assert.deepEqual(verdict.failures, []);
 assert.ok(verdict.checks.length > 40);
 assert.ok(verdict.ownerActions.some(action => action.startsWith('staging:')));
 assert.ok(verdict.ownerActions.some(action => action.startsWith('preview:')));
 assert.equal(contract.environments.production.status, 'active');
 assert.equal(contract.environments.staging.status, 'owner_action_required');
 assert.equal(contract.environments.staging.firebaseProjectId, null);
 assert.equal(contract.environments.planned_public.status, 'planned_not_active');
 assert.deepEqual(parseHosts(' A.Test, b.test ,, '), ['a.test', 'b.test']);
});

test('static repository validation pins the same-origin auth proxy, CSP, host routing and CI gate', () => {
 const verdict = withPendingRoot(root, pending => validateRepository({root: pending}));
 assert.deepEqual(verdict.failures, []);
 assert.ok(verdict.ownerActions.length >= 2);
 assert.ok(verdict.checks.some(check => check.ok && check.label === 'vercel.json declares the /__/auth/:path* auth handler rewrite'));
 assert.ok(verdict.checks.some(check => check.ok && check.label.includes('scoped exactly to bursyar.vercel.app')));
 assert.ok(verdict.checks.some(check => check.ok && check.label.includes("CSP connect-src includes 'self'")));
 assert.ok(verdict.checks.some(check => check.ok && check.label.includes('no wildcard authentication origins')));
 const vercel = pendingVercel();
 const authRows = vercel.rewrites.filter(row => row.source.startsWith('/__/'));
 assert.equal(authRows.length, 2);
 for (const row of authRows) {
  assert.deepEqual(row.has, [{type: 'host', value: 'bursyar.vercel.app'}]);
  assert.match(row.destination, /^https:\/\/afghanistanian-scholarships\.firebaseapp\.com\/__\//);
 }
 const appRule = vercel.headers.find(rule => rule.source === '/((?!__/auth/).*)');
 const helperRule = vercel.headers.find(rule => rule.source === '/__/auth/(.*)');
 assert.ok(appRule, 'separate app CSP rule exists');
 assert.ok(helperRule, 'separate Firebase helper CSP rule exists');
 const csp = appRule.headers.find(header => header.key === 'Content-Security-Policy').value;
 const helperCsp = helperRule.headers.find(header => header.key === 'Content-Security-Policy').value;
 assert.doesNotMatch(csp, /\*\.firebaseapp\.com/);
 assert.doesNotMatch(csp, /\*\.vercel\.app/);
 assert.match(csp, /frame-src 'self' https:\/\/accounts\.google\.com/);
 assert.match(csp, /https:\/\/afghanistanian-scholarships\.firebaseapp\.com/);
 assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/);
 assert.match(helperCsp, /script-src[^;]*'unsafe-inline'/);
 assert.match(helperCsp, /frame-ancestors 'self'/);
 assert.ok(!/connect-src[^;]*bursyar-api\.onrender\.com/.test(csp));
 // The existing release routing guard still agrees with the added proxy rows.
 const routing = hostnameAgreement({
  vercelJson: JSON.stringify(vercel),
  renderYaml: read('render.yaml'),
  releaseMd: read('RELEASE.md'),
  smokeSource: read('scripts/release-smoke.mjs')
 });
 assert.deepEqual(routing.failures, []);
});

test('production deployment validation passes for an aligned environment and fails on each drift', () => {
 const contract = loadContract(root);
 assert.deepEqual(validateDeployment({contract, environment: 'production', env: productionEnv}).failures, []);
 const failuresFor = patch => validateDeployment({contract, environment: 'production', env: {...productionEnv, ...patch}}).failures;
 assert.ok(failuresFor({VITE_AUTH_HANDLER_MODE: 'firebase-hosted'}).some(label => /VITE_AUTH_HANDLER_MODE/.test(label)));
 assert.ok(failuresFor({VITE_AUTH_AUTHORIZED_HOSTS: '*.vercel.app'}).some(label => /VITE_AUTH_AUTHORIZED_HOSTS/.test(label)));
 assert.ok(failuresFor({VITE_AUTH_AUTHORIZED_HOSTS: 'bursyar.vercel.app,borsiyeh.com'}).some(label => /VITE_AUTH_AUTHORIZED_HOSTS/.test(label)));
 assert.ok(failuresFor({BURSYAR_ORIGIN: 'https://staging.borsiyeh.com'}).some(label => /BURSYAR_ORIGIN/.test(label)));
 assert.ok(failuresFor({BURSYAR_STORAGE_SCOPE: 'review'}).some(label => /BURSYAR_STORAGE_SCOPE/.test(label)));
 assert.ok(failuresFor({BURSYAR_ENROLLMENT_MODE: 'public_beta'}).some(label => /enrollment mode/.test(label)));
 assert.ok(failuresFor({BURSYAR_REVIEW_PILOT_UIDS_JSON: '["synthetic-a"]'}).some(label => /review UID allowlist/.test(label)));
 assert.ok(failuresFor({VITE_FIREBASE_API_KEY: ''}).some(label => /VITE_FIREBASE_API_KEY is present/.test(label)));
 const leaked = validateDeployment({contract, environment: 'production', env: {...productionEnv, VITE_FIREBASE_API_KEY: 'super-secret-value'}});
 assert.ok(!leaked.checks.some(check => check.label.includes('super-secret-value')), 'validator never echoes public key value');
 assert.ok(failuresFor({VITE_AUTH_ENVIRONMENT: 'staging'}).some(label => /VITE_AUTH_ENVIRONMENT/.test(label)));
 // A deployment cannot pass while the contract still records the owner action.
 const stagingUnaligned = validateDeployment({contract: pendingContract(), environment: 'staging', env: {...stagingEnv, VITE_FIREBASE_PROJECT_ID: 'afghanistanian-scholarships'}});
 assert.ok(stagingUnaligned.failures.length >= 3);
 assert.ok(stagingUnaligned.ownerActions.some(action => action.startsWith('staging:')));
});

test('staging never accepts production Firebase, origin, backend or storage settings', () => {
 const contract = configuredStaging(pendingContract());
 assert.deepEqual(validateDeployment({contract, environment: 'staging', env: stagingEnv}).failures, []);
 const failuresFor = patch => validateDeployment({contract, environment: 'staging', env: {...stagingEnv, ...patch}}).failures;
 for (const patch of [
  {VITE_FIREBASE_PROJECT_ID: 'afghanistanian-scholarships'},
  {VITE_FIREBASE_AUTH_DOMAIN: 'afghanistanian-scholarships.firebaseapp.com'},
  {VITE_PUBLIC_SITE_URL: 'https://bursyar.vercel.app'},
  {VITE_AUTH_AUTHORIZED_HOSTS: 'staging.borsiyeh.com,bursyar.vercel.app'},
  {VITE_AUTH_AUTHORIZED_HOSTS: 'staging.borsiyeh.com,temp-preview.vercel.app'},
  {BURSYAR_ORIGIN: 'https://bursyar.vercel.app'},
  {FIREBASE_PROJECT_ID: 'afghanistanian-scholarships'},
  {BURSYAR_STORAGE_SCOPE: 'production'},
  {BURSYAR_STORAGE_SCOPE: 'review', RENDER_EXTERNAL_URL: 'https://bursyar-api.onrender.com'},
  {BURSYAR_REVIEW_PILOT_UIDS_JSON: ''},
  {BURSYAR_REVIEW_PILOT_UIDS_JSON: '["*"]'},
  {BURSYAR_REVIEW_PILOT_UIDS_JSON: '["a","a"]'},
  {BURSYAR_ENROLLMENT_MODE: 'public_beta'}
 ]) {
  const failures = failuresFor(patch);
  assert.ok(failures.length > 0, JSON.stringify({...patch, VITE_FIREBASE_API_KEY: '[redacted]'}));
 }
});

test('preview never trusts temporary Vercel hosts or production Firebase and accepts only a configured review project', () => {
 const unconfigured = pendingContract();
 const before = validateDeployment({contract: unconfigured, environment: 'preview', env: previewEnv});
 assert.ok(before.failures.length >= 2);
 const configured = configuredStaging(unconfigured);
 assert.deepEqual(validateDeployment({contract: configured, environment: 'preview', env: previewEnv}).failures, []);
 const failuresFor = patch => validateDeployment({contract: configured, environment: 'preview', env: {...previewEnv, ...patch}}).failures;
 assert.ok(failuresFor({VITE_AUTH_AUTHORIZED_HOSTS: 'bursyar-abc.vercel.app'}).some(label => /empty for preview/.test(label)));
 assert.ok(failuresFor({VITE_FIREBASE_PROJECT_ID: 'afghanistanian-scholarships'}).some(label => /production Firebase/.test(label)));
 assert.ok(failuresFor({VITE_FIREBASE_AUTH_DOMAIN: 'afghanistanian-scholarships.firebaseapp.com'}).some(label => /production authDomain/.test(label)));
 assert.ok(failuresFor({VITE_PUBLIC_SITE_URL: 'https://bursyar.vercel.app'}).some(label => /unset for preview/.test(label)));
 assert.ok(failuresFor({VITE_AUTH_HANDLER_MODE: 'same-origin'}).some(label => /same-origin|VITE_AUTH_HANDLER_MODE|firebase-hosted/.test(label)));
 assert.ok(failuresFor({VITE_AUTH_ENVIRONMENT: 'production'}).some(label => /VITE_AUTH_ENVIRONMENT/.test(label)));
});

test('local deployment validation stays loopback emulator only', () => {
 const contract = loadContract(root);
 assert.deepEqual(validateDeployment({contract, environment: 'local', env: localEnv}).failures, []);
 const failuresFor = patch => validateDeployment({contract, environment: 'local', env: {...localEnv, ...patch}}).failures;
 assert.ok(failuresFor({VITE_FIREBASE_PROJECT_ID: 'afghanistanian-scholarships'}).some(label => /production Firebase|VITE_FIREBASE_PROJECT_ID/.test(label)));
 assert.ok(failuresFor({VITE_AUTH_AUTHORIZED_HOSTS: 'localhost,staging.borsiyeh.com'}).some(label => /loopback only/.test(label)));
 assert.ok(failuresFor({VITE_FIREBASE_AUTH_DOMAIN: 'afghanistanian-scholarships.firebaseapp.com'}).some(label => /production authDomain|VITE_FIREBASE_AUTH_DOMAIN/.test(label)));
 const planned = validateDeployment({contract, environment: 'planned_public', env: productionEnv});
 assert.ok(planned.failures.some(label => /deployable contract environment/.test(label)));
});

test('contract mutations catch production contamination, wildcard hosts and premature planned-domain activation', () => {
 const contract = loadContract(root);
 const brokenStaging = clone(contract);
 brokenStaging.environments.staging = {
  ...brokenStaging.environments.staging,
  status: 'active',
  firebaseProjectId: 'afghanistanian-scholarships',
  firebaseAuthDomain: 'afghanistanian-scholarships.firebaseapp.com',
  storageScope: 'production',
  backendUrl: 'https://bursyar-api.onrender.com',
  origin: 'https://bursyar.vercel.app',
  authorizedHosts: ['staging.borsiyeh.com', 'bursyar.vercel.app']
 };
 const stagingFailures = validateContract(brokenStaging).failures;
 assert.ok(stagingFailures.some(label => /staging Firebase project differs from production/.test(label)));
 assert.ok(stagingFailures.some(label => /staging never uses production storage/.test(label)));
 assert.ok(stagingFailures.some(label => /staging authorized hosts never include production/.test(label)));

 const wildcard = clone(contract);
 wildcard.environments.production.authorizedHosts = ['bursyar.vercel.app', '*.vercel.app'];
 assert.ok(validateContract(wildcard).failures.some(label => /temporary deployment URL|only the exact registered production host/.test(label)));

 const tempPreview = clone(contract);
 tempPreview.environments.preview.authorizedHosts = ['bursyar-abc.vercel.app'];
 assert.ok(validateContract(tempPreview).failures.some(label => /preview authorizes no temporary deployment hostname/.test(label)));

 const plannedActive = clone(contract);
 plannedActive.environments.production.authorizedHosts = ['bursyar.vercel.app', 'borsiyeh.com'];
 assert.ok(validateContract(plannedActive).failures.some(label => /planned domain borsiyeh\.com is not in active production authorized hosts/.test(label)));

 const previewProductionProject = clone(contract);
 previewProductionProject.environments.preview = {
  ...previewProductionProject.environments.preview,
  firebaseProjectId: 'afghanistanian-scholarships',
  firebaseAuthDomain: 'afghanistanian-scholarships.firebaseapp.com'
 };
 assert.ok(validateContract(previewProductionProject).failures.some(label => /preview Firebase project differs from production/.test(label)));
});

test('a configured staging auth rewrite passes validation and cannot target production or an unknown host', () => {
 const dir = mkdtempSync(join(tmpdir(), 'bursyar-m48-staging-'));
 try {
  mkdirSync(join(dir, 'config'), {recursive: true});
  mkdirSync(join(dir, '.github', 'workflows'), {recursive: true});
  const stagingContract = pendingContract();
  stagingContract.environments.staging = {
   ...stagingContract.environments.staging,
   status: 'active',
   firebaseProjectId: 'bursyar-staging-review',
   firebaseAuthDomain: 'bursyar-staging-review.firebaseapp.com'
  };
  writeFileSync(join(dir, CONTRACT_PATH), JSON.stringify(stagingContract, null, 2));
  copyFileSync(join(root, 'render.yaml'), join(dir, 'render.yaml'));
  copyFileSync(join(root, 'package.json'), join(dir, 'package.json'));
  writeFileSync(join(dir, '.env.example'), read('.env.example'));
  copyFileSync(join(root, '.github', 'workflows', 'web-checks.yml'), join(dir, '.github', 'workflows', 'web-checks.yml'));
  const vercel = pendingVercel();
  // Mission 57: each host is served a policy that names only its own Firebase
  // project, so the fixture is the real configurator's output.
  const withStaging = configureStaging({contract: pendingContract(), vercel, projectId: 'bursyar-staging-review'}).vercel;
  // One shared policy naming both projects, accepted before, is now refused.
  const sharedPolicy = clone(vercel);
  sharedPolicy.rewrites = clone(withStaging.rewrites);
  for (const source of ['/((?!__/auth/).*)', '/__/auth/(.*)']) {
   const rule = sharedPolicy.headers.find(entry => entry.source === source);
   const header = rule.headers.find(item => item.key === 'Content-Security-Policy');
   header.value = header.value.replaceAll("https://accounts.google.com", "https://accounts.google.com https://bursyar-staging-review.firebaseapp.com");
  }
  writeFileSync(join(dir, 'vercel.json'), JSON.stringify(sharedPolicy));
  assert.ok(validateRepository({root: dir}).failures.some(label => /names only the host's own exact contract Firebase origin/.test(label)));
  writeFileSync(join(dir, 'vercel.json'), JSON.stringify(withStaging));
  const valid = validateRepository({root: dir});
  assert.deepEqual(valid.failures, [], 'a valid host-scoped staging rewrite pair passes static validation');
  const stagingValid = validateRepository({root: dir, environment: 'staging'});
  assert.deepEqual(stagingValid.failures, [], 'staging environment validation accepts its own rewrite pair');

  const productionTarget = clone(withStaging);
  productionTarget.rewrites.find(row => row.has?.[0]?.value === 'staging.borsiyeh.com').destination = 'https://afghanistanian-scholarships.firebaseapp.com/__/auth/:path*';
  writeFileSync(join(dir, 'vercel.json'), JSON.stringify(productionTarget));
  const leaked = validateRepository({root: dir});
  assert.ok(leaked.failures.some(label => /staging auth rewrite never targets the production Firebase project/.test(label)));
  assert.ok(leaked.failures.some(label => /targets its own contract Firebase authDomain/.test(label)));

  const unknownHost = clone(withStaging);
  unknownHost.rewrites.push({source: '/__/auth/:path*', has: [{type: 'host', value: 'temp-preview.vercel.app'}], destination: 'https://bursyar-staging-review.firebaseapp.com/__/auth/:path*'});
  writeFileSync(join(dir, 'vercel.json'), JSON.stringify(unknownHost));
  assert.ok(validateRepository({root: dir}).failures.some(label => /active contract host|unregistered, temporary or planned host/.test(label)));

  writeFileSync(join(dir, 'vercel.json'), JSON.stringify(vercel));
  const missing = validateRepository({root: dir});
  assert.ok(missing.failures.some(label => /staging has its own host-scoped auth handler rewrite/.test(label)));
  assert.ok(missing.failures.some(label => /staging has its own host-scoped Firebase init rewrite/.test(label)));
 } finally {
  rmSync(dir, {recursive: true, force: true});
 }
});

test('repository drift fails closed: missing auth rewrite, wildcard CSP or wrong Firebase project', () => {
 const dir = mkdtempSync(join(tmpdir(), 'bursyar-m48-env-'));
 try {
  mkdirSync(join(dir, 'config'), {recursive: true});
  copyFileSync(join(root, CONTRACT_PATH), join(dir, CONTRACT_PATH));
  copyFileSync(join(root, 'render.yaml'), join(dir, 'render.yaml'));
  copyFileSync(join(root, 'package.json'), join(dir, 'package.json'));
  writeFileSync(join(dir, '.env.example'), read('.env.example'));
  // Keep the same relative workflow path validator expects.
  const workflowDir = join(dir, '.github', 'workflows');
  mkdirSync(workflowDir, {recursive: true});
  copyFileSync(join(root, '.github', 'workflows', 'web-checks.yml'), join(workflowDir, 'web-checks.yml'));
  const vercel = pendingVercel();
  const broken = clone(vercel);
  broken.rewrites = broken.rewrites.filter(row => !row.source.startsWith('/__/'));
  writeFileSync(join(dir, 'vercel.json'), JSON.stringify(broken));
  const missing = validateRepository({root: dir});
  assert.ok(missing.failures.some(label => /declares the \/__\/auth\/:path\* auth handler rewrite/.test(label)));

  const wildcardCsp = clone(vercel);
  const wildcardHeader = wildcardCsp.headers.find(rule => rule.source === '/((?!__/auth/).*)').headers.find(header => header.key === 'Content-Security-Policy');
  wildcardHeader.value = wildcardHeader.value.replace("frame-src 'self'", "frame-src 'self' https://*.firebaseapp.com");
  writeFileSync(join(dir, 'vercel.json'), JSON.stringify(wildcardCsp));
  const csp = validateRepository({root: dir});
  assert.ok(csp.failures.some(label => /no wildcard authentication origins/.test(label)));
  assert.ok(csp.failures.some(label => /contains no wildcard Firebase or Vercel origin/.test(label)));

  writeFileSync(join(dir, 'vercel.json'), JSON.stringify(vercel));
  writeFileSync(join(dir, 'render.yaml'), read('render.yaml').replace('value: afghanistanian-scholarships', 'value: wrong-production-project'));
  const render = validateRepository({root: dir});
  assert.ok(render.failures.some(label => /render\.yaml Firebase project matches the production contract/.test(label)));
 } finally {
  rmSync(dir, {recursive: true, force: true});
 }
});
