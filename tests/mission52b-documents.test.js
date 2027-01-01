// Mission 52B — document loss prevention, retry bounds, review accessibility.
// Pure Node tests for the stale-build decision controller plus source checks
// for the document workflow contracts that are exercised in Chromium/WebKit by
// verification/mission52b-document-loss-browser.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  STALE_BUILD_KEY,
  STALE_BUILD_MAX_RETRIES,
  classifyPreloadFailure,
  createStaleBuildController,
  extractBuildStamp,
  registerStaleBuildWorkGuard,
  staleBuildWorkAtRisk
} from '../src/stale-build.js';

const source = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8');

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    dump: () => Object.fromEntries(data)
  };
}

function fakeWindow(online = true) {
  const win = new EventTarget();
  win.navigator = {onLine: online};
  win.document = {documentElement: {lang: 'en'}};
  return win;
}

function fakeUi() {
  const shown = [];
  let hidden = 0;
  return {
    shown,
    hiddenCount: () => hidden,
    show: view => shown.push(view),
    hide: () => { hidden += 1; },
    last: () => shown.at(-1),
    action: id => shown.at(-1)?.actions?.find(action => action.id === id)
  };
}

function controller(overrides = {}) {
  const win = overrides.win ?? fakeWindow();
  const ui = overrides.ui ?? fakeUi();
  const storage = overrides.storage ?? memoryStorage();
  let reloads = 0;
  let probeImpl = overrides.probe ?? (() => ({kind: 'network', probeFailed: true}));
  const c = createStaleBuildController({
    win,
    ui,
    storage,
    now: overrides.now ?? (() => 1_000_000),
    reload: () => { reloads += 1; },
    probeServedBuild: args => probeImpl(args),
    currentBuild: overrides.currentBuild ?? 'build-1',
    maxRetries: overrides.maxRetries ?? 2
  });
  return {
    c, ui, win, storage,
    reloads: () => reloads,
    setProbe: next => { probeImpl = next; }
  };
}

test('M52-04 build stamp extraction and failure classification separate network from a new deployment', () => {
  assert.equal(extractBuildStamp('<meta name="bursyar-build" content="abc123"/></head>'), 'abc123');
  assert.equal(extractBuildStamp("<meta content='def456' name='bursyar-build'>"), 'def456');
  assert.equal(extractBuildStamp('<html></html>'), '');
  assert.equal(classifyPreloadFailure({online: false, currentStamp: 'a', servedStamp: ''}), 'offline');
  assert.equal(classifyPreloadFailure({currentStamp: 'a', probeFailed: true}), 'network');
  assert.equal(classifyPreloadFailure({currentStamp: 'a', servedStamp: 'a'}), 'network');
  assert.equal(classifyPreloadFailure({currentStamp: 'a', servedStamp: 'b'}), 'deployment');
  assert.equal(classifyPreloadFailure({currentStamp: '', servedStamp: 'b'}), 'unknown');
  assert.equal(classifyPreloadFailure({currentStamp: 'a', servedStamp: ''}), 'unknown');
});

test('M52-04 a transient network failure never reloads, even with no work selected', async () => {
  const {c, ui, reloads, storage} = controller();
  await c.handle(new TypeError('Failed to fetch dynamically imported module'));
  assert.equal(reloads(), 0);
  assert.equal(ui.last().kind, 'network');
  assert.equal(ui.last().title, 'Connection interrupted');
  assert.ok(ui.action('retry'), 'retry action is available');
  assert.equal(storage.getItem(STALE_BUILD_KEY), null);
});

test('M52-04 an offline failure is labelled as offline and never reloads', async () => {
  const win = fakeWindow(false);
  const {c, ui, reloads} = controller({win, probe: () => ({kind: 'offline'})});
  await c.handle(new TypeError('Failed to fetch'));
  assert.equal(reloads(), 0);
  assert.equal(ui.last().kind, 'offline');
  assert.equal(ui.last().title, 'You appear to be offline');
});

test('M52-04 retries are bounded and each retry keeps the notice non-destructive', async () => {
  const {c, ui, reloads} = controller({maxRetries: STALE_BUILD_MAX_RETRIES});
  await c.handle(new TypeError('Failed to fetch'));
  for (let i = 0; i < STALE_BUILD_MAX_RETRIES; i++) {
    assert.equal(ui.action('retry').disabled, false);
    await c.retriesFromNotice();
  }
  assert.equal(c.state.retries, STALE_BUILD_MAX_RETRIES);
  assert.equal(ui.action('retry').disabled, true, 'retry stops after the bound');
  assert.equal(reloads(), 0);
  assert.match(ui.last().message, /still did not answer/i);
});

test('M52-04 a successful retry after a transient failure reloads only when no work is at risk', async () => {
  const {c, ui, reloads, setProbe, storage} = controller();
  await c.handle(new TypeError('Failed to fetch'));
  setProbe(() => ({kind: 'deployment', servedStamp: 'build-2'}));
  await c.retriesFromNotice();
  assert.equal(reloads(), 1);
  assert.equal(storage.getItem(STALE_BUILD_KEY), '1000000');
  assert.ok(ui.hiddenCount() >= 1);
});

test('M52-04 a successful probe after a transient failure reports restored without reloading', async () => {
  const {c, ui, reloads, setProbe} = controller({maxRetries: 1});
  await c.handle(new TypeError('Failed to fetch'));
  setProbe(() => ({kind: 'network', servedStamp: 'build-1'}));
  await c.retriesFromNotice();
  assert.equal(reloads(), 0);
  assert.equal(ui.last().kind, 'restored');
  assert.equal(ui.action('retry').disabled, false, 'restored notice lets the student try the section again');
});

test('M52-04 an unknown probe result does not claim the connection is restored', async () => {
  const {c, ui, reloads, setProbe} = controller({maxRetries: 2});
  await c.handle(new TypeError('Failed to fetch'));
  setProbe(() => ({kind: 'unknown'}));
  await c.retriesFromNotice();
  assert.equal(reloads(), 0);
  assert.equal(ui.last().kind, 'network');
  assert.match(ui.last().message, /still no connection/i);
});

test('M52-04 genuine deployment with unsaved document work never reloads without explicit confirmation', async () => {
  let risk = true;
  const unregister = registerStaleBuildWorkGuard(() => risk);
  try {
    const {c, ui, reloads, storage} = controller({probe: () => ({kind: 'deployment', servedStamp: 'build-2'})});
    await c.handle(new TypeError('Failed to fetch dynamically imported module'));
    assert.equal(reloads(), 0);
    assert.equal(storage.getItem(STALE_BUILD_KEY), null);
    assert.equal(ui.last().kind, 'deployment');
    assert.match(ui.last().body, /discard unsaved document work/i);
    // One click only asks for confirmation; it does not reload.
    ui.action('reload-discard').onClick();
    assert.equal(reloads(), 0);
    assert.match(ui.last().message, /Select the discard button again/i);
    // Keeping the work dismisses the modal and still never reloads.
    ui.action('keep-working').onClick();
    assert.equal(reloads(), 0);
    assert.equal(ui.last().kind, 'update-waiting');
    // The second explicit discard click reloads.
    ui.action('reload-later').onClick();
    assert.equal(reloads(), 0, 'waiting banner asks again for explicit confirmation');
    ui.action('reload-discard').onClick();
    assert.equal(reloads(), 1);
    assert.equal(storage.getItem(STALE_BUILD_KEY), '1000000');
  } finally {
    unregister();
  }
  assert.equal(staleBuildWorkAtRisk(), false);
});

test('M52-04 genuine deployment with no work reloads once, then explains instead of looping', async () => {
  let probe = () => ({kind: 'deployment', servedStamp: 'build-2'});
  const {c, ui, reloads, storage} = controller({probe: () => probe()});
  await c.handle(new TypeError('Failed to fetch dynamically imported module'));
  assert.equal(reloads(), 1);
  assert.equal(storage.getItem(STALE_BUILD_KEY), '1000000');
  // The reloaded page still sees a failure in the same window: no second reload.
  await c.handle(new TypeError('Failed to fetch dynamically imported module'));
  assert.equal(reloads(), 1);
  assert.equal(ui.last().kind, 'update-failed');
  assert.match(ui.last().title, /could not update by itself/i);
});

test('M52-04 work guards combine safely and a broken guard never blocks recovery', () => {
  const a = registerStaleBuildWorkGuard(() => false);
  const b = registerStaleBuildWorkGuard(() => { throw new Error('broken guard'); });
  const c = registerStaleBuildWorkGuard(() => true);
  try {
    assert.equal(staleBuildWorkAtRisk(), true);
  } finally {
    a(); b(); c();
  }
  assert.equal(staleBuildWorkAtRisk(), false);
});

test('M57 returning online never reloads a page on which nothing failed to load', async () => {
  const win = fakeWindow();
  const {c, ui, reloads, storage} = controller({win, probe: () => ({kind: 'deployment', servedStamp: 'build-2'})});
  const settle = () => new Promise(resolve => setTimeout(resolve, 0));
  win.dispatchEvent(new Event('online'));
  await settle();
  assert.equal(reloads(), 0);
  assert.equal(storage.getItem(STALE_BUILD_KEY), null);
  assert.equal(ui.last(), undefined, 'a healthy page shows no notice');
  // A section that does fail to load still gets the new version.
  await c.handle(new TypeError('Failed to fetch dynamically imported module'));
  assert.equal(reloads(), 1);
});

test('M57 closing the connection notice while the check runs cancels the reload', async () => {
  const win = fakeWindow();
  let answer;
  const {c, ui, reloads, setProbe} = controller({win});
  await c.handle(new TypeError('Failed to fetch'));
  setProbe(() => new Promise(resolve => { answer = resolve; }));
  win.dispatchEvent(new Event('online'));
  await new Promise(resolve => setTimeout(resolve, 0));
  ui.action('dismiss').onClick();
  answer({kind: 'deployment', servedStamp: 'build-2'});
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(reloads(), 0);
});

test('M52-04 returning online after an outage clears the retry budget and never reloads unsaved work', async () => {
  const win = fakeWindow(true);
  let probe = () => ({kind: 'offline'});
  const {c, ui, reloads} = controller({win, probe: () => probe(), maxRetries: 1});
  await c.handle(new TypeError('Failed to fetch'));
  assert.equal(ui.last().kind, 'offline');
  await c.retriesFromNotice();
  assert.equal(ui.action('retry').disabled, true);
  probe = () => ({kind: 'network', servedStamp: 'build-1'});
  win.dispatchEvent(new Event('online'));
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(c.state.retries, 0);
  assert.equal(reloads(), 0);
  assert.equal(ui.last().kind, 'restored');
  assert.equal(ui.action('retry').disabled, false);
});

test('M52-04 document workflow registers the in-memory work guard and preserves edits on retry', () => {
  const docs = source('documents.js');
  assert.match(docs, /import \{registerStaleBuildWorkGuard\} from '\.\/stale-build\.js'/);
  assert.match(docs, /registerStaleBuildWorkGuard\(\(\)=>\{/);
  assert.match(docs, /if\(file\.files\?\.length\)return true/);
  assert.match(docs, /if\(preview&&!preview\.hidden\)return true/);
  assert.match(docs, /if\(extractionController\)return true/);
  assert.match(docs, /if\(paste\.open&&pasted\.value\.length>0\)return true/);
  assert.match(docs, /const alreadyEdited=!preview\.hidden&&previewText\.value\.trim\(\)\.length>0&&previewText\.value!==\(pendingOriginalText\?\?''\)/);
  assert.match(docs, /status\.textContent=t\.retryKeptEdits/);
  assert.match(docs, /autoAttempts=2/);
  assert.match(docs, /extractionController=new AbortController\(\)/);
  assert.match(docs, /extracted\.downloadInterrupted&&extracted\.unfinishedPages\?\.length\)showRecovery/);
});

test('M52-04 runtime module retries stay in a bounded query-busted URL set', () => {
  const runtime = source('runtime-loaders.js');
  assert.match(runtime, /export const MAX_RUNTIME_RETRY_URLS = 5/);
  assert.match(runtime, /\(\(attempts\.get\(key\) \?\? 0\) % MAX_RUNTIME_RETRY_URLS\) \+ 1/);
  assert.doesNotMatch(runtime, /attempts\.get\(key\) \?\? 0\) \+ 1/);
});

test('M52-04 stale-build confirmation is a modal alertdialog with a focus trap and inert background', () => {
  const stale = source('stale-build.js');
  assert.match(stale, /if \(view\.modal\) node\.setAttribute\('aria-modal', 'true'\)/);
  assert.match(stale, /const inertBackground = doc =>/);
  assert.match(stale, /try \{ child\.inert = true; \}/);
  assert.match(stale, /if \(event\.key !== 'Tab'\) return;/);
  assert.match(stale, /try \{ last\.focus\?\.\(\); \}/);
  assert.match(stale, /try \{ first\.focus\?\.\(\); \}/);
});

test('M52-04 extraction preserves partial pages and marks a network interruption', () => {
  const extraction = source('document-extraction.js');
  assert.match(extraction, /downloadFailed=error=>Object\.assign\(new Error\('extractionUnavailable'\),\{code:'extractionUnavailable',download:true,cause:error\}\)/);
  assert.match(extraction, /let usedBytes=0,cancelled=false,pageTooLarge=null,unfinishedReason=null,downloadInterrupted=false/);
  assert.match(extraction, /downloadInterrupted=error\.download===true\|\|looksLikeNetworkFailure\(error\)/);
  assert.match(extraction, /\.\.\.\(result\.downloadInterrupted\?\{downloadInterrupted:true\}:\{\}\)/);
  assert.match(extraction, /\.\.\.\(detail\.retrying\?\{retrying:true,attempt:detail\.attempt,attempts:detail\.attempts\}:\{\}\)/);
});

test('M52-09 signed-out documents replace unusable upload controls with one sign-in action', () => {
  const docs = source('documents.js');
  assert.match(docs, /function setSignedOutView\(show\)\{/);
  assert.match(docs, /form\.hidden=show;stageList\.hidden=show;/);
  assert.match(docs, /createSignInActionOnce\(\)/);
  assert.match(docs, /document-signed-out-note/);
  assert.match(docs, /setSignedOutView\(true\)/);
});

test('M52-10/M52-21 review padding and zoom controls are present with localized strings', () => {
  const css = source('mission52b-documents.css');
  const docs = source('documents.js');
  assert.match(css, /#documents \.document-review-text textarea\s*\{[^}]*padding:\s*14px 16px/s);
  assert.match(css, /#documents \.document-original-dialog-viewport\s*\{[^}]*overflow:\s*auto/s);
  assert.match(css, /overflow:\s*auto;[\s\S]*?overscroll-behavior:\s*contain/);
  assert.match(css, /inline-size:\s*calc\(var\(--doc-zoom, 1\) \* 100%\)/);
  assert.match(docs, /enlargeZoomOut/);
  assert.match(docs, /enlargeZoomIn/);
  assert.match(docs, /enlargeZoomReset/);
  assert.match(docs, /enlargeZoomOut\.dataset\.action='zoom-out'/);
  assert.match(docs, /enlargeZoomIn\.dataset\.action='zoom-in'/);
  assert.match(docs, /enlargeZoomReset\.dataset\.action='zoom-reset'/);
  assert.match(docs, /ZOOM_MIN=50,ZOOM_MAX=400,ZOOM_STEP=25/);
  assert.match(docs, /enlargeZoomStatus\.setAttribute\('aria-live','polite'\)/);
  for (const key of ['reviewZoomControls', 'reviewZoomOut', 'reviewZoomIn', 'reviewZoomReset', 'reviewZoomStatus']) {
    const occurrences = docs.split(key).length - 1;
    assert.ok(occurrences >= 4, `${key} must exist in en, fa and ps copy and be used`);
  }
});

test('M52-18 document recovery copy explains errors in student language without dropping accuracy warnings', () => {
  const docs = source('documents.js');
  assert.match(docs, /Text recognition \(OCR\) can make mistakes/);
  assert.match(docs, /cannot prove who issued the document/);
  assert.match(docs, /Your edited text is still here\. Save it first/);
  assert.match(docs, /You appear to be offline\. Your selected file is still here/);
  assert.match(docs, /Connection interrupted\. Trying again \(\{attempt\} of \{total\}\)/);
  assert.match(docs, /د متن پېژندنه \(OCR\)/);
  assert.match(docs, /متن‌خوانی \(OCR\)/);
  const signIn = source('sign-in-action.js');
  assert.doesNotMatch(signIn, /refresh token/i);
  assert.match(signIn, /keeps you signed in on this browser until you sign out/);
});
