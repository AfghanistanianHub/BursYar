import assert from 'node:assert/strict';
import test from 'node:test';
import {formatLocalizedDate, localizedRegionName} from '../src/localized-date.js';

const deadline = '2026-11-30';

test('English keeps the documented medium date', () => {
 assert.equal(formatLocalizedDate(deadline, 'en'), 'Nov 30, 2026');
});

test('Persian uses the Afghan solar calendar', () => {
 assert.equal(formatLocalizedDate(deadline, 'fa'), '۹ قوس ۱۴۰۵');
});

test('Pashto never falls back to an English date', () => {
 const formatted = formatLocalizedDate(deadline, 'ps');
 assert.equal(formatted, '۹ لیندۍ ۱۴۰۵');
 assert.doesNotMatch(formatted, /[A-Za-z0-9]/);
});

test('Pashto time uses the same calendar and Pashto digits', () => {
 const formatted = formatLocalizedDate(new Date(2026, 10, 29, 10, 16), 'ps', {time: true});
 assert.equal(formatted, '۸ لیندۍ ۱۴۰۵، ۱۰:۱۶');
 assert.doesNotMatch(formatted, /[A-Za-z0-9]/);
});

test('an undateable value is empty rather than "Invalid Date"', () => {
 assert.equal(formatLocalizedDate('not-a-date', 'ps'), '');
 assert.equal(formatLocalizedDate(undefined, 'en'), '');
});

test('date-only deadlines preserve the published day in Vancouver', () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = 'UTC';
    const labels = ['en', 'fa', 'ps'].map(lang => formatLocalizedDate('2027-01-03', lang));
    process.env.TZ = 'America/Vancouver';
    assert.deepEqual(['en', 'fa', 'ps'].map(lang => formatLocalizedDate('2027-01-03', lang)), labels);
    assert.equal(labels[0], 'Jan 3, 2027');
    assert.equal(formatLocalizedDate('2027-01-03T00:00:00Z', 'en'), 'Jan 2, 2027');
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test('Pashto country names never fall back to English', () => {
 // A stand-in for Chromium's bundle, which answers Pashto lookups in English.
 const names = {en: {AF: 'Afghanistan'}, ps: {AF: 'Afghanistan'}, fa: {AF: 'افغانستان'}};
 class ChromiumLike { constructor([locale]) { this.locale = locale; } of(code) { return names[this.locale][code]; } }
 assert.equal(localizedRegionName('AF', 'ps', ChromiumLike), 'افغانستان');
 assert.equal(localizedRegionName('AF', 'en', ChromiumLike), 'Afghanistan');
 // With full Pashto data (as in Node) the Pashto name itself is kept.
 assert.equal(localizedRegionName('CA', 'ps'), new Intl.DisplayNames(['ps'], {type: 'region'}).of('CA'));
 assert.equal(localizedRegionName('ZZZ', 'ps'), 'ZZZ');
});
