import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {translations} from '../src/i18n.js';
import {shellSource} from './helpers/shell-source.js';
const main = shellSource();
const style = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const design = readFileSync(new URL('../src/editorial-design.css', import.meta.url), 'utf8');
const explorer = readFileSync(new URL('../src/research-explorer.js', import.meta.url), 'utf8');
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const ARABIC = /[\u0600-\u06ff]/;

test('entry offers a skip link targeting the focusable main landmark', () => {
  assert.match(main, /<a class="skip-link" href="#top">\$\{esc\(t\.skipToContent\)\}<\/a>/);
  assert.match(main, /<main id="top" tabindex="-1">/);
  assert.match(style, /\.skip-link\{[^}]*position:fixed/);
  assert.match(style, /\.skip-link:focus-visible\{[^}]*top:8px/);
});

test('hero actions reuse localized labels and open their disclosures', () => {
  assert.match(main, /<div class="hero-actions">/);
  assert.match(main, /<a class="primary-link" href="#documents-mount" data-open="\.workspace">\$\{esc\(j\.startDocuments\)\}<\/a>/);
  assert.match(main, /<a class="primary-link secondary" href="#research-explorer-mount" data-open="\.resources">\$\{esc\(ed\.explore\)\}/);
  assert.match(main, /querySelectorAll\('\[data-open\]'\)/);
  assert.match(main, /el\.dataset\.open/);
});

test('hero action targets and disclosures exist in the shell', () => {
  assert.match(explorer, /<section id="research-explorer"/);
  assert.match(main, /id="research-explorer-mount"/);
  assert.match(main, /<details class="workspace">[\s\S]*?id="documents-mount"/);
  assert.match(main, /<details class="workspace">/);
  assert.match(main, /<details class="resources" id="resources">/);
  // The editorial layer is the rule that actually lays out the hero actions;
  // the superseded base copy was removed in the CSS consolidation (BY-15).
  assert.match(design, /\.hero-actions \{margin-top:30px;display:flex;gap:12px;flex-wrap:wrap\}/);
  assert.match(style, /max-width:700px\)\{\.hero-actions>\*\{flex:1 1 100%\}/);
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
