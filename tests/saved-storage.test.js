import test from 'node:test';
import assert from 'node:assert/strict';
import {DocumentStore} from '../engine/documents.js';
import {randomUUID} from 'node:crypto';
test('saved references survive restore; erase generation prevents stale replay',()=>{
 const db=DocumentStore.memory(),restored=DocumentStore.memory();
 try{
  const requestId=randomUUID();
  const first=db.updateSavedScholarships('alice',{version:0,requestId,ids:['alpha']});
  assert.equal(first.ok,true);
  assert.equal(db.updateSavedScholarships('alice',{version:0,requestId,ids:['beta']}).ok,false);
  assert.equal(db.updateSavedScholarships('alice',{version:0,requestId,ids:['alpha']}).replayed,true);
  assert.deepEqual(db.savedScholarships('bob').ids,[]);
  restored.restore('alice',db.snapshot('alice'));
  assert.deepEqual(restored.savedScholarships('alice').ids,['alpha']);
  assert.deepEqual(restored.export('alice').savedScholarships,['alpha']);
  restored.eraseOwner('alice');
  const deleted=restored.savedScholarships('alice');
  assert.ok(deleted.erasedAt);assert.deepEqual(deleted.ids,[]);
  assert.equal(restored.updateSavedScholarships('alice',{version:0,requestId:randomUUID(),ids:['alpha']}).ok,false);
  assert.equal(restored.updateSavedScholarships('alice',{version:0,requestId:randomUUID(),ids:['beta'],erasedAt:deleted.erasedAt}).ok,true);
 }finally{db.close();restored.close();}
});
