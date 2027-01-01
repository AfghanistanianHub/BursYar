// Mission 32 release-candidate gates: the final translation registry closure,
// preserved owner terminology and the unchanged human-approval boundary.
// These tests pin the registry state; they never approve a translation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {homeCopy} from '../src/home-copy.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const registry = JSON.parse(read('docs/TRANSLATION-REVIEW.json'));
const rows = registry.pendingStrings;
const manifest = JSON.parse(read('docs/mission31/TRANSLATION-RECONCILIATION.json'));

test('the reconciled translation registry has 555 pending rows and no human approval', () => {
  assert.equal(rows.length, 555);
  assert.equal(registry.status, 'PENDING_HUMAN_REVIEW');
  assert.deepEqual(registry.reviewers, []);
  assert.equal(rows.filter(row => (row.status ?? 'PENDING') !== 'PENDING').length, 0);
  assert.equal(new Set(rows.map(row => `${row.source}::${row.key}`)).size, rows.length,
    'no duplicate source::key rows');
});

test('homeCopy.instrument.paperAria is registered verbatim and stays pending review', () => {
  const row = rows.find(item => item.source === 'src/home-copy.js' && item.key === 'instrument.paperAria');
  assert.ok(row, 'registry row exists');
  assert.equal(row.status, 'PENDING');
  assert.equal(row.addedInMission32, true);
  assert.equal(row.en, homeCopy.en.instrument.paperAria);
  assert.equal(row.fa, homeCopy.fa.instrument.paperAria);
  assert.equal(row.ps, homeCopy.ps.instrument.paperAria);
  assert.equal(row.en, 'Sample academic transcript from Kabul University');
  assert.match(row.fa, /دانشگاه/);
  assert.doesNotMatch(row.fa, /پوهنتون/);
  assert.match(row.ps, /پوهنتون/);
  assert.doesNotMatch(row.ps, /دانشگاه/);
});

test('generated reconciliation and both human-review worksheets match the 555-row registry', () => {
  assert.equal(manifest.registry.registeredPending, 555);
  assert.equal(manifest.registry.approved, 0);
  assert.equal(manifest.review.workbookRows, 555);
  assert.equal(manifest.review.humanDecisions, 0);
  assert.equal(manifest.registeredRowsVerified, true);
  assert.deepEqual(manifest.registeredRowProblems, []);
  assert.equal(manifest.unregisteredFindings.unregistered, 0);
  for (const file of ['docs/mission31/DARI-HUMAN-REVIEW.tsv', 'docs/mission31/PASHTO-HUMAN-REVIEW.tsv']) {
    const lines = read(file).replace(/\n$/, '').split('\n');
    assert.equal(lines.length, 556, `${file}: header plus 555 rows`);
    const header = lines[0].split('\t');
    assert.deepEqual(header.slice(-3), ['Reviewer decision', 'Reviewer identity', 'Reviewer timestamp']);
    for (const line of lines.slice(1)) {
      const cells = line.split('\t');
      assert.equal(cells.length, header.length, `${file}: consistent columns`);
      assert.equal(cells.at(-3), 'PENDING_HUMAN_REVIEW', `${file}: no row is approved`);
      assert.equal(cells.at(-2), '', `${file}: reviewer identity is empty`);
      assert.equal(cells.at(-1), '', `${file}: reviewer timestamp is empty`);
    }
  }
});

test('all new Mission 32 registry rows are verified against source by the generator', () => {
  const added = rows.filter(row => row.addedInMission32);
  assert.equal(added.length, 1);
  assert.equal(added[0].key, 'instrument.paperAria');
  assert.ok((manifest.registry.bySource['src/home-copy.js'] ?? 0) >= 1);
  const source = read(added[0].source);
  for (const language of ['en', 'fa', 'ps']) assert.ok(source.includes(added[0][language]));
});
