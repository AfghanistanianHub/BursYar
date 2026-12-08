import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const theme = readFileSync(new URL('../src/workspace-theme.css', import.meta.url), 'utf8');
const explorer = readFileSync(new URL('../src/research-explorer.js', import.meta.url), 'utf8');
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('colour tokens are declared once, by the design system', () => {
  // The slate values this theme used to redeclare were always overridden by
  // design-system.css (imported last); keeping them only hid which one applied.
  const system = readFileSync(new URL('../src/design-system.css', import.meta.url), 'utf8');
  for (const file of ['style.css', 'workspace-theme.css', 'editorial-design.css']) {
    const css = readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
    for (const token of ['--bg', '--ink', '--muted', '--line', '--line-soft', '--brand', '--brand-dark', '--accent', '--surface']) {
      assert.doesNotMatch(css, new RegExp(`(^|[;{\\s])${token}\\s*:`), `${file} redeclares ${token}`);
    }
  }
  for (const token of ['--ink:#0f1b2d', '--brand:var(--navy)', '--line-soft:', '--accent-bg:']) assert.ok(system.includes(token), token);
});

test('mission 07 uses no gradients, decorative transitions or rotating accents', () => {
  assert.doesNotMatch(theme, /linear-gradient|radial-gradient/);
  assert.doesNotMatch(theme, /transition/);
  assert.doesNotMatch(theme, /nth-child\(3n/);
  // Mission 08 replaced the top rule with a shared header band (M08-3).
  assert.doesNotMatch(theme, /--card-accent/);
  assert.match(theme, /\.scholarship::before\{[^}]*var\(--glyph-doc\)/);
});

test('mission 07 unifies opportunity cards across both explorers', () => {
  assert.match(theme, /\.scholarship\{padding:18px 20px/);
  assert.match(theme, /\.scholarship \.card-bottom\{border-top:1px solid var\(--line-soft\)/);
  assert.match(theme, /\[data-research-save\]\[aria-pressed=true\]/);
});

test('mission 07 gives the research explorer the shared empty state', () => {
  assert.match(explorer, /<p class="empty-note">\$\{esc\(t\.empty\)\}<\/p>/);
});

test('mission 07 keeps RTL-safe kickers and native disclosure markers', () => {
  assert.match(theme, /\[dir=rtl\] \.workspace-kicker\{letter-spacing:0\}/);
  assert.match(theme, /summary::marker\{color:var\(--brand\)\}/);
});

test('workspace anchors clear the sticky header', () => {
  // One header height token drives both the header row and the document-level
  // scroll padding, so anchors clear it at every width. No per-element margins.
  const app = readFileSync(new URL('../src/ui/app.css', import.meta.url), 'utf8');
  assert.match(app, /--header-h:64px/);
  assert.match(app, /\.ui-header-row\{[^}]*min-block-size:var\(--header-h\)/);
  assert.match(app, /html\{scroll-padding-top:calc\(var\(--header-h\) \+ 16px\)\}/);
  assert.doesNotMatch(theme, /scroll-margin-top/);
});
test('mission 07 keeps phone rules and honest busy affordance', () => {
  assert.match(theme, /max-width:700px\)\{\.workspace-overview-grid\{grid-template-columns:1fr\}/);
  assert.match(theme, /\[aria-busy=true\]\{cursor:progress\}/);
});

test('mission 07 matches the browser chrome to the paper background', () => {
  assert.match(index, /<meta name="theme-color" content="#FEFDFB"\/>/);
});
