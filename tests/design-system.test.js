import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const css = read('src/design-system.css');
const main = read('src/main.js');
const shell = read('src/home-shell.js');
const homepageFlow = read('src/homepage-flow.css');

test('one token set owns the palette and keeps the legacy names honest', () => {
  for (const token of ['--paper:', '--ink:', '--navy:', '--accent:', '--line:', '--ok:', '--bad:', '--warn:']) {
    assert.ok(css.includes(token), token);
  }
  // Modules still spend the old names, so they must resolve to this palette.
  assert.match(css, /--brand:var\(--navy\)/);
  assert.match(css, /--bg:var\(--paper\)/);
  assert.match(css, /--surface:#fffefb/);
});

test('typography is one scale with display and UI roles', () => {
  assert.match(css, /--font-display:"Newsreader Variable"/);
  assert.match(css, /--font-ui:var\(--font-en\)/);
  assert.match(css, /html\[lang=fa\],html\[lang=ps\]\{--font-ui:var\(--font-fa\)/);
  assert.match(css, /\.site h1,\.site h2,\.site h3,\.site h4\{font-family:var\(--font-display\)/);
  assert.match(css, /html\[lang=fa\] \.site :is\(h1,h2,h3,h4\)/);
  assert.match(css, /--text-display:clamp/);
});

test('every form control shares one implementation', () => {
  assert.match(css, /\.site :is\(input\[type=text\][^{]*\{[^}]*min-height:46px/);
  assert.match(css, /\.site select\{\s*appearance:none/);
  assert.match(css, /background-image:url\("data:image\/svg\+xml,/);
  assert.match(css, /\.site :is\(input,select,textarea\):focus-visible/);
  assert.match(css, /\.site fieldset\{border:1px solid var\(--line\)/);
  assert.match(css, /\.site summary::before\{/);
  assert.match(css, /details\[open\]>summary::before\{transform:rotate\(45deg\)/);
});

test('status language carries all three verdicts and never relies on colour alone', () => {
  for (const state of ['met', 'not_met', 'unknown']) {
    assert.ok(css.includes(`data-status=${state}`), state);
  }
  assert.match(css, /\[data-status=met\][^{]*::before\{[^}]*background:currentColor/);
  assert.match(css, /--ok:#1c6b4c/);
  assert.match(css, /--bad:#96392b/);
  assert.match(css, /--warn:#7d5b1c/);
});

test('the homepage shell is one narrative with named destinations', () => {
  const page = shell.slice(shell.indexOf('export function homeShell'));
  // Narrative first (route, story, discovery), then the scholarship list beside the
  // featured three, then the operational desk and the outcomes it produces.
  const order = ['chainSection({', 'storySection({', 'discoverySection({', 'opportunitySection({', 'resourcesSection({', 'workbenchSection({', 'pathfinderSection({', 'ctaSection({'];
  let last = -1;
  for (const section of order) {
    const at = page.indexOf(section);
    assert.ok(at > last, `${section} is composed in narrative order`);
    last = at;
  }
  for (const id of ['hero bx-hero', 'by-story-scene', 'editorial-selected', 'by-discovery-scene']) {
    assert.ok(shell.includes(id), id);
  }
  for (const id of ['getting-started', 'workspace-overview', 'assistant', 'eligibility-mount', 'next-steps', 'research-explorer-mount', 'student-dashboard']) {
    assert.ok(shell.includes(`id="${id}"`), id);
  }
  assert.match(shell, /<footer class="bx-footer">/);
});

test('the superseded homepage stylesheets are no longer loaded', () => {
  for (const dead of ['editorial-landing.css', 'editorial-repair.css', 'editorial-composition.css', 'guided-entry.css', 'hero-cables-reference.css', 'hero-document-demo.css']) {
    assert.ok(!main.includes(`import './${dead}'`), dead);
    // Deleted, not merely unloaded: components kept silently depending on them.
    assert.ok(!existsSync(new URL(`../src/${dead}`, import.meta.url)), `${dead} should be deleted`);
  }
  // The one that remains owns the two narrative scenes only: its header block was
  // removed rather than left to compete with the design system.
  assert.ok(!homepageFlow.includes('.site>.header'));
});

test('responsive rules cover the reviewed widths', () => {
  for (const width of ['min-width:1000px', 'min-width:920px', 'min-width:860px', 'min-width:800px', 'min-width:720px', 'max-width:899px', 'max-width:640px', 'max-width:430px', 'max-width:340px']) {
    assert.ok(css.includes(width), width);
  }
});

test('motion is opt-in and short', () => {
  assert.match(css, /--ease:cubic-bezier/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css, /\.site \.bx-scan\{[^}]*animation:bx-scan 4\.8s/);
  // No gradient fills are used as decoration: only 1px grid lines and the
  // plus glyph inside the disclosure marker.
  assert.doesNotMatch(css, /(?:linear|radial)-gradient\([^)]*#/);
});
