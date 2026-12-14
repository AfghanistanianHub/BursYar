import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {approvedStoryCopy} from '../src/approved-story-copy.js';

const read = file => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');

test('approved homepage scenes are ordered, localized, and route into live tools', () => {
 const shell=read('home-shell.js');
 const home=shell.slice(shell.indexOf('export function homeShell'));
 const sections=['walkthroughSection({','opportunitySection({','closingSection({','workbenchSection({'];
 let previous=-1;
 for(const section of sections){
  const index=home.indexOf(section);
  assert.ok(index>previous,`${section} follows the preceding section`);
  previous=index;
 }
 for(const id of ['getting-started','how','requirements-story','clarity','evidence','uncertainty','journey','evidence-support','assessment-integrity','editorial-selected','start-assessment','tools']){
  assert.ok(shell.includes(`id="${id}"`),id);
 }
 for(const language of ['en','fa','ps']){
  const copy=approvedStoryCopy[language];
    assert.equal(copy.navigation.chapters.length,6);
    assert.equal(copy.navigation.chapters[1][0],'requirements-story');
  assert.equal(copy.documents.files.length,3);
  assert.equal(copy.requirements.columns.length,5);
  assert.equal(copy.clarity.items.length,3);
  assert.equal(copy.uncertainty.paths.evidence[3],'prepare');
  assert.equal(copy.uncertainty.paths.requirement[3],'check');
  assert.equal(copy.journey.points.length,3);
 }
 assert.match(shell,/taskRouteHref\('check'\)/);
 assert.match(shell,/taskRouteHref\('prepare'\)/);
});

test('story controls expose a real keyboard-accessible state and reduced motion', () => {
 const main=read('main.js');
 const css=readFileSync(new URL('../src/v0-integration.css',import.meta.url),'utf8');
 assert.match(main,/data-story-choice/);
 assert.match(main,/aria-pressed/);
 assert.match(main,/data-support-toggle/);
 assert.match(main,/aria-expanded/);
 assert.match(main,/aria-current/);
 assert.match(css,/@media \(prefers-reduced-motion:reduce\)/);
 assert.match(css,/html\[dir=rtl\] \.site \.v0-system-flow/);
});

test('source analysis distinguishes source review from supported eligibility results', () => {
 const analyzer=read('analyzer.js');
 const eligibility=read('eligibility-demo.js');
 assert.match(analyzer,/scopeNotAssessed/);
 assert.match(analyzer,/if\(!a\.criteria\.length\)/);
 assert.match(analyzer,/analyzerNoCriteria\[language\]/);
 assert.match(analyzer,/hasAssessmentRules/);
 assert.match(analyzer,/\?'\#eligibility-mount':'#\/prepare'/);
 assert.match(eligibility,/assessment\.results\.map\(r=>/);
 assert.match(eligibility,/data-status="\$\{r\.status\}"/);
 assert.match(eligibility,/t\.state\[assessment\.summary\]/);
});

test('the footer keeps the approved early-preview notice in every language', async () => {
 const {translations} = await import('../src/i18n.js');
 const preview = {en: 'Early development preview · ', fa: 'نسخه توسعه اولیه · ', ps: 'لومړنۍ ازمایښتي نسخه · '};
 for (const [language, prefix] of Object.entries(preview)) {
  assert.ok(translations[language].footnote.startsWith(prefix), `${language} footnote says this is a preview`);
 }
});

test('the About note keeps its approved place inside the research card', () => {
 // #about is focused on arrival (main.js); its look is the approved one, with
 // no separate band added around it.
 assert.doesNotMatch(read('design-system.css'), /\.site #about\{/);
});

test('the verification menu and panel keep their approved names', async () => {
 const {dashboardCopy} = await import('../src/dashboard-copy.js');
 const {verificationCopy} = await import('../src/verifications.js');
 const approved = {
  en: ['Verification', 'Verify', 'Credential verification'],
  fa: ['تأیید مدارک', 'تأیید', 'تأیید اصالت مدارک'],
  ps: ['د سند تایید', 'تایید', 'د سند اصالت تایید']
 };
 for (const [language, [menu, mobile, title]] of Object.entries(approved)) {
  assert.equal(dashboardCopy[language].verifications, menu, `${language} menu label`);
  assert.equal(dashboardCopy[language].mobileVerifications, mobile, `${language} mobile label`);
  assert.equal(verificationCopy[language].title, title, `${language} panel title`);
 }
});
