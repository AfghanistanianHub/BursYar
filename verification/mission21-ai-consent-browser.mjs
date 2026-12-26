// Mission 21 (M20-02 / M20-03): authenticated AI consent states in a real
// browser, backed by the local Firebase Auth emulator.
//
// - Real src/ai-consent.js runs in the Vite dev build with the Firebase SDK
//   connected to the Auth emulator (DEV build only). Synthetic account only
//   (ai.consent.m21@example.test); its ID token is never sent to a real server.
// - /api/ai-consent is answered by Playwright routes that mock the provider
//   capability contract (checking, blocked, sign-in required, available,
//   consented, backend failure, consent withdrawal). No request leaves for the
//   local machine; /api/analyze is refused and every external request is aborted.
//   No external AI provider (Amazon Bedrock or Groq) is called or enabled.
// - Screenshots land in verification/artifacts/mission21-ai-consent.
//   Run with: npm run test:ai-consent-browser
import assert from 'node:assert/strict';
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdirSync} from 'node:fs';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {aiConsentCopy} from '../src/ai-consent.js';

const projectId = 'demo-bursyar';
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099';
assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST, 'run inside the Auth emulator: npm run test:ai-consent-browser');
const emulatorUrl = `http://${authHost}`;
const firebaseConfig = {apiKey: 'demo-api-key', projectId, authDomain: authHost};
Object.assign(process.env, {
  VITE_FIREBASE_API_KEY: firebaseConfig.apiKey,
  VITE_FIREBASE_PROJECT_ID: firebaseConfig.projectId,
  VITE_FIREBASE_AUTH_DOMAIN: firebaseConfig.authDomain,
  VITE_FIREBASE_AUTH_EMULATOR: emulatorUrl
});

const outDir = 'verification/artifacts/mission21-ai-consent';
mkdirSync(outDir, {recursive: true});

const adminAuth = getAuth(initializeApp({projectId}, 'bursyar-mission21-ai-consent'));

// Emulator Google sign-in: an unsigned provider payload is acceptable for the
// local emulator only, exactly as verification/emulator.mjs does.
function idpJwt(email) {
  const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  return b64({alg: 'none', typ: 'JWT'}) + '.' + b64({
    sub: email, email, email_verified: true, name: 'Emulator demo user',
    iss: 'https://accounts.google.com', aud: 'demo-client'
  }) + '.';
}
async function emulatorSignIn(email) {
  const response = await fetch(`${emulatorUrl}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo-key`, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({
      requestUri: 'http://localhost',
      postBody: new URLSearchParams({providerId: 'google.com', id_token: idpJwt(email)}).toString(),
      returnSecureToken: true,
      returnIdpCredential: true
    })
  });
  assert.equal(response.status, 200, 'emulator Google sign-in must succeed');
  return response.json();
}

// One synthetic account with the pilot claim, matching verification/workspace-visual.mjs.
const syntheticEmail = 'ai.consent.m21@example.test';
const created = await emulatorSignIn(syntheticEmail);
await adminAuth.setCustomUserClaims(created.localId, {bursyarDemo: true});
const session = await emulatorSignIn(syntheticEmail);

const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = `http://127.0.0.1:${vite.httpServer.address().port}`;

const offerBase = {available: true, provider: 'bedrock', version: 1, regions: ['AF', 'CA'], consent: null};
const storedConsent = {provider: 'bedrock', version: 1, adult: true, consent: true, country: 'AF', givenAt: '2026-12-20T12:00:00.000Z'};
const json = (status, body) => ({status, contentType: 'application/json', body: JSON.stringify(body)});
const t = aiConsentCopy.en;

let browser, checks = 0, scenes = 0;
const ok = (condition, message) => { assert.ok(condition, message); checks++; };

// Opens a fresh 390x844 check view. handler(route, request, call) answers
// /api/ai-consent once the scene is armed; before that, the page is kept inert
// while the synthetic emulator session is created.
async function openScene({signedIn, language = 'en', handler}) {
  const context = await browser.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: 1, reducedMotion: 'reduce'});
  await context.addInitScript(value => { try { localStorage.setItem('bursyar-language', value); } catch {} }, language);
  const calls = [];
  const external = [];
  let armed = false;
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin && url.origin !== emulatorUrl) {
      external.push(url.href);
      return route.abort();
    }
    if (url.origin !== origin) return route.continue();
    if (url.pathname === '/api/ai-consent') {
      if (!armed) return route.fulfill(json(200, {available: false}));
      const entry = {method: request.method(), authorization: request.headers().authorization ?? '', body: request.postData() ?? null};
      calls.push(entry);
      return handler(route, request, entry);
    }
    if (url.pathname === '/api/analyze') {
      calls.push({method: request.method(), forbiddenAnalysis: true, authorization: request.headers().authorization ?? ''});
      return route.fulfill(json(403, {error: 'Inference is forbidden in Mission 21 verification'}));
    }
    if (url.pathname === '/health' || url.pathname.startsWith('/api/')) {
      return route.fulfill(json(503, {error: 'Stubbed in Mission 21 verification'}));
    }
    return route.continue();
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin + '/#top', {waitUntil: 'domcontentloaded'});
  if (signedIn) {
    const signed = await page.evaluate(async ({config, host, token}) => {
      const module = await import('/verification/support/emulator-session.js');
      return module.signInWithEmulator({...config, emulatorUrl: host, idToken: token});
    }, {config: firebaseConfig, host: emulatorUrl, token: session.idToken});
    assert.equal(signed.uid, session.localId, 'the browser session must belong to the synthetic emulator account');
  }
  armed = true;
  await page.goto(origin + '/?view=check#/check', {waitUntil: 'domcontentloaded'});
  if (signedIn) await page.reload({waitUntil: 'domcontentloaded'});
  await expect(page.locator('html')).toHaveAttribute('lang', language);
  await expect(page.locator('#analyze-form > .ai-consent')).toBeAttached();
  return {page, context, calls, external, errors};
}

const sectionOf = page => page.locator('#analyze-form > .ai-consent');
const parts = page => {
  const section = sectionOf(page);
  return {
    section,
    title: section.locator('> h3'),
    note: section.locator('> p').first(),
    body: section.locator('> div'),
    status: section.locator('> p.ai-consent-status')
  };
};
async function shot(section, name) {
  await section.screenshot({path: `${outDir}/${name}.png`});
  scenes++;
}
async function closeScene(scene) {
  assert.deepEqual(scene.errors, [], 'no page errors: ' + scene.errors.join(' | '));
  assert.deepEqual(scene.external, [], 'no external network requests: ' + scene.external.join(', '));
  assert.deepEqual(scene.calls.filter(call => call.forbiddenAnalysis), [], '/api/analyze must never be called');
  await scene.context.close();
}

try {
  browser = await chromium.launch({args: ['--no-sandbox']});

  // 1. Checking: a pending availability answer shows only the compact neutral bar.
  //    Rendered in EN, FA and PS so the new neutral copy is proven in a browser.
  for (const language of ['en', 'fa', 'ps']) {
    let release;
    const scene = await openScene({
      signedIn: true,
      language,
      handler: route => {
        release = () => route.fulfill(json(403, {error: 'Sign in with an approved account', code: 'account_not_enrolled'}));
      }
    });
    const p = parts(scene.page);
    await expect(p.section).toHaveAttribute('data-state', 'checking');
    await expect(p.section).toBeVisible();
    await expect(p.title).toHaveText(aiConsentCopy[language].neutralTitle);
    await expect(p.note).toBeHidden();
    await expect(p.body).toHaveText(aiConsentCopy[language].checking);
    ok(!/Bedrock|Groq/.test(await p.section.innerText()), `${language}: checking state must not name a provider`);
    ok(await p.section.locator('input,select,button').count() === 0, `${language}: checking state offers no consent controls`);
    ok((await p.section.boundingBox()).height < 180, `${language}: checking state is a compact bar`);
    ok(scene.calls.every(call => call.method === 'GET'), `${language}: checking sends no write request`);
    await shot(p.section, `checking-${language}`);
    // Release with a non-transient answer so the scene settles before closing.
    release();
    await expect(p.section).toHaveAttribute('data-state', 'blocked');
    await expect(p.title).toHaveText(aiConsentCopy[language].neutralTitle);
    ok(scene.calls.some(call => call.authorization.startsWith('Bearer ')), `${language}: signed-in request carried the synthetic emulator token`);
    await closeScene(scene);
  }

  // 2. Blocked: a signed-in account outside the pilot sees the compact reason,
  //    the neutral title, no disclosure and no consent controls.
  {
    const scene = await openScene({
      signedIn: true,
      handler: route => route.fulfill(json(403, {error: 'Sign in with an approved account', code: 'account_not_enrolled'}))
    });
    const p = parts(scene.page);
    await expect(p.section).toHaveAttribute('data-state', 'blocked');
    await expect(p.section).toBeVisible();
    await expect(p.title).toHaveText(t.neutralTitle);
    await expect(p.note).toBeHidden();
    await expect(p.body).toHaveText(t.notEnrolled);
    ok(!/Bedrock|Groq/.test(await p.section.innerText()), 'blocked state must not name a provider');
    ok(!/available now/i.test(await p.section.innerText()), 'blocked state must not suggest the service is available');
    ok(await p.section.locator('input,select,button').count() === 0, 'blocked state offers no consent controls');
    ok((await p.section.boundingBox()).height < 200, 'blocked state is a compact bar');
    await shot(p.section, 'blocked-not-enrolled');
    await closeScene(scene);
  }

  // 3. Sign-in required: signed-out public availability names the provider and
  //    shows the complete privacy disclosure, with no control that records consent.
  {
    const scene = await openScene({
      signedIn: false,
      handler: (route, request, call) => {
        ok(!call.authorization, 'signed-out availability request sends no token');
        return route.fulfill(json(200, {available: true, provider: 'bedrock', signedIn: false}));
      }
    });
    const p = parts(scene.page);
    await expect(p.section).toHaveAttribute('data-state', 'signIn');
    await expect(p.section).toBeVisible();
    await expect(p.title).toHaveText(t.title);
    await expect(p.note).toBeVisible();
    await expect(p.note).toHaveText(t.note);
    await expect(p.body).toHaveText(t.signIn);
    const disclosure = await p.note.innerText();
    for (const phrase of ['Amazon Bedrock', 'Amazon Web Services (AWS)', 'does not keep this text', 'Do not paste personal details', 'withdraw at any time']) {
      ok(disclosure.includes(phrase), `sign-in disclosure must include "${phrase}"`);
    }
    ok(await p.section.locator('input,select,button').count() === 0, 'sign-in state cannot record consent');
    ok(!await p.section.locator('input[name="ai-consent-agree"]').count(), 'no consent checkbox before sign-in');
    await shot(p.section, 'sign-in-required');
    await closeScene(scene);
  }

  // 4. Available -> give consent -> consented: disclosure is on screen before
  //    any consent can be recorded; the PUT body matches the mocked contract.
  const putBodies = [];
  {
    let stored = null;
    const scene = await openScene({
      signedIn: true,
      handler: (route, request, call) => {
        const method = request.method();
        if (method === 'GET') return route.fulfill(json(200, {...offerBase, consent: stored}));
        if (method === 'PUT') {
          const payload = JSON.parse(call.body ?? '{}');
          putBodies.push(payload);
          stored = {...storedConsent, provider: payload.provider, version: payload.version, country: payload.country};
          return route.fulfill(json(200, {...offerBase, consent: stored}));
        }
        return route.fulfill(json(405, {error: 'Method unavailable'}));
      }
    });
    const p = parts(scene.page);
    await expect(p.section).toHaveAttribute('data-state', 'available');
    await expect(p.section).toBeVisible();
    await expect(p.title).toHaveText(t.title);
    await expect(p.note).toBeVisible();
    await expect(p.note).toHaveText(t.note);
    ok(await p.section.locator('input[name="ai-consent-adult"]').count() === 1, 'adult confirmation exists');
    ok(await p.section.locator('input[name="ai-consent-agree"]').count() === 1, 'provider consent checkbox exists');
    ok(await p.section.locator('select[name="ai-consent-country"]').count() === 1, 'country select exists');
    ok(await p.section.locator('button').count() === 1, 'one give-consent button exists');
    const agreeLabel = await p.section.locator('input[name="ai-consent-agree"]').evaluate(el => el.labels?.[0]?.textContent ?? '');
    ok(agreeLabel === t.agree, 'consent checkbox label carries the full provider agreement');
    const disclosureFirst = await p.section.evaluate(el => {
      const note = el.querySelector(':scope > p');
      const agree = el.querySelector('input[name="ai-consent-agree"]');
      return !!(note.compareDocumentPosition(agree) & Node.DOCUMENT_POSITION_FOLLOWING) && note.checkVisibility();
    });
    ok(disclosureFirst, 'the complete disclosure is rendered and visible before the consent controls');
    await shot(p.section, 'available');
    // Pressing the button without ticking the boxes records nothing.
    await p.section.locator('button').click();
    await expect(p.status).toHaveText(t.required);
    ok(putBodies.length === 0, 'incomplete consent must not send a PUT request');
    ok(await p.note.isVisible(), 'disclosure stays visible at the decision point');
    await p.section.locator('input[name="ai-consent-adult"]').check();
    await p.section.locator('input[name="ai-consent-agree"]').check();
    await p.section.locator('select[name="ai-consent-country"]').selectOption('AF');
    ok(await p.note.isVisible(), 'disclosure is visible when consent is about to be recorded');
    await p.section.locator('button').click();
    await expect(p.section).toHaveAttribute('data-state', 'consented');
    await expect(p.status).toHaveText(t.saved);
    ok(putBodies.length === 1, 'one PUT request recorded the consent');
    assert.deepEqual(putBodies[0], {provider: 'bedrock', version: 1, adult: true, consent: true, country: 'AF'});
    await expect(p.title).toHaveText(t.title);
    await expect(p.note).toBeVisible();
    await expect(p.note).toHaveText(t.note);
    ok((await p.body.innerText()).includes('You gave consent on'), 'consented state shows the recorded date');
    ok((await p.body.innerText()).includes('Afghanistan'), 'consented state shows the recorded country');
    ok(await p.section.locator('button').count() === 1, 'one withdraw button exists');
    await shot(p.section, 'consented');
    await closeScene(scene);
  }

  // 5. Consented on load -> consent withdrawal restores the available state.
  {
    let deletes = 0;
    let stored = {...storedConsent};
    const scene = await openScene({
      signedIn: true,
      handler: (route, request) => {
        if (request.method() === 'GET') return route.fulfill(json(200, {...offerBase, consent: stored}));
        if (request.method() === 'DELETE') {
          deletes++;
          stored = null;
          return route.fulfill(json(200, {...offerBase, consent: null}));
        }
        return route.fulfill(json(405, {error: 'Method unavailable'}));
      }
    });
    const p = parts(scene.page);
    await expect(p.section).toHaveAttribute('data-state', 'consented');
    await expect(p.title).toHaveText(t.title);
    await expect(p.note).toBeVisible();
    await expect(p.note).toHaveText(t.note);
    await expect(p.section.locator('button')).toHaveText(t.withdraw);
    await shot(p.section, 'consented-on-load');
    await p.section.locator('button').click();
    await expect(p.section).toHaveAttribute('data-state', 'available');
    await expect(p.status).toHaveText(t.withdrawn);
    ok(deletes === 1, 'one DELETE request withdrew the consent');
    await expect(p.note).toBeVisible();
    await expect(p.note).toHaveText(t.note);
    ok(await p.section.locator('input[name="ai-consent-agree"]').count() === 1, 'consent controls return after withdrawal');
    ok(await p.section.locator('button').count() === 1, 'the give-consent action returns after withdrawal');
    await shot(p.section, 'withdrawn');
    await closeScene(scene);
  }

  // 6. Backend request failure while saving: nothing changes, the failure is
  //    reported once, and the disclosure and controls stay on screen.
  {
    const scene = await openScene({
      signedIn: true,
      handler: (route, request) => {
        if (request.method() === 'GET') return route.fulfill(json(200, offerBase));
        if (request.method() === 'PUT') return route.fulfill(json(503, {error: 'AI consent unavailable', code: 'unavailable'}));
        return route.fulfill(json(405, {error: 'Method unavailable'}));
      }
    });
    const p = parts(scene.page);
    await expect(p.section).toHaveAttribute('data-state', 'available');
    await p.section.locator('input[name="ai-consent-adult"]').check();
    await p.section.locator('input[name="ai-consent-agree"]').check();
    await p.section.locator('select[name="ai-consent-country"]').selectOption('AF');
    await p.section.locator('button').click();
    await expect(p.status).toHaveText(t.error);
    await expect(p.section).toHaveAttribute('data-state', 'available');
    ok(scene.calls.filter(call => call.method === 'PUT').length === 1, 'a failed save is not repeated');
    await expect(p.note).toBeVisible();
    await expect(p.note).toHaveText(t.note);
    ok(await p.section.locator('input[name="ai-consent-agree"]').count() === 1, 'consent is not recorded on failure');
    await shot(p.section, 'backend-save-failure');
    await closeScene(scene);
  }

  // 7. Backend request failure while checking: a non-transient error settles in
  //    the compact neutral unavailable bar instead of retrying for 90 seconds.
  {
    const scene = await openScene({
      signedIn: true,
      handler: route => route.fulfill(json(404, {error: 'Not found'}))
    });
    const p = parts(scene.page);
    await expect(p.section).toHaveAttribute('data-state', 'blocked');
    await expect(p.section).toBeVisible();
    await expect(p.title).toHaveText(t.neutralTitle);
    await expect(p.note).toBeHidden();
    await expect(p.body).toHaveText(t.loadError);
    ok(!/Bedrock|Groq/.test(await p.section.innerText()), 'load failure must not name a provider');
    ok(await p.section.locator('input,select,button').count() === 0, 'load failure offers no consent controls');
    ok(scene.calls.filter(call => call.method === 'GET').length === 1, 'a non-transient failure is asked once');
    await shot(p.section, 'backend-check-failure');
    await closeScene(scene);
  }

  console.log(JSON.stringify({
    event: 'mission21_ai_consent_browser',
    states: ['checking', 'blocked', 'signIn', 'available', 'consented', 'consentWithdrawal', 'backendSaveFailure', 'backendCheckFailure'],
    localesRendered: ['en', 'fa', 'ps'],
    syntheticAccount: syntheticEmail,
    externalAiProvider: 'none (capabilities mocked; /api/analyze refused; external requests aborted)',
    checks,
    screenshots: scenes
  }));
} finally {
  await browser?.close();
  await vite.close();
}
