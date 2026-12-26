import test from 'node:test';
import assert from 'node:assert/strict';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import {textPdf, blankPdf, multiPagePdf, passwordProtectedPdf} from '../verification/fixtures/synthetic-pdf.mjs';

const load = (bytes, options = {}) => pdfjs.getDocument({data: new Uint8Array(bytes), verbosity: 0, ...options});
const open = async (bytes, options = {}) => load(bytes, options).promise;
const pageText = async (document, pageNumber) => {
  const page = await document.getPage(pageNumber);
  const content = await page.getTextContent();
  return content.items.map(item => item.str ?? '').join(' ').trim();
};

test('synthetic text and blank PDFs stay valid single-page fixtures', async () => {
  const text = await open(textPdf([['SYNTHETIC FIXTURE ONLY', 'Degree: bachelor']]));
  try {
    assert.equal(text.numPages, 1);
    assert.match(await pageText(text, 1), /SYNTHETIC FIXTURE ONLY Degree: bachelor/);
  } finally {
    await text.destroy();
  }
  const blank = await open(blankPdf());
  try {
    assert.equal(blank.numPages, 1);
    assert.equal(await pageText(blank, 1), '', 'blank scan fixture has no text layer');
  } finally {
    await blank.destroy();
  }
});

test('mixed PDF fixture carries selectable text pages around an image-only scanned page', async () => {
  // A minimal JPEG marker stream is enough for the page tree; PDF.js does not
  // decode image bytes for getTextContent, and the browser suite supplies a
  // real rendered JPEG.
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  const mixed = multiPagePdf([
    ['SYNTHETIC TEXT PAGE ONE', 'Degree: bachelor'],
    {image: {bytes: jpeg, width: 900, height: 172}},
    ['SYNTHETIC TEXT PAGE THREE']
  ]);
  const document = await open(mixed);
  try {
    assert.equal(document.numPages, 3);
    assert.match(await pageText(document, 1), /SYNTHETIC TEXT PAGE ONE Degree: bachelor/);
    assert.equal(await pageText(document, 2), '', 'scanned page has no selectable text layer');
    assert.match(await pageText(document, 3), /SYNTHETIC TEXT PAGE THREE/);
  } finally {
    await document.destroy();
  }
  assert.throws(() => multiPagePdf([]), /At least one/);
  assert.throws(() => multiPagePdf([{image: {bytes: jpeg, width: 0, height: 10}}]), /Invalid synthetic PDF page/);
});

test('real password-protected PDF requires the password and decrypts with it', async () => {
  const secret = 'SYNTHETIC ENCRYPTED SECRET';
  const bytes = passwordProtectedPdf([[secret, 'Degree: master']], {
    userPassword: 'synthetic-user-pass',
    ownerPassword: 'synthetic-owner-pass'
  });
  assert.ok(bytes.length > 400);
  assert.ok(!bytes.includes(Buffer.from(secret)), 'text is encrypted, not stored in clear');

  await assert.rejects(load(bytes).promise, error => error?.name === 'PasswordException' && error.code === 1);
  await assert.rejects(load(bytes, {password: 'synthetic-wrong-pass'}).promise, error => error?.name === 'PasswordException' && error.code === 2);

  for (const password of ['synthetic-user-pass', 'synthetic-owner-pass']) {
    const document = await open(bytes, {password});
    try {
      assert.equal(document.numPages, 1);
      const text = await pageText(document, 1);
      assert.match(text, new RegExp(secret));
      assert.match(text, /Degree: master/);
    } finally {
      await document.destroy();
    }
  }
});

test('fifty-page PDF fixture stays within the supported page range and preserves page order', async () => {
  const pages = Array.from({length: 50}, (_, index) => {
    const page = index + 1;
    if (page === 1) return ['SYNTHETIC FIFTY PAGE RECORD - NOT A CERTIFICATE', 'Degree: bachelor'];
    if (page === 50) return ['GPA: 3.5/4', 'SYNTHETIC END OF RECORD'];
    return [`SYNTHETIC TRANSCRIPT PAGE ${page}`];
  });
  const document = await open(multiPagePdf(pages));
  try {
    assert.equal(document.numPages, 50);
    assert.match(await pageText(document, 1), /Degree: bachelor/);
    assert.match(await pageText(document, 25), /SYNTHETIC TRANSCRIPT PAGE 25/);
    assert.match(await pageText(document, 50), /GPA: 3\.5\/4 SYNTHETIC END OF RECORD/);
  } finally {
    await document.destroy();
  }
});
