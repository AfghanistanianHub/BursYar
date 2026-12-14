import test from 'node:test';
import assert from 'node:assert/strict';
import {featuredResearchScholarships} from '../src/home-shell.js';

const row = (id, lastCheckedAt, deadline) => ({id, lastCheckedAt, lastCheckedBy: 'automated_source_read', deadline, degrees: [], sourceUrl: 'https://example.org/'});
const now = new Date('2026-12-14T12:00:00Z');

test('homepage leads with freshly checked rows that are still open, soonest deadline first', () => {
 const rows = [
  row('closed-stale', '2026-11-22', null),
  row('past-fresh', '2026-12-13', '2026-11-30'),
  row('open-later', '2026-12-14', '2027-04-01'),
  row('open-soon', '2026-12-11', '2027-01-15'),
  row('open-undated', '2026-12-14', null),
  row('stale-open', '2026-11-22', '2027-01-07')
 ];
 assert.deepEqual(featuredResearchScholarships(rows, now).map((r) => r.id), ['open-soon', 'open-later', 'open-undated']);
});

test('stale rows fill the places left before rows whose deadline has passed', () => {
 const rows = [row('past-fresh', '2026-12-13', '2026-11-30'), row('stale-open', '2026-11-22', '2027-01-07'), row('fresh-open', '2026-12-14', '2027-02-01')];
 assert.deepEqual(featuredResearchScholarships(rows, now).map((r) => r.id), ['fresh-open', 'stale-open', 'past-fresh']);
});

test('the shipped catalogue never leads with a row whose deadline has passed', () => {
 const [first] = featuredResearchScholarships(undefined, now);
 assert.ok(!first.deadline || first.deadline >= '2026-12-14');
});
