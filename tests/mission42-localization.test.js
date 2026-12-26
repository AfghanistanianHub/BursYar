// Mission 42 localization reconciliation: the 11 new OCR document-language
// messages are in the pending registry, verbatim from source, with no approval.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const registry = JSON.parse(read('docs/TRANSLATION-REVIEW.json'));
const rows = registry.pendingStrings;
const added = rows.filter(row => row.addedInMission42);
const KEYS = [
  'ocrLanguageAuto', 'ocrLanguageMixed', 'languageNameEnglish', 'languageNameDari',
  'languageNamePashto', 'languageDetected', 'languageDetectedUncertain',
  'languageUncertainNote', 'languageOverrideLegend', 'languageOverrideAction',
  'languageOverridePlaceholder'
];

test('M42 new message rows are registered pending human review with no duplicate', () => {
  assert.equal(registry.status, 'PENDING_HUMAN_REVIEW');
  assert.deepEqual(registry.reviewers, []);
  assert.equal(rows.length, 382);
  assert.equal(added.length, 11);
  assert.deepEqual(added.map(row => row.key).sort(), [...KEYS].sort());
  assert.equal(new Set(rows.map(row => `${row.source}::${row.key}`)).size, rows.length);
  for (const row of added) {
    assert.equal(row.source, 'src/documents.js');
    assert.equal(row.status, 'PENDING');
    for (const language of ['en', 'fa', 'ps']) assert.ok(row[language]?.trim(), `${row.key} ${language}`);
    assert.notEqual(row.fa, row.en, `${row.key} fa translated`);
    assert.notEqual(row.ps, row.en, `${row.key} ps translated`);
    assert.match(row.fa, /\p{Script=Arabic}/u, `${row.key} fa script`);
    assert.match(row.ps, /\p{Script=Arabic}/u, `${row.key} ps script`);
    assert.doesNotMatch(row.ps, /[0-9]/, `${row.key} ps Latin digits`);
    assert.doesNotMatch(row.fa, /پوهنتون/, `${row.key} fa university term`);
    assert.doesNotMatch(row.ps, /دانشگاه/, `${row.key} ps university term`);
  }
});

test('M42 every new row exists verbatim in its source file with placeholder parity', () => {
  const tokens = value => [...String(value ?? '').matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort().join(',');
  for (const row of added) {
    const source = read(row.source);
    for (const language of ['en', 'fa', 'ps']) {
      assert.ok(source.includes(row[language]), `${row.source}::${row.key} ${language}`);
      assert.equal(tokens(row[language]), tokens(row.en), `${row.key} ${language} placeholders`);
    }
  }
  for (const key of ['languageDetected', 'languageDetectedUncertain']) {
    const row = added.find(item => item.key === key);
    assert.equal(tokens(row.en), 'language');
  }
});

test('M42 generated reconciliation and worksheets match the 382-row registry', () => {
  const manifest = JSON.parse(read('docs/mission31/TRANSLATION-RECONCILIATION.json'));
  assert.equal(manifest.registry.registeredPending, 382);
  assert.equal(manifest.registry.approved, 0);
  assert.equal(manifest.registry.bySource['src/documents.js'], 79);
  assert.equal(manifest.review.workbookRows, 382);
  assert.equal(manifest.review.humanDecisions, 0);
  assert.equal(manifest.registeredRowsVerified, true);
  assert.deepEqual(manifest.registeredRowProblems, []);
  for (const file of ['docs/mission31/DARI-HUMAN-REVIEW.tsv', 'docs/mission31/PASHTO-HUMAN-REVIEW.tsv']) {
    const lines = read(file).replace(/\n$/, '').split('\n');
    assert.equal(lines.length, 383, file);
    for (const line of lines.slice(1)) assert.equal(line.split('\t').at(-3), 'PENDING_HUMAN_REVIEW', file);
  }
});

test('M42 the new OCR language copy is listed in the Mission 42 reviewer worksheet', () => {
  const review = read('docs/mission42/TRANSLATION-REVIEW.md');
  for (const row of added) {
    for (const language of ['en', 'fa', 'ps']) assert.ok(review.includes(row[language]), `${row.key} ${language}`);
  }
});

test('M42 documents copy has the same new keys in all three interface languages', async () => {
  if (typeof globalThis.document === 'undefined') {
    globalThis.document = {addEventListener() {}, dispatchEvent() {}, querySelector() { return null; }};
  }
  const {documentsCopy} = await import('../src/documents.js');
  for (const language of ['en', 'fa', 'ps']) {
    for (const key of KEYS) assert.ok(documentsCopy[language][key]?.trim(), `${language}.${key}`);
  }
  for (const key of KEYS) {
    assert.equal(documentsCopy.fa[key], added.find(row => row.key === key).fa, `fa.${key}`);
    assert.equal(documentsCopy.ps[key], added.find(row => row.key === key).ps, `ps.${key}`);
    assert.equal(documentsCopy.en[key], added.find(row => row.key === key).en, `en.${key}`);
  }
});
