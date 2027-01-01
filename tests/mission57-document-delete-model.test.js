// Mission 57: deleting a document must leave the profile exactly as if that
// document had never supplied a value. Random histories are compared with a
// plain list of writes: remove the document's writes, and the last one left wins.
import test, {mock} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';

const VALUES = ['bachelor', 'master', 'doctorate'];
const LINE = 'Synthetic award line';
function random(seed) {
  let state = seed;
  return limit => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) % limit;
  };
}
function play(store, uid, next, steps, log) {
  let docs = [], writes = [];
  for (let step = 0; step < steps; step += 1) {
    mock.timers.tick(5);
    const value = VALUES[next(3)], doc = docs[next(docs.length || 1)], action = next(12);
    if (action < 2) {
      log.push(`declare ${value}`);
      store.updateProfile(uid, {consent: true, values: {degree: value}}); writes.push({value});
    } else if (action === 2) {
      log.push('clear');
      store.updateProfile(uid, {consent: true, values: {degree: null}}); writes.push({value: null});
    } else if (action === 3 && next(3) === 0) {
      log.push('erase profile');
      store.deleteProfile(uid); writes = [];
    } else if (action < 6 && docs.length < 4) {
      const saved = store.upload(uid, {consent: true, mime: 'text/plain', text: `Degree: ${value}\n${LINE}`});
      docs.push({id: saved.id, value, pending: saved.pending}); log.push(`upload ${docs.length}`);
    } else if (doc && action < 8 && doc.pending) {
      log.push(`accept ${doc.value} from ${doc.id.slice(0, 4)}`);
      store.review(uid, doc.id, {[doc.pending[0].id]: {action: 'accept'}});
      writes.push({value: doc.value, id: doc.id}); doc.pending = null;
    } else if (doc && action < 10) {
      log.push(`map ${value} from ${doc.id.slice(0, 4)}`);
      store.map(uid, doc.id, {fields: [{field: 'degree', value, sourceLine: LINE}]});
      writes.push({value, id: doc.id});
    } else if (doc) {
      log.push(`delete ${doc.id.slice(0, 4)}`);
      store.delete(uid, doc.id);
      docs = docs.filter(entry => entry !== doc); writes = writes.filter(write => write.id !== doc.id);
    }
    const expected = writes.at(-1), actual = store.profile(uid).degree;
    assert.equal(actual?.value ?? null, expected?.value ?? null, log.join(' > '));
    assert.equal(actual?.sourceDocumentId, actual ? expected.id : undefined, log.join(' > '));
  }
}

test('M57 after any mix of edits and deletions, no deleted, cleared or erased value returns and none is lost', () => {
  mock.timers.enable({apis: ['Date'], now: Date.parse('2027-01-01T00:00:00Z')});
  const dir = mkdtempSync(join(tmpdir(), 'bursyar-m57-model-'));
  const store = new DocumentStore(join(dir, 'documents.db'));
  store.db.exec('PRAGMA synchronous=OFF');
  try { for (let seed = 1; seed <= 600; seed += 1) play(store, `owner-${seed}`, random(seed), 40, [`seed ${seed}`]); }
  finally { store.close(); rmSync(dir, {recursive: true, force: true}); mock.timers.reset(); }
});

test('M57 deleting one of two documents keeps the other one linked to the original declaration', () => {
  mock.timers.enable({apis: ['Date'], now: Date.parse('2027-01-01T00:00:00Z')});
  const dir = mkdtempSync(join(tmpdir(), 'bursyar-m57-two-'));
  const store = new DocumentStore(join(dir, 'documents.db')), uid = 'owner-two';
  const accept = value => {
    const doc = store.upload(uid, {consent: true, mime: 'text/plain', text: `Degree: ${value}\n${LINE}`});
    mock.timers.tick(5);
    store.review(uid, doc.id, {[doc.pending[0].id]: {action: 'accept'}});
    return doc.id;
  };
  try {
    store.updateProfile(uid, {consent: true, values: {degree: 'bachelor'}});
    const first = accept('master'), second = accept('doctorate');
    mock.timers.tick(5);
    store.map(uid, first, {fields: [{field: 'degree', value: 'master', sourceLine: LINE}]});
    store.delete(uid, first);
    assert.equal(store.profile(uid).degree.value, 'doctorate');
    store.delete(uid, second);
    assert.equal(store.profile(uid).degree?.value, 'bachelor');
  } finally { store.close(); rmSync(dir, {recursive: true, force: true}); mock.timers.reset(); }
});
