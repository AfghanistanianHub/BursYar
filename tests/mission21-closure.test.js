import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mountAiConsent, aiConsentCopy} from '../src/ai-consent.js';

const css = readFileSync(new URL('../src/workspace-refinements.css', import.meta.url), 'utf8');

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
const fakeDoc = {createElement: fakeNode};
const text = node => [node.textContent ?? '', ...(node.children ?? []).map(text)].join(' ');
// Hidden nodes keep their text in the DOM but are not shown to the student.
const visibleText = node => node.hidden ? '' : [node.textContent ?? '', ...(node.children ?? []).map(visibleText)].join(' ');
const json = (status, body) => ({ok: status < 300, status, json: async () => body});
const all = (node, pred, found = []) => { if (pred(node)) found.push(node); for (const child of node.children ?? []) all(child, pred, found); return found; };

test('Mission 21 (M20-02): neutral availability heading exists in EN, FA and PS without naming a provider', () => {
 for (const language of ['en', 'fa', 'ps']) {
  assert.ok(aiConsentCopy[language].neutralTitle, `${language}.neutralTitle must exist`);
  assert.doesNotMatch(aiConsentCopy[language].neutralTitle, /Bedrock|Groq/);
  assert.match(aiConsentCopy[language].title, /Amazon Bedrock/, `${language}.title keeps the provider name for the consent states`);
  assert.match(aiConsentCopy[language].note, /Amazon Bedrock/, `${language}.note keeps the full disclosure`);
 }
 for (const language of ['fa', 'ps']) assert.match(aiConsentCopy[language].neutralTitle, /[؀-ۿ]/u, `${language} neutral title must be written in the local script`);
});

test('Mission 21 (M20-02): checking and blocked states show a neutral title, hide the disclosure, and offer no consent controls', async () => {
 // Checking: the availability request is still pending.
 let release;
 const checking = mountAiConsent(null, 'en', {
  doc: fakeDoc,
  onAuth: cb => { cb({uid: 'synthetic'}); return () => {}; },
  getToken: async () => 'token',
  fetchImpl: () => new Promise(resolve => { release = resolve; }),
  wakeMs: 0
 });
 await new Promise(resolve => setImmediate(resolve));
 assert.equal(checking.section.attributes['data-state'], 'checking');
 assert.equal(checking.section.children[0].textContent, aiConsentCopy.en.neutralTitle, 'checking heading must not promise a provider');
 assert.equal(checking.section.children[1].hidden, true, 'full disclosure stays hidden while checking');
 assert.match(text(checking.section), new RegExp(aiConsentCopy.en.checking.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
 assert.doesNotMatch(visibleText(checking.section), /Amazon Bedrock|Groq/, 'the hidden disclosure text is not shown while checking');
 assert.deepEqual(all(checking.section, node => ['INPUT', 'SELECT', 'BUTTON'].includes(node.tagName)), [], 'no consent controls exist while checking');
 release(json(503, null));
 await checking.ready;
 assert.equal(checking.section.attributes['data-state'], 'blocked');
 assert.equal(checking.section.children[0].textContent, aiConsentCopy.en.neutralTitle, 'a failed availability check keeps the neutral heading');
 assert.equal(checking.section.children[1].hidden, true);
 assert.match(text(checking.section), /Could not check AI reading/);
 checking.cleanup();

 // Blocked: the signed-in account is outside the pilot.
 const notEnrolled = mountAiConsent(null, 'fa', {
  doc: fakeDoc,
  onAuth: cb => { cb({uid: 'synthetic'}); return () => {}; },
  getToken: async () => 'token',
  fetchImpl: async () => json(403, {error: 'Sign in with an approved account', code: 'account_not_enrolled'})
 });
 await notEnrolled.ready;
 assert.equal(notEnrolled.section.attributes['data-state'], 'blocked');
 assert.equal(notEnrolled.section.children[0].textContent, aiConsentCopy.fa.neutralTitle);
 assert.equal(notEnrolled.section.children[1].hidden, true);
 assert.match(text(notEnrolled.section), new RegExp(aiConsentCopy.fa.notEnrolled.slice(0, 24)));
 assert.doesNotMatch(visibleText(notEnrolled.section), /Amazon Bedrock|Groq/, 'the hidden disclosure text is not shown when blocked');
 assert.deepEqual(all(notEnrolled.section, node => ['INPUT', 'SELECT', 'BUTTON'].includes(node.tagName)), []);
 notEnrolled.cleanup();
});

test('Mission 21 (M20-02): signIn, available and consented states keep the provider name and complete privacy disclosure', async () => {
 // Sign-in required (signed out, public availability answer names the provider).
 const signIn = mountAiConsent(null, 'en', {
  doc: fakeDoc,
  onAuth: cb => { cb(null); return () => {}; },
  getToken: async () => { throw Error('unexpected token request'); },
  fetchImpl: async () => json(200, {available: true, provider: 'bedrock', signedIn: false})
 });
 await signIn.ready;
 assert.equal(signIn.section.attributes['data-state'], 'signIn');
 assert.match(signIn.section.children[0].textContent, /Amazon Bedrock/);
 assert.equal(signIn.section.children[1].hidden, false, 'full disclosure is visible before sign-in');
 assert.equal(signIn.section.children[1].textContent, aiConsentCopy.en.note);
 assert.match(text(signIn.section), /Sign in with your approved account to choose AI reading with Amazon Bedrock/);
 assert.deepEqual(all(signIn.section, node => ['INPUT', 'SELECT', 'BUTTON'].includes(node.tagName)), []);
 signIn.cleanup();

 const offer = {available: true, provider: 'bedrock', version: 1, regions: ['AF', 'CA'], consent: null};
 const available = mountAiConsent(null, 'en', {
  doc: fakeDoc,
  onAuth: cb => { cb({uid: 'synthetic'}); return () => {}; },
  getToken: async () => 'token',
  fetchImpl: async () => json(200, offer)
 });
 await available.ready;
 assert.equal(available.section.attributes['data-state'], 'available');
 const [availTitle, availNote, availBody] = available.section.children;
 assert.equal(availTitle.textContent, aiConsentCopy.en.title);
 assert.equal(availNote.hidden, false);
 assert.equal(availNote.textContent, aiConsentCopy.en.note);
 assert.ok(available.section.children.indexOf(availNote) < available.section.children.indexOf(availBody), 'disclosure must precede the consent controls');
 const agreeLabel = all(available.section, node => node.tagName === 'LABEL').find(node => all(node, child => child.name === 'ai-consent-agree').length);
 assert.ok(agreeLabel, 'the consent checkbox label exists');
 assert.match(text(agreeLabel), /I agree that the scholarship text I paste for analysis is sent to Amazon Bedrock\./);
 available.cleanup();

 const consented = mountAiConsent(null, 'en', {
  doc: fakeDoc,
  onAuth: cb => { cb({uid: 'synthetic'}); return () => {}; },
  getToken: async () => 'token',
  fetchImpl: async () => json(200, {...offer, consent: {provider: 'bedrock', version: 1, adult: true, consent: true, country: 'AF', givenAt: '2026-12-20T12:00:00.000Z'}})
 });
 await consented.ready;
 assert.equal(consented.section.attributes['data-state'], 'consented');
 assert.match(consented.section.children[0].textContent, /Amazon Bedrock/);
 assert.equal(consented.section.children[1].hidden, false);
 assert.equal(consented.section.children[1].textContent, aiConsentCopy.en.note);
 assert.match(text(consented.section), /You gave consent on/);
 assert.ok(all(consented.section, node => node.tagName === 'BUTTON' && node.textContent === aiConsentCopy.en.withdraw).length === 1);
 consented.cleanup();
});

test('Mission 21 (M20-01, M20-06): desktop-only hero minimum height and the narrow filter padding rule are scoped', () => {
 assert.match(css, /@media \(min-width: 901px\)\s*\{\s*\.site \.v0-story-visual\s*\{\s*min-height: 500px;/);
 assert.doesNotMatch(css, /\.site \.v0-story-visual\s*\{\s*height:\s*auto;\s*min-height:\s*500px;/, 'the 500px minimum must not apply unconditionally');
 assert.equal((css.match(/min-height:\s*500px/g) ?? []).length, 1, 'only the desktop minimum height uses 500px');
 assert.match(css, /@media \(max-width: 760px\)\s*\{\s*\.site \.v0-story-visual\s*\{\s*height:\s*auto;\s*min-height:\s*0;/);
 assert.match(css, /@media screen and \(max-width: 359px\)\s*\{[\s\S]*?padding-inline:\s*11px 28px;/);
});
