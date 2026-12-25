// Corrected-engine and corrected-reference expectations are layered separately
// from the historical V4 fixture expectations. The historical fixture file is
// never rewritten to match current behavior.
import {readFileSync} from 'node:fs';

const correctionsUrl = new URL('../fixtures/evaluation/v4-regression-expectation-corrections.json', import.meta.url);
export const FIXTURE_CORRECTIONS = JSON.parse(readFileSync(correctionsUrl, 'utf8'));

export function fixtureCorrection(id) {
 return FIXTURE_CORRECTIONS.corrections[id] ?? null;
}

export function correctedFixtureExpectations(fixture) {
 const correction = fixtureCorrection(fixture.id);
 if (!correction) return fixture.expected;
 for (const [field, historicalValue] of Object.entries(correction.historical)) {
  if (fixture.expected[field] !== historicalValue) {
   throw new Error(`${fixture.id}: historical expectation ${field} changed from ${JSON.stringify(historicalValue)} to ${JSON.stringify(fixture.expected[field])}`);
  }
 }
 return {...fixture.expected, ...correction.corrected};
}
