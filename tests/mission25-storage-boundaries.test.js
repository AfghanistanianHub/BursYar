import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {RemoteDocumentStore, MAX_STATE_BYTES, MAX_WRITE_STATE_BYTES, jsonbTextBytes} from '../engine/remote-documents.js';
import {MAX_PLANS_BYTES, planRecordBytes} from '../engine/plan-record.js';
import {buildAssessmentPlan} from '../src/assessment-plan.js';
import {createPlanRecord} from '../src/plan-record.js';
import {documentRequest} from '../src/document-request.js';

const url = 'https://abcdefghijklmnopqrst.supabase.co';
const key = 'sb_secret_SYNTHETIC_TEST_KEY_ONLY_123456';
const REVIEW_RPC = {read: 'bursyar_review_document_read', compare: 'bursyar_review_document_compare'};

function database(names) {
  const rows = new Map();
  let commits = 0;
  let calls = 0;
  return {
    rows,
    get commits() { return commits; },
    get calls() { return calls; },
    async fetch(endpoint, options) {
      calls++;
      const body = JSON.parse(options.body);
      assert.match(body.p_owner, /^[a-f0-9]{64}$/);
      const prefix = url + '/rest/v1/rpc/';
      assert.ok(endpoint.startsWith(prefix));
      const name = endpoint.slice(prefix.length);
      if (name !== names.read && name !== names.compare) throw Error(`unexpected RPC ${name}`);
      const current = rows.get(body.p_owner) ?? {revision: 0, state: null};
      if (name === names.read) return Response.json(structuredClone(current));
      if (current.revision !== body.p_revision) return Response.json(false);
      rows.set(body.p_owner, {revision: current.revision + 1, state: structuredClone(body.p_state)});
      commits++;
      return Response.json(true);
    }
  };
}

const storeFor = (db, scope) => new RemoteDocumentStore({url, key, fetchImpl: db.fetch.bind(db), ...(scope ? {scope} : {})});
const small = {consent: true, mime: 'text/plain', text: 'SYNTHETIC BOUNDARY TEST ONLY\nDegree: bachelor'};

function largePlan(id) {
  const now = '2026-12-01T10:00:00.000Z';
  const plan = buildAssessmentPlan({
    scholarshipId: id,
    sourceUrl: 'https://example.edu/award',
    sourceDigest: 'a'.repeat(64),
    evaluatedAt: now,
    summary: 'unknown',
    results: [{requirementId: 'degree', status: 'unknown', reason: 'missing_or_unsupported_degree', source: {url: 'https://example.edu/award', excerpt: 'Applicants must hold a bachelor degree.'}}]
  });
  const record = {
    ...createPlanRecord(plan, {now: new Date(now)}),
    notes: Array.from({length: 20}, (_, index) => ({id: 'note' + index, text: 'x'.repeat(1000), createdAt: now})),
    updatedAt: now
  };
  assert.ok(planRecordBytes(record) <= 32768, 'fixture plan record must fit the single-record cap');
  return record;
}

test('the write ceiling stays inside the 1 MiB SQL state limit', () => {
  assert.equal(MAX_STATE_BYTES, 1024 * 1024);
  assert.ok(MAX_WRITE_STATE_BYTES < MAX_STATE_BYTES);
  assert.ok(MAX_STATE_BYTES - MAX_WRITE_STATE_BYTES >= 16 * 1024, 'reserve covers jsonb text spacing');
});

test('the SQL size measurement matches jsonb text spacing outside strings only', () => {
  const value = {note: 'a:,b', list: [0, 0, 0], nested: {x: 'q', y: 'r'}};
  const compact = Buffer.byteLength(JSON.stringify(value));
  // Structural separators: "note": + , after note + "list": + 2 list commas +
  // , after list + "nested": + "x": + , + "y": = 10 spaces. The "a:,b" and
  // escapes stay untouched inside strings.
  assert.equal(jsonbTextBytes(value), compact + 10);
  const escaped = {escaped: String.raw`quote\" and \\ backslash, colon:`};
  assert.equal(jsonbTextBytes(escaped), Buffer.byteLength(JSON.stringify(escaped)) + 1);
  const metadataHeavy = {items: Array.from({length: 400000}, () => 0)};
  const compactBytes = Buffer.byteLength(JSON.stringify(metadataHeavy));
  assert.ok(compactBytes <= MAX_WRITE_STATE_BYTES);
  assert.ok(jsonbTextBytes(metadataHeavy) > MAX_STATE_BYTES, 'jsonb spacing can exceed a fixed margin; the exact check must catch it');
});

test('a snapshot over capacity fails with 413 without committing, losing data or bricking recovery', async () => {
  const db = database({read: 'bursyar_document_read', compare: 'bursyar_document_compare'});
  const docs = storeFor(db);
  const owner = 'capacity-alice';
  const text = 'a\n'.repeat(24000);
  assert.equal(Buffer.byteLength(text), 48000, 'fixture sits at the 48 KB per-document cap');
  const uploaded = [];
  for (let index = 0; index < 10; index++) uploaded.push(await docs.upload(owner, {consent: true, mime: 'text/plain', text, extractionMethod: 'local_pdf_text_or_ocr'}));
  const fullState = [...db.rows.values()][0];
  assert.ok(Buffer.byteLength(JSON.stringify(fullState.state)) < MAX_WRITE_STATE_BYTES);
  assert.ok(Buffer.byteLength(JSON.stringify(fullState.state)) > 900000, 'ten large documents approach the shared ceiling');
  const planBytes = planRecordBytes(largePlan('award-0'));
  assert.ok(10 * 48000 < 1024 * 1024 && planBytes > 0);

  let refused = null;
  let lastGood = structuredClone([...db.rows.values()][0]);
  const planIds = [];
  for (let index = 0; index < 8 && !refused; index++) {
    const id = 'award-' + index;
    try {
      const result = await docs.putPlan(owner, id, {version: 0, requestId: randomUUID(), record: largePlan(id)});
      assert.equal(result.ok, true);
      planIds.push(id);
      lastGood = structuredClone([...db.rows.values()][0]);
    } catch (error) {
      refused = error;
    }
  }
  assert.ok(refused, 'a valid plan within its own limits must eventually hit the shared 1 MiB capacity');
  assert.equal(refused.status, 413);
  assert.ok(planIds.length >= 1, 'smaller writes still worked before the ceiling');
  assert.ok(planIds.length <= 4, 'refusal happens after a few large plans, not unexpectedly early');
  const committedPlansBytes = planIds.reduce((total, id) => total + planRecordBytes(largePlan(id)), 0);
  assert.ok(committedPlansBytes <= MAX_PLANS_BYTES);

  // The refusal must not commit a revision or alter the previous snapshot.
  assert.deepEqual([...db.rows.values()][0], lastGood, 'a refused write leaves the committed snapshot byte-identical');
  const commitsAfterRefusal = db.commits;
  await assert.rejects(docs.putPlan(owner, 'award-retry', {version: 0, requestId: randomUUID(), record: largePlan('award-retry')}), error => error.status === 413);
  assert.deepEqual([...db.rows.values()][0], lastGood, 'repeated 413 leaves the committed snapshot byte-identical');
  assert.equal(db.commits, commitsAfterRefusal);
  const list = await docs.list(owner);
  assert.equal(list.length, 10);
  const first = await docs.get(owner, uploaded[0].id);
  assert.equal(first.text, text, 'existing documents remain readable after a refused write');
  assert.equal((await docs.listPlans(owner)).filter(plan => !plan.deleted).length, planIds.length);

  // Recovery is a normal delete, not a support action: freeing one document
  // restores writable capacity and the retried plan succeeds.
  await docs.delete(owner, uploaded[0].id);
  const recovered = await docs.putPlan(owner, 'award-recover', {version: 0, requestId: randomUUID(), record: largePlan('award-recover')});
  assert.equal(recovered.ok, true);
  assert.equal((await docs.list(owner)).length, 9);
  assert.equal((await docs.listPlans(owner)).some(plan => plan.id === 'award-recover' && !plan.deleted), true);
});

test('the ten-document limit is explicit and refuses no write silently', async () => {
  const db = database({read: 'bursyar_document_read', compare: 'bursyar_document_compare'});
  const docs = storeFor(db);
  const saved = [];
  for (let index = 0; index < 10; index++) saved.push(await docs.upload('limit-bob', small));
  const before = structuredClone([...db.rows.values()][0]);
  const commits = db.commits;
  await assert.rejects(docs.upload('limit-bob', small), error => error.status === 429);
  assert.deepEqual([...db.rows.values()][0], before, 'the over-limit upload is not committed');
  assert.equal(db.commits, commits);
  assert.equal((await docs.list('limit-bob')).length, 10);
  assert.equal((await docs.get('limit-bob', saved[0].id)).text, small.text);
});

test('review-scoped storage survives a restart, merges concurrent writes and isolates accounts', async () => {
  const db = database(REVIEW_RPC);
  const a = storeFor(db, 'review');
  const b = storeFor(db, 'review');
  const [first, second] = await Promise.all([
    a.upload('review-carol', {consent: true, mime: 'text/plain', text: 'SYNTHETIC CONCURRENT A\nDegree: bachelor'}),
    b.upload('review-carol', {consent: true, mime: 'text/plain', text: 'SYNTHETIC CONCURRENT B\nGPA: 3.1/4'})
  ]);
  const restarted = storeFor(db, 'review');
  const list = await restarted.list('review-carol');
  assert.deepEqual(new Set(list.map(item => item.id)), new Set([first.id, second.id]));
  await restarted.updateProfile('review-carol', {consent: true, values: {targetDegree: 'master'}});
  const other = storeFor(db, 'review');
  await assert.rejects(other.get('review-dave', first.id), error => error.status === 404);
  assert.deepEqual(await other.list('review-dave'), []);
  const exported = await restarted.export('review-carol');
  assert.equal(exported.documents.length, 2);
  assert.equal(exported.profile.targetDegree?.value ?? exported.profile.targetDegree, 'master');
  assert.equal(exported.issuerAuthenticated, false);
  await restarted.eraseOwner('review-carol');
  assert.deepEqual(await storeFor(db, 'review').export('review-carol'), {profile: {}, documents: [], plans: [], issuerAuthenticated: false});
});

test('the browser request maps HTTP 413 to a recoverable storage-limit error with pending translations', async () => {
  await assert.rejects(
    () => documentRequest('/api/documents', {token: 'synthetic', method: 'POST', fetchImpl: async () => ({ok: false, status: 413})}),
    error => error.code === 'storageLimitError' && !error.message.includes('synthetic')
  );
  const documentsSource = readFileSync(new URL('../src/documents.js', import.meta.url), 'utf8');
  for (const language of ['en', 'fa', 'ps']) {
    assert.match(documentsSource, new RegExp(`Object\\.assign\\(documentsCopy\\.${language},\\{storageLimitError:'[^']+'\\}\\)`), language);
  }
  const review = JSON.parse(readFileSync(new URL('../docs/TRANSLATION-REVIEW.json', import.meta.url), 'utf8'));
  const entry = review.pendingStrings.find(item => item.source === 'src/documents.js' && item.key === 'storageLimitError');
  assert.ok(entry, 'new copy is registered for human review');
  assert.equal(entry.status, 'PENDING');
  assert.equal(review.status, 'PENDING_HUMAN_REVIEW');
});
