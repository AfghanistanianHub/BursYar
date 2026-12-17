import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {installStaleBuildReload, STALE_BUILD_KEY} from '../src/stale-build.js';

function memoryStorage() {
  const data = new Map();
  return {getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, String(v))};
}
function preloadError() {
  const event = new Event('vite:preloadError', {cancelable: true});
  event.payload = new TypeError('Failed to fetch dynamically imported module');
  return event;
}

test('a chunk missing after a deploy reloads the page once', () => {
  const win = new EventTarget();
  const storage = memoryStorage();
  let reloads = 0, gaveUp = 0;
  installStaleBuildReload({win, storage, now: () => 1_000_000, reload: () => reloads++, onGiveUp: () => gaveUp++});
  const event = preloadError();
  win.dispatchEvent(event);
  assert.equal(reloads, 1);
  assert.equal(gaveUp, 0);
  assert.equal(event.defaultPrevented, true);
  assert.equal(storage.getItem(STALE_BUILD_KEY), '1000000');
});

test('a second failure right after the reload gives up instead of looping', () => {
  const win = new EventTarget();
  const storage = memoryStorage();
  storage.setItem(STALE_BUILD_KEY, '1000000');
  let reloads = 0, gaveUp = 0;
  installStaleBuildReload({win, storage, now: () => 1_030_000, reload: () => reloads++, onGiveUp: () => gaveUp++});
  win.dispatchEvent(preloadError());
  assert.equal(reloads, 0);
  assert.equal(gaveUp, 1);
});

test('a later deploy reloads again', () => {
  const win = new EventTarget();
  const storage = memoryStorage();
  storage.setItem(STALE_BUILD_KEY, '1000000');
  let reloads = 0;
  installStaleBuildReload({win, storage, now: () => 9_000_000, reload: () => reloads++});
  win.dispatchEvent(preloadError());
  assert.equal(reloads, 1);
});

test('without storage it never reloads, so it cannot loop', () => {
  const win = new EventTarget();
  const blocked = {getItem() {throw new Error('blocked');}, setItem() {throw new Error('blocked');}};
  let reloads = 0, gaveUp = 0;
  installStaleBuildReload({win, storage: blocked, reload: () => reloads++, onGiveUp: () => gaveUp++});
  win.dispatchEvent(preloadError());
  assert.equal(reloads, 0);
  assert.equal(gaveUp, 1);
});

test('main.js installs the reload and explains when it gives up', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /import \{installStaleBuildReload\} from '\.\/stale-build\.js';/);
  assert.match(main, /installStaleBuildReload\(\{onGiveUp:payload=>\{recordClientError\('stale_build',payload\);showRecoveryCard\(\);\}\}\);/);
});
