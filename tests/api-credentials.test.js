import test from 'node:test';
import assert from 'node:assert/strict';
import {apiCredentials} from '../src/api-credentials.js';

test('protected Vercel hosts send the Vercel session cookie to /api', () => {
 assert.equal(apiCredentials('bursyar.vercel.app'), 'same-origin');
 assert.equal(apiCredentials('bursyar-git-main-afghan-hub-s-projects.vercel.app'), 'same-origin');
 assert.equal(apiCredentials('bursyar-git-work-restore-approved-eca994-afghan-hub-s-projects.vercel.app'), 'same-origin');
});

test('the exact protected staging domain sends the Vercel session cookie', () => {
 assert.equal(apiCredentials('staging.borsiyeh.com'), 'same-origin');
});

test('other hosts and tests keep omitting cookies', () => {
 assert.equal(apiCredentials('borsiyeh.com'), 'omit');
 assert.equal(apiCredentials('borsiyeh.org'), 'omit');
 assert.equal(apiCredentials('staging.borsiyeh.com.example.com'), 'omit');
 assert.equal(apiCredentials('other.borsiyeh.com'), 'omit');
 assert.equal(apiCredentials('localhost'), 'omit');
 assert.equal(apiCredentials('pr-145-p254--bursyar.amplify.app'), 'omit');
 assert.equal(apiCredentials('vercel.app.example.com'), 'omit');
 assert.equal(apiCredentials(undefined), 'omit');
});
