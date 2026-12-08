import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {translations} from '../src/i18n.js';
import {shellSource} from './helpers/shell-source.js';
const main = shellSource();
const style = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const explorer = readFileSync(new URL('../src/research-explorer.js', import.meta.url), 'utf8');
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const ARABIC = /[\u0600-\u06ff]/;

test('entry offers a skip link targeting the focusable main landmark', () => {
  assert.match(main, /<a class="skip-link" href="#top">\$\{esc\(t\.skipToContent\)\}<\/a>/);
  assert.match(main, /<main id="top" tabindex="-1">/);
  assert.match(style, /\.skip-link\{[^}]*position:fixed/);
  assert.match(style, /\.skip-link:focus-visible\{[^}]*top:8px/);
});

test('hero actions reuse localized labels and route to real pages', () => {
  assert.match(main, /<div class="ui-actions"><a class="ui-button ui-button-primary ui-button-lg" href="\$\{pagePaths\.scholarships\}">\$\{esc\(l\.primary\)\}/);
  assert.match(main, /<a class="ui-button ui-button-secondary ui-button-lg" href="\$\{pagePaths\.check\}">\$\{esc\(l\.secondary\)\}<\/a>/);
});

test('hero action targets exist in the shell', () => {
  assert.match(explorer, /<section id="research-explorer"/);
  assert.match(main, /data-page="scholarships"[\s\S]*?id="research-explorer-mount"/);
  assert.match(main, /data-page="check"[\s\S]*?id="assistant"/);
  assert.match(main, /function profilePage[\s\S]*?'documents-mount'[\s\S]*?data-page="profile"/);
});

test('skip link label is localized in English, Farsi and Pashto', () => {
  assert.equal(typeof translations.en.skipToContent, 'string');
  assert.ok(translations.en.skipToContent.length > 0);
  for (const lang of ['fa', 'ps']) {
    assert.equal(typeof translations[lang].skipToContent, 'string', lang);
    assert.match(translations[lang].skipToContent, ARABIC, lang);
  }
});

test('noscript help link uses the canonical repository organization', () => {
  assert.match(index, /<a href="https:\/\/github\.com\/AfghanistanianHub\/BursYar\/issues"/);
  assert.doesNotMatch(index, /https:\/\/github\.com\/AfghanianHub\//);
});
