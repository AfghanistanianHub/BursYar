import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {readHtmlSnapshot} from '../scripts/research-html-snapshot.mjs';

const url='https://example.edu/scholarship';
test('HTML snapshot requires the absolute Crawl4AI executable',()=>{
 assert.match(readHtmlSnapshot('unused',url,'python').error,/Configure/);
});

test('Crawl4AI reads saved HTML and cross-checks visible English, Dari and Pashto text',{
 skip:!process.env.BURSYAR_TEST_CRAWL4AI_PYTHON,
},()=>{
 const directory=mkdtempSync(join(tmpdir(),'bursyar-test-crawl4ai-'));
 const file=join(directory,'snapshot.html');
 const python=process.env.BURSYAR_TEST_CRAWL4AI_PYTHON;
 try{
  for(const text of [
   'The application deadline is December 8, 2026. Submit your transcript before the deadline.',
   'متقاضیان باید کارنامهٔ رسمی خود را پیش از مهلت تعیین‌شده ارسال کنند.',
   'غوښتونکي باید د غوښتنلیک له وروستۍ نېټې مخکې خپل رسمي اسناد وسپاري.',
  ]){
   const html=`<!doctype html><body><nav>Navigation</nav><main><p>${text}</p><script src="https://snapshot.invalid/"></script></main></body>`;
   writeFileSync(file,html);
   const snapshot=readHtmlSnapshot(file,url,python);
   assert.equal(snapshot.error,undefined);
   assert.equal(snapshot.text,text);
   assert.equal(snapshot.snapshotDigest,createHash('sha256').update(html).digest('hex'));
  }
  writeFileSync(file,'<title>Just a moment</title><script src="/cdn-cgi/challenge-platform/x.js"></script>');
  assert.match(readHtmlSnapshot(file,url,python).error,/no readable source/);
 }finally{rmSync(directory,{recursive:true,force:true});}
});
