// Regression for Issue #91: the private document library must populate on page
// load and survive reload without a manual refresh click. Hermetic and fast:
// TXT-only uploads through the real local engine API; identity is mocked,
// never live Meta. No inference, no CDN, no OCR.
// Run: node verification/document-library-browser.mjs
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';

const vite = await createServer({server: {host: '127.0.0.1', port: 0}});
await vite.listen();
const origin = `http://127.0.0.1:${vite.httpServer.address().port}`;
const dir = mkdtempSync(join(tmpdir(), 'bursyar-doc-library-'));
const documents = new DocumentStore(join(dir, 'docs.db'));
const api = createInferenceServer({
  projectId: 'demo-bursyar', origin, documents,
  quota: {reserve() { throw Error('Inference quota forbidden'); }},
  infer: async () => { throw Error('Inference forbidden'); },
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}})
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiBase = `http://127.0.0.1:${api.address().port}`;
const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
const observed = [];
let failures = 0;
const check = (id, cond, detail) => {
  const line = `${cond ? 'PASS' : 'FAIL'} ${id} ${detail}`;
  observed.push(line);
  console.log(line);
  if (!cond) failures++;
};
const mockIdentity = (page, uid) => page.route('**/src/auth.js', route => route.fulfill({
  contentType: 'text/javascript',
  // The whole auth surface must exist: the lazy workspace/dashboard chunks import
  // keepSignedIn, setKeepSignedIn and getAccountCapability, and a missing export
  // aborts their module graph before anything renders.
  body: `export async function signIn(){};export async function signOut(){};export async function onAuthChange(){return ()=>{};} export async function getInferenceToken(){return "${uid}";}export function keepSignedIn(){return false;};export function setKeepSignedIn(){};export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability(){return {authenticated:true,enrolled:true,enrollment:'pilot'};}`
}));
const proxyApi = page => page.route('**/api/**', async route => {
  const request = route.request();
  const path = new URL(request.url()).pathname;
  if (path === '/api/analyze') throw Error('Inference forbidden in library test');
  const response = await fetch(apiBase + path, {
    method: request.method(),
    headers: {authorization: request.headers().authorization, origin, 'content-type': 'application/json'},
    ...(['POST', 'PUT'].includes(request.method()) ? {body: request.postData()} : {})
  });
  await route.fulfill({status: response.status, contentType: 'application/json', body: await response.text()});
});
try {
  const userA = 'library-user-a';
  const context = await browser.newContext({viewport: {width: 1280, height: 900}});
  const page = await context.newPage();
  const externalPosts = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.origin !== origin && url.origin !== apiBase && request.method() !== 'GET') externalPosts.push(request.method() + ' ' + url.origin);
  });
  await mockIdentity(page, userA);
  await proxyApi(page);
  await page.goto(origin);
  await page.locator('.bx-hero a[href="#documents-mount"]').click();
  const form = page.locator('#documents > form');
  const librarySelect = page.locator('#documents > fieldset select');
  const refreshButton = page.locator('#documents [data-action="refresh-library"]');
  const openButton = page.locator('#documents [data-action="open-document"]');
  await form.locator('input[type=checkbox]').check();

  // Two saved records through the real upload path (TXT saves directly).
  await form.locator('input[type=file]').setInputFiles({name: 'one.txt', mimeType: 'text/plain', buffer: Buffer.from('SYNTHETIC LIBRARY DOC ONE\nDegree: bachelor')});
  await form.locator('button[type=submit]').click();
  await expect(page.locator('.document-source')).toContainText('SYNTHETIC LIBRARY DOC ONE', {timeout: 20000});
  // A successful save clears consent, so each upload is consented to again.
  await form.locator('input[type=checkbox]').check();
  await form.locator('input[type=file]').setInputFiles({name: 'two.txt', mimeType: 'text/plain', buffer: Buffer.from('SYNTHETIC LIBRARY DOC TWO\nGPA: 3.4/4')});
  await form.locator('button[type=submit]').click();
  await expect(page.locator('.document-source')).toContainText('SYNTHETIC LIBRARY DOC TWO', {timeout: 20000});
  check('LIB-SAVED', documents.list(userA).length === 2, `records=${documents.list(userA).length}`);
  const [firstId, secondId] = documents.list(userA).map(r => r.id);

  // Reload: the library must populate on mount with NO manual refresh click.
  await expect(page).toHaveURL(/#documents-mount$/);
  await page.reload();
  await expect(page.locator('html[data-view="tools"]')).toBeAttached();
  await expect(page.locator('#documents > form')).toBeVisible();
  let autoloaded = false;
  try {
    await expect.poll(async () => librarySelect.locator('option').count(), {timeout: 20000}).toBe(2);
    autoloaded = true;
  } catch {
    autoloaded = false;
  }
  const autoCount = await librarySelect.locator('option').count();
  check('LIB-RELOAD-AUTOLOAD', autoloaded && autoCount === 2, `${autoCount} options without manual refresh`);
  const values = await librarySelect.locator('option').evaluateAll(els => els.map(el => el.value));
  check('LIB-LIST-POPULATION', values.length === 2 && values.every(v => /^[a-f0-9-]{36}$/.test(v)), values.join(',') || 'no options');
  check('LIB-OPEN-ENABLED', await openButton.isEnabled(), 'open enabled with records');

  // Record selection: open each record by its listed id and read it back.
  // Guarded so an empty library reports FAIL lines (and a nonzero exit)
  // instead of aborting the remaining checks with an uncaught TimeoutError.
  const selectable = values.length === 2 && values.every(v => /^[a-f0-9-]{36}$/.test(v));
  if (selectable) {
    await librarySelect.selectOption(firstId);
    await openButton.click();
    await expect(page.locator('.document-source')).toContainText('SYNTHETIC LIBRARY DOC ONE', {timeout: 20000});
    check('LIB-SELECT-FIRST', true, 'first record opens by id');
    await librarySelect.selectOption(secondId);
    await openButton.click();
    await expect(page.locator('.document-source')).toContainText('SYNTHETIC LIBRARY DOC TWO', {timeout: 20000});
    check('LIB-SELECT-SECOND', true, 'second record opens by id');
  } else {
    check('LIB-SELECT-FIRST', false, 'library empty after reload');
    check('LIB-SELECT-SECOND', false, 'library empty after reload');
  }

  // Manual refresh still works and keeps both records (deterministic wait).
  await refreshButton.click();
  await expect.poll(async () => librarySelect.locator('option').count(), {timeout: 20000}).toBe(2);
  check('LIB-MANUAL-REFRESH', (await librarySelect.locator('option').count()) === 2, 'refresh keeps 2 records');

  // Owner isolation: a second user sees an empty library and cannot read A's ids.
  const contextB = await browser.newContext({viewport: {width: 1280, height: 900}});
  const pageB = await contextB.newPage();
  const userB = 'library-user-b';
  await mockIdentity(pageB, userB);
  await proxyApi(pageB);
  await pageB.goto(origin);
  await pageB.locator('.bx-hero a[href="#documents-mount"]').click();
  const libraryB = pageB.locator('#documents > fieldset select');
  let bLoaded = false;
  try {
    await expect.poll(async () => libraryB.locator('option').count(), {timeout: 20000}).toBe(1);
    bLoaded = true;
  } catch {
    bLoaded = false;
  }
  check('LIB-ISOLATION-LOADED', bLoaded, bLoaded ? 'second user library settled' : 'second user library never populated');
  const bValues = await libraryB.locator('option').evaluateAll(els => els.map(el => el.value));
  const bText = await libraryB.locator('option').allTextContents();
  check('LIB-ISOLATION-EMPTY', bValues.length === 1 && bValues[0] === '', JSON.stringify(bText[0] ?? ''));
  check('LIB-ISOLATION-OPEN-DISABLED', await pageB.locator('#documents [data-action="open-document"]').isDisabled(), 'open disabled when empty');
  const directStatus = await pageB.evaluate(async id => {
    const res = await fetch('/api/documents/' + id, {headers: {authorization: 'Bearer library-user-b'}});
    return res.status;
  }, firstId);
  check('LIB-ISOLATION-DIRECT-GET', directStatus === 404, `status=${directStatus}`);
  check('LIB-ISOLATION-ENGINE', documents.list(userB).length === 0 && documents.list(userA).length === 2, 'engine lists stay per-owner');
  await contextB.close();

  // Same-tab account switching, including a response started by the old
  // account. Drive the application's auth observers without reloading the page.
  const switchPage = await context.newPage();
  await switchPage.route('**/src/auth.js', route => route.fulfill({contentType:'text/javascript',body:`
    let uid = ${JSON.stringify(userA)};
    const observers = new Set();
    export async function signIn(){}
    export async function signOut(){}
    export async function getInferenceToken(){return uid;}
    export async function onAuthChange(observer){
      observers.add(observer);observer({uid});return ()=>observers.delete(observer);
    }
    export function changeAccount(next){uid=next;for(const observer of observers)observer({uid});}
    export function keepSignedIn(){return false;}
    export function setKeepSignedIn(){}
    export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability(){return {authenticated:true,enrolled:true,enrollment:'pilot'};}
  `}));
  await proxyApi(switchPage);
  await switchPage.goto(origin+'/#dashboard/documents');
  const switchList = switchPage.locator('#document-chooser');
  const switchOpen = switchPage.locator('#documents [data-action="open-document"]');
  const switchSource = switchPage.locator('#documents .document-source');
  await expect(switchList.locator('option')).toHaveCount(2);
  await switchList.selectOption(firstId);
  await switchOpen.click();
  await expect(switchSource).toContainText('SYNTHETIC LIBRARY DOC ONE');

  // Hold the second document until after the application has mounted B's view.
  let release;
  const responseHeld = new Promise(resolve => {release=resolve;});
  await switchPage.route('**/api/documents/'+secondId, async route => {
    const response = await fetch(apiBase+'/api/documents/'+secondId,{
      headers:{authorization:route.request().headers().authorization,origin}
    });
    const body = await response.text();
    await responseHeld;
    await route.fulfill({status:response.status,contentType:'application/json',body});
  },{times:1});
  await switchList.selectOption(secondId);
  await Promise.all([
    switchPage.waitForRequest(request=>new URL(request.url()).pathname==='/api/documents/'+secondId),
    switchOpen.click()
  ]);
  const switchTo = uid => switchPage.evaluate(async next=>{
    (await import('/src/auth.js')).changeAccount(next);
  },uid);
  await Promise.all([
    switchPage.waitForResponse(response=>new URL(response.url()).pathname==='/api/documents'
      && response.request().headers().authorization==='Bearer '+userB && response.status()===200),
    switchTo(userB)
  ]);
  await expect(switchSource).toHaveCount(0);
  await expect(switchList).toBeDisabled();
  const finished = switchPage.waitForEvent('requestfinished',
    request=>new URL(request.url()).pathname==='/api/documents/'+secondId);
  release();await finished;
  await switchPage.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await expect(switchSource).toHaveCount(0);
  await expect(switchOpen).toBeDisabled();
  await expect(switchList).toHaveValue('');
  await switchTo(userA);
  await expect(switchList.locator('option')).toHaveCount(2);
  await expect(switchSource).toHaveCount(0);
  await switchPage.close();
  check('LIB-SAME-TAB-SWITCH',true,'account change clears open records and rejects a late prior-account response');

  // Deletion: review one record, then delete it; library, engine and profile agree.
  await librarySelect.selectOption(firstId);
  await openButton.click();
  // Both records render exactly one claim, so a bare count cannot tell stale
  // content from the freshly opened record: pin the record identity first.
  await expect(page.locator('.document-source')).toContainText('SYNTHETIC LIBRARY DOC ONE', {timeout: 20000});
  await expect(page.locator('.document-claim')).toHaveCount(1, {timeout: 20000});
  await page.locator('.document-claim select').selectOption('accept');
  await expect(page.locator('.document-claim select')).toHaveValue('accept');
  await page.locator('#documents > div > form button').click();
  await expect(page.locator('.document-claim')).toHaveCount(0, {timeout: 20000});
  check('LIB-REVIEWED-PROFILE', documents.profile(userA).degree?.value === 'bachelor', 'profile holds reviewed fact');
  // Deleting asks in an accessible dialog that identifies the document.
  const deleteButton = page.locator('#documents [data-action="delete-document"]');
  await deleteButton.click();
  const deleteDialog = page.getByRole('alertdialog');
  await expect(deleteDialog).toBeVisible();
  await expect(deleteDialog).toContainText(firstId);
  await deleteDialog.locator('[data-action="cancel-delete-document"]').click();
  await expect(deleteDialog).toHaveCount(0);
  await expect(page.locator('.document-source')).toHaveCount(1);
  check('LIB-DELETE-CONFIRM', documents.list(userA).length === 2, 'cancel deletes nothing');
  await deleteButton.click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('alertdialog').locator('[data-action="confirm-delete-document"]').click();
  await expect(page.locator('.document-source')).toHaveCount(0, {timeout: 20000});
  await expect.poll(async () => librarySelect.locator('option').count(), {timeout: 20000}).toBe(1);
  const remaining = await librarySelect.locator('option').evaluateAll(els => els.map(el => el.value));
  check('LIB-DELETE-LIBRARY', remaining.length === 1 && remaining[0] === secondId, remaining.join(',') || 'empty');
  check('LIB-DELETE-ENGINE', documents.list(userA).length === 1 && documents.profile(userA).degree === undefined, 'engine list and profile cleared');
  let getDeletedStatus = null;
  try { documents.get(userA, firstId); } catch (e) { getDeletedStatus = e.status; }
  check('LIB-DELETE-GONE', getDeletedStatus === 404, `status=${getDeletedStatus}`);

  check('LIB-PRIVACY-NO-EXFIL', externalPosts.length === 0, externalPosts.join(';') || 'no off-origin writes');
  await context.close();
} finally {
  await browser?.close();
  await vite.close();
  await new Promise(resolve => api.close(resolve));
  documents.close();
  rmSync(dir, {recursive: true, force: true});
}
if (failures) { console.error(`LIBRARY REGRESSION FAILURES: ${failures}`); process.exit(1); }
console.log('LIBRARY REGRESSION PASSED');
