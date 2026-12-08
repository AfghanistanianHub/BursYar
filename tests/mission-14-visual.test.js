import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shellSource} from './helpers/shell-source.js';
const theme = readFileSync(new URL('../src/workspace-theme.css', import.meta.url), 'utf8');
const main = shellSource();

test('the guided demo keeps the document reader and editable check as one instrument', () => {
  // The reader, the evidence list and the requirement check are one surface;
  // it now lives on the demo page rather than in the landing hero.
  assert.match(main, /data-page="demo"[\s\S]*?\$\{heroInstrument\(state\.language\)\}/);
});

test('M14 workspace stepper links the real profile, source, assessment and next-step targets', () => {
  assert.doesNotMatch(main, /<section class="how-it-works"/);
  assert.match(main, /const targets = \['#ws-profile', '#ws-source', '#ws-assessment', '#next-steps'\]/);
  for (const id of ['ws-profile', 'ws-source', 'ws-assessment']) assert.ok(main.includes(`id="${id}"`), id);
  assert.match(main, /id="eligibility-mount"/);
  assert.match(main, /<section id="next-steps" aria-label="\$\{esc\(j\.next\)\}">/);
});

test('M14 icon set uses embedded original SVGs, no gradients', () => {
  for (const glyph of ['glyph-quote', 'glyph-shield', 'glyph-chart', 'glyph-route', 'glyph-profile', 'glyph-check']) {
    assert.match(theme, new RegExp('--' + glyph + ':url\\("data:image\\/svg\\+xml,'));
  }
  assert.doesNotMatch(theme, /linear-gradient|radial-gradient/);
  assert.match(theme, /\.journey-nav li:nth-child\(1\)::after\{background:var\(--glyph-profile\)/);
});

test('M14 verdict cards differentiate the three states', () => {
  assert.match(theme, /#eligibility-demo output\[data-status=met\]::before\{background-image:var\(--glyph-check\)\}/);
  assert.match(theme, /#eligibility-demo output\[data-status=not_met\]::before/);
  assert.match(theme, /#eligibility-demo output\[data-status=unknown\]::before/);
  assert.match(theme, /#eligibility-details li\[data-status=unknown\]\{border-color:var\(--warn\)\}/);
  assert.match(theme, /\.chain-verdicts \[data-status=not_met\]\{color:var\(--bad\)/);
});

test('M14 PathFinder numbers steps without touching fieldsets', () => {
  assert.match(theme, /#next-actions\{counter-reset:by-step\}/);
  assert.match(theme, /#next-actions>\*:not\(fieldset\):not\(\.empty-note\)::before\{counter-increment:by-step/);
  assert.match(theme, /#barrier-guidance p:not\(\.barrier-summary\)::after\{content:counter\(by-barrier\)/);
});

test('M14 keeps full-width bands above the desktop sidebar', () => {
  assert.match(theme, /@media\(min-width:1024px\)\{\.how-it-works\{grid-column:1\/-1\}\}/);
  assert.match(theme, /#journey-nav-mount\{grid-row:3\/span 8\}/);
});
