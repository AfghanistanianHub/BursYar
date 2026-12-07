import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {heroInstrument, mountHeroInstrument} from '../src/hero-instrument.js';
import {homeCopy} from '../src/home-copy.js';
import {shellSource} from './helpers/shell-source.js';

const css = readFileSync(new URL('../src/design-system.css', import.meta.url), 'utf8');
const instrumentSource = readFileSync(new URL('../src/hero-instrument.js', import.meta.url), 'utf8');
const shell = shellSource();
const LANGS = ['en', 'fa', 'ps'];
const ARABIC = /[\u0600-\u06ff]/;

test('the hero instrument names its sample in every language', () => {
  for (const language of LANGS) {
    const markup = heroInstrument(language);
    const t = homeCopy[language].instrument;
    assert.match(markup, /class="bx-instrument"/, language);
    assert.ok(markup.includes(`>${t.sample}<`), `${language}: sample tag`);
    assert.ok(markup.includes(t.docCaption), `${language}: document caption`);
    assert.ok(markup.includes(t.head), `${language}: instrument heading`);
    // One document, one requirement ledger, no decorative arc or icon field.
    assert.equal((markup.match(/<figure class="bx-paper"/g) ?? []).length, 1, language);
    assert.doesNotMatch(markup, /by-tile|by-hub|by-arc-track/, language);
    assert.equal((markup.match(/<g class="by-tile/g) ?? []).length, 0, language);
  }
});

test('the instrument exposes all three requirement states, not just a pass', () => {
  const markup = heroInstrument('en');
  assert.match(markup, /data-status="unknown"/);
  assert.match(markup, /data-status="met"/);
  // Degree starts unknown; the two other outcomes are reachable from the select.
  assert.match(instrumentSource, /data-status="not_met"|dataset\.status = meets \? 'met' : 'not_met'/);
  assert.match(markup, /id="bx-degree" aria-describedby="bx-degree-hint" disabled/);
});

test('reading the sample is the only thing that fills the degree field', () => {
  assert.match(instrumentSource, /degree\.disabled = false/);
  assert.match(instrumentSource, /degree\.value = 'bachelor'/);
  assert.match(instrumentSource, /instrument\.classList\.add\('is-read'\)/);
  assert.match(instrumentSource, /hint\.textContent = t\.edited/);
  // Every listener is removed when the shell is rebuilt by a language switch.
  assert.match(instrumentSource, /return \(\) => \{[\s\S]*removeEventListener\('click', onRead\)/);
});

test('the sample animation has a pause control and a reduced-motion fallback', () => {
  assert.match(instrumentSource, /data-bx-motion/);
  assert.match(instrumentSource, /motion\.hidden = !available/);
  assert.match(instrumentSource, /setAttribute\('aria-pressed', String\(paused\)\)/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\.site \.bx-scan\{display:none\}/);
  assert.match(css, /\.site \.bx-scan\{[^}]*animation:bx-scan/);
});

test('the instrument copy keeps identical keys across en/fa/ps', () => {
  const keys = Object.keys(homeCopy.en.instrument).sort();
  for (const language of ['fa', 'ps']) {
    assert.deepEqual(Object.keys(homeCopy[language].instrument).sort(), keys, language);
    assert.match(homeCopy[language].instrument.nextMet, ARABIC, language);
    assert.match(homeCopy[language].instrument.read, ARABIC, language);
  }
});

test('desktop hero composes a document plane, a seam and one floating ledger', () => {
  assert.match(css, /\.site \.bx-hero-inner\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css, /@media\(min-width:1000px\)\{\.site \.bx-hero-inner\{grid-template-columns:minmax\(0,\.8fr\) minmax\(0,1\.2fr\)\}\}/);
  // The hero is a composition with depth, not an administrative card: an angled
  // document plane over two stacked sheets, an extraction seam, and the ledger
  // floating over the plane's lower edge.
  assert.match(css, /\.site \.bx-instrument-stage\{[^}]*perspective:1500px/);
  assert.match(css, /\.site \.bx-doc-plane\{[^}]*transform:rotate\(-1\.6deg\)/);
  assert.match(css, /\.site \.bx-doc-plane \.bx-plane-sheet-back\{transform:rotate\(3\.4deg\)/);
  assert.match(css, /\.site \.bx-ledger\{[^}]*border:1px solid var\(--line-strong\)/);
  assert.match(css, /\.site \.bx-ledger\{[^}]*box-shadow:var\(--shadow-lg\)/);
  assert.match(css, /@media\(min-width:720px\)\{\.site \.bx-instrument-stage\{grid-template-columns:minmax\(0,1\.08fr\) minmax\(0,\.92fr\)/);
  assert.match(css, /\.site \.bx-instrument-seam i\{[^}]*background:var\(--accent\)/);
  assert.match(instrumentSource, /class="bx-instrument-seam"/);
  assert.match(instrumentSource, /bx-plane-sheet bx-plane-sheet-back/);
  // The old 96px graph-paper grid is gone: only the paper and one hairline arc.
  assert.doesNotMatch(css, /\.site \.bx-hero\{[^}]*linear-gradient/);
});

test('hero keeps a document-first primary action and a discovery secondary action', () => {
  const actions = shell.slice(shell.indexOf('<div class="hero-actions">'), shell.indexOf('</div>', shell.indexOf('<div class="hero-actions">')));
  const primary = actions.indexOf('href="#documents-mount" data-open=".workspace"');
  const secondary = actions.indexOf('href="#research-explorer-mount" data-open=".resources"');
  assert.ok(primary > 0, 'document action exists');
  assert.ok(secondary > primary, 'discovery action follows the document action');
  assert.match(shell, /class="hero bx-hero"/);
  // The old administrative demo card and the icon arc are gone from the shell.
  assert.doesNotMatch(shell, /hero-with-cables|document-demo|hero-document-reader/);
});

test('mountHeroInstrument is a safe no-op without the instrument', () => {
  // The shell is rebuilt on every language switch; a missing node must never throw.
  const dispose = mountHeroInstrument({querySelector: () => null}, 'en');
  assert.equal(typeof dispose, 'function');
  dispose();
});
