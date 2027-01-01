// Mission 52B — real-browser document loss prevention, retries, enlargement and
// signed-out upload removal. Uses the real UI, Vite dev server, real PDF.js,
// real Tesseract OCR assets and the local document API with synthetic files.
// Auth is mocked only to provide a local synthetic account; no hosted service
// is contacted and no raw document leaves the browser.
//
// Run (Chromium default; M52B_ENGINE=firefox|webkit also supported when installed):
//   node verification/mission52b-document-loss-browser.mjs
import assert from 'node:assert/strict';
import {chromium, firefox, webkit, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';

const ENGINE = process.env.M52B_ENGINE || 'chromium';
const engines = {chromium, firefox, webkit};
const outDir = 'verification/artifacts/mission52b-documents';
mkdirSync(outDir, {recursive: true});
const results = [];
const checks = [];
const check = (scenario, name, condition, detail = '') => {
  const ok = Boolean(condition);
  checks.push({scenario, name, ok, detail: String(detail)});
  console.log(`${ok ? 'PASS' : 'FAIL'} [${scenario}] ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) results.push({scenario, name, detail: String(detail)});
};

function textPdf(linesPerPage) {
  const offsets = [];
  let body = '%PDF-1.4\n';
  const push = text => { offsets.push(body.length); body += text; };
  const n = linesPerPage.length, fontId = 3 + n * 2;
  push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  push('2 0 obj\n<< /Type /Pages /Kids [' + linesPerPage.map((_, i) => `${3 + i * 2} 0 R`).join(' ') + `] /Count ${n} >>\nendobj\n`);
  const esc = text => text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  for (let i = 0; i < n; i++) {
    const content = linesPerPage[i].map((t, j) => `BT /F1 14 Tf 72 ${720 - j * 24} Td (${esc(t)}) Tj ET`).join('\n');
    push(`${3 + i * 2} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${4 + i * 2} 0 R >>\nendobj\n`);
    push(`${4 + i * 2} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`);
  }
  push(`${fontId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);
  const xref = body.length;
  body += `xref\n0 ${fontId + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= fontId; i++) body += `${String(offsets[i - 1]).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${fontId + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(body, 'latin1');
}

const directory = mkdtempSync(join(tmpdir(), 'bursyar-m52b-doc-'));
const documents = new DocumentStore(join(directory, 'docs.db'));
let writes = 0;
const writesLog = [];
const noInference = () => { throw Error('Inference is forbidden in Mission 52B document checks'); };
const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = `http://127.0.0.1:${vite.httpServer.address().port}`;
const api = createInferenceServer({
  projectId: 'demo-bursyar', origin, documents,
  quota: {reserve: noInference}, infer: async () => noInference(),
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}})
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiUrl = `http://127.0.0.1:${api.address().port}`;

const signedInAuth = uid => `
let current={uid:${JSON.stringify(uid)},displayName:'Synthetic Student',email:'student@example.test'};const listeners=new Set();
export function keepSignedIn(){return false;}export function setKeepSignedIn(){}export function identityEndsSession(){return true;}
export async function signIn(){current={uid:${JSON.stringify(uid)},displayName:'Synthetic Student'};for(const listener of listeners)listener(current);}
export async function signOut(){current=null;for(const listener of listeners)listener(null);}
export async function onAuthChange(callback){listeners.add(callback);setTimeout(()=>callback(current),0);return ()=>listeners.delete(callback);}
export async function getInferenceToken(){if(current)return current.uid;throw Object.assign(Error('Sign in required'),{code:'signInRequired'});}
export async function accountAction(){throw Error();}export async function currentAccount(){return null;}
export async function recheckIdentity(){return null;}export async function getAccountCapability(){return current?{authenticated:true,enrolled:true,enrollment:'enrolled'}:{authenticated:false,enrolled:false,enrollment:'closed_pilot'};}
`;
const signedOutAuth = `
export function keepSignedIn(){return false;}export function setKeepSignedIn(){}export function identityEndsSession(){return true;}
export async function signIn(){throw Object.assign(Error('Sign-in unavailable in synthetic test'),{code:'auth/operation-not-allowed'});}
export async function signOut(){}
export async function onAuthChange(callback){setTimeout(()=>callback(null),0);return ()=>{};}
export async function getInferenceToken(){throw Object.assign(Error('Sign in required'),{code:'signInRequired'});}
export async function accountAction(){throw Error();}export async function currentAccount(){return null;}
export async function recheckIdentity(){return null;}export async function getAccountCapability(){return {authenticated:false,enrolled:false,enrollment:'closed_pilot'};}
`;

// Fault-injection wrappers around the real runtime modules. They only fail when
// the page sets a synthetic fault counter; the real PDF.js and Tesseract code
// still runs for every successful attempt.
const pdfRuntimeWrapper = `
import {pdfRuntime as realPdfRuntime} from '/src/pdf-runtime.js?real';
export function pdfRuntime(){
 window.__m52Loads=window.__m52Loads||{pdf:0,ocr:0,model:0};
 window.__m52Loads.pdf++;
 const faults=window.__m52PdfFaults||0;
 if(faults>0){window.__m52PdfFaults=faults-1;throw new TypeError('Failed to fetch dynamically imported module: PDF worker did not load');}
 const runtime=realPdfRuntime();
 const delay=window.__m52PdfDelayMs||0;
 if(!delay)return runtime;
 return new Proxy(runtime,{get(target,prop){
  if(prop!=='getDocument')return typeof target[prop]==='function'?target[prop].bind(target):target[prop];
  return options=>{
   const task=target.getDocument(options);
   const promise=task.promise.then(doc=>new Proxy(doc,{get(d,key){
    if(key==='getPage')return async number=>{if(number>1)await new Promise(resolve=>setTimeout(resolve,delay));return d.getPage(number);};
    const value=d[key];return typeof value==='function'?value.bind(d):value;
   }}));
   return new Proxy(task,{get(t,key){if(key==='promise')return promise;const value=t[key];return typeof value==='function'?value.bind(t):value;}});
  };
 }});
}
`;
const ocrRuntimeWrapper = `
import {ocrRuntime as realOcrRuntime} from '/src/ocr-runtime.js?real';
export async function ocrRuntime(){
 window.__m52Loads=window.__m52Loads||{pdf:0,ocr:0,model:0};
 window.__m52Loads.ocr++;
 const faults=window.__m52OcrFaults||0;
 if(faults>0){window.__m52OcrFaults=faults-1;throw new TypeError('Failed to fetch dynamically imported module: OCR worker did not load');}
 const runtime=await realOcrRuntime();
 return {createWorker:async(...args)=>{
  window.__m52Loads.model++;
  const faults=window.__m52OcrModelFaults||0;
  if(faults>0){window.__m52OcrModelFaults=faults-1;throw new TypeError('Failed to fetch /ocr/lang/eng.traineddata.gz');}
  return runtime.createWorker(...args);
 }};
}
`;

let browser;
let imagePng = null;
const contexts = [];
const failedPages = [];
try {
  const launchOptions = {headless: true, args: ENGINE === 'chromium' ? ['--no-sandbox', '--disable-dev-shm-usage'] : []};
  if (ENGINE === 'webkit' && process.env.WEBKIT_EXECUTABLE_PATH) launchOptions.executablePath = process.env.WEBKIT_EXECUTABLE_PATH;
  browser = await engines[ENGINE].launch(launchOptions);
  async function newPage(uid, {auth = 'in', viewport = {width: 1280, height: 900}, language = 'en'} = {}) {
    const context = await browser.newContext({viewport, reducedMotion: 'reduce'});
    contexts.push(context);
    const page = await context.newPage();
    page.on('pageerror', error => failedPages.push({uid, message: String(error).slice(0, 200)}));
    await page.addInitScript(l => { try { localStorage.setItem('bursyar-language', l); } catch {} }, language);
    await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: auth === 'out' ? signedOutAuth : signedInAuth(uid)}));
    // A retry after an interrupted module load requests a fresh URL (M52-04).
    // Pass the attempt into the wrapper's real-runtime import too, so WebKit's
    // module map does not reuse a dependency URL that failed while offline.
    await page.route(url => url.pathname === '/src/pdf-runtime.js' && !url.searchParams.has('real'), route => {
      const attempt = new URL(route.request().url()).searchParams.get('retry') ?? '0';
      route.fulfill({contentType: 'text/javascript', body: pdfRuntimeWrapper.replace("'/src/pdf-runtime.js?real'", `'/src/pdf-runtime.js?real&attempt=${attempt}'`)});
    });
    await page.route(url => url.pathname === '/src/ocr-runtime.js' && !url.searchParams.has('real'), route => {
      const attempt = new URL(route.request().url()).searchParams.get('retry') ?? '0';
      route.fulfill({contentType: 'text/javascript', body: ocrRuntimeWrapper.replace("'/src/ocr-runtime.js?real'", `'/src/ocr-runtime.js?real&attempt=${attempt}'`)});
    });
    await page.route('**/api/**', async route => {
      const request = route.request();
      const pathname = new URL(request.url()).pathname;
      if (pathname === '/api/analyze') throw Error('inference forbidden');
      const headers = {authorization: request.headers().authorization ?? '', origin, 'content-type': request.headers()['content-type'] ?? 'application/json'};
      const response = await fetch(apiUrl + pathname, {method: request.method(), headers, body: ['POST', 'PUT', 'PATCH'].includes(request.method()) ? request.postData() ?? '' : undefined});
      if (request.method() === 'POST' && pathname === '/api/documents' && response.ok) {
        writes++;
        let body = null; try { body = JSON.parse(request.postData() ?? 'null'); } catch {}
        writesLog.push({uid, method: request.method(), path: pathname, bytes: (body?.text ?? '').length});
      }
      await route.fulfill({status: response.status, contentType: 'application/json', body: await response.text()});
    });
    await page.goto(origin + '/#top', {waitUntil: 'domcontentloaded'});
    await page.waitForSelector('#app .site', {state: 'attached', timeout: 20000});
    await page.waitForTimeout(350);
    return page;
  }
  async function openDocuments(page) {
    if (await page.locator('#student-dashboard:not([hidden])').count()) {
      await page.locator('.dashboard-brand').click();
      await expect(page.locator('.site:not([hidden])')).toBeVisible({timeout: 15000});
    }
    await page.evaluate(() => { location.hash = '#top'; });
    await page.waitForSelector('.bx-hero', {state: 'visible', timeout: 15000});
    await page.locator('.bx-hero a[href="#documents-mount"]').click();
    const form = page.locator('#documents > form');
    await expect(form).toBeVisible({timeout: 20000});
    return form;
  }
  async function signedInForm(page) {
    const form = await openDocuments(page);
    await expect(form.locator('button[type=submit]')).toBeEnabled({timeout: 20000});
    return form;
  }
  async function submitFile(page, form, {name, mimeType, buffer, ocrLanguage}) {
    await form.locator('input[type=checkbox]').check();
    if (ocrLanguage) await form.locator('select').first().selectOption(ocrLanguage);
    await form.locator('input[type=file]').setInputFiles({name, mimeType, buffer});
    await form.locator('button[type=submit]').click();
  }
  const idle = async page => {
    await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 90000});
  };
  const preview = page => page.locator('.document-extraction-preview');
  const textarea = page => preview(page).locator('textarea');
  const status = page => page.locator('#documents > [role=status]');
  const shot = async (page, name) => {
    await page.waitForTimeout(150);
    await page.screenshot({path: join(outDir, `${ENGINE}-${name}.png`), fullPage: false});
  };

  // ---------- 0. One real rendered image with large English text for OCR ----------
  {
    const helper = await browser.newPage({viewport: {width: 1100, height: 420}, deviceScaleFactor: 2});
    await helper.setContent(`<body style="margin:0;background:#fff;color:#000;font:72px/1.25 Arial,sans-serif;padding:40px 50px">
      <div>Degree: bachelor</div><div>University: Kabul</div><div>GPA: 3.4 / 4.0</div>
    </body>`);
    imagePng = await helper.screenshot({type: 'png'});
    await helper.close();
    assert.ok(imagePng.length > 1000, 'synthetic OCR image was created');
  }

  // ---------- 1. M52-09: signed-out mobile view shows sign-in, not upload controls ----------
  {
    const scenario = 'M52-09-signed-out';
    for (const [width, language] of [[320, 'en'], [360, 'fa'], [390, 'ps'], [430, 'en']]) {
      const page = await newPage(`signed-out-${width}-${language}`, {auth: 'out', viewport: {width, height: 820}, language});
      await page.locator('.bx-hero a[href="#documents-mount"]').click();
      await page.waitForSelector('#documents .sign-in-action', {state: 'visible', timeout: 20000});
      const view = await page.evaluate(() => {
        const root = document.querySelector('#documents');
        const uploadForm = root.querySelector('#document-upload-form');
        const stageList = root.querySelector('.document-stage-list');
        const signIn = root.querySelector('.sign-in-action');
        const note = root.querySelector('.document-signed-out-note');
        const visible = element => {
          if (!element) return false;
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return !element.hidden && style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
        };
        const action = signIn?.querySelector('[data-action="sign-in"], [data-action="sign-in-email"]');
        const rect = signIn?.getBoundingClientRect();
        return {
          formVisible: visible(uploadForm), stagesVisible: visible(stageList), signInVisible: visible(signIn),
          noteVisible: visible(note), privacyText: note?.textContent ?? '', actionVisible: visible(action),
          signInWidth: rect?.width ?? 0, overflow: document.documentElement.scrollWidth - innerWidth,
          buttons: [...root.querySelectorAll('form button[type=submit]')].filter(visible).length
        };
      });
      check(scenario, `${language} ${width}px hide unusable upload form and stages`, !view.formVisible && !view.stagesVisible && view.buttons === 0, JSON.stringify(view));
      check(scenario, `${language} ${width}px show clear sign-in action and privacy note`, view.signInVisible && view.actionVisible && view.noteVisible && /browser|device|مرورگر|دستگاه|براوزر|وسیله/i.test(view.privacyText) && /consent|اجازه|رضایت/i.test(view.privacyText), `signIn=${view.signInVisible} action=${view.actionVisible} note=${view.noteVisible}`);
      check(scenario, `${language} ${width}px no horizontal page overflow`, view.overflow <= 1, `overflow=${view.overflow}`);
      if (language === 'en' && width === 390) await shot(page, 'signed-out-390');
      await page.context().close();
    }
  }

  // ---------- 2. M52-04: 1-page PDF worker download interrupted, automatic retry succeeds, zoom works ----------
  {
    const scenario = 'M52-04-pdf-1-zoom';
    const page = await newPage('m52b-one-page', {viewport: {width: 390, height: 844}});
    const form = await signedInForm(page);
    await page.evaluate(() => { window.__m52PdfFaults = 1; window.__m52Marker = 'keep-1-page'; });
    const pdf = textPdf([['Degree: bachelor', 'University: Kabul', 'SYNTHETIC ONE PAGE RECORD']]);
    await submitFile(page, form, {name: 'synthetic-1-page.pdf', mimeType: 'application/pdf', buffer: pdf});
    await expect(preview(page)).toBeVisible({timeout: 60000});
    await idle(page);
    const loads = await page.evaluate(() => window.__m52Loads);
    check(scenario, 'one interrupted PDF worker load retries automatically and succeeds', loads?.pdf === 2, JSON.stringify(loads));
    const value = await textarea(page).inputValue();
    check(scenario, 'one page text extracted once without duplication', /Degree: bachelor/.test(value) && value.split('Degree: bachelor').length === 2, value.slice(0, 120));
    check(scenario, 'selected file remains after retry', await form.locator('input[type=file]').evaluate(el => el.files.length === 1));
    const padding = await textarea(page).evaluate(el => { const s = getComputedStyle(el); return {top: parseFloat(s.paddingTop), left: parseFloat(s.paddingLeft), right: parseFloat(s.paddingRight), bottom: parseFloat(s.paddingBottom)}; });
    check(scenario, 'M52-10 extracted-text review has comfortable padding', padding.top >= 12 && padding.left >= 12 && padding.right >= 12 && padding.bottom >= 12, JSON.stringify(padding));
    await shot(page, 'preview-1-page-390');

    // Enlargement and responsive zoom controls at 390 px.
    const enlarge = preview(page).locator('.document-review-enlarge');
    await expect(enlarge).toBeVisible({timeout: 20000});
    await enlarge.click();
    const dialog = page.locator('dialog.document-original-dialog');
    await expect(dialog).toBeVisible();
    const zoomOut = dialog.locator('[data-action="zoom-out"]');
    const zoomIn = dialog.locator('[data-action="zoom-in"]');
    const zoomReset = dialog.locator('[data-action="zoom-reset"]');
    const zoomValue = dialog.locator('.document-zoom-value');
    check(scenario, 'zoom controls are visible with localized accessible names', await zoomIn.isVisible() && await zoomOut.isVisible() && await zoomReset.isVisible() && await zoomIn.getAttribute('aria-label') === 'Make the page larger');
    const buttonBox = await zoomIn.boundingBox();
    check(scenario, 'mobile zoom buttons meet 44px touch target', buttonBox && buttonBox.width >= 44 && buttonBox.height >= 44, JSON.stringify(buttonBox));
    const image = dialog.locator('img');
    const width100 = (await image.boundingBox())?.width ?? 0;
    await zoomIn.click();
    await expect(zoomValue).toHaveText('125%');
    const width125 = (await image.boundingBox())?.width ?? 0;
    check(scenario, 'zoom in enlarges the real page image', width125 > width100 * 1.15, `100%=${Math.round(width100)} 125%=${Math.round(width125)}`);
    for (let i = 0; i < 3; i++) await zoomIn.click();
    await expect(zoomValue).toHaveText('200%');
    const contained = await page.evaluate(() => {
      const viewport = document.querySelector('#documents .document-original-dialog-viewport');
      const dialog = document.querySelector('#documents .document-original-dialog');
      const vp = viewport.getBoundingClientRect(), box = dialog.getBoundingClientRect();
      return {scrollable: viewport.scrollWidth > viewport.clientWidth + 2, viewportOverflowX: getComputedStyle(viewport).overflowX, pageOverflow: document.documentElement.scrollWidth - innerWidth, dialogInside: box.left >= -1 && box.right <= innerWidth + 1, viewportInside: vp.left >= box.left - 1 && vp.right <= box.right + 1};
    });
    check(scenario, 'zoomed page scrolls inside its frame without page overflow', contained.scrollable && contained.viewportOverflowX === 'auto' && contained.pageOverflow <= 1 && contained.dialogInside && contained.viewportInside, JSON.stringify(contained));
    await dialog.dispatchEvent('keydown', {key: '-'});
    await expect(zoomValue).toHaveText('175%');
    await zoomReset.click();
    await expect(zoomValue).toHaveText('100%');
    await zoomIn.click();
    await expect(zoomValue).toHaveText('125%');
    await dialog.dispatchEvent('keydown', {key: '0'});
    await expect(zoomValue).toHaveText('100%');
    await shot(page, 'enlarge-zoom-390');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    const srcAfterClose = await image.getAttribute('src');
    check(scenario, 'Escape closes dialog and clears the temporary page image', srcAfterClose === null);
    // Manual edit survives until the student saves or discards.
    const edited = value + '\nSTUDENT EDIT KEPT';
    await textarea(page).fill(edited);
    check(scenario, 'manual edit is kept in the review box', (await textarea(page).inputValue()).endsWith('STUDENT EDIT KEPT'));
    // Use the visible Discard extraction button to clean state.
    await preview(page).locator('.document-preview-actions .text-button').click();
    await expect(preview(page)).toBeHidden();
    check(scenario, 'discard does not upload or write anything', writes === 0, `writes=${writes}`);
    await page.context().close();
  }

  // ---------- 2b. Mission 57: a page typed by the student survives Try again ----------
  {
    const scenario = 'M57-typed-page-retry';
    const page = await newPage('m57-typed-page', {viewport: {width: 390, height: 844}});
    const form = await signedInForm(page);
    const pdf = textPdf([...Array.from({length: 4}, (_, index) => [`Page ${index + 1} record`, `Synthetic transcript line ${index + 1}`]), []]);
    const recovery = page.locator('.document-recovery');
    // Page 5 has no embedded text, so it needs the OCR download that fails here.
    await page.evaluate(() => { window.__m52OcrFaults = 9; });
    await submitFile(page, form, {name: 'synthetic-5-page.pdf', mimeType: 'application/pdf', buffer: pdf});
    await expect(preview(page)).toBeVisible({timeout: 60000});
    await idle(page);
    check(scenario, 'pages read before the connection dropped are kept, with a retry action', /Page 4 record/.test(await textarea(page).inputValue()) && await recovery.locator('[data-action="retry-download"]').isVisible());
    await page.locator('[data-action="manual-page-text"]').click();
    const dialog = page.locator('.document-manual-dialog');
    await dialog.locator('textarea').fill('Page 1 typed by the student');
    await dialog.locator('button.primary-link').click();
    const typed = await textarea(page).inputValue();
    check(scenario, 'the typed page is in the review text', /Page 1 typed by the student/.test(typed) && /Page 4 record/.test(typed), typed.slice(0, 80));
    await page.evaluate(() => { window.__m52OcrFaults = 0; });
    await recovery.locator('[data-action="retry-download"]').click();
    await page.waitForTimeout(300);
    await idle(page);
    check(scenario, 'Try again keeps the typed page', await textarea(page).inputValue() === typed, (await textarea(page).inputValue()).slice(0, 80));
    check(scenario, 'the student is told the edited text was kept', /Your edited text is still here/.test(await status(page).innerText()), await status(page).innerText());
    await page.context().close();
  }

  // ---------- 3. 19-page PDF: repeated failures are bounded, manual retry succeeds without duplication ----------
  {
    const scenario = 'M52-04-pdf-19-retry';
    const page = await newPage('m52b-nineteen-page', {viewport: {width: 390, height: 844}});
    const form = await signedInForm(page);
    const pages = Array.from({length: 19}, (_, index) => [`Page ${index + 1} record`, `Synthetic transcript line ${index + 1}`]);
    const pdf = textPdf(pages);
    await page.evaluate(() => { window.__m52PdfFaults = 5; });
    await submitFile(page, form, {name: 'synthetic-19-page.pdf', mimeType: 'application/pdf', buffer: pdf});
    const recovery = page.locator('.document-recovery');
    await expect(recovery).toBeVisible({timeout: 30000});
    await idle(page);
    const firstLoads = await page.evaluate(() => window.__m52Loads);
    check(scenario, 'automatic retries stop at the bound', firstLoads?.pdf === 2, JSON.stringify(firstLoads));
    check(scenario, 'recovery explains the download failure', /could not be downloaded|Try again/.test(await recovery.innerText()));
    check(scenario, 'recovery offers retry and keeps the selected file, not the preview', await recovery.locator('[data-action="retry-download"]').isVisible() && await preview(page).isHidden() && await form.locator('input[type=file]').evaluate(el => el.files.length === 1));
    await page.evaluate(() => { window.__m52PdfFaults = 0; });
    await recovery.locator('[data-action="retry-download"]').click();
    await expect(preview(page)).toBeVisible({timeout: 60000});
    await idle(page);
    const value = await textarea(page).inputValue();
    const lines = value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const expectedLines = pages.flat().map(line => line);
    const hasEvery = expectedLines.every(line => lines.includes(line));
    const duplicates = expectedLines.some(line => lines.filter(entry => entry === line).length !== 1);
    check(scenario, 'manual retry reads all 19 pages once', hasEvery && !duplicates && lines.length === expectedLines.length, `lines=${lines.length} expected=${expectedLines.length} duplicates=${duplicates}`);
    const finalLoads = await page.evaluate(() => window.__m52Loads);
    check(scenario, 'bounded attempts plus one explicit retry total three attempts', finalLoads?.pdf === 3, JSON.stringify(finalLoads));
    const prov = await page.locator('.document-preview-provenance').innerText();
    check(scenario, 'page provenance reports 19 of 19 pages', /19 of 19 pages/.test(prov), prov.slice(0, 120));
    check(scenario, 'retry saved nothing automatically', writes === 0, `writes=${writes}`);
    await shot(page, 'preview-19-pages-390');
    await page.context().close();
  }

  // ---------- 4. 50-page PDF: full extraction and partial preservation on cancellation ----------
  {
    const scenario = 'M52-04-pdf-50';
    const page = await newPage('m52b-fifty-page', {viewport: {width: 1280, height: 900}});
    const form = await signedInForm(page);
    const pages = Array.from({length: 50}, (_, index) => [`Page ${index + 1} record`]);
    const pdf = textPdf(pages);
    await submitFile(page, form, {name: 'synthetic-50-page.pdf', mimeType: 'application/pdf', buffer: pdf});
    await expect(preview(page)).toBeVisible({timeout: 120000});
    await idle(page);
    const value = await textarea(page).inputValue();
    const expectedLines = pages.flat();
    const lines = value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    check(scenario, '50-page PDF extracts all 50 pages once', lines.length === 50 && expectedLines.every(line => lines.includes(line)) && !expectedLines.some(line => value.split(line).length - 1 !== 1), `lines=${lines.length}`);
    const prov = await page.locator('.document-preview-provenance').innerText();
    check(scenario, '50-page provenance says 50 of 50 pages', /50 of 50 pages/.test(prov), prov.slice(0, 120));
    const tabs = preview(page).locator('.document-review-tab');
    check(scenario, '50 review page tabs exist', await tabs.count() === 50, `tabs=${await tabs.count()}`);
    await shot(page, 'preview-50-pages-1280');
    await page.context().close();
  }
  {
    const scenario = 'M52-04-pdf-50-cancel';
    const page = await newPage('m52b-fifty-page-cancel', {viewport: {width: 1280, height: 900}});
    const form = await signedInForm(page);
    const pages = Array.from({length: 50}, (_, index) => [`Page ${index + 1} record`]);
    const pdf = textPdf(pages);
    await page.evaluate(() => { window.__m52PdfDelayMs = 5000; });
    await submitFile(page, form, {name: 'synthetic-50-page-cancel.pdf', mimeType: 'application/pdf', buffer: pdf});
    const progressText = page.locator('.document-progress-text');
    await expect(progressText).toContainText(/Extracting page|Opening|Preparing|Reading/i, {timeout: 20000});
    await expect(page.locator('#documents [data-action="cancel-extraction"]')).toBeVisible({timeout: 10000});
    // Wait until page 1 is complete and page 2 is pending, then cancel.
    await page.waitForFunction(() => {
      const bar = document.querySelector('#document-progress');
      return bar && Number(bar.value) >= 1;
    }, null, {timeout: 20000}).catch(() => {});
    await page.locator('#documents [data-action="cancel-extraction"]').click();
    await expect(preview(page)).toBeVisible({timeout: 30000});
    await idle(page);
    const value = await textarea(page).inputValue();
    const statusText = await status(page).innerText();
    check(scenario, 'cancellation keeps completed page 1 for review', /Page 1 record/.test(value) && !/Page 3 record/.test(value), value.slice(0, 80));
    check(scenario, 'cancellation names the unread pages', /Pages not read: 2–50/.test(statusText), statusText.slice(0, 160));
    check(scenario, 'selected file remains selected after cancellation', await form.locator('input[type=file]').evaluate(el => el.files.length === 1));
    check(scenario, 'cancelled reading saved nothing', writes === 0, `writes=${writes}`);
    await shot(page, 'cancelled-50-pages-1280');
    await page.context().close();
  }

  // ---------- 5. OCR worker and model download interruption ----------
  {
    const scenario = 'M52-04-ocr-download';
    const page = await newPage('m52b-ocr-download', {viewport: {width: 1280, height: 900}});
    const form = await signedInForm(page);
    await page.evaluate(() => { window.__m52OcrFaults = 1; window.__m52OcrModelFaults = 1; });
    await submitFile(page, form, {name: 'synthetic-scan.png', mimeType: 'image/png', buffer: imagePng, ocrLanguage: 'eng'});
    const recovery = page.locator('.document-recovery');
    await expect(recovery).toBeVisible({timeout: 120000});
    await idle(page);
    const loadsAfterFailure = await page.evaluate(() => window.__m52Loads);
    check(scenario, 'one worker download failure and one model download failure stop at the retry bound', loadsAfterFailure?.ocr === 2 && loadsAfterFailure?.model === 1, JSON.stringify(loadsAfterFailure));
    check(scenario, 'OCR recovery keeps selected file and displays retry', await form.locator('input[type=file]').evaluate(el => el.files.length === 1) && await recovery.locator('[data-action="retry-download"]').isVisible() && await preview(page).isHidden());
    await page.evaluate(() => { window.__m52OcrFaults = 0; window.__m52OcrModelFaults = 0; });
    await recovery.locator('[data-action="retry-download"]').click();
    await expect(preview(page)).toBeVisible({timeout: 120000});
    await idle(page);
    const value = await textarea(page).inputValue();
    const loadsAfterRetry = await page.evaluate(() => window.__m52Loads);
    check(scenario, 'explicit retry loads the real OCR engine and model once more and succeeds', loadsAfterRetry?.ocr === 3 && loadsAfterRetry?.model === 2 && /Degree|bachelor/i.test(value), `loads=${JSON.stringify(loadsAfterRetry)} text=${value.slice(0, 80).replace(/\n/g, ' | ')}`);
    check(scenario, 'OCR retry did not duplicate text or write unapproved data', value.split(/degree/i).length - 1 <= 2 && writes === 0, `writes=${writes}`);
    await shot(page, 'ocr-preview-1280');
    await page.context().close();
  }

  // ---------- 6. Offline recovery ----------
  {
    const scenario = 'M52-04-offline';
    const page = await newPage('m52b-offline', {viewport: {width: 390, height: 844}});
    const form = await signedInForm(page);
    await page.evaluate(() => { window.__m52Marker = 'offline-marker'; });
    await page.context().setOffline(true);
    const pdf = textPdf([['Offline record survives']]);
    await submitFile(page, form, {name: 'synthetic-offline.pdf', mimeType: 'application/pdf', buffer: pdf});
    const recovery = page.locator('.document-recovery');
    await expect(recovery).toBeVisible({timeout: 30000});
    await idle(page);
    const loadsOffline = await page.evaluate(() => window.__m52Loads?.pdf ?? 0);
    check(scenario, 'offline failure is shown with a retry action and no automatic reload loop', await recovery.locator('[data-action="retry-download"]').isVisible() && /offline|Reconnect/i.test(await recovery.innerText()));
    check(scenario, 'offline retry is not attempted automatically while the browser reports offline', loadsOffline === 0, `pdfLoads=${loadsOffline}`);
    check(scenario, 'offline failure preserves selected file and page state', await form.locator('input[type=file]').evaluate(el => el.files.length === 1) && await preview(page).isHidden() && await page.evaluate(() => window.__m52Marker === 'offline-marker'));
    await page.context().setOffline(false);
    await page.waitForFunction(() => navigator.onLine === true, null, {timeout: 10000}).catch(() => {});
    await page.waitForTimeout(250);
    await recovery.locator('[data-action="retry-download"]').click();
    try {
      await expect(preview(page)).toBeVisible({timeout: 60000});
    } catch (error) {
      console.log('DEBUG offline retry', await page.evaluate(() => ({online: navigator.onLine, loads: window.__m52Loads})), await status(page).innerText().catch(() => ''), await recovery.innerText().catch(() => ''));
      throw error;
    }
    await idle(page);
    const value = await textarea(page).inputValue();
    check(scenario, 'retry after reconnect succeeds and keeps the page', /Offline record survives/.test(value), value.slice(0, 80));
    check(scenario, 'offline recovery reloaded nothing and wrote nothing', await page.evaluate(() => window.__m52Marker === 'offline-marker') && writes === 0, `writes=${writes}`);
    await page.context().close();
  }

  // ---------- 7. Stale-build separation: network vs deployment, explicit confirmation ----------
  {
    const scenario = 'M52-04-stale-deploy';
    const page = await newPage('m52b-stale', {viewport: {width: 390, height: 844}});
    const form = await signedInForm(page);
    const pdf = textPdf([['Work in progress']]);
    await form.locator('input[type=file]').setInputFiles({name: 'in-progress.pdf', mimeType: 'application/pdf', buffer: pdf});
    await page.evaluate(() => {
      window.__m52Marker = 'unsaved-work';
      let meta = document.querySelector('meta[name="bursyar-build"]');
      if (!meta) { meta = document.createElement('meta'); meta.name = 'bursyar-build'; document.head.append(meta); }
      meta.content = 'test-current';
    });
    let servedStamp = 'test-next';
    await page.route(url => url.pathname === '/' && url.search === '', async route => {
      if (route.request().resourceType() !== 'fetch') return route.continue();
      await route.fulfill({status: 200, contentType: 'text/html', body: `<!doctype html><html><head><meta name="bursyar-build" content="${servedStamp}"></head><body></body></html>`});
    });
    await page.evaluate(() => window.dispatchEvent(new Event('vite:preloadError', {cancelable: true})));
    const notice = page.locator('.stale-build-notice');
    await expect(notice).toHaveAttribute('data-notice', 'deployment', {timeout: 10000});
    check(scenario, 'genuine deployment never auto-reloads while a file is selected', await page.evaluate(() => window.__m52Marker === 'unsaved-work'));
    check(scenario, 'deployment alert explains that reload discards unsaved work and asks for confirmation', /discard unsaved document work/i.test(await notice.innerText()) && await notice.locator('[data-action="reload-discard"]').isVisible() && await notice.locator('[data-action="keep-working"]').isVisible());
    const modalA11y = await page.evaluate(() => {
      const alert = document.querySelector('.stale-build-notice');
      const app = document.querySelector('#app');
      return {role: alert?.getAttribute('role'), modal: alert?.getAttribute('aria-modal'), backgroundInert: app?.inert === true};
    });
    check(scenario, 'deployment alert is a modal dialog with an inert background', modalA11y.role === 'alertdialog' && modalA11y.modal === 'true' && modalA11y.backgroundInert, JSON.stringify(modalA11y));
    await notice.locator('[data-action="keep-working"]').focus();
    await page.keyboard.press('Shift+Tab');
    const wrappedBack = await page.evaluate(() => document.activeElement?.getAttribute('data-action'));
    check(scenario, 'deployment alert keeps keyboard focus inside the dialog', wrappedBack === 'reload-discard', `focus=${wrappedBack}`);
    await page.keyboard.press('Tab');
    const wrappedForward = await page.evaluate(() => document.activeElement?.getAttribute('data-action'));
    check(scenario, 'deployment alert wraps Tab focus to the first action', wrappedForward === 'keep-working', `focus=${wrappedForward}`);
    await notice.locator('[data-action="keep-working"]').click();
    await expect(notice).toHaveAttribute('data-notice', 'update-waiting');
    check(scenario, 'keep working leaves the page and file intact', await page.evaluate(() => window.__m52Marker === 'unsaved-work') && await form.locator('input[type=file]').evaluate(el => el.files.length === 1));
    await notice.locator('[data-action="reload-later"]').click();
    await expect(notice).toHaveAttribute('data-notice', 'deployment');
    check(scenario, 'reload without confirmation does not reload', await page.evaluate(() => window.__m52Marker === 'unsaved-work') && /Select the discard button again/i.test(await notice.innerText()));
    await notice.locator('[data-action="keep-working"]').click();
    await notice.locator('[data-action="dismiss"]').click();
    await expect(notice).toHaveCount(0);
    // Network failure with the same build stamp is not a deployment.
    servedStamp = 'test-current';
    await page.evaluate(() => window.dispatchEvent(new Event('vite:preloadError', {cancelable: true})));
    await expect(notice).toHaveAttribute('data-notice', 'network', {timeout: 10000});
    check(scenario, 'a network error with the same build stamp shows connection feedback, not a reload prompt', /Connection interrupted/i.test(await notice.innerText()) && await page.evaluate(() => window.__m52Marker === 'unsaved-work'));
    await page.context().close();
  }
  {
    const scenario = 'M52-04-stale-no-work';
    const page = await newPage('m52b-stale-clean', {viewport: {width: 1280, height: 900}});
    await page.evaluate(() => {
      let meta = document.querySelector('meta[name="bursyar-build"]');
      if (!meta) { meta = document.createElement('meta'); meta.name = 'bursyar-build'; document.head.append(meta); }
      meta.content = 'test-current';
    });
    await page.route(url => url.pathname === '/' && url.search === '', async route => {
      if (route.request().resourceType() !== 'fetch') return route.continue();
      await route.fulfill({status: 200, contentType: 'text/html', body: '<!doctype html><html><head><meta name="bursyar-build" content="test-next"></head><body></body></html>'});
    });
    const navigation = page.waitForNavigation({waitUntil: 'domcontentloaded', timeout: 15000}).catch(() => null);
    await page.evaluate(() => window.dispatchEvent(new Event('vite:preloadError', {cancelable: true})));
    await navigation;
    await page.waitForSelector('#app .site', {state: 'attached', timeout: 20000});
    const stored = await page.evaluate(() => sessionStorage.getItem('bursyar-stale-build-reload'));
    check(scenario, 'genuine deployment with no work at risk reloads once', Boolean(stored), `stored=${stored}`);
    await page.context().close();
  }
} catch (error) {
  check('run', 'browser verification completed without an unexpected exception', false, String(error?.stack ?? error).slice(0, 1500));
} finally {
  check('run', 'no uncaught page errors', failedPages.length === 0, JSON.stringify(failedPages.slice(0, 5)));
  const report = {engine: ENGINE, generatedAt: new Date().toISOString(), checks, failed: results, writes, writesLog, note: 'Synthetic local files; auth mocked; no hosted service contacted.'};
  writeFileSync(join(outDir, `${ENGINE}-document-loss-report.json`), JSON.stringify(report, null, 2));
  for (const context of contexts) await context.close().catch(() => {});
  await browser?.close().catch(() => {});
  await new Promise(resolve => api.close(resolve));
  await vite.close();
  documents.close();
  rmSync(directory, {recursive: true, force: true});
  console.log(`\nMission 52B document checks: ${checks.filter(c => c.ok).length} pass, ${results.length} fail`);
  if (results.length) process.exitCode = 1;
}
