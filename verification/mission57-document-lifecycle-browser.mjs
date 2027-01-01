// Mission 57: the whole life of a private document, on a phone, in three languages.
//
// Real Firebase SDK and real src/auth.js against the Auth emulator, the real
// BursYar API, a real document database and the real local text recognition.
// Synthetic accounts and records only (example.test).
//
//   npm run test:mission57-lifecycle          ONLY="faults en" runs a part
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createServer} from 'vite';
import {mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';

const projectId = 'demo-bursyar';
assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST, 'run inside the Firebase Auth emulator');
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const password = 'long pass phrase lifecycle';
Object.assign(process.env, {VITE_FIREBASE_API_KEY: 'demo-api-key', VITE_FIREBASE_PROJECT_ID: projectId, VITE_FIREBASE_AUTH_DOMAIN: authHost, VITE_FIREBASE_AUTH_EMULATOR: `http://${authHost}`});
const admin = getAuth(initializeApp({projectId}, 'mission57-lifecycle'));
const directory = mkdtempSync(join(tmpdir(), 'bursyar-m57-'));
const store = join(directory, 'store');
mkdirSync(store, {mode: 0o700});
const shots = process.env.SHOT_DIR;
if (shots) mkdirSync(shots, {recursive: true});
const vite = await createServer({cacheDir: join(directory, 'vite'), server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const url = `http://127.0.0.1:${vite.httpServer.address().port}`;
const documents = new DocumentStore(join(store, 'documents.db'));
const noInference = () => { throw Error('inference forbidden'); };
const api = createInferenceServer({projectId, origin: url, documents, quota: {reserve: noInference}, infer: async () => noInference(), verify: token => admin.verifyIdToken(token, true), diagnose() {}});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiUrl = `http://127.0.0.1:${api.address().port}`;

let browser, passed = 0;
const failures = [];
const check = (condition, message) => { if (condition) passed++; else { failures.push(message); console.log(`FAIL ${message}`); } };
const account = async email => { const user = await admin.createUser({email, password, emailVerified: true}); await admin.setCustomUserClaims(user.uid, {bursyarDemo: true}); return user.uid; };
// Everything the database keeps on disk, including any journal.
const onDisk = text => readdirSync(store).some(name => readFileSync(join(store, name)).includes(Buffer.from(text)));
const waitFor = async (probe, message, timeout = 20000) => {
 for (const end = Date.now() + timeout; Date.now() < end; await new Promise(resolve => setTimeout(resolve, 100))) if (await probe()) return true;
 throw Error(`timed out: ${message}`);
};

async function open({language, email, width = 390}) {
 const context = await browser.newContext({viewport: {width, height: 844}, hasTouch: true});
 await context.addInitScript(value => localStorage.setItem('bursyar-language', value), language);
 const page = await context.newPage();
 // `intercept` may answer a request itself (return a response) or let it pass.
 const state = {page, context, errors: [], posts: [], intercept: null, authorization: ''};
 page.on('pageerror', error => state.errors.push(error.message));
 await page.route('**/api/**', async route => {
  const request = route.request(), {pathname} = new URL(request.url()), method = request.method();
  state.authorization = request.headers().authorization ?? state.authorization;
  if (method === 'POST' && pathname === '/api/documents') state.posts.push(JSON.parse(request.postData()));
  const pass = async () => { const response = await fetch(apiUrl + pathname, {method, headers: {authorization: request.headers().authorization ?? '', origin: url, 'content-type': 'application/json'}, body: request.postData() ?? undefined}); return {status: response.status, contentType: 'application/json', body: await response.text()}; };
  const answer = await state.intercept?.({method, pathname, pass});
  if (answer === 'abort') return route.abort('connectionfailed').catch(() => {});
  await route.fulfill(answer ?? await pass()).catch(() => {});
 });
 Object.assign(state, {
  docs: page.locator('#documents'), form: page.locator('#documents > form'), preview: page.locator('.document-extraction-preview'),
  cards: page.locator('.document-library-item'), dialog: page.locator('.document-delete-dialog'), status: page.locator('#documents > [role=status]').first(),
  idle: () => page.waitForFunction(() => document.querySelector('#documents') && document.querySelector('#documents').getAttribute('aria-busy') !== 'true', null, {timeout: 120000}),
  call: async (method, path, body, authorization = state.authorization) => { const response = await fetch(apiUrl + path, {method, headers: {authorization, origin: url, 'content-type': 'application/json'}, body: body && JSON.stringify(body)}); return {status: response.status, data: await response.json().catch(() => null)}; }
 });
 await page.goto(`${url}/#/prepare`);
 await signIn(state, email);
 return state;
}
async function signIn(state, email) {
 const {page} = state, prompt = page.locator('#documents .sign-in-action:not(.sign-in-action--compact)');
 await prompt.locator('[data-action=sign-in-email]').click({timeout: 30000});
 const dialog = page.locator('.site details.account .account-dialog');
 await dialog.locator('input[type=email]').fill(email);
 await dialog.locator('input[name=password]').fill(password);
 await dialog.locator('.bx-auth-submit').click();
 await state.form.waitFor({state: 'visible', timeout: 30000});
 await page.waitForFunction(() => !document.querySelector('#documents > form button[type=submit]')?.disabled, null, {timeout: 30000});
 await state.idle();
}
const paste = async (state, text) => {
 await state.form.locator('.document-paste').evaluate(node => { node.open = true; });
 await state.form.locator('.document-paste textarea').fill(text);
 await state.form.locator('input[type=checkbox]').first().check();
 await state.form.locator('button[type=submit]').click();
 await state.idle();
};
const scan = (page, lines) => page.evaluate(lines => {
 const canvas = document.createElement('canvas'); canvas.width = 1275; canvas.height = 1000;
 const g = canvas.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1275, 1000); g.fillStyle = '#111'; g.font = '34px sans-serif';
 lines.forEach((line, index) => g.fillText(line, 110, 180 + index * 80));
 return canvas.toDataURL('image/png').split(',')[1];
}, lines).then(data => Buffer.from(data, 'base64'));
const axe = async (state, selector, name) => {
 // Measure from the top of the page. The sticky header covers whatever is scrolled
 // under it, so a control resting there by chance would be reported as too small.
 const rest = await state.page.evaluate(() => { const y = scrollY; scrollTo({top: 0, behavior: 'instant'}); return y; });
 const result = await new AxeBuilder({page: state.page}).include(selector).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
 await state.page.evaluate(y => scrollTo({top: y, behavior: 'instant'}), rest);
 check(result.violations.length === 0, `${name}: accessibility of ${selector} (${result.violations.map(item => `${item.id} ${item.nodes[0].target} ${item.nodes[0].any?.[0]?.message ?? ''}`).join('; ')})`);
};
const layout = async (state, name) => {
 const seen = await state.page.evaluate(() => ({
  overflow: document.documentElement.scrollWidth - innerWidth, dir: getComputedStyle(document.querySelector('#documents')).direction,
  small: [...document.querySelectorAll('#documents button, #documents .document-delete-dialog button')].filter(node => node.getClientRects().length && (node.getBoundingClientRect().height < 24 || node.getBoundingClientRect().width < 24)).map(node => node.dataset.action ?? node.textContent)
 }));
 check(seen.overflow <= 0, `${name}: no sideways scrolling (${seen.overflow})`);
 check(seen.small.length === 0, `${name}: every control is at least 24px (${seen.small})`);
 return seen.dir;
};
const remove = async state => { await state.dialog.locator('[data-action=confirm-delete-document]').click(); await state.idle(); };
const focus = page => page.evaluate(() => document.activeElement?.dataset?.action ?? document.activeElement?.tagName);

const scenarios = [];
for (const language of ['en', 'fa', 'ps']) {
 scenarios.push([`lifecycle ${language}`, async name => {
  const email = `life-${language}@example.test`, uid = await account(email);
  const marker = `ZEBRA${language.toUpperCase()}QUARTZ`;
  const state = await open({language, email}), {page} = state;
  // --- Upload, cancel and retry a scan ---
  const file = {name: 'scan.png', mimeType: 'image/png', buffer: await scan(page, ['SYNTHETIC ACADEMIC RECORD', 'Degree: bachelor', 'GPA: 3.4/4', 'Prepared only for software testing'])};
  await state.form.locator('select').first().selectOption('eng');
  await state.form.locator('input[type=file]').setInputFiles(file);
  await state.form.locator('button[type=submit]').click(); await state.idle();
  check(state.posts.length === 0 && !await state.preview.isVisible(), `${name}: nothing is read or sent without consent`);
  await state.form.locator('input[type=checkbox]').first().check();
  await state.form.locator('button[type=submit]').click();
  await page.locator('[data-action=cancel-extraction]').click({timeout: 20000}); await state.idle();
  check(!await state.preview.isVisible() && /\S/.test(await state.status.textContent()), `${name}: cancelling the reading stops it and says so`);
  check(documents.list(uid).length === 0 && state.posts.length === 0, `${name}: a cancelled reading saves nothing`);
  check(await state.form.locator('input[type=file]').evaluate(node => node.files.length) === 1, `${name}: the chosen file is kept for another try`);
  // --- Local text recognition, preview and editing ---
  await state.form.locator('button[type=submit]').click();
  await state.preview.waitFor({state: 'visible', timeout: 120000}); await state.idle();
  const text = state.preview.locator('textarea').first();
  check(/Degree: bachelor/.test(await text.inputValue()) && /3\.4/.test(await text.inputValue()), `${name}: the scan is read on the device`);
  check(state.posts.length === 0, `${name}: nothing is sent before the student confirms`);
  check(await layout(state, `${name} preview`) === (language === 'en' ? 'ltr' : 'rtl'), `${name}: direction`);
  await axe(state, '#documents', `${name} preview`);
  // Leave the preview: nothing saved. Then read again and correct it.
  await state.preview.locator('.document-preview-actions button').nth(1).click();
  check(!await state.preview.isVisible() && documents.list(uid).length === 0, `${name}: leaving the preview saves nothing`);
  await state.form.locator('button[type=submit]').click();
  await state.preview.waitFor({state: 'visible', timeout: 120000}); await state.idle();
  await text.fill(`${(await text.inputValue()).trimEnd()}\n${marker}`);
  await state.preview.locator('.document-preview-actions button').first().click();
  await page.locator('#document-reader-heading').waitFor({timeout: 30000}); await state.idle();
  const [saved] = documents.list(uid);
  check(documents.list(uid).length === 1 && documents.get(uid, saved.id).text.includes(marker), `${name}: the corrected text is what is saved`);
  check(!JSON.stringify(state.posts).includes('data:image'), `${name}: the picture itself is never sent`);
  check(await state.cards.count() === 1, `${name}: the document is in the library`);
  await layout(state, `${name} reader`); await axe(state, '#documents', `${name} reader`);
  if (shots) await state.docs.screenshot({path: join(shots, `reader-${language}.png`)});
  // --- Review: the profile learns what the student accepts ---
  for (const select of await page.locator('.document-claim select').all()) await select.selectOption('accept');
  await page.locator('#documents form:has(.document-claim) button[type=submit]').click(); await state.idle();
  check(documents.profile(uid).degree?.sourceDocumentId === saved.id, `${name}: accepted facts reach the profile`);
  // --- Still there after a refresh, and after signing out and in again ---
  await page.reload(); await state.cards.first().waitFor({timeout: 30000}); await state.idle();
  check(await state.cards.count() === 1, `${name}: the document survives a refresh`);
  await state.cards.first().locator('[data-action=open-document-item]').click(); await state.idle();
  check((await page.locator('#documents').textContent()).includes(marker), `${name}: it opens again`);
  await page.locator('.site details.account').evaluate(node => { node.open = true; });
  await page.locator('#account-controls .bx-auth-primary').click();
  await page.locator('#documents .sign-in-action').first().waitFor({timeout: 30000});
  check(!(await page.locator('body').textContent()).includes(marker) && await state.cards.count() === 0, `${name}: signing out clears the private text`);
  await page.locator('.site details.account').evaluate(node => { node.open = false; });
  await signIn(state, email); await state.cards.first().waitFor({timeout: 30000});
  check(await state.cards.count() === 1, `${name}: the document is back after signing in`);
  // --- Deletion by keyboard ---
  await layout(state, `${name} library`); await axe(state, '#documents', `${name} library`);
  const del = state.cards.first().locator('[data-action=delete-document-item]');
  await del.focus(); await page.keyboard.press('Enter'); await state.dialog.waitFor({state: 'visible'});
  check(await focus(page) === 'cancel-delete-document', `${name}: the question starts on Cancel`);
  await page.keyboard.press('Tab'); check(await focus(page) === 'confirm-delete-document', `${name}: Tab reaches Delete`);
  await page.keyboard.press('Tab'); check(await focus(page) === 'cancel-delete-document', `${name}: focus stays in the question`);
  await axe(state, '.document-delete-dialog', `${name} dialog`); await layout(state, `${name} dialog`);
  if (shots) await page.screenshot({path: join(shots, `delete-${language}.png`)});
  await page.keyboard.press('Escape');
  check(!await state.dialog.isVisible() && await focus(page) === 'delete-document-item' && documents.list(uid).length === 1, `${name}: Escape keeps the document and returns focus`);
  check(onDisk(marker), `${name}: the text is on disk before deletion`);
  await page.keyboard.press('Enter'); await state.dialog.waitFor({state: 'visible'}); await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
  await state.cards.first().waitFor({state: 'detached', timeout: 20000}); await state.idle();
  check(!['BODY', 'HTML', undefined].includes(await focus(page)), `${name}: focus is not lost (${await focus(page)})`);
  // --- Nothing derived is left ---
  check(documents.list(uid).length === 0 && (await state.call('GET', `/api/documents/${saved.id}`)).status === 404, `${name}: the document is gone from the server`);
  check(Object.keys(documents.profile(uid)).length === 0, `${name}: facts taken from it are gone (${Object.keys(documents.profile(uid))})`);
  check((documents.export(uid).profileHistory ?? []).length === 0, `${name}: profile history is gone`);
  check(!onDisk(marker), `${name}: its text is not left in the database files`);
  check(!JSON.stringify(await page.evaluate(() => [{...localStorage}, {...sessionStorage}])).includes(marker), `${name}: its text is not in browser storage`);
  // --- It cannot come back ---
  const replay = await state.call('POST', '/api/documents', state.posts[0]);
  check(replay.status === 409 && documents.list(uid).length === 0, `${name}: an old upload request cannot bring it back (${replay.status})`);
  await page.reload(); await state.form.waitFor({state: 'visible', timeout: 30000}); await state.idle();
  check(await state.cards.count() === 0, `${name}: it stays gone after a refresh`);
  check(state.errors.length === 0, `${name}: no page errors (${state.errors.join('; ')})`);
  await state.context.close();
 }]);
 scenarios.push([`faults ${language}`, async name => {
  const email = `faults-${language}@example.test`, uid = await account(email);
  const state = await open({language, email}), {page} = state;
  const pendingEvents = await page.evaluate(() => { window.__status = []; document.addEventListener('bursyar:document-status', event => window.__status.push(event.detail)); return 0; });
  const lastStatus = () => page.evaluate(() => window.__status.at(-1));
  assert.equal(pendingEvents, 0);
  // A lost upload response, then a retry: one record, not two.
  let lost = true;
  state.intercept = async ({method, pathname, pass}) => { if (lost && method === 'POST' && pathname === '/api/documents') { lost = false; await pass(); return 'abort'; } return null; };
  await paste(state, 'Degree: bachelor\nGPA: 3.4/4');
  check(documents.list(uid).length === 1 && /\S/.test(await state.status.textContent()), `${name}: a lost answer is reported`);
  await state.form.locator('button[type=submit]').click(); await state.idle(); state.intercept = null;
  check(documents.list(uid).length === 1 && state.posts[0].requestId === state.posts[1].requestId, `${name}: the retry does not make a copy`);
  check(await state.cards.count() === 1, `${name}: the retry shows the saved document`);
  const [first] = documents.list(uid);
  // A page the student typed is not lost when saving it fails.
  const editPage = page.locator('[data-action=edit-reader-page]'), pageDialog = page.locator('.document-manual-dialog'), typed = 'Degree: master\nGPA: 3.7/4';
  if (!await editPage.count()) { await state.cards.first().locator('[data-action=open-document-item]').click(); await state.idle(); }
  await editPage.click(); await pageDialog.locator('textarea').fill(typed);
  state.intercept = async ({method, pathname}) => method === 'POST' && pathname.endsWith('/page') ? 'abort' : null;
  await pageDialog.locator('button.primary-link').click(); await state.idle(); await page.waitForTimeout(100);
  check(await pageDialog.isVisible() && await pageDialog.locator('textarea').inputValue() === typed, `${name}: a typed page is still there when saving fails`);
  check(await pageDialog.isVisible() && /\S/.test(await pageDialog.locator('[role=status]').textContent()), `${name}: the page editor says that saving failed`);
  state.intercept = null;
  if (!await pageDialog.isVisible()) { await editPage.click(); await pageDialog.locator('textarea').fill(typed); }
  await axe(state, '.document-manual-dialog', name);
  await pageDialog.locator('button.primary-link').click(); await state.idle();
  check(!await pageDialog.isVisible() && documents.get(uid, first.id).text === typed, `${name}: saving again stores the typed page`);
  // Gap 2: the document is deleted, but the profile cannot be read afterwards.
  state.intercept = async ({method, pathname}) => method === 'GET' && pathname === '/api/profile' ? {status: 503, contentType: 'application/json', body: '{}'} : null;
  await state.cards.first().locator('[data-action=delete-document-item]').click(); await remove(state); state.intercept = null;
  check(documents.list(uid).length === 0, `${name}: deleted on the server`);
  check(await state.cards.count() === 0, `${name}: a deleted card goes away even when the profile cannot be read`);
  // Gap 3: a list answer from before the deletion arrives late.
  await paste(state, 'Degree: master\nGPA: 3.1/4');
  const [second] = documents.list(uid), stale = JSON.stringify(documents.list(uid));
  state.intercept = async ({method, pathname}) => method === 'GET' && pathname === '/api/documents' ? {status: 200, contentType: 'application/json', body: stale} : null;
  await state.cards.first().locator('[data-action=delete-document-item]').click(); await remove(state);
  check(await state.cards.count() === 0, `${name}: a late list does not bring the card back`);
  const status = await lastStatus();
  check(status?.total === 0 && status?.pending === 0, `${name}: a late list does not count the deleted document (${JSON.stringify(status)})`);
  check(await page.locator('#documents select').evaluateAll(nodes => nodes.some(node => [...node.options].some(option => option.value === '') && node.disabled)), `${name}: the empty library says it is empty`);
  state.intercept = null; await page.locator('[data-action=refresh-library]').click(); await state.idle();
  // Gap 4: another tab already deleted it.
  await paste(state, 'Degree: doctorate\nGPA: 3.9/4');
  const [third] = documents.list(uid), profiles = [];
  await page.evaluate(() => { window.__profiles = 0; document.addEventListener('bursyar:profile', () => window.__profiles++); });
  check((await state.call('DELETE', `/api/documents/${third.id}`)).status === 200, `${name}: deleted in another tab`);
  const deletedText = await (async () => { await state.cards.first().locator('[data-action=delete-document-item]').click(); await remove(state); return state.status.textContent(); })();
  check(await state.cards.count() === 0 && await page.evaluate(() => window.__profiles) > 0, `${name}: a document deleted elsewhere is treated as deleted (${deletedText})`);
  assert.equal(profiles.length, 0);
  // Gap 1: page pictures of a deleted scan are dropped from the tab.
  await state.form.locator('.document-paste').evaluate(node => { node.open = false; });
  await state.form.locator('select').first().selectOption('eng');
  await state.form.locator('input[type=file]').setInputFiles({name: 'scan.png', mimeType: 'image/png', buffer: await scan(page, ['SYNTHETIC ACADEMIC RECORD', 'Degree: bachelor', 'GPA: 3.4/4'])});
  await state.form.locator('input[type=checkbox]').first().check(); await state.form.locator('button[type=submit]').click();
  await state.preview.waitFor({state: 'visible', timeout: 120000}); await state.idle();
  await state.preview.locator('.document-preview-actions button').first().click(); await page.locator('#document-reader-heading').waitFor({timeout: 30000}); await state.idle();
  const pictures = async () => {
   const client = await page.context().newCDPSession(page); let heap = '';
   client.on('HeapProfiler.addHeapSnapshotChunk', ({chunk}) => { heap += chunk; });
   await client.send('HeapProfiler.collectGarbage'); await client.send('HeapProfiler.takeHeapSnapshot', {reportProgress: false}); await client.detach();
   return (heap.match(/data:image\/jpeg;base64,\/9j/g) ?? []).length;
  };
  check(await pictures() > 0, `${name}: the page picture is held while the document is open`);
  await state.cards.first().locator('[data-action=delete-document-item]').click(); await remove(state);
  const left = await pictures();
  check(left === 0, `${name}: no picture of the deleted document stays in memory (${left})`);
  check([first, second, third].every(Boolean) && state.errors.length === 0, `${name}: no page errors (${state.errors.join('; ')})`);
  await state.context.close();
 }]);
}
scenarios.push(['two accounts', async name => {
 const owner = await account('owner@example.test'), other = await account('other@example.test');
 const a = await open({language: 'en', email: 'owner@example.test'}), b = await open({language: 'fa', email: 'other@example.test'});
 await paste(a, 'Degree: bachelor\nGPA: 3.4/4');
 const [record] = documents.list(owner);
 await b.page.locator('[data-action=refresh-library]').click(); await b.idle();
 check(await b.cards.count() === 0 && documents.list(other).length === 0, `${name}: the other account sees nothing`);
 for (const [method, path, body] of [['GET', ''], ['DELETE', ''], ['POST', '/review', {decisions: {}}], ['POST', '/map', {fields: []}]]) {
  const reply = await b.call(method, `/api/documents/${record.id}${path}`, body);
  check([400, 404].includes(reply.status) && !JSON.stringify(reply.data ?? '').includes('bachelor'), `${name}: ${method}${path} on another person's document is refused (${reply.status})`);
 }
 check((await b.call('POST', '/api/documents', a.posts[0])).status < 300 && documents.list(owner).length === 1, `${name}: another person's request key cannot touch it`);
 check(documents.get(owner, record.id).text.includes('bachelor'), `${name}: the owner's document is untouched`);
 for (const authorization of ['', 'Bearer not-a-token']) check([401, 403].includes((await a.call('GET', `/api/documents/${record.id}`, undefined, authorization)).status), `${name}: no valid sign-in, no document`);
 // The same browser, a different person: nothing of the first remains.
 await a.page.locator('.site details.account').evaluate(node => { node.open = true; });
 await a.page.locator('#account-controls .bx-auth-primary').click();
 await a.page.locator('#documents .sign-in-action').first().waitFor({timeout: 30000});
 await a.page.locator('.site details.account').evaluate(node => { node.open = false; });
 await b.call('DELETE', `/api/documents/${documents.list(other)[0].id}`);
 await signIn(a, 'other@example.test');
 check(await a.cards.count() === 0 && await a.page.locator('#document-reader-heading').count() === 0, `${name}: a shared phone shows the next person nothing`);
 check(documents.list(owner).length === 1, `${name}: the owner keeps the document`);
 await waitFor(() => a.errors.length + b.errors.length === 0, 'no page errors', 1000);
 await a.context.close(); await b.context.close();
}]);

try {
 browser = await chromium.launch();
 const only = process.env.ONLY;
 const queue = scenarios.filter(([name]) => !only || new RegExp(only).test(name));
 await Promise.all(Array.from({length: Number(process.env.WORKERS) || 4}, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
   const [name, run] = next;
   try { await run(name); console.log(`done ${name}`); } catch (error) { failures.push(name); console.log(`FAIL ${name}: ${String(error.message).split('\n').slice(0, 4).join(' | ')} ${String(error.stack).match(/lifecycle-browser\.mjs:\d+/)?.[0] ?? ''}`); }
  }
 }));
} finally {
 await browser?.close(); await vite.close();
 await new Promise(resolve => { api.close(resolve); api.closeAllConnections?.(); });
 rmSync(directory, {recursive: true, force: true});
}
console.log(`${passed}/${passed + failures.length} document lifecycle checks passed`);
process.exitCode = failures.length ? 1 : 0;
