// Mission 50 final correction regressions (C50-01 to C50-06).
// These tests are executable and cover the four code defects from the
// independent clearance report plus the deployment-guard gaps and the
// sanitized startup diagnostic.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {createServer} from 'node:net';
import {createEmailDeliveryGuard, EMAIL_COOLDOWN_MS} from '../src/auth-email.js';
import {identityEndsSession} from '../src/auth.js';
import {firebaseVerificationGaps} from '../engine/auth.js';
import {loadContract, validateDeployment, validateContract, vercelEnvironmentForLevel} from '../scripts/validate-auth-environment.mjs';
import {runBuildGuard} from '../scripts/build.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = path => readFileSync(join(root, path), 'utf8');
const clone = value => JSON.parse(JSON.stringify(value));
const memoryStorage = () => {
 const data = new Map();
 return {getItem: key => data.has(key) ? data.get(key) : null, setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key)};
};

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

const previewEnv = {
 VITE_AUTH_ENVIRONMENT: 'preview',
 VITE_FIREBASE_PROJECT_ID: 'bursyar-staging-review',
 VITE_FIREBASE_AUTH_DOMAIN: 'bursyar-staging-review.firebaseapp.com',
 VITE_AUTH_HANDLER_MODE: 'firebase-hosted',
 VITE_AUTH_AUTHORIZED_HOSTS: '',
 VITE_PUBLIC_SITE_URL: ''
};

function configuredPreview(contract) {
 const next = clone(contract);
 next.environments.preview = {
  ...next.environments.preview,
  status: 'active',
  firebaseProjectId: 'bursyar-staging-review',
  firebaseAuthDomain: 'bursyar-staging-review.firebaseapp.com'
 };
 next.environments.preview.ownerActions = undefined;
 return next;
}

// ---------- C50-01: redirect errors open the dialog and stay visible ----------

test('C50-01 every redirect error opens the account dialog, not only account linking', () => {
 const panel = read('src/account-panel.js');
 const firstRender = panel.slice(panel.indexOf('async function firstRender()'));
 assert.match(firstRender, /if \(dialog && !dialog\.open && account && !account\.open\) account\.open = true;/);
 const openIndex = firstRender.indexOf('if (dialog && !dialog.open && account && !account.open) account.open = true;');
 const linkIndex = firstRender.indexOf("if (issue === 'link')");
 assert.ok(openIndex > 0 && linkIndex > 0 && openIndex < linkIndex, 'dialog opens before the link/non-link branch');
 assert.match(panel, /non-link redirect errors/i);
 // Mission 52B adds error styling to the same localized redirect message.
 assert.match(panel, /say\(signInFailureMessage\(\{code: issue\}, language\), \{tone: 'error'\}\)/);
});

// ---------- C50-02: registration input survives a delayed Firebase start ----------

test('C50-02 delayed first auth event does not reset panel memory or rebuild a filled form', () => {
 const main = read('src/main.js');
 assert.match(main, /if\(wasSignedIn\)resetAccountPanelMemory\(\);/);
 assert.match(main, /const typing=first&&!signedIn&&\[\.\.\.document\.querySelectorAll\('#account-controls \.bx-auth-form input:not\(\[type="checkbox"\]\)'\)\]\.some\(input=>input\.value\);/);
 assert.match(main, /if\(!typing\)renderAccountControls\(\);/);
 const panel = read('src/account-panel.js');
 assert.match(panel, /if \(!issue && \[\.\.\.body\.querySelectorAll\('\.bx-auth-form input:not\(\[type="checkbox"\]\)'\)\]\.some\(input => input\.value\)\) return;/);
 // The browser suite has a real delayed-Firebase scenario for the same case.
 assert.match(read('verification/mission50-auth-emulator-browser.mjs'), /C50_02/);
});

// ---------- C50-03: stale identity check cannot sign out another account ----------

test('C50-03 a late background answer applies only to the exact account that was checked', () => {
 const accountA = {uid: 'account-A'};
 const accountB = {uid: 'account-B'};
 assert.equal(identityEndsSession({code: 'auth/user-disabled'}, accountA, accountB), false, 'disabled answer for A does not end B');
 assert.equal(identityEndsSession({code: 'auth/user-disabled'}, accountA, null), false, 'disabled answer for A does not act after sign-out');
 assert.equal(identityEndsSession({code: 'auth/user-token-expired'}, accountA, accountA), true, 'same account still ends its own session');
 assert.equal(identityEndsSession({code: 'auth/network-request-failed'}, accountA, accountA), false, 'network failure keeps the session');
 const auth = read('src/auth.js');
 assert.match(auth, /export function identityEndsSession\(error,checkedUser,currentUser\)/);
 assert.match(auth, /if\(identityEndsSession\(error,user,auth\.currentUser\)\)/);
});

// ---------- C50-04: same reset cooldown for known and unknown accounts ----------

test('C50-04 known and unknown reset addresses start the same cooldown', async () => {
 const clock = 1_000_000;
 const knownStorage = memoryStorage();
 const known = createEmailDeliveryGuard({storage: knownStorage, now: () => clock, cooldownMs: EMAIL_COOLDOWN_MS});
 await known.send({action: 'resetPassword', email: 'known@example.test', dispatch: async () => 'sent'});
 let knownSecond;
 try {
  await known.send({action: 'resetPassword', email: 'known@example.test', dispatch: async () => 'should not send'});
 } catch (error) { knownSecond = error; }
 assert.equal(knownSecond?.code, 'auth/email-cooldown', 'known address is cooling down after success');

 let unknownCalls = 0;
 const unknown = createEmailDeliveryGuard({storage: memoryStorage(), now: () => clock, cooldownMs: EMAIL_COOLDOWN_MS});
 let unknownFirst;
 try {
  await unknown.send({action: 'resetPassword', email: 'unknown@example.test', dispatch: async () => {
   unknownCalls++;
   throw Object.assign(Error('No account'), {code: 'auth/user-not-found'});
  }});
 } catch (error) { unknownFirst = error; }
 assert.equal(unknownFirst?.code, 'auth/user-not-found', 'the first unknown-address attempt reports user-not-found');
 assert.equal(unknown.retryAfter('resetPassword', 'unknown@example.test'), clock + EMAIL_COOLDOWN_MS, 'unknown address starts the cooldown');
 let unknownSecond;
 try {
  await unknown.send({action: 'resetPassword', email: 'unknown@example.test', dispatch: async () => {
   unknownCalls++;
   return 'should not send';
  }});
 } catch (error) { unknownSecond = error; }
 assert.equal(unknownSecond?.code, 'auth/email-cooldown', 'second unknown-address attempt is throttled before the network call');
 assert.equal(unknownSecond?.retryAfter, knownSecond?.retryAfter, 'known and unknown addresses report the same cooldown');
 assert.equal(unknownCalls, 1, 'the second unknown-address attempt makes no network call');
});

// ---------- C50-05 / C50-06: hosted guards and documentation ----------

test('hosted Vercel builds refuse local and cannot be relabelled to skip required configuration', () => {
 const contract = loadContract(root);
 assert.equal(vercelEnvironmentForLevel('production'), 'production');
 assert.equal(vercelEnvironmentForLevel('preview'), 'preview');
 assert.equal(vercelEnvironmentForLevel('development'), 'local');
 assert.equal(vercelEnvironmentForLevel('staging'), 'staging');
 assert.equal(vercelEnvironmentForLevel('other'), null);

 const aligned = validateDeployment({contract, environment: 'production', env: {...productionEnv, VERCEL: '1', VERCEL_ENV: 'production'}});
 assert.deepEqual(aligned.failures, []);

 const localOnVercel = validateDeployment({contract, environment: 'local', env: {...localEnv, VERCEL: '1', VERCEL_ENV: 'development'}});
 assert.ok(localOnVercel.failures.some(label => /local environment is refused in hosted Vercel or Render builds/.test(label)));
 assert.equal(runBuildGuard({root, env: {...localEnv, VERCEL: '1', VERCEL_ENV: 'production'}}).ok, false, 'declaring local cannot pass a production Vercel build');
 assert.equal(runBuildGuard({root, env: {...localEnv, VERCEL: '1', VERCEL_ENV: 'development'}}).ok, false, 'local is refused for Vercel development builds');

 const mislabelled = runBuildGuard({root, env: {...productionEnv, VITE_AUTH_ENVIRONMENT: 'preview', VERCEL: '1', VERCEL_ENV: 'production'}});
 assert.equal(mislabelled.ok, false, 'a production Vercel build cannot pass as preview');
 assert.ok(mislabelled.failures.some(label => /VITE_AUTH_ENVIRONMENT matches VERCEL_ENV \(production\)/.test(label)));

 const previewOnProduction = validateDeployment({contract: configuredPreview(contract), environment: 'preview', env: {...previewEnv, VERCEL: '1', VERCEL_ENV: 'production'}});
 assert.ok(previewOnProduction.failures.some(label => /VITE_AUTH_ENVIRONMENT matches VERCEL_ENV \(production\)/.test(label)));

 const productionOnPreview = validateDeployment({contract, environment: 'production', env: {...productionEnv, VERCEL: '1', VERCEL_ENV: 'preview'}});
 assert.ok(productionOnPreview.failures.some(label => /VITE_AUTH_ENVIRONMENT matches VERCEL_ENV \(preview\)/.test(label)));
});

test('hosted Render builds run the deployment guard and refuse local', () => {
 const unconfigured = runBuildGuard({root, env: {RENDER: 'true'}});
 assert.equal(unconfigured.ok, false, 'a Render build without VITE_AUTH_ENVIRONMENT fails closed');
 assert.equal(unconfigured.mode, 'deployment');
 assert.ok(unconfigured.failures.some(label => /VITE_AUTH_ENVIRONMENT|VERCEL_ENV/.test(label)));

 const renderLocal = runBuildGuard({root, env: {...localEnv, RENDER: 'true'}});
 assert.equal(renderLocal.ok, false, 'Render refuses local');
 assert.ok(renderLocal.failures.some(label => /local environment is refused in hosted Vercel or Render builds/.test(label)));

 const renderProduction = runBuildGuard({root, env: {...productionEnv, RENDER: 'true'}});
 assert.equal(renderProduction.ok, true, 'a fully configured Render production build still passes');
 const contract = loadContract(root);
 assert.ok(validateDeployment({contract, environment: 'production', env: {...productionEnv, RENDER: 'true'}}).failures.every(label => !/RENDER|local environment/.test(label)));
});

test('preview documentation matches the fail-closed validator and staging variables are all documented', () => {
 const contract = loadContract(root);
 assert.deepEqual(validateContract(contract).failures, []);
 assert.ok(contract.environments.preview.ownerActions.every(action => !/leave Firebase unconfigured/i.test(action)));
 const preview = validateDeployment({contract, environment: 'preview', env: previewEnv});
 assert.ok(preview.failures.length >= 2, 'an unconfigured preview fails closed');
 assert.ok(preview.failures.some(label => /owner action required/.test(label)));

 const hosted = read('audit/mission50/HOSTED-CONFIGURATION-REQUIREMENTS.md');
 const environment = read('docs/mission48/ENVIRONMENT-CONTRACT.md');
 for (const doc of [hosted, environment]) {
  assert.match(doc, /RENDER_EXTERNAL_URL/);
  assert.match(doc, /BURSYAR_REVIEW_PILOT_UIDS_JSON/);
  assert.doesNotMatch(doc, /leave Firebase unconfigured so only/i);
  assert.match(doc, /fails closed/i);
 }
 assert.match(hosted, /VITE_AUTH_ENVIRONMENT=local/);
 assert.match(hosted, /RENDER/);
});

// ---------- Sanitized startup diagnostic ----------

test('missing Firebase verification configuration logs one sanitized startup diagnostic', async () => {
 assert.deepEqual(firebaseVerificationGaps({FIREBASE_PROJECT_ID: 'demo-bursyar', FIREBASE_WEB_API_KEY: 'valid-backend-key-123'}), []);
 assert.deepEqual(firebaseVerificationGaps({FIREBASE_PROJECT_ID: 'demo-bursyar', FIREBASE_WEB_API_KEY: ''}), ['FIREBASE_WEB_API_KEY']);
 assert.deepEqual(firebaseVerificationGaps({FIREBASE_PROJECT_ID: 'bad', FIREBASE_WEB_API_KEY: 'short'}), ['FIREBASE_PROJECT_ID', 'FIREBASE_WEB_API_KEY']);
 const secret = 'super-secret-value-that-must-not-appear';
 const gaps = firebaseVerificationGaps({FIREBASE_PROJECT_ID: 'demo-bursyar', FIREBASE_WEB_API_KEY: secret});
 assert.deepEqual(gaps, []);
 assert.ok(!JSON.stringify(gaps).includes(secret));
 assert.match(read('engine/server.js'), /Firebase verification configuration incomplete: \$\{verificationGaps\.join\(', '\)\} missing or invalid; authenticated requests will be refused\./);

 const reserve = createServer();
 await new Promise(resolve => reserve.listen(0, '127.0.0.1', resolve));
 const port = reserve.address().port;
 await new Promise(resolve => reserve.close(resolve));
 const child = spawn(process.execPath, ['engine/server.js'], {
  cwd: root,
  env: {PATH: process.env.PATH, PORT: String(port), BURSYAR_HOST: '0.0.0.0', BURSYAR_ORIGIN: 'https://bursyar.vercel.app', FIREBASE_PROJECT_ID: 'demo-bursyar', FIREBASE_WEB_API_KEY: ''},
  stdio: ['ignore', 'pipe', 'pipe']
 });
 let stderr = '';
 child.stderr.on('data', chunk => { stderr += chunk; });
 const exited = new Promise(resolve => child.once('exit', resolve));
 try {
  for (let i = 0; i < 200 && !/Firebase verification configuration incomplete/.test(stderr) && child.exitCode === null; i++) await delay(100);
  assert.match(stderr, /Firebase verification configuration incomplete: FIREBASE_WEB_API_KEY missing or invalid; authenticated requests will be refused\./);
  assert.ok(!stderr.includes('error TS') && stderr.length < 2000);
 } finally {
  child.kill('SIGTERM');
  await Promise.race([exited, delay(3000)]);
 }
});
