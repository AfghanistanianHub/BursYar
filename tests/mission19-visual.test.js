import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {approvedStoryCopy} from '../src/approved-story-copy.js';
import {mountAiConsent, aiConsentCopy} from '../src/ai-consent.js';

const css = readFileSync(new URL('../src/workspace-refinements.css', import.meta.url), 'utf8');
const homeShellSource = readFileSync(new URL('../src/home-shell.js', import.meta.url), 'utf8');
const documentsSource = readFileSync(new URL('../src/documents.js', import.meta.url), 'utf8');

function fakeNode(tag) {
 const node = {
  tagName: tag.toUpperCase(),
  className: '',
  id: '',
  hidden: false,
  textContent: '',
  dataset: {},
  attributes: {},
  children: [],
  append(...items) { this.children.push(...items); },
  replaceChildren(...items) { this.children = [...items]; },
  setAttribute(k, v) { this.attributes[k] = String(v); },
  removeAttribute(k) { delete this.attributes[k]; },
  addEventListener() {},
  remove() {}
 };
 return node;
}

test('Mission 19 (VIS-01): no single-word orphan heading fragments in EN, FA, or PS story chapters', () => {
 const chapterKeys = ['documents', 'requirements', 'clarity', 'evidence', 'uncertainty', 'journey', 'closing'];
 for (const lang of ['en', 'fa', 'ps']) {
  for (const key of chapterKeys) {
   const chapter = approvedStoryCopy[lang][key];
   const words = String(chapter.title).trim().split(/\s+/).filter(Boolean);
   assert.ok(words.length >= 2, `${lang}.${key}.title "${chapter.title}" must not be a single orphaned word`);
  }
 }
 // Screen readers and DOM textContent must see whitespace before <br> in split headings.
 assert.doesNotMatch(homeShellSource, /\}\<br\>\<em\>/, 'story headings must include whitespace before <br> so words are not concatenated');
});

test('Mission 19 (VIS-03): document workflow surfaces early manual-profile link and places privacy note at consent decision point', () => {
 assert.match(documentsSource, /className='document-quick-alt'/);
 assert.match(documentsSource, /className='document-privacy-note'/);
 const quickAltPos = documentsSource.indexOf("className='document-quick-alt'");
 const uploadFormPos = documentsSource.indexOf("form.id='document-upload-form'");
 const privacyPos = documentsSource.indexOf("className='document-privacy-note'");
 const consentPos = documentsSource.indexOf("consent.id='document-consent'");
 const formatHelpPos = documentsSource.indexOf("help.className='document-format'");
 assert.ok(quickAltPos < uploadFormPos, 'early manual-profile shortcut must appear before upload form');
 assert.ok(uploadFormPos < privacyPos && privacyPos < consentPos, 'privacy note must sit inside upload form directly before consent checkbox');
 assert.ok(consentPos < formatHelpPos, 'supplementary format disclosure must appear after primary upload controls');
});

test('Mission 19 (VIS-04, VIS-08, VIS-09, VIS-10): CSS enforces single-column narrow mobile filters, left-aligned LTR inputs in RTL, dialog scroll bounds, and 200% zoom header wrapping', () => {
 assert.match(css, /@media screen and \(max-width: 639px\)\s*\{\s*#research-explorer \.research-filters\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
 assert.match(css, /html\[dir="rtl"\]\s*:is\(\.site,\s*#student-dashboard\)\s*:is\(input\[type="url"\],\s*input\[type="email"\],\s*input\[type="password"\]\)\s*\{\s*text-align:\s*left;/);
 assert.match(css, /\.site \.account-dialog\s*\{[\s\S]*max-block-size:/);
 assert.match(css, /\.site \.header\s*\{[\s\S]*flex-wrap:\s*wrap/);
});

test('Mission 19 (VIS-07): AI consent keeps lengthy provider privacy note hidden while checking or blocked, and visible when offered', async () => {
 const doc = {createElement: fakeNode};
 // 1. Checking state (pending promise)
 let release;
 const checkingPanel = mountAiConsent(null, 'en', {
  doc,
  onAuth: cb => { cb(null); return () => {}; },
  fetchImpl: () => new Promise(r => { release = r; }),
  wakeMs: 10
 });
 await Promise.resolve();
 await Promise.resolve();
 const noteNode = checkingPanel.section.children[1];
 assert.equal(checkingPanel.section.attributes['data-state'], 'checking');
 assert.equal(noteNode.hidden, true, 'provider privacy note must be hidden while checking availability');
 release({ok: false, status: 503, json: async () => null});
 await checkingPanel.ready;
 assert.equal(checkingPanel.section.attributes['data-state'], 'blocked');
 assert.equal(noteNode.hidden, true, 'provider privacy note must stay hidden when AI availability check fails');
 checkingPanel.cleanup();

 // 2. Available state (confirmed by server)
 const availablePanel = mountAiConsent(null, 'en', {
  doc,
  onAuth: cb => { cb({uid: 'synthetic'}); return () => {}; },
  getToken: async () => 'token',
  fetchImpl: async () => ({
   ok: true,
   status: 200,
   json: async () => ({available: true, provider: 'bedrock', version: 'v1', regions: ['AF'], consent: null})
  })
 });
 await availablePanel.ready;
 const availNote = availablePanel.section.children[1];
 assert.equal(availablePanel.section.attributes['data-state'], 'available');
 assert.equal(availNote.hidden, false, 'provider privacy note must be visible once server confirms AI reading is available');
 assert.equal(availNote.textContent, aiConsentCopy.en.note);
 availablePanel.cleanup();
});
