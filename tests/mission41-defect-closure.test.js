// Mission 41 defect-closure regressions for D-13 to D-21.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {
  createRequestLimits, clientAddress, clientBucketKey, normalizeClientAddress,
  ingressAuthorized, INGRESS_CLIENT_HEADER, INGRESS_SECRET_HEADER
} from '../engine/request-limits.js';
import {parseAcademicLine, extractAcademicClaims} from '../engine/academic-parser.js';
import {DocumentStore} from '../engine/documents.js';
import {extractDocumentText} from '../src/document-extraction.js';
import {imageDimensionsFromHeader} from '../src/image-preprocess.js';
import {
  faCertificateLines, psCertificateLines, normalizeText, mergeBenchmarkMeta, rightToLeftIdentifier
} from '../verification/mission38-benchmark-lib.mjs';

const SECRET = 'synthetic-ingress-secret-0123456789abcdef';
const req = (headers = {}, peer = '127.0.0.1') => ({socket: {remoteAddress: peer}, headers});

function pngHeader(width, height) {
  const bytes = new Uint8Array(26);
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82], 0);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}
function jpegHeader(width, height) {
  const bytes = new Uint8Array(17);
  bytes.set([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08], 0);
  bytes.set([(height >> 8) & 255, height & 255, (width >> 8) & 255, width & 255], 7);
  bytes.set([0x01, 0x01, 0x11, 0x00, 0xff, 0xd9], 11);
  return bytes;
}
const fakeFile = (name, bytes) => ({name, size: bytes.length, arrayBuffer: async () => bytes.buffer});

test('M41 D-13 per-address limits stay off by default until hosted topology is measured', () => {
  const limits = createRequestLimits({});
  assert.equal(limits.clientAddress.mode, 'off');
  assert.deepEqual(limits.invalid, []);
  assert.equal(limits.addressFailuresPerMinute, 60, 'address failure limit default is still bounded');
});

test('M41 D-14 D-17 ingress mode requires the secret and an explicit client header, never XFF fallback', () => {
  const policy = createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE: 'ingress', BURSYAR_INGRESS_SECRET: SECRET}).clientAddress;
  assert.equal(ingressAuthorized(req({[INGRESS_SECRET_HEADER]: SECRET}), policy), true);
  assert.equal(ingressAuthorized(req({}), policy), false);
  assert.equal(ingressAuthorized(req({[INGRESS_SECRET_HEADER]: `${SECRET}x`}), policy), false);
  assert.equal(clientAddress(req({[INGRESS_SECRET_HEADER]: SECRET, 'x-forwarded-for': '203.0.113.7, 198.51.100.10'}), policy), null);
  assert.equal(clientAddress(req({[INGRESS_SECRET_HEADER]: SECRET, [INGRESS_CLIENT_HEADER]: '198.51.100.10', 'x-forwarded-for': '203.0.113.7'}), policy), '198.51.100.10');
  assert.equal(clientAddress(req({[INGRESS_CLIENT_HEADER]: '198.51.100.10'}), policy), null);
});

test('M41 D-18 IPv6 failure buckets use the /64 network while IPv4 stays exact', () => {
  assert.equal(clientBucketKey('198.51.100.7'), '198.51.100.7');
  assert.equal(clientBucketKey('2001:db8:1:2::1'), '2001:0db8:0001:0002::/64');
  assert.equal(clientBucketKey('2001:db8:1:2:aaaa:bbbb:cccc:dddd'), '2001:0db8:0001:0002::/64');
  assert.notEqual(clientBucketKey('2001:db8:1:2::1'), clientBucketKey('2001:db8:1:3::1'));
  assert.equal(clientBucketKey('::ffff:198.51.100.7'), '198.51.100.7');
  assert.equal(normalizeClientAddress('2001:db8:1:2::1'), '2001:db8:1:2::1', 'diagnostics keep the exact canonical address');
});

test('M41 D-16 over-limit PNG and JPEG headers are refused before createImageBitmap', async () => {
  assert.deepEqual(imageDimensionsFromHeader(pngHeader(12000, 12000), 'image/png'), {width: 12000, height: 12000});
  assert.deepEqual(imageDimensionsFromHeader(jpegHeader(12000, 12000), 'image/jpeg'), {width: 12000, height: 12000});
  assert.deepEqual(imageDimensionsFromHeader(pngHeader(600, 800), 'image/png'), {width: 600, height: 800});
  assert.deepEqual(imageDimensionsFromHeader(jpegHeader(600, 800), 'image/jpeg'), {width: 600, height: 800});
  assert.equal(imageDimensionsFromHeader(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), 'image/png'), null);
  assert.equal(imageDimensionsFromHeader(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), 'image/jpeg'), null);

  const priorBitmap = globalThis.createImageBitmap;
  let decodes = 0;
  globalThis.createImageBitmap = async () => { decodes += 1; return {width: 12000, height: 12000, close() {}}; };
  try {
    for (const [name, mime, bytes] of [
      ['huge.png', 'image/png', pngHeader(12000, 12000)],
      ['huge.jpg', 'image/jpeg', jpegHeader(12000, 12000)]
    ]) {
      await assert.rejects(
        extractDocumentText(fakeFile(name, bytes), {ocrLoader: async () => ({createWorker: async () => { throw Error('must not load OCR'); }})}),
        error => error.code === 'imageDimensions', name
      );
    }
    assert.equal(decodes, 0, 'the browser decoder must not allocate an over-limit image');
  } finally {
    if (priorBitmap === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = priorBitmap;
  }
});

test('M41 D-21 normalized Dari GPA and inconsistent language totals stay uncertain', () => {
  const localGpa = parseAcademicLine('معدل: ۳٫۸/۴').find(claim => claim.field === 'gpa');
  assert.deepEqual(localGpa.value, {gpa: 3.8, scale: 4});
  assert.equal(localGpa.uncertain, true, 'digit and decimal normalization must be flagged');
  const exactLocalGpa = parseAcademicLine('معدل: 3.60/4.0').find(claim => claim.field === 'gpa');
  assert.deepEqual(exactLocalGpa.value, {gpa: 3.6, scale: 4});
  assert.equal(exactLocalGpa.uncertain, undefined, 'the exact localized form is not flagged');
  const exactDegree = parseAcademicLine('مدرک تحصیلی: لیسانس').find(claim => claim.field === 'degree');
  assert.equal(exactDegree.value, 'bachelor');
  assert.equal(exactDegree.uncertain, undefined);
  const respelledDegree = parseAcademicLine('مدرك تحصيلي؛ ليسانس').find(claim => claim.field === 'degree');
  assert.equal(respelledDegree.uncertain, true);

  for (const line of [
    'IELTS Academic: overall=9.0; listening=4.0; reading=4.0; writing=4.0; speaking=4.0',
    'TOEFL iBT: overall=110; listening=10; reading=10; writing=10; speaking=10'
  ]) {
    const claims = extractAcademicClaims(line);
    assert.equal(claims.length, 1, line);
    assert.equal(claims[0].field, 'languageTest', line);
    assert.equal(claims[0].uncertain, true, line);
  }
});

test('M41 D-21 inconsistent language claims stay flagged in the document store', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bursyar-m41-'));
  let store;
  try {
    store = new DocumentStore(join(dir, 'documents.db'));
    for (const [index, line] of [
      'IELTS Academic: overall=9.0; listening=4.0; reading=4.0; writing=4.0; speaking=4.0',
      'TOEFL iBT: overall=110; listening=10; reading=10; writing=10; speaking=10'
    ].entries()) {
      const doc = store.upload(`u${index}`, {text: line, mime: 'text/plain', consent: true});
      assert.equal(doc.authenticity, 'not_verified');
      assert.equal(doc.consistency, 'not_assessed');
      assert.equal(doc.pending.length, 1);
      assert.equal(doc.pending[0].uncertain, true, line);
      assert.deepEqual(store.profile(`u${index}`), {}, 'pending uncertain claims never become verified facts');
    }
  } finally {
    store?.close();
    rmSync(dir, {recursive: true, force: true});
  }
});

test('M41 D-21 benchmark fixture identifiers are bidi-safe and metadata keeps the new timestamp', () => {
  const fa = faCertificateLines();
  const ps = psCertificateLines();
  assert.equal(fa[4], `شماره دانشجویی: ${rightToLeftIdentifier('1405-0042')}`);
  assert.equal(ps[4], `د زده کوونکي شپږنه: ${rightToLeftIdentifier('1405-0077')}`);
  assert.ok(fa[4].includes('\u200f1405-0042\u200f'));
  assert.ok(ps[4].includes('\u200f1405-0077\u200f'));
  assert.ok(normalizeText(fa.join('\n')).includes('1405-0042'));
  assert.ok(normalizeText(ps.join('\n')).includes('1405-0077'));
  assert.equal(normalizeText('\u20661405-0042\u2069'), '1405-0042');

  const merged = mergeBenchmarkMeta(
    {phases: ['accuracy'], generatedAt: '2026-01-01T00:00:00.000Z', custom: 'kept'},
    {generatedAt: '2026-12-25T12:00:00.000Z', labels: {standard: 'new'}, environment: {node: 'v24'}}
  );
  assert.equal(merged.generatedAt, '2026-12-25T12:00:00.000Z', 'old metadata must not overwrite the new timestamp');
  assert.deepEqual(merged.phases, ['accuracy']);
  assert.equal(merged.custom, 'kept');
  assert.deepEqual(merged.labels, {standard: 'new'});
  assert.equal(merged.mission, 'Mission 38');
});
