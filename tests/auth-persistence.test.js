import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as firebaseAuth from 'firebase/auth';
import {persistenceFor} from '../src/auth-persistence.js';

// Regression: the opted-in branch passed sdk.localPersistence, which Firebase
// does not export, so every reload after "Keep me signed in" failed to start
// the session.
test('keep-signed-in uses a persistence Firebase actually exports', () => {
  assert.ok(persistenceFor(firebaseAuth, true), 'opted-in persistence is defined');
  assert.equal(persistenceFor(firebaseAuth, true), firebaseAuth.browserLocalPersistence);
  assert.equal(persistenceFor(firebaseAuth, false), firebaseAuth.browserSessionPersistence);
  const auth = readFileSync(new URL('../src/auth.js', import.meta.url), 'utf8');
  assert.doesNotMatch(auth, /sdk\.localPersistence/);
  assert.match(auth, /setPersistence\(auth,persistenceFor\(sdk,keepSignedIn\(\)\)\)/);
});
