import test from 'node:test';
import assert from 'node:assert/strict';
import {forgetProfile, loadProfile, profileSnapshot} from '../src/profile-cache.js';

test('a profile answer for an earlier account never fills the next account cache', async () => {
 forgetProfile();
 let resolve;
 const pending = loadProfile(() => new Promise(done => { resolve = done; }));

 await Promise.resolve();
 forgetProfile(); // sign-out or account switch while the request is in flight
 resolve({degree: 'bachelor', owner: 'previous'});
 assert.equal(await pending, null);
 assert.deepEqual(profileSnapshot(), {profile: null, state: 'idle'});
});

test('a failed profile load is not retried in a loop by re-rendering subscribers', async () => {
 forgetProfile();
 let calls = 0;
 const failing = () => { calls += 1; throw Object.assign(Error('down'), {code: 'unavailableError'}); };
 await loadProfile(failing);
 await loadProfile(failing);
 await loadProfile(failing);
 assert.equal(calls, 1);
 assert.equal(profileSnapshot().state, 'error');
 await loadProfile(failing, {retry: true});
 assert.equal(calls, 2, 'an explicit retry still reaches the server');

 forgetProfile();
 let enrolled = 0;
 await loadProfile(() => { enrolled += 1; throw Object.assign(Error('no'), {code: 'accountNotEnrolled'}); });
 await loadProfile(() => { enrolled += 1; return {}; });
 assert.equal(enrolled, 1);
 assert.equal(profileSnapshot().state, 'unavailable');
});
