import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceTextMatch,sourceTokens,sourceMatchCopy} from '../src/source-match.js';

const chevening='Chevening eligibility criteria\nYou must meet our eligibility criteria to apply for a Chevening Scholarship. Ineligible applications will be rejected.\nCommit to returning to your home country (country of award) for at least two years after your scholarship ends.';
const oxford='Clarendon Scholarships are open to graduate applicants at the University of Oxford. Applicants who hold a deferred graduate offer are not eligible.';

test('the address words are distinctive: generic web and scholarship words are ignored',()=>{
 assert.deepEqual(sourceTokens('https://www.chevening.org/resource-hub/guidance/eligibility/'),['chevening']);
 assert.deepEqual(sourceTokens('https://www.ox.ac.uk/admissions/graduate/fees-and-funding/funding/clarendon/applicants'),['clarendon','applicants']);
 assert.deepEqual(sourceTokens('not a url'),[]);
});

test('Chevening text under the Chevening address matches; under another scholarship address it warns',()=>{
 assert.equal(sourceTextMatch('https://www.chevening.org/resource-hub/guidance/eligibility/',chevening),'match');
 assert.equal(sourceTextMatch('https://www.chevening.org/scholarships/who-can-apply/eligibility-criteria/',chevening),'match');
 assert.equal(sourceTextMatch('https://www.ox.ac.uk/admissions/graduate/fees-and-funding/funding/clarendon/applicants',chevening),'mismatch');
 assert.equal(sourceTextMatch('https://www.chevening.org/resource-hub/guidance/eligibility/',oxford),'mismatch');
 assert.equal(sourceTextMatch('https://www.ox.ac.uk/admissions/graduate/fees-and-funding/funding/clarendon/applicants',oxford),'match');
});

test('nothing to compare is not called a mismatch',()=>{
 assert.equal(sourceTextMatch('',chevening),'unknown');
 assert.equal(sourceTextMatch('https://www.example.org/',chevening),'mismatch','example is a distinctive word');
 assert.equal(sourceTextMatch('https://www.gov.uk/',chevening),'unknown');
 assert.equal(sourceTextMatch('https://www.chevening.org/','short'),'unknown');
});

test('the warning is written in English, Dari and Pashto',()=>{
 assert.deepEqual(Object.keys(sourceMatchCopy),['en','fa','ps']);
 assert.match(sourceMatchCopy.fa,/[\u0600-\u06ff]/u);
 assert.match(sourceMatchCopy.ps,/[\u0600-\u06ff]/u);
});

test('a malformed percent escape in the address does not throw', () => {
  const text = 'Chevening Scholarships are the UK government’s global scholarship programme.';
  assert.doesNotThrow(() => sourceTextMatch('https://www.chevening.org/a%ZZb', text));
  assert.equal(sourceTextMatch('https://www.chevening.org/a%ZZb', text), 'match');
  assert.ok(sourceTokens('https://www.chevening.org/guide%E0%A4%A').includes('chevening'));
});
