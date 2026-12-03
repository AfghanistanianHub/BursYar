import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {readPdfSnapshot} from '../scripts/research-pdf-snapshot.mjs';
import {blankPdf,textPdf} from '../verification/fixtures/synthetic-pdf.mjs';

test('PDF snapshot requires an explicitly configured Python executable',()=>{
 assert.match(readPdfSnapshot('unused','').error,/Configure/);
 assert.match(readPdfSnapshot('unused','python').error,/Configure/);
});

test('Docling reads real synthetic PDF text and rejects unsupported snapshots',{
 skip:!process.env.BURSYAR_TEST_DOCLING_PYTHON,
},()=>{
 const directory=mkdtempSync(join(tmpdir(),'bursyar-test-docling-'));
 const file=join(directory,'snapshot.pdf');
 const python=process.env.BURSYAR_TEST_DOCLING_PYTHON;
 try {
  const pdf=textPdf([['Synthetic funding notice.'],['Deadline: December 8, 2026.']]);
  writeFileSync(file,pdf);
  const snapshot=readPdfSnapshot(file,python);
  assert.equal(snapshot.text,'Synthetic funding notice.\nDeadline: December 8, 2026.');
  assert.equal(snapshot.snapshotDigest,createHash('sha256').update(pdf).digest('hex'));
  writeFileSync(file,blankPdf());
  assert.match(readPdfSnapshot(file,python).error,/no embedded text/);
  writeFileSync(file,textPdf(Array.from({length:6},()=>['Synthetic page'])));
  assert.match(readPdfSnapshot(file,python).error,/could not extract/);
  writeFileSync(file,'not a PDF');
  assert.match(readPdfSnapshot(file,python).error,/signature missing/);
 }finally{
  rmSync(directory,{recursive:true,force:true});
 }
});
