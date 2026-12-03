import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {readPdfSnapshot} from '../scripts/research-pdf-snapshot.mjs';
import {blankPdf,textPdf} from '../verification/fixtures/synthetic-pdf.mjs';
import {researchScholarships,researchDeadlineOn} from '../src/research-catalog.js';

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


test('research recheck uses real PDF text without updating source evidence',{
 skip:!process.env.BURSYAR_TEST_DOCLING_PYTHON,
},()=>{
 const directory=mkdtempSync(join(tmpdir(),'bursyar-cli-docling-'));
 const file=join(directory,'snapshot.pdf');
 const cli=fileURLToPath(new URL('../scripts/research-recheck.mjs',import.meta.url));
 const row=researchScholarships.find(item=>researchDeadlineOn(item));
 const deadline=researchDeadlineOn(row);
 const condition='Students do not have to pay an application fee.';
 const run=(flags=['--dry-run','--only='+row.id])=>spawnSync(
  process.execPath,[cli,'--pdf='+file,...flags],{
   cwd:directory,encoding:'utf8',timeout:15_000,
   env:{...process.env,BURSYAR_DOCLING_PYTHON:process.env.BURSYAR_TEST_DOCLING_PYTHON},
  },
 );
 try{
  const pdf=textPdf([['Synthetic notice.',condition,'Application deadline: '+deadline+'.']]);
  writeFileSync(file,pdf);
  let result=run();
  assert.equal(result.status,0,result.stderr);
  const match=JSON.parse(result.stdout);
  assert.equal(match.source,'operator_supplied_pdf_snapshot');
  assert.equal(match.status,'deadline_found');
  assert.equal(match.recordedDeadline,deadline);
  assert.equal(match.snapshotDigest,createHash('sha256').update(pdf).digest('hex'));
  assert.ok(match.evidence.includes(condition),'negative condition remains verbatim in the excerpt');
  assert.equal(run(['--only='+row.id]).status,2);
  assert.equal(run(['--dry-run']).status,2);
  writeFileSync(file,textPdf([[condition,'The revised deadline has not been announced.']]));
  result=run();
  assert.equal(result.status,1,result.stderr);
  assert.equal(JSON.parse(result.stdout).status,'deadline_not_found');
  writeFileSync(file,blankPdf());
  result=run();
  assert.equal(result.status,1,result.stderr);
  const empty=JSON.parse(result.stdout);
  assert.equal(empty.status,'unreachable');
  assert.match(empty.detail,/human review/);
  assert.deepEqual(readdirSync(directory),['snapshot.pdf']);
 }finally{rmSync(directory,{recursive:true,force:true});}
});
