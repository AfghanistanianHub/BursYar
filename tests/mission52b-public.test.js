import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {homeShell} from '../src/home-shell.js';
import {homeCopy} from '../src/home-copy.js';
import {researchCopy} from '../src/research-copy.js';
import {verifiedProgramCopy} from '../src/verified-programs.js';
import {approvedStoryCopy} from '../src/approved-story-copy.js';
import {translations} from '../src/i18n.js';
import {dashboardCopy} from '../src/dashboard-copy.js';
import {formatLocalizedDate} from '../src/localized-date.js';
import {localizedNumber, localizedNumberFormat, countOf} from '../src/localized-number.js';
import {verifiedProgramDates} from '../src/research-explorer.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const css = read('src/mission52b-public.css');
const shellSource = read('src/home-shell.js');
const explorerSource = read('src/research-explorer.js');

function sampleShell(language = 'en') {
 const dummy = new Proxy({}, {get: (_, key) => String(key)});
 return homeShell({
  state: {language},
  translations,
  ed: {scholarships: 'Scholarships', check: 'Check a source', prepare: 'Your profile', about: 'About', explore: 'Explore', headlineHtml: 'Headline', lead: 'Lead'},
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

test('M52-01: cards never emit an empty caution list and empty bars are hidden even against id-scoped CSS', () => {
 assert.match(explorerSource, /const cautions=\[\];/);
 assert.match(explorerSource, /cautions\.length\?`<ul class="research-cautions">\$\{cautions\.join\(''\)\}<\/ul>`:''/);
 assert.doesNotMatch(explorerSource, /<ul class="research-cautions">\$\{deadlineState/);
 assert.match(css, /#research-explorer \.research-cautions:empty[\s\S]*?display:none !important/);
 assert.match(css, /\.site \.research-cautions:empty/);
 assert.match(css, /research-shared-cautions:empty/);
 // Genuine warnings still render.
 assert.match(explorerSource, /research-round-closed/);
 assert.match(explorerSource, /research-freshness/);
 assert.match(explorerSource, /research-provenance/);
 assert.match(explorerSource, /research-eligibility/);
});

test('M52-02: RTL illustration counters read in RTL order and caption/counter share a non-overlapping row', () => {
 for (const language of ['en', 'fa', 'ps']) {
  const html = sampleShell(language);
  assert.match(html, /<div class="v0-illustration-meta"><div class="v0-caption">/);
  assert.match(html, /<\/div><div class="v0-index">[^<]+<\/div><\/div>/);
  assert.match(html, /class="v0-story-count"/);
 }
 assert.match(css, /\.site \.v0-illustration-meta\{[\s\S]*?display:flex/);
 assert.match(css, /html\[dir=rtl\] \.site \.v0-illustration-meta \.v0-index\{direction:rtl/);
 assert.match(css, /html\[dir=rtl\] \.site \.v0-illustration-meta\{direction:rtl\}/);
 assert.match(css, /\.v0-illustration-meta \.v0-caption\{[\s\S]*?position:static/);
 // No longer absolute in opposite corners where they can collide at 320px.
 assert.match(css, /\.v0-illustration-meta \.v0-index\{[\s\S]*?position:static/);
});

test('M52-12: English scholarship titles use one isolated LTR presentation across home, library and verified cards', () => {
 const html = sampleShell('fa');
 assert.match(html, /<h3 class="scholarship-title" lang="en" dir="ltr">/);
 assert.match(html, /class="editorial-opportunity-provider" lang="en" dir="ltr"/);
 assert.match(explorerSource, /<h3 class="scholarship-title" lang="en" dir="ltr">/);
 assert.match(explorerSource, /<h4 class="scholarship-title" lang="en" dir="ltr">/);
 assert.match(css, /\.scholarship-title\[lang=en\]\[dir=ltr\][\s\S]*?unicode-bidi:isolate/);
 assert.match(css, /html\[dir=rtl\] \.site :is\(\.research-card,\.scholarship,\.editorial-opportunity\) :is\(h3,h4\)\.scholarship-title[\s\S]*?text-align:right/);
 assert.doesNotMatch(shellSource, /<h3 dir="auto">\$\{esc\(row\.title\)\}<\/h3>/);
});

test('M52-13: verified-programme dates and counts use the reader language without changing stored ISO values', () => {
 const row = {checkedAt: '2026-11-19T05:29:38Z', window: {opens: '2026-11-01', closes: '2026-11-30'}};
 const en = verifiedProgramDates(row, 'en');
 const fa = verifiedProgramDates(row, 'fa');
 const ps = verifiedProgramDates(row, 'ps');
 assert.equal(en.opens, formatLocalizedDate('2026-11-01', 'en'));
 assert.equal(en.closes, 'Nov 30, 2026');
 assert.equal(en.checkedAt, formatLocalizedDate(row.checkedAt, 'en', {time: true}));
 for (const dates of [fa, ps]) {
  for (const value of Object.values(dates)) {
   assert.ok(value.length > 0);
   assert.doesNotMatch(value, /[0-9]/);
   assert.doesNotMatch(value, /^\d{4}-\d{2}-\d{2}/);
  }
 }
 assert.equal(row.window.opens, '2026-11-01');
 assert.equal(row.window.closes, '2026-11-30');
 assert.equal(localizedNumber('en', 1405), '1,405');
 assert.doesNotMatch(localizedNumber('fa', 1405), /[0-9]/);
 assert.doesNotMatch(localizedNumber('ps', 1405), /[0-9]/);
 for (const language of ['fa', 'ps']) {
  assert.match(localizedNumber(language, 13), /^[۰-۹]+$/);
  assert.equal(localizedNumberFormat(language).resolvedOptions?.().locale ?? '', localizedNumberFormat(language).resolvedOptions?.().locale ?? '');
  assert.doesNotMatch(countOf(language, 2, 13), /[0-9]/);
 }
 assert.match(explorerSource, /formatLocalizedDate\(row\?\.window\?\.opens, language\)/);
 assert.match(explorerSource, /formatLocalizedDate\(row\?\.checkedAt, language, \{time: true\}\)/);
});

test('M52-15/16/17: late CSS sets readable mobile text, unclipped selects and 44px standalone touch targets', () => {
 assert.match(css, /@media screen and \(max-width:768px\)\{[\s\S]*?--text-micro:12px/);
 assert.match(css, /\.site \.v0-story-count\{font-size:12px !important/);
 assert.match(css, /html:is\(\[lang=fa\],\[lang=ps\]\) \.site :is\([\s\S]*?font-size:13px !important/);
 assert.match(css, /\.site select:not\(\[multiple\]\)\{[\s\S]*?min-block-size:46px[\s\S]*?line-height:1\.7/);
 assert.match(css, /\.site select option\{[\s\S]*?line-height:1\.8/);
 assert.match(css, /@media screen and \(max-width:768px\),\(pointer:coarse\)\{/);
 assert.match(css, /min-block-size:44px(?:\s*!important)?\}/);
 assert.match(css, /research-toggles label/);
 assert.match(css, /\.site :is\(\.bx-menu>summary,\.account>summary,\.header-tools summary\)\{min-inline-size:44px !important; min-block-size:44px !important\}/);
});

test('M52-18: public copy uses student wording and keeps accuracy, privacy and freshness warnings', () => {
 const strings = JSON.stringify([homeCopy, researchCopy, verifiedProgramCopy, approvedStoryCopy]).toLowerCase();
 assert.doesNotMatch(strings, /download saved references \(json\)|automated source read|browser storage is unavailable|assessment without an ai provider|public metadata/);
 for (const language of ['en', 'fa', 'ps']) {
  assert.ok(researchCopy[language].export.length > 0);
  assert.ok(researchCopy[language].checkAutomated.length > 0);
  assert.ok(researchCopy[language].checkStale.length > 0);
  assert.ok(researchCopy[language].eligibilityUnreviewed.length > 0);
  assert.ok(researchCopy[language].storageNote.length > 0);
 }
 assert.match(researchCopy.en.export, /Download my saved list/);
 assert.match(researchCopy.en.storageError, /cannot save your list right now/);
 assert.match(researchCopy.en.checkAutomated, /official page/);
 assert.match(researchCopy.en.notice, /not confirmed open opportunities/);
 assert.match(verifiedProgramCopy.en.note, /not a personal eligibility decision/);
 assert.match(explorerSource, /Download my saved list|esc\(t\.export\)/);
});

test('M52-20/24: mobile menu keeps all six destinations including Home, and the brand stays visible at every phone width', () => {
 for (const [language, home] of [['en', 'Home'], ['fa', 'خانه'], ['ps', 'کور']]) {
  assert.equal(homeCopy[language].home, home);
  const html = sampleShell(language);
  const panel = html.match(/<nav class="bx-menu-panel"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? '';
  const links = [...panel.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  assert.equal(links.length, 6, `${language} compact menu must keep six destinations`);
  assert.ok(links.some(([, href]) => href === '#top'), 'home destination stays in the compact menu');
  assert.ok(links.some(([, href]) => href === '#/find' || href === '#find'));
  assert.ok(links.some(([, href]) => href === '#/check' || href === '#check'));
  assert.ok(links.some(([, href]) => href === '#/prepare' || href === '#prepare'));
  assert.ok(links.some(([, href]) => href === '#about'));
  assert.ok(links.some(([, href]) => href === '#documents-mount'));
 }
 // The four-link desktop editorial navigation is unchanged.
 assert.match(shellSource, /<nav class="editorial-nav"[\s\S]*?<\/nav>/);
 assert.equal((shellSource.match(/class="editorial-nav"/g) ?? []).length, 1);
 assert.match(css, /\.site \.logo > span:last-child\{[\s\S]*?display:inline !important/);
 assert.match(css, /\.site \.bx-menu-panel\{[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css, /\.site \.bx-menu-panel a\{[\s\S]*?min-block-size:44px/);
 assert.doesNotMatch(css, /logo>span:last-child\{display:none/);
});

test('M52-06 terminology: public copy uses university words (دانشگاه / پوهنتون) and no stray tab/page mix', () => {
 const publicCopy = JSON.stringify([homeCopy, researchCopy, verifiedProgramCopy, approvedStoryCopy]);
 assert.doesNotMatch(publicCopy, /مؤسسه|اداره|ادارې/);
 assert.ok(approvedStoryCopy.fa.integrity.cards[2][1].some(item => item.includes('دانشگاه')));
 assert.ok(approvedStoryCopy.ps.integrity.cards[2][1].some(item => item.includes('پوهنتون')));
 assert.match(homeCopy.fa.pathfinder.checkNote, /دانشگاه/);
 assert.match(homeCopy.ps.pathfinder.checkNote, /پوهنتون/);
 // No public interface string labels a document view as a browser tab.
 const values = [];
 const collect = value => {
  if (typeof value === 'string') values.push(value);
  else if (Array.isArray(value)) value.forEach(collect);
  else if (value && typeof value === 'object') Object.values(value).forEach(collect);
 };
 collect([homeCopy, researchCopy, verifiedProgramCopy]);
 assert.ok(values.every(value => !/\btabs?\b/i.test(value)), 'public copy should say page, not tab');
 assert.match(homeCopy.fa.toolsBack, /صفحهٔ اصلی/);
 assert.match(homeCopy.fa.toolsBack, /صفحهٔ اصلی/);
});
