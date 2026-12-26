import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shellSource} from './helpers/shell-source.js';

const refinements = readFileSync(new URL('../src/workspace-refinements.css', import.meta.url), 'utf8');
const taskRoutesSrc = readFileSync(new URL('../src/task-routes.js', import.meta.url), 'utf8');
const researchSrc = readFileSync(new URL('../src/research-explorer.js', import.meta.url), 'utf8');
const academicProfileSrc = readFileSync(new URL('../src/academic-profile.js', import.meta.url), 'utf8');
const shell = shellSource();

test('workspace opens document-first (#documents-mount before #profile-mount)', () => {
  const start = shell.indexOf('<details class="workspace">');
  const end = shell.indexOf('</details>', start);
  assert.ok(start > 0 && end > start, 'workspace disclosure must exist');
  const block = shell.slice(start, end);
  const docsIdx = block.indexOf('id="documents-mount"');
  const profileIdx = block.indexOf('id="profile-mount"');
  assert.ok(docsIdx > 0 && profileIdx > docsIdx, 'documents-mount must precede profile-mount');
});

test('directional arrows carry bx-dir-icon and mirror in RTL', () => {
  assert.match(shell, /class="bx-dir-icon" aria-hidden="true">↗/);
  assert.match(shell, /class="bx-dir-icon" aria-hidden="true">→/);
  assert.match(refinements, /html\[dir="rtl"\] \.bx-dir-icon/);
  assert.match(refinements, /transform:\s*scaleX\(-1\)/);
});

test('header, story thread, story chapters, and dashboard align to --page grid', () => {
  assert.match(refinements, /\.site \.header\s*\{[^}]*max\(var\(--gutter\),\s*calc\(\(100% - var\(--page\)\) \/ 2\)\)/);
  assert.match(refinements, /\.site \.v0-story-thread-inner\s*\{[^}]*max\(var\(--gutter\),\s*calc\(\(100% - var\(--page\)\) \/ 2\)\)/);
  assert.match(refinements, /\.site \.v0-story-inner\s*\{[^}]*max-width:\s*var\(--page\)/);
  assert.match(refinements, /\.site \.bx-walkthrough\s*\{[^}]*padding-block:\s*0/);
});

test('route promotion flattens outer frame and suppresses programmatic heading ring without breaking keyboard focus', () => {
  assert.match(taskRoutesSrc, /setAttribute\('data-route-promoted','true'\)/);
  assert.match(taskRoutesSrc, /classList\.add\('is-route-focus'\)/);
  assert.match(refinements, /\.site #bx-workbench-title\.is-route-focus:focus-visible\s*\{\s*outline:\s*none;/);
  assert.match(refinements, /\.site > a\.skip-link:focus-visible[^{]*\{[^}]*z-index:\s*120/);
});

test('account dialog includes accessible header close affordance and clean text-button styling', () => {
  assert.match(shell, /class="bx-dialog-head"/);
  assert.match(shell, /class="bx-dialog-close"/);
  assert.match(refinements, /\.site \.account-dialog \.bx-auth-text\s*\{[^}]*border:\s*0;/);
});

test('destructive buttons have distinct visual styling without hover layout shift', () => {
  assert.match(refinements, /\.site :is\(button, \.primary-link, \.button\)\.danger\s*\{[^}]*color:\s*var\(--bad\)/);
  assert.match(refinements, /\.site button\.text-button\.danger\s*\{[^}]*color:\s*var\(--bad\)/);
  const dangerHover = refinements.match(/\.site button\.text-button\.danger:hover\s*\{([^}]*)\}/);
  assert.ok(dangerHover, 'danger text-button hover rule must exist');
  assert.doesNotMatch(dangerHover[1], /padding/, 'hover must not shift layout padding');
});

test('scholarship explorer keeps storage disclosure visible alongside compact toolbar', () => {
  assert.match(researchSrc, /class="research-toolbar"/);
  assert.match(researchSrc, /class="research-storage-note">\$\{esc\(t\.storageNote\)\}<\/p>/);
});

test('Afghan Dari academic credential labels align with BursYar terminology', () => {
  assert.match(academicProfileSrc, /master:'ماستری'/);
  assert.match(academicProfileSrc, /grade_12_vocational:'صنف دوازدهم \(تخنیکی و مسلکی\)'/);
});
