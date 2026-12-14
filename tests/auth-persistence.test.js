import test from 'node:test';
import assert from 'node:assert/strict';
import * as firebaseAuth from 'firebase/auth';

// Regression: the opted-in branch passed sdk.localPersistence, which Firebase
// does not export, so every reload after "Keep me signed in" failed to start
// the session.
test('keep-signed-in uses a persistence Firebase actually exports', async () => {
  const store = new Map();
  globalThis.localStorage = {getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key)};
  const {persistenceFor, setKeepSignedIn} = await import('../src/auth.js');
  setKeepSignedIn(true);
  assert.ok(persistenceFor(firebaseAuth), 'opted-in persistence is defined');
  assert.equal(persistenceFor(firebaseAuth), firebaseAuth.browserLocalPersistence);
  setKeepSignedIn(false);
  assert.equal(persistenceFor(firebaseAuth), firebaseAuth.browserSessionPersistence);
  delete globalThis.localStorage;
});
