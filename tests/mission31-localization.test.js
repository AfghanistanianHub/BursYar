// Mission 31 localization gates: one numeral convention per language, the
// owner-approved university word, and the erasure-confirmation date source.
// These pin behaviour a fluent reviewer can still change deliberately; they
// never claim the translations themselves are reviewed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {translations} from '../src/i18n.js';
import {dashboardCopy} from '../src/dashboard-copy.js';
import {homeCopy} from '../src/home-copy.js';
import {authCopy} from '../src/auth-copy.js';
import {localizedNumber, localizedNumberFormat} from '../src/localized-number.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const LATIN_DIGIT = /[0-9]/;

test('Pashto counts use Eastern Arabic-Indic digits like the rest of the copy', () => {
  // Chromium answers Intl.NumberFormat('ps') in Latin digits and ignores the
  // -u-nu-arabext extension, so the digits are shaped in code; a page count must
  // never print "له 1 پاڼې څخه" beside a ۱۴۰۵ date (Mission 26 M26-D08).
  assert.equal(localizedNumber('ps', 3), '۳');
  assert.doesNotMatch(localizedNumber('ps', 3), LATIN_DIGIT);
  assert.equal(localizedNumberFormat('ps').format(12), '۱۲');
  assert.doesNotMatch(localizedNumber('ps', 1234), LATIN_DIGIT);
  assert.doesNotMatch(localizedNumber('ps', 1234, {useGrouping: false}), LATIN_DIGIT);
  // The Pashto and Persian digit ranges are the same code points.
  assert.equal(localizedNumber('ps', 2027), localizedNumber('fa', 2027));
});

test('Persian and English counts keep their own conventions', () => {
  assert.equal(localizedNumber('fa', 12), '۱۲');
  assert.equal(localizedNumber('en', 1234), '1,234');
  assert.equal(localizedNumber('en', 1234, {useGrouping: false}), '1234');
});

test('no user-interface module formats numbers outside the shared formatter', () => {
  for (const file of ['documents.js', 'student-dashboard.js', 'verifications.js', 'analysis-workspace.js', 'analyzer.js', 'source-preview.js', 'research-explorer.js', 'main.js']) {
    const source = read(`src/${file}`);
    assert.doesNotMatch(source, /new Intl\.NumberFormat\(/, `${file} imports the shared formatter`);
    assert.match(source, /from '\.\/localized-number\.js'/, `${file} imports localized-number`);
  }
});

test('the erasure confirmation builds its date from the shared date formatter', () => {
  const dashboard = read('src/student-dashboard.js');
  // Chromium has no Pashto date pattern, so Intl.DateTimeFormat('ps') prints an
  // English date inside the Persian/Pashto keep-or-discard prompt.
  assert.doesNotMatch(dashboard, /Intl\.DateTimeFormat\(/);
  assert.match(dashboard, /formatErased\s*=\s*value\s*=>\s*\{[\s\S]*?formatLocalizedDate\(date, language, \{time: true\}\)/);
});

test('university reads دانشگاه in Persian and پوهنتون in Pashto', () => {
  const strings = (value, out = []) => {
    if (typeof value === 'string') out.push(value);
    else if (Array.isArray(value)) for (const item of value) strings(item, out);
    else if (value && typeof value === 'object') for (const item of Object.values(value)) strings(item, out);
    return out;
  };
  for (const [name, table] of Object.entries({translations, dashboardCopy, authCopy})) {
    for (const value of strings(table.fa)) assert.doesNotMatch(value, /پوهنتون/, `${name}.fa: ${value.slice(0, 48)}`);
    for (const value of strings(table.ps)) assert.doesNotMatch(value, /دانشگاه/, `${name}.ps: ${value.slice(0, 48)}`);
  }
});

test('the Pashto show/toggle labels use the standard imperative', () => {
  // The worksheet proposed this spelling fix; a mistyped imperative in an
  // accessible name is read aloud by screen readers.
  assert.equal(authCopy.ps.showLabel, 'پټنوم وښایئ');
  assert.doesNotMatch(dashboardCopy.ps.planTaskMarkDone, /وښایاست/);
  assert.doesNotMatch(dashboardCopy.ps.planTaskMarkOpen, /وښایاست/);
});

test('the hero transcript image is named in the page language, not hardcoded English', () => {
  // Mission 29 U14: the sample-transcript SVG carried an English aria-label in
  // every locale, so a Persian or Pashto screen reader announced it in English.
  const instrument = read('src/hero-instrument.js');
  assert.doesNotMatch(instrument, /aria-label="Sample academic transcript from Kabul University"/);
  assert.match(instrument, /aria-label="\$\{esc\(t\.paperAria\)\}"/);
  for (const language of ['fa', 'ps']) {
    assert.match(homeCopy[language].instrument.paperAria, /[\u0600-\u06ff]/, `${language} paperAria is localized`);
  }
  // The owner's rule holds in the new label too.
  assert.match(homeCopy.fa.instrument.paperAria, /دانشگاه/);
  assert.doesNotMatch(homeCopy.fa.instrument.paperAria, /پوهنتون/);
  assert.match(homeCopy.ps.instrument.paperAria, /پوهنتون/);
  assert.doesNotMatch(homeCopy.ps.instrument.paperAria, /دانشگاه/);
});
