import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {homeShell} from '../src/home-shell.js';
import {homeCopy} from '../src/home-copy.js';
import {researchCopy} from '../src/research-copy.js';
import {translations} from '../src/i18n.js';
import {dashboardCopy} from '../src/dashboard-copy.js';

const css = readFileSync(new URL('../src/workspace-refinements.css', import.meta.url), 'utf8');
const mainSource = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const taskRoutesSource = readFileSync(new URL('../src/task-routes.js', import.meta.url), 'utf8');
const researchExplorerSource = readFileSync(new URL('../src/research-explorer.js', import.meta.url), 'utf8');
const planDetailsSource = readFileSync(new URL('../src/plan-details.js', import.meta.url), 'utf8');
const overviewSource = readFileSync(new URL('../src/workspace-overview.js', import.meta.url), 'utf8');

function sampleShell(language = 'en') {
 const t = translations[language];
 const dummy = new Proxy({}, {get: (_, k) => String(k)});
 return homeShell({
  state: {language},
  translations,
  ed: {scholarships: 'Find', check: 'Check', prepare: 'Prepare', about: 'About', explore: 'Explore', headlineHtml: 'Headline', lead: 'Lead'},
  dashboardCopy,
  journeyCopy: {en: dummy, fa: dummy, ps: dummy},
  analysisWorkspaceCopy: {en: {title: 'Example'}, fa: {title: 'نمونه'}, ps: {title: 'بېلګه'}},
  fmt: new Intl.NumberFormat(language),
  trustCopy: dummy,
  storyCopy: {paperAward: 'B.Sc.', degree: 'M.Sc.', outcome: 'Outcome', met: 'Met', language: 'Language'},
  pathUI: {steps: [['One', 'Note']]},
  welcome: dummy
 });
}

test('Mission 16: firstDialogFocus explicitly prioritizes #account-controls over header close button', () => {
 assert.match(mainSource, /const firstDialogFocus=\(\)=>\{/);
 const fnStart = mainSource.indexOf('const firstDialogFocus=()=>{');
 const fnBody = mainSource.slice(fnStart, fnStart + 650);
 assert.ok(fnBody.includes("dialog.querySelector('#account-controls')"), 'firstDialogFocus must query inside #account-controls');
 assert.ok(fnBody.indexOf('.bx-auth-primary') < fnBody.indexOf('.bx-dialog-close'),
  'firstDialogFocus must prefer #account-controls controls before falling back to .bx-dialog-close');
 assert.ok(!fnBody.includes("dialog.querySelector('.bx-dialog-close, #account-controls"), 'must not rely on a DOM-order comma selector that matches .bx-dialog-close first');
});

test('Mission 16: route programmatic focus flag clears on keyboard navigation as well as blur', () => {
 assert.match(taskRoutesSource, /clearRouteFocus/);
 assert.match(taskRoutesSource, /addEventListener\('keydown',\s*clearRouteFocus/);
 assert.match(taskRoutesSource, /addEventListener\('blur',\s*clearRouteFocus/);
});

test('Mission 16: progressive disclosure filter controls and localized labels exist in EN, FA, PS', () => {
 for (const lang of ['en', 'fa', 'ps']) {
  assert.equal(typeof researchCopy[lang].filtersToggle, 'string');
  assert.ok(researchCopy[lang].filtersToggle.length > 0);
  assert.equal(typeof researchCopy[lang].filtersActive, 'string');
  assert.ok(researchCopy[lang].filtersActive.includes('{n}'));
  assert.equal(typeof researchCopy[lang].resetFilters, 'string');
 }
 assert.match(researchExplorerSource, /id="research-filter-drawer"/);
 assert.match(researchExplorerSource, /class="research-filter-summary"/);
 assert.match(researchExplorerSource, /class="research-active-badge"/);
 assert.match(researchExplorerSource, /class="research-footer-bar"/);
 assert.ok(
  researchExplorerSource.indexOf('<div class="listing">') < researchExplorerSource.indexOf('id="research-export"'),
  'secondary export/clear actions must sit below the scholarship listing'
 );
});

test('Mission 16: homepage removes decorative opportunity numbers, isolates numeric ratios, and provides non-blocking no-doc shortcut', () => {
 for (const lang of ['en', 'fa', 'ps']) {
  const html = sampleShell(lang);
  assert.doesNotMatch(html, /editorial-opportunity-num/);
  // Visual audit M4 (Dec 26): counts are written in words in the reading
  // order of each language ("1 of 6", «۱ از ۶», «۱ له ۶»), so a right-to-left
  // reader never sees "6 / 1". The ratio is still isolated from its neighbours
  // (its own element) but no longer forced left-to-right.
  const of = {en: 'of', fa: 'از', ps: 'له'}[lang];
  assert.match(html, new RegExp(`class="v0-story-count"[^>]*>[^<]+ ${of} [^<]+<`));
  assert.match(html, new RegExp(`class="v0-index">[^<]+ ${of} [^<]+<`));
  assert.doesNotMatch(html, /class="v0-(story-count|index)"[^>]*>[^<]*\//);
  assert.match(html, /class="bx-nodoc-skip"/);
  assert.ok(html.includes(homeCopy[lang].workbench.noDocsAction));
  assert.ok(
   html.indexOf('id="documents-mount"') < html.indexOf('class="bx-nodoc-skip"') &&
   html.indexOf('class="bx-nodoc-skip"') < html.indexOf('id="profile-mount"'),
   'no-documents skip helper must sit between documents and profile steps'
  );
 }
});

test('Mission 16: RTL bidi isolation and directional arrows are explicit across JS and CSS', () => {
 assert.match(planDetailsSource, /date\.dir\s*=\s*'ltr'/);
 assert.match(planDetailsSource, /dateInput\.dir\s*=\s*'ltr'/);
 assert.match(planDetailsSource, /urlInput\.dir\s*=\s*'ltr'/);
 assert.match(planDetailsSource, /input\.dir\s*=\s*'auto'/);
 assert.match(overviewSource, /className='bx-dir-icon'/);
 assert.match(css, /html\[lang="ps"\][\s\S]*letter-spacing:\s*0/);
 assert.match(css, /input\[type="url"\],\s*input\[type="email"\],\s*input\[type="date"\],\s*input\[type="number"\]/);
 assert.match(css, /#research-explorer \.research-filter-drawer/);
});
