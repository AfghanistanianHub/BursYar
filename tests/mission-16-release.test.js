import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {journeyCopy} from '../src/journey-copy.js';
import {homeCopy} from '../src/home-copy.js';
import {shellSource} from './helpers/shell-source.js';
const main = shellSource();
const theme = readFileSync(new URL('../src/workspace-theme.css', import.meta.url), 'utf8');

test('M16 next-steps section is always visible with a localized empty state', () => {
  assert.doesNotMatch(main, /<section id="next-steps"[^>]*hidden/);
  assert.match(main, /<section id="next-steps" aria-label=/);
  assert.match(main, /<p class="empty-note">\$\{esc\(copy\.pathfinder\.empty\)\} <a href="\$\{pagePaths\.check\}">\$\{esc\(copy\.pathfinder\.emptyCta\)\}<\/a><\/p>/);
  for (const lang of ['en', 'fa', 'ps']) {
    assert.ok(homeCopy[lang].pathfinder.empty.length > 10, `${lang}.pathfinder.empty`);
    assert.ok(homeCopy[lang].pathfinder.emptyCta.length > 3, `${lang}.pathfinder.emptyCta`);
    assert.ok(journeyCopy[lang].nextEmpty?.length > 10, `${lang}.nextEmpty`);
  }
});

test('M16 inactive analysis restores the empty state instead of hiding', () => {
  assert.match(main, /function paintNextEmpty\(\)/);
  // The current branch paints the empty state and stops before touching the
  // stale result DOM; the earlier bare call was expanded but is equivalent.
  assert.match(main, /if\(!active\)\{paintNextEmpty\(\);return;\}/);
  assert.doesNotMatch(main, /querySelector\('#next-steps'\)\.hidden/);
  assert.match(theme, /#next-actions>\*:not\(fieldset\):not\(\.empty-note\)::before/);
});

test('M16 stage-4 and journey links target a rendered section', () => {
  assert.match(main, /<section id="next-steps" aria-label=/);
  assert.match(main, /'#next-steps'/);
  assert.match(main, /<div id="next-actions">/);
});
