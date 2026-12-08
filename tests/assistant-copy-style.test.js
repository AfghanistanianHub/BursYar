import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const shell = readFileSync(new URL('../src/home-shell.js', import.meta.url), 'utf8');
const copy = readFileSync(new URL('../src/ui/copy.js', import.meta.url), 'utf8');

// The check page explains itself once, in its page lead, instead of repeating a
// muted helper paragraph inside the assistant panel.
test('the check page introduces the assistant once, in its page lead', () => {
  const page = shell.slice(shell.indexOf('function checkPage'), shell.indexOf('function', shell.indexOf('function checkPage') + 10));
  assert.match(page, /pageHead\(\{eyebrow: k\.eyebrow, title: k\.title, lead: k\.lead/);
  assert.match(page, /id="assistant"/);
  assert.doesNotMatch(page, /assistant-copy/);
  assert.match(copy, /check: \{eyebrow: 'Check a source'[^}]*lead: 'Paste a public link or the page text/);
});
