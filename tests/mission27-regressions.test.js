// Mission 27 regression pins for hosted functional defects M27-01..M27-07.
// These are executable checks on the real modules (no browser required for the
// pure contracts); the browser gate covers the rendered flows.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 authState,
 authStatusCopy,
 capabilityOutcome,
 clearAuthNotice,
 describeAuthOutcome,
 resetAuthStatus,
 setAuthActionMessage,
 setAuthCapability,
 setAuthNotice
} from '../src/auth-status.js';
import {authCopy} from '../src/auth-copy.js';
import {dashboardCopy} from '../src/dashboard-copy.js';

// documents.js registers a top-level listener; give it the one browser method
// it needs before importing the exported copy table.
if (typeof globalThis.document === 'undefined') globalThis.document = {addEventListener() {}};
const {documentsCopy} = await import('../src/documents.js');

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const flatten = value => typeof value === 'string' ? [value]
 : Array.isArray(value) ? value.flatMap(flatten)
 : value && typeof value === 'object' ? Object.values(value).flatMap(flatten) : [];
const shape = value => typeof value === 'string' ? 'string'
 : Array.isArray(value) ? 'array'
 : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key, shape(value[key])])) : typeof value;
const unverified = {uid: 'u-unverified', email: 'student@example.test', emailVerified: false, displayName: 'Synthetic Student', usesPassword: true, usesGoogle: false, providers: ['password']};

test('M27-03 tooMany verification notice shows localized cooldown guidance and withholds resend', () => {
 for (const language of ['en', 'fa', 'ps']) {
  resetAuthStatus();
  setAuthCapability({state: 'unverified'});
  setAuthNotice({kind: 'verificationSendFailed', reason: 'tooMany', email: unverified.email});
  const view = describeAuthOutcome(authState(), language, unverified);
  assert.equal(view.tone, 'warning');
  assert.equal(view.title, authStatusCopy[language].verificationTooManyTitle);
  assert.equal(view.statusText, authCopy[language].tooMany);
  assert.ok(view.body.includes(unverified.email));
  assert.ok(view.body.length > 60);
  assert.deepEqual(view.actions, ['checkVerification'], 'resend is withheld during cooldown');
  assert.ok(authStatusCopy[language].verificationTooManyBody(unverified.email).length > 40);
 }
 // A normal delivery failure still offers the resend action.
 resetAuthStatus();
 setAuthCapability({state: 'unverified'});
 setAuthNotice({kind: 'verificationSendFailed', reason: 'network', email: unverified.email});
 const regular = describeAuthOutcome(authState(), 'en', unverified);
 assert.equal(regular.tone, 'error');
 assert.deepEqual(regular.actions, ['resendVerification', 'checkVerification']);
 // The later "still unverified" result keeps the cooldown and never re-adds resend.
 resetAuthStatus();
 setAuthCapability({state: 'unverified'});
 setAuthNotice({kind: 'verificationSendFailed', reason: 'tooMany', email: unverified.email});
 setAuthActionMessage({key: 'stillUnverified'});
 const cooldown = describeAuthOutcome(authState(), 'en', unverified);
 assert.equal(cooldown.title, authStatusCopy.en.verificationTooManyTitle);
 assert.ok(cooldown.body.includes(authStatusCopy.en.verificationTooManyBody(unverified.email)));
 assert.ok(cooldown.body.includes(authCopy.en.stillUnverified));
 assert.deepEqual(cooldown.actions, ['checkVerification']);
 // A rate-limited verification check uses the same cooldown guidance/actions.
 for (const language of ['en', 'fa', 'ps']) {
  resetAuthStatus();
  setAuthCapability({state: 'unverified'});
  setAuthActionMessage({key: 'tooMany'});
  const limited = describeAuthOutcome(authState(), language, unverified);
  assert.equal(limited.tone, 'warning');
  assert.equal(limited.title, authStatusCopy[language].verificationTooManyTitle);
  assert.equal(limited.body, authStatusCopy[language].verificationTooManyBody(unverified.email));
  assert.equal(limited.statusText, authCopy[language].tooMany);
  assert.deepEqual(limited.actions, ['checkVerification'], `${language} resend withheld after rate-limited check`);
 }
});

test('M27-06 dashboard access copy exists in all languages and gates private views before enrolment', () => {
 const keys = ['accessUnverifiedTitle', 'accessUnverifiedBody', 'accessNotEnrolledTitle', 'accessNotEnrolledBody', 'accessCheckingTitle', 'accessCheckingBody', 'accessUnavailableTitle', 'accessUnavailableBody', 'accessAccountNote'];
 for (const key of keys) {
  for (const language of ['en', 'fa', 'ps']) {
   assert.equal(typeof dashboardCopy[language][key], 'string', `${language}.${key}`);
   assert.ok(dashboardCopy[language][key].trim().length > 20, `${language}.${key}`);
  }
  for (const language of ['fa', 'ps']) assert.match(dashboardCopy[language][key], /[\u0600-\u06ff]/, `${language}.${key} is localized`);
 }
 assert.equal(capabilityOutcome({state: 'unverified'}, unverified), 'unverified');
 assert.equal(capabilityOutcome({state: 'not_enrolled'}, {...unverified, emailVerified: true}), 'not_enrolled');
 assert.equal(capabilityOutcome({state: 'enrolled'}, {...unverified, emailVerified: true}), 'enrolled');
 const dashboard = read('src/student-dashboard.js');
 const savedStart = dashboard.indexOf('async function renderSaved()');
 assert.ok(savedStart > 0);
 const savedBody = dashboard.slice(savedStart, dashboard.indexOf('function renderAccount()', savedStart));
 const awaitAt = savedBody.indexOf('await awaitAccount()');
 const syncAt = savedBody.indexOf('syncButton.hidden');
 assert.ok(awaitAt >= 0 && syncAt > awaitAt, 'account resolution completes before sync availability is decided');
 assert.match(dashboard, /view !== 'account' && access !== 'enrolled'/);
 assert.match(dashboard, /data-access-state="\$\{access\}"/);
 assert.match(dashboard, /t\.accessAccountNote/);
 assert.match(dashboard, /link\.hidden = !privateAccess && href !== routes\.home && href !== routes\.account/);
 // The access panel offers only the public scholarship browser, never a private tool.
 const accessPanel = dashboard.slice(dashboard.indexOf('function renderAccessPanel('), dashboard.indexOf('function renderCurrentView()'));
 assert.match(accessPanel, /href="#research-explorer-mount"/);
 assert.doesNotMatch(accessPanel, /#documents-mount|#profile-mount|#local-assessment|#verification|#saved/);
 const profileRefresh = dashboard.slice(dashboard.indexOf('subscribeProfile('), dashboard.indexOf('const refreshAccountViews'));
 assert.match(profileRefresh, /if \(!alive\(\) \|\| view !== 'home'\) return;/);
 assert.match(profileRefresh, /if \(visibleAccess\(\) !== 'enrolled'\) \{ renderCurrentView\(\); return; \}/);
 // Persian/Dari copy uses دانشگاه for university; پوهنتون stays Pashto-only.
 for (const [name, copy] of [['dashboard', dashboardCopy], ['auth-status', authStatusCopy]]) {
  for (const text of flatten(copy.fa)) assert.doesNotMatch(text, /پوهنتون/, `${name}.fa must not use the Pashto university word`);
 }
});

test('M27-02 erasure reconciliation copy, explicit choice UI, and timestamp independence are pinned', () => {
 const keys = ['savedReconcileTitle', 'savedReconcileBody', 'savedReconcileKeep', 'savedReconcileKeepNote', 'savedReconcileDiscard', 'savedReconcileDiscardNote'];
 for (const key of keys) {
  for (const language of ['en', 'fa', 'ps']) {
   const value = dashboardCopy[language][key];
   assert.equal(typeof value, 'string', `${language}.${key}`);
   assert.ok(value.trim().length > 15, `${language}.${key}`);
   if (language !== 'en') assert.match(value, /[\u0600-\u06ff]/, `${language}.${key} is localized`);
  }
  assert.equal(typeof dashboardCopy.fa[key], 'string');
  assert.equal(typeof dashboardCopy.ps[key], 'string');
 }
 for (const language of ['en', 'fa', 'ps']) assert.ok(dashboardCopy[language].savedReconcileBody.includes('{date}'), `${language} shows the server erasure date`);
 assert.doesNotMatch(dashboardCopy.en.savedReconcileKeepNote, /automatically/i);
 for (const text of flatten(dashboardCopy.fa)) assert.doesNotMatch(text, /پوهنتون/, 'dashboard.fa must not use the Pashto university word');
 const dashboard = read('src/student-dashboard.js');
 assert.match(dashboard, /data-saved-reconcile-keep/);
 assert.match(dashboard, /data-saved-reconcile-discard/);
 assert.match(dashboard, /syncButton\.hidden = !account \|\| !!reconcile/);
 assert.match(dashboard, /reconcile: \{choice, erasedAt: reconcile\.erasedAt, ids: \[\.\.\.reconcile\.ids\]\}/);
 assert.match(dashboard, /result\.status === 'needsConfirmation'/);
 const savedSync = read('src/saved-sync.js');
 assert.doesNotMatch(savedSync, /addedAt/);
 assert.doesNotMatch(savedSync, /Date\.now\(\)|new Date\(/, 'wall-clock time is not used as erasure proof');
 assert.match(savedSync, /status:'needsConfirmation'/);
 assert.match(savedSync, /confirmation\.erasedAt===remote\.erasedAt/);
 assert.match(savedSync, /Array\.isArray\(confirmation\.ids\)&&sameList\(cleanSavedIds\(confirmation\.ids,allowedIds\),ids\)/);
 assert.match(savedSync, /meta\.reconcile\?\.action==='keep'&&meta\.reconcile\.erasedAt===remote\.erasedAt&&sameList\(meta\.reconcile\.ids,ids\)/);
 assert.match(savedSync, /if\(requested\?\.choice==='discard'\)\{/);
 assert.match(dashboard, /\.\.\.\(reconcileBox \? \[reconcileBox\] : \[\]\)/);
});

test('M27-04/M27-07 progress, page wording, preview actions and password copy are pinned in all languages', () => {
 assert.deepEqual(shape(documentsCopy.fa), shape(documentsCopy.en));
 assert.deepEqual(shape(documentsCopy.ps), shape(documentsCopy.en));
 for (const language of ['en', 'fa', 'ps']) {
  const copy = documentsCopy[language];
  assert.ok(copy.renderScanPage.includes('{page}') && copy.renderScanPage.includes('{total}'), `${language} render copy`);
  assert.ok(copy.extractedSummary.includes('{totalWord}'), `${language} total page word`);
  assert.ok(copy.partialExtraction.includes('{pageWord}'), `${language} partial page word`);
  assert.ok(copy.emptyPagesNote.includes('{pageWord}'), `${language} empty page word`);
  if (language === 'en') {
   assert.ok(copy.emptyPagesNote.includes('{be}'), 'en empty page verb');
   assert.ok(copy.partialExtraction.includes('{aux}'), 'en partial page verb');
  } else {
   assert.doesNotMatch(copy.emptyPagesNote, /\{(?:be|aux)\}/, `${language} has no English verb token`);
   assert.doesNotMatch(copy.partialExtraction, /\{aux\}/, `${language} has no English aux token`);
  }
  assert.ok(copy.pageProvenance.includes('{pageWord}'), `${language} provenance page word`);
  assert.notEqual(copy.pdfPasswordProtected, copy.invalidPdf);
  assert.ok(copy.pdfPasswordProtected.length > 60);
  assert.match(copy.pdfPasswordProtected, /PDF/);
 }
 assert.match(documentsCopy.en.extractedSummary, /^Extracted \{pages\} of \{total\} \{totalWord\}/);
 assert.match(documentsCopy.en.pdfPasswordProtected, /password-protected.*unlocked.*cannot open encrypted PDFs/);
 assert.match(documentsCopy.fa.pdfPasswordProtected, /گذرواژه/);
 assert.match(documentsCopy.ps.pdfPasswordProtected, /تېرنوسه/);
 const renderTokens = (template, tokens) => template.replace(/\{(\w+)\}/g, (match, key) => tokens[key] ?? match);
 const psEmptyPages = renderTokens(documentsCopy.ps.emptyPagesNote, {count: '2', pageWord: 'پاڼې', be: ''});
 assert.ok(psEmptyPages.includes('پاڼې'), 'Pashto empty-page sentence uses the Pashto page noun');
 assert.doesNotMatch(psEmptyPages, /\b(?:is|are|was|were)\b/, 'Pashto empty-page sentence never renders English verbs');
 const faEmptyPages = renderTokens(documentsCopy.fa.emptyPagesNote, {count: '2', pageWord: 'صفحه', be: ''});
 assert.ok(faEmptyPages.includes('صفحه'));
 assert.doesNotMatch(faEmptyPages, /\b(?:is|are|was|were)\b/);
 for (const text of flatten(documentsCopy.fa)) assert.doesNotMatch(text, /پوهنتون/, 'documents.fa must not use the Pashto university word');
 const documents = read('src/documents.js');
 assert.doesNotMatch(documents, /selected page\(s\)/, 'plural page placeholder is gone');
 assert.doesNotMatch(documents, /of \{total\} pages \(/, 'hard-coded English plural is gone');
 assert.doesNotMatch(documents, /status\.textContent\s*=\s*t\.previewNote/, 'preview notice is not duplicated into status');
 assert.equal((documents.match(/element\('p',t\.previewNote,preview\)/g) ?? []).length, 1);
 assert.match(documents, /previewActions\.className='document-preview-actions'/);
 assert.match(documents, /status\.textContent=t\.pdfPasswordProtected|t\[error\.code\]/, 'password error code reaches localized copy');
 assert.match(read('src/style.css'), /#documents \.document-preview-actions\{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-block-start:8px\}/);
 assert.match(documents, /be:language==='en'\?\(empty===1\?'is':'are'\):''/);
 assert.match(documents, /aux:language==='en'\?\(selectedPages\.length===1\?'was':'were'\):''/);
 const extraction = read('src/document-extraction.js');
 assert.match(extraction, /stage:'open'/);
 assert.match(extraction, /stage:'render'/);
 assert.match(extraction, /stage:'ocr',page:pageNumber,completed:pagesWithText\.length,total,pageCount,working:true/);
 assert.match(extraction, /if\(error\?\.name==='PasswordException'\|\|error\?\.constructor\?\.name==='PasswordException'\)fail\('pdfPasswordProtected'\)/);
});
