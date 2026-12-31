import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

const src = new URL('../src/', import.meta.url);
const names = readdirSync(src);
const read = name => readFileSync(new URL(name, src), 'utf8');
const strip = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
const styles = names.filter(name => name.endsWith('.css')).map(name => [name, strip(read(name))]);
const scripts = names.filter(name => name.endsWith('.js')).map(read).join('\n');
const sheet = name => styles.find(([file]) => file === name)[1];

// `--d` belongs to a decorative particle rule that nothing renders. It always
// carries a fallback; see docs/mission54/MISSION-54-DESIGN-TOKEN-AUDIT.md.
const knownUndefined = new Set(['--d']);

test('every custom property a stylesheet reads is defined in CSS or set at runtime', () => {
  const all = styles.map(([, css]) => css).join('\n');
  const defined = new Set([...all.matchAll(/(?:^|[{;\s])(--[\w-]+)\s*:/g)].map(match => match[1]));
  for (const match of scripts.matchAll(/setProperty\(\s*['"`](--[\w-]+)/g)) defined.add(match[1]);
  const missing = new Set();
  for (const [name, css] of styles) for (const match of css.matchAll(/var\(\s*(--[\w-]+)/g)) {
    if (!defined.has(match[1]) && !knownUndefined.has(match[1])) missing.add(`${name}: ${match[1]}`);
  }
  assert.ok(defined.size > 100, 'the token scan must actually find the token set');
  assert.deepEqual([...missing], []);
});

test('caution and destructive states use their own semantic tokens', () => {
  const documents = sheet('style.css');
  for (const rule of ['document-review-note', 'document-review-language-uncertain', 'document-review-language-note', 'document-recovery', 'document-claim-warning']) {
    assert.match(documents, new RegExp(`#documents \\.${rule}\\{[^}]*var\\(--warn\\)`), rule);
  }
  assert.match(sheet('visual-fixes.css'), /\.site button\.text-button\.danger\{[^}]*border:1px solid var\(--bad\)/);
  const academic = sheet('workspace-theme.css');
  assert.match(academic, /\.academic-notice\[data-state=error\]\{[^}]*var\(--bad\)[^}]*var\(--bad-bg\)/);
  assert.match(academic, /\.academic-badge\[data-state=disputed\]\{[^}]*var\(--warn\)[^}]*var\(--warn-bg\)/);
});
