import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {researchNote, researchNotes} from '../src/research-notes.js';
import {researchScholarships, researchCheckedOn} from '../src/research-catalog.js';

const row = id => researchScholarships.find(item => item.id === id);

test('every funding note names a shipped row and exists in all three languages', () => {
  for (const notes of Object.values(researchNotes)) {
    assert.deepEqual(Object.keys(notes).sort(), Object.keys(researchNotes.en).sort());
    for (const [id, text] of Object.entries(notes)) { assert.ok(row(id), id); assert.ok(text.trim()); }
  }
  assert.equal(researchNote('chevening-2027', 'en'), '');
});

test('Twente states one year and Radboud states a provisional fee', () => {
  assert.match(researchNote('uts-twente-2027', 'en'), /one year/);
  assert.match(researchNote('uts-twente-2027', 'fa'), /یک سال/);
  assert.match(researchNote('uts-twente-2027', 'ps'), /یوه کال/);
  assert.match(researchNote('radboud-2027', 'en'), /provisional.*to be confirmed/);
  assert.match(researchNote('radboud-2027', 'fa'), /موقت/);
  assert.match(researchNote('radboud-2027', 'ps'), /موقتي/);
});

test('the notes rest on the dated record of each row', () => {
  for (const id of Object.keys(researchNotes.en)) {
    const record = readFileSync(new URL(`../docs/RESEARCH-RECHECK-${researchCheckedOn(row(id))}.md`, import.meta.url), 'utf8');
    const line = record.split('\n').find(text => text.startsWith(`| \`${id}\``));
    assert.match(line, id.startsWith('uts') ? /for one year/ : /to be confirmed/);
  }
});

test('the homepage sample card is localized and keeps one colour per verdict', () => {
  const shell = readFileSync(new URL('../src/home-shell.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/v0-integration.css', import.meta.url), 'utf8');
  assert.doesNotMatch(shell.slice(shell.indexOf('function evidenceVisual'), shell.indexOf('function walkthroughSection')), /documentCopy/);
  for (const state of ['missing', 'unclear']) assert.ok(css.includes(`.site .v0-status-pill:is(.${state},[data-status=${state}])`));
});
