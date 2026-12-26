// Mission 41 localization reconciliation: the new Mission 38, 39, 40 and 41
// messages are in the pending registry, verbatim from source, with no approval.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const registry = JSON.parse(read('docs/TRANSLATION-REVIEW.json'));
const rows = registry.pendingStrings;
const added = rows.filter(row => row.addedInMission41);

test('M41 new message rows are registered pending human review with no duplicate', () => {
  assert.equal(registry.status, 'PENDING_HUMAN_REVIEW');
  assert.deepEqual(registry.reviewers, []);
  assert.equal(rows.length, 372);
  assert.equal(added.length, 54);
  assert.equal(rows.filter(row => row.addedInMission42).length, 1);
  assert.equal(new Set(rows.map(row => `${row.source}::${row.key}`)).size, rows.length);
  for (const row of added) {
    assert.equal(row.status, 'PENDING', `${row.source}::${row.key}`);
    for (const language of ['en', 'fa', 'ps']) assert.ok(row[language]?.trim(), `${row.key} ${language}`);
    assert.notEqual(row.fa, row.en, `${row.key} fa translated`);
    assert.notEqual(row.ps, row.en, `${row.key} ps translated`);
    assert.match(row.fa, /\p{Script=Arabic}/u, `${row.key} fa script`);
    assert.match(row.ps, /\p{Script=Arabic}/u, `${row.key} ps script`);
    assert.doesNotMatch(row.ps, /[0-9]/, `${row.key} ps Latin digits`);
  }
});

test('M41 every new row exists verbatim in its source file', () => {
  for (const row of added) {
    const source = read(row.source);
    for (const language of ['en', 'fa', 'ps']) {
      assert.ok(source.includes(row[language]), `${row.source}::${row.key} ${language}`);
    }
  }
});

test('M41 Mission 38/40 document and recovery copy is covered and the worksheets match', () => {
  const keys = new Set(added.map(row => row.key));
  for (const key of [
    'extractionModeLegend', 'reviewOriginal', 'reviewTabReview', 'reviewEnlarge',
    'reviewViewPage', 'reviewPreviewNote', 'loadingReader', 'extractionInterrupted',
    'memoryLegend', 'compareNumbers', 'factUncertain', 'warnings.missed_lines'
  ]) assert.ok(keys.has(key), key);
  const manifest = JSON.parse(read('docs/mission31/TRANSLATION-RECONCILIATION.json'));
  assert.equal(manifest.registry.registeredPending, 372);
  assert.equal(manifest.registry.approved, 0);
  assert.equal(manifest.review.workbookRows, 372);
  assert.equal(manifest.review.humanDecisions, 0);
  assert.equal(manifest.registeredRowsVerified, true);
  assert.deepEqual(manifest.registeredRowProblems, []);
  for (const file of ['docs/mission31/DARI-HUMAN-REVIEW.tsv', 'docs/mission31/PASHTO-HUMAN-REVIEW.tsv']) {
    const lines = read(file).replace(/\n$/, '').split('\n');
    assert.equal(lines.length, 373, file);
    for (const line of lines.slice(1)) assert.equal(line.split('\t').at(-3), 'PENDING_HUMAN_REVIEW', file);
  }
});

test('M42 the automatic OCR language row is pending review and listed for reviewers', () => {
  const row = rows.find(item => item.source === 'src/documents.js' && item.key === 'ocrLanguageAuto');
  assert.ok(row);
  assert.equal(row.addedInMission42, true);
  assert.equal(row.status, 'PENDING');
  const review = read('docs/mission40/TRANSLATION-REVIEW.md');
  for (const language of ['en', 'fa', 'ps']) assert.ok(review.includes(row[language]), `ocrLanguageAuto ${language}`);
});

test('M41 the six new Mission 41 review messages are in the Mission 40 reviewer list', () => {
  const review = read('docs/mission40/TRANSLATION-REVIEW.md');
  for (const key of ['reviewEnlarge', 'reviewEnlargeTitle', 'reviewClose', 'reviewViewPage', 'reviewTabReview', 'reviewPreviewNote']) {
    const row = added.find(item => item.source === 'src/documents.js' && item.key === key);
    assert.ok(row, key);
    for (const language of ['en', 'fa', 'ps']) assert.ok(review.includes(row[language]), `${key} ${language}`);
  }
});
