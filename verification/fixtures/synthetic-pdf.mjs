// Minimal synthetic PDF writer for browser and unit fixtures. Every caller uses
// SYNTHETIC content only. Produces real PDF structures: selectable text pages,
// image-only (scanned) pages, mixed text/scanned documents and a genuine
// Standard-security (RC4-128, V=2/R=3) password-protected PDF.
import {createHash} from 'node:crypto';

const latin1 = (value) => Buffer.from(value, 'latin1');
const escapeText = (value) => String(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

// Minimal synthetic PDF writer for browser fixtures. Produces a one-or-more-page
// document whose pages carry a real Helvetica text layer (no external assets,
// no dependency).
export function textPdf(linesPerPage) {
  const offsets = [];
  let body = '%PDF-1.4\n';
  const push = (s) => { offsets.push(body.length); body += s; };
  const n = linesPerPage.length;
  const fontId = 3 + n * 2;
  push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  push('2 0 obj\n<< /Type /Pages /Kids [' + linesPerPage.map((_, i) => `${3 + i * 2} 0 R`).join(' ') + `] /Count ${n} >>\nendobj\n`);
  for (let i = 0; i < n; i++) {
    const content = linesPerPage[i].map((t, j) => `BT /F1 14 Tf 72 ${720 - j * 24} Td (${escapeText(t)}) Tj ET`).join('\n');
    push(`${3 + i * 2} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${4 + i * 2} 0 R >>\nendobj\n`);
    push(`${4 + i * 2} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`);
  }
  push(`${fontId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);
  const xref = body.length;
  body += `xref\n0 ${fontId + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= fontId; i++) body += `${String(offsets[i - 1]).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${fontId + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(body, 'latin1');
}

// A structurally valid PDF whose single page has no text layer, like a scan.
export function blankPdf() {
  return textPdf([[]]);
}

// Standard PDF password padding string (PDF 32000-1, 7.6.3.3).
const PASSWORD_PADDING = Buffer.from([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80, 0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a
]);

const md5 = (...parts) => {
  const hash = createHash('md5');
  for (const part of parts) hash.update(part);
  return hash.digest();
};

function padPassword(value) {
  const raw = latin1(String(value ?? '')).subarray(0, 32);
  // The padding string is applied from its first byte, not continued at the
  // password length (PDF 32000-1, 7.6.3.3, Algorithm 2 step a).
  return Buffer.concat([raw, PASSWORD_PADDING.subarray(0, 32 - raw.length)]);
}

function rc4(key, input) {
  const state = new Uint8Array(256);
  for (let i = 0; i < 256; i += 1) state[i] = i;
  let j = 0;
  for (let i = 0; i < 256; i += 1) {
    j = (j + state[i] + key[i % key.length]) & 255;
    [state[i], state[j]] = [state[j], state[i]];
  }
  const output = Buffer.alloc(input.length);
  let i = 0;
  j = 0;
  for (let index = 0; index < input.length; index += 1) {
    i = (i + 1) & 255;
    j = (j + state[i]) & 255;
    [state[i], state[j]] = [state[j], state[i]];
    output[index] = input[index] ^ state[(state[i] + state[j]) & 255];
  }
  return output;
}

function xorKey(key, value) {
  const next = Buffer.from(key);
  for (let i = 0; i < next.length; i += 1) next[i] ^= value;
  return next;
}

// PDF Standard security handler, V=2 R=3, 128-bit RC4. This is a real encrypted
// PDF: a password is required to read the text layer.
function standardEncryption(userPassword, ownerPassword, permissions, fileId) {
  const keyLength = 16;
  const userPad = padPassword(userPassword);
  const ownerPad = padPassword(ownerPassword || userPassword);
  let ownerHash = md5(ownerPad);
  for (let i = 0; i < 50; i += 1) ownerHash = md5(ownerHash.subarray(0, keyLength));
  let O = rc4(ownerHash.subarray(0, keyLength), userPad);
  for (let i = 1; i <= 19; i += 1) O = rc4(xorKey(ownerHash.subarray(0, keyLength), i), O);
  const permissionBytes = Buffer.alloc(4);
  permissionBytes.writeInt32LE(permissions, 0);
  let fileKey = md5(userPad, O, permissionBytes, fileId);
  for (let i = 0; i < 50; i += 1) fileKey = md5(fileKey.subarray(0, keyLength));
  fileKey = fileKey.subarray(0, keyLength);
  let U = rc4(fileKey, md5(PASSWORD_PADDING, fileId));
  for (let i = 1; i <= 19; i += 1) U = rc4(xorKey(fileKey, i), U);
  return {key: fileKey, O, U: Buffer.concat([U, Buffer.alloc(16)])};
}

function objectKey(fileKey, objectNumber, generation = 0) {
  const extra = Buffer.alloc(5);
  extra.writeUIntLE(objectNumber, 0, 3);
  extra.writeUIntLE(generation, 3, 2);
  return md5(fileKey, extra).subarray(0, Math.min(fileKey.length + 5, 16));
}

function pdfStream(dict, data) {
  return Buffer.concat([
    latin1(`<<${dict ? ` ${dict}` : ''} /Length ${data.length} >>\nstream\n`),
    data,
    latin1('\nendstream')
  ]);
}

// Build a real PDF from ordered pages. A page is an array of text lines, or an
// object {image:{bytes,width,height}} whose bytes are a JPEG stream (scanned).
export function multiPagePdf(pages) {
  if (!Array.isArray(pages) || !pages.length) throw Error('At least one synthetic PDF page is required');
  const catalogId = 1, pagesId = 2, fontId = 3;
  let next = 4;
  const entries = pages.map((page) => {
    const lines = Array.isArray(page) ? page : Array.isArray(page?.lines) ? page.lines : null;
    const image = page?.image ?? null;
    if (!lines && (!image || !image.bytes || !Number.isFinite(image.width) || !Number.isFinite(image.height) || image.width <= 0 || image.height <= 0)) {
      throw Error('Invalid synthetic PDF page');
    }
    if (image && (!image.bytes || !Number.isFinite(image.width) || !Number.isFinite(image.height) || image.width <= 0 || image.height <= 0)) {
      throw Error('Invalid synthetic PDF page');
    }
    const entry = {lines, image, rect: page?.rect ?? null, mediaBox: page?.mediaBox, invisibleText: page?.invisibleText === true, pageId: next++, contentId: next++};
    if (image) entry.imageId = next++;
    return entry;
  });
  const total = next - 1;
  const objects = new Map();
  objects.set(catalogId, latin1(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`));
  objects.set(pagesId, latin1(`<< /Type /Pages /Kids [${entries.map((entry) => `${entry.pageId} 0 R`).join(' ')}] /Count ${entries.length} >>`));
  objects.set(fontId, latin1('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'));
  for (const entry of entries) {
    const parts = [];
    let resources = '<<';
    if (entry.lines) {
      const mode = entry.invisibleText ? '3 Tr ' : '';
      parts.push(entry.lines.map((line, index) => `BT /F1 14 Tf ${mode}72 ${720 - index * 24} Td (${escapeText(line)}) Tj ET`).join('\n'));
      resources += ` /Font << /F1 ${fontId} 0 R >>`;
    }
    if (entry.image) {
      const {bytes, width, height} = entry.image;
      const data = Buffer.from(bytes);
      objects.set(entry.imageId, pdfStream(`/Type /XObject /Subtype /Image /Width ${Math.round(width)} /Height ${Math.round(height)} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, data));
      let drawX = 36, drawY = 500, drawWidth = 540, drawHeight = Number(((drawWidth * height) / width).toFixed(2));
      if (entry.rect) {
        drawX = entry.rect.x ?? 0; drawY = entry.rect.y ?? 0;
        drawWidth = entry.rect.width ?? 612; drawHeight = entry.rect.height ?? 792;
      }
      parts.push(`q ${drawWidth} 0 0 ${drawHeight} ${drawX} ${drawY} cm /Im1 Do Q`);
      resources += ` /XObject << /Im1 ${entry.imageId} 0 R >>`;
    }
    resources += ' >>';
    objects.set(entry.contentId, pdfStream('', latin1(parts.join('\n'))));
    objects.set(entry.pageId, latin1(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [${(entry.mediaBox ?? [0, 0, 612, 792]).join(' ')}] /Resources ${resources} /Contents ${entry.contentId} 0 R >>`));
  }
  const chunks = [latin1('%PDF-1.4\n')];
  let offset = chunks[0].length;
  const offsets = new Array(total + 1);
  for (let id = 1; id <= total; id += 1) {
    const body = objects.get(id);
    if (!body) throw Error(`Missing synthetic PDF object ${id}`);
    offsets[id] = offset;
    const chunk = Buffer.concat([latin1(`${id} 0 obj\n`), body, latin1('\nendobj\n')]);
    chunks.push(chunk);
    offset += chunk.length;
  }
  const xrefOffset = offset;
  let xref = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= total; id += 1) xref += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  chunks.push(latin1(xref));
  chunks.push(latin1(`trailer\n<< /Size ${total + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`));
  return Buffer.concat(chunks);
}

// A genuine password-protected PDF built with the Standard security handler
// (V=2, R=3, 128-bit RC4). PDF.js raises PasswordException without the password
// and decrypts the text layer with it.
export function passwordProtectedPdf(linesPerPage, {userPassword = 'synthetic-user-password', ownerPassword = 'synthetic-owner-password', permissions = -4} = {}) {
  if (!Array.isArray(linesPerPage) || !linesPerPage.length) throw Error('At least one synthetic PDF page is required');
  const fileId = md5(latin1('bursyar-synthetic-encrypted-pdf-fixture'));
  const crypto = standardEncryption(userPassword, ownerPassword, permissions, fileId);
  const catalogId = 1, pagesId = 2, fontId = 3;
  let next = 4;
  const entries = linesPerPage.map((lines) => {
    const entry = {lines, pageId: next++, contentId: next++};
    return entry;
  });
  const encryptId = next++;
  const total = next - 1;
  const objects = new Map();
  objects.set(catalogId, latin1(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`));
  objects.set(pagesId, latin1(`<< /Type /Pages /Kids [${entries.map((entry) => `${entry.pageId} 0 R`).join(' ')}] /Count ${entries.length} >>`));
  objects.set(fontId, latin1('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'));
  for (const entry of entries) {
    const plain = latin1(entry.lines.map((line, index) => `BT /F1 14 Tf 72 ${720 - index * 24} Td (${escapeText(line)}) Tj ET`).join('\n'));
    const encrypted = rc4(objectKey(crypto.key, entry.contentId), plain);
    objects.set(entry.contentId, pdfStream('', encrypted));
    objects.set(entry.pageId, latin1(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${entry.contentId} 0 R >>`));
  }
  const idHex = fileId.toString('hex').toUpperCase();
  objects.set(encryptId, latin1(`<< /Filter /Standard /V 2 /R 3 /Length 128 /P ${permissions} /O <${crypto.O.toString('hex').toUpperCase()}> /U <${crypto.U.toString('hex').toUpperCase()}> >>`));
  const chunks = [latin1('%PDF-1.4\n')];
  let offset = chunks[0].length;
  const offsets = new Array(total + 1);
  for (let id = 1; id <= total; id += 1) {
    const body = objects.get(id);
    if (!body) throw Error(`Missing synthetic PDF object ${id}`);
    offsets[id] = offset;
    const chunk = Buffer.concat([latin1(`${id} 0 obj\n`), body, latin1('\nendobj\n')]);
    chunks.push(chunk);
    offset += chunk.length;
  }
  const xrefOffset = offset;
  let xref = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= total; id += 1) xref += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  chunks.push(latin1(xref));
  chunks.push(latin1(`trailer\n<< /Size ${total + 1} /Root ${catalogId} 0 R /Encrypt ${encryptId} 0 R /ID [<${idHex}> <${idHex}>] >>\nstartxref\n${xrefOffset}\n%%EOF`));
  return Buffer.concat(chunks);
}
