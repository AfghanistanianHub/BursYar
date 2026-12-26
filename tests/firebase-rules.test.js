import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const rules=readFileSync(new URL('../firestore.rules',import.meta.url),'utf8');
const storage=readFileSync(new URL('../storage.rules',import.meta.url),'utf8');
test('public scholarship reads require published status',()=>assert.match(rules,/allow get, list: if resource\.data\.status == 'published'/));
test('client scholarship writes are forbidden',()=>assert.match(rules,/allow create, update, delete: if false/));
test('other documents remain closed by default',()=>assert.match(rules,/match \/\{document=\*\*\}[\s\S]*allow read, write: if false/));
test('no client allow rule exists beyond published scholarship reads',()=>{
  const allows=(rules.match(/allow[^;]+;/g)||[]).map((line)=>line.replace(/\s+/g,' ').trim());
  assert.ok(allows.length>=3);
  assert.equal(allows.filter((line)=>!line.endsWith('if false;')).length,1);
  for(const line of allows)
    assert.ok(["allow get, list: if resource.data.status == 'published';",'allow create, update, delete: if false;','allow read, write: if false;'].includes(line),line);
});
test('firebase storage denies all client reads and writes',()=>{
  assert.match(storage,/service firebase\.storage/);
  const allows=(storage.match(/allow[^;]+;/g)||[]).map((line)=>line.replace(/\s+/g,' ').trim());
  assert.deepEqual(allows,['allow read, write: if false;']);
});
