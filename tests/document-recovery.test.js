import test from 'node:test';
import assert from 'node:assert/strict';
import {clearUploadRequestId, fingerprintUpload, resolveUploadRequestId} from '../src/document-recovery.js';
import {documentRequest} from '../src/document-request.js';

function memoryStorage() {
 const map = new Map();
 return {
  getItem: k => (map.has(k) ? map.get(k) : null),
  setItem: (k, v) => map.set(k, String(v)),
  removeItem: k => map.delete(k),
  entries: () => [...map.entries()]
 };
}

test('resolveUploadRequestId reuses UUID across remount/reload without storing raw document text', async () => {
 const storage = memoryStorage();
 const text = 'CONFIDENTIAL STUDENT TRANSCRIPT\nDegree: bachelor\nGPA: 3.8/4';
 const first = await resolveUploadRequestId({storage, accountId: 'alice-uid', text, method: 'utf8_text'});
 const second = await resolveUploadRequestId({storage, accountId: 'alice-uid', text, method: 'utf8_text'});
 assert.equal(second, first, 'same account + text + method must reuse requestId for idempotent retry');

 // Verify zero raw text or PII leaked into sessionStorage
 const dumped = JSON.stringify(storage.entries());
 assert.ok(!dumped.includes('CONFIDENTIAL'), 'raw document text must never be stored');
 assert.ok(!dumped.includes('bachelor'), 'document content must never be stored');
 assert.ok(dumped.includes(await fingerprintUpload(text, 'utf8_text')));

 // Different account or different text gets a distinct requestId
 const bobId = await resolveUploadRequestId({storage, accountId: 'bob-uid', text, method: 'utf8_text'});
 assert.notEqual(bobId, first);
 const changedText = await resolveUploadRequestId({storage, accountId: 'alice-uid', text: text + '\n', method: 'utf8_text'});
 assert.notEqual(changedText, first);

 // Clearing removes the stored ledger entry
 clearUploadRequestId({storage, accountId: 'alice-uid'});
 const afterClear = await resolveUploadRequestId({storage, accountId: 'alice-uid', text, method: 'utf8_text'});
 assert.notEqual(afterClear, first);
});

test('documentRequest distinguishes email_not_verified, account_not_enrolled, and 404 notFoundError', async () => {
 const makeFetch = (status, body) => async () => ({
  ok: false,
  status,
  json: async () => body
 });

 await assert.rejects(
  documentRequest('/api/documents', {token: 'tok', fetchImpl: makeFetch(403, {code: 'email_not_verified'})}),
  err => err.code === 'accountNotEnrolled'
 );
 await assert.rejects(
  documentRequest('/api/documents', {token: 'tok', fetchImpl: makeFetch(403, {code: 'account_not_enrolled'})}),
  err => err.code === 'accountNotEnrolled'
 );
 await assert.rejects(
  documentRequest('/api/documents/11111111-1111-4111-8111-111111111111', {token: 'tok', fetchImpl: makeFetch(404, {error: 'Not found'})}),
  err => err.code === 'notFoundError'
 );
});
