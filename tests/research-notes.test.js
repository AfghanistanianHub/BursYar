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
  assert.equal(researchNote('nyuad-2027', 'en'), '');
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
  // A note may also rest on a newer recheck that read the page without
  // re-dating the row (it stays overdue until every claim is confirmed).
  const evidence = {'uts-twente-2027': /for one year/, 'radboud-2027': /to be confirmed/, 'gates-cambridge-2027': /6th January 2027/, 'kaust-2027': /27 September 2026/, 'chevening-2027': /closed October 2026/};
  for (const id of Object.keys(researchNotes.en)) {
    const dates = [researchCheckedOn(row(id)), '2026-12-14'];
    const lines = dates.map(date => readFileSync(new URL(`../docs/RESEARCH-RECHECK-${date}.md`, import.meta.url), 'utf8'))
      .flatMap(record => record.split('\n').filter(text => text.startsWith(`| \`${id}\``)));
    assert.ok(evidence[id], `${id} has no recorded evidence pattern`);
    assert.ok(lines.some(line => evidence[id].test(line)), `${id} note is not backed by a recheck record`);
  }
});

test('the homepage sample card is localized and keeps one colour per verdict', () => {
  const shell = readFileSync(new URL('../src/home-shell.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/v0-integration.css', import.meta.url), 'utf8');
  assert.doesNotMatch(shell.slice(shell.indexOf('function evidenceVisual'), shell.indexOf('function walkthroughSection')), /documentCopy/);
  for (const state of ['missing', 'unclear']) assert.ok(css.includes(`.site .v0-status-pill:is(.${state},[data-status=${state}])`));
});

test('a round that has closed says so, so it never reads as an unknown deadline', () => {
  // Chevening 2027/28 has no recorded day (it varies by country page), so the
  // row's deadline is null; the note keeps "closed" distinct from "unknown".
  assert.equal(row('chevening-2027').deadline, null);
  assert.match(researchNote('chevening-2027', 'en'), /closed in October 2026/);
  assert.match(researchNote('chevening-2027', 'fa'), /بسته شد/);
  assert.match(researchNote('chevening-2027', 'ps'), /بند شول/);
});
