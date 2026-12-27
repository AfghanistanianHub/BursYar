import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {deflateSync,crc32} from 'node:zlib';
import {DocumentStore} from '../engine/documents.js';
import {extractDocumentText} from '../src/document-extraction.js';
import {editedLineNumbers} from '../src/document-intelligence.js';

// Regression tests for the Mission 42 audit findings. All values are invented.
const withStore=run=>{
 const dir=mkdtempSync(join(tmpdir(),'m42-')),store=new DocumentStore(join(dir,'documents.db'));
 try{return run(store);}finally{store.db.close();rmSync(dir,{recursive:true,force:true});}
};
const TEXT='Degree: bachelor\nGPA: 3.41/4';
const save=(store,extra={},uid='student')=>store.upload(uid,{text:TEXT,mime:'text/plain',consent:true,extractionMethod:'local_pdf_text_or_ocr',...extra});
const acceptAll=(store,doc,uid='student')=>store.review(uid,doc.id,Object.fromEntries(doc.pending.map(claim=>[claim.id,{action:'accept'}])));

test('M42-01 values from an edited scanned PDF keep their check mark after acceptance',()=>withStore(store=>{
 const profile=acceptAll(store,save(store,{readFromImage:true}));
 assert.equal(profile.gpa.uncertain,true);
 assert.equal(profile.degree.uncertain,true);
}));
test('M42-01 a PDF without page data is treated as read from a picture unless the reader says otherwise',()=>withStore(store=>{
 assert.deepEqual(save(store).pending.map(claim=>claim.readFromImage),[true,true]);
 assert.deepEqual(save(store,{readFromImage:false}).pending.map(claim=>claim.readFromImage),[undefined,undefined]);
}));
test('M42-01 page data decides over the document-wide flag',()=>withStore(store=>{
 const pages=[{page:1,method:'text',chars:16,start:0,end:16},{page:2,method:'ocr',chars:11,start:17,end:28}];
 const doc=save(store,{readFromImage:false,pageProvenance:{pageCount:2,selectedPages:[1,2],partial:false,pages}});
 assert.deepEqual(doc.pending.map(claim=>claim.readFromImage),[undefined,true]);
}));
test('M42-01 a malformed picture flag is refused',()=>withStore(store=>{
 assert.throws(()=>save(store,{readFromImage:'no'}),{status:400});
}));

test('M42-04 a value on a line the student changed is stored as their own statement',()=>withStore(store=>{
 const doc=save(store,{readFromImage:true,editedLines:[1]});
 assert.deepEqual(doc.pending.map(claim=>claim.studentEdited),[undefined,true]);
 const profile=acceptAll(store,doc);
 assert.equal(profile.degree.origin,'document_extracted');
 assert.equal(profile.gpa.origin,'user_declared');
 assert.equal(profile.gpa.reviewStatus,'corrected_by_user');
 assert.deepEqual(profile.gpa.claimIds,[]);
 assert.equal(profile.gpa.verificationStatus,'not_verified');
 // Changing a line does not prove that every character on it was checked.
 assert.equal(profile.gpa.uncertain,true);
}));
test('M42-04 malformed edited line numbers are refused',()=>withStore(store=>{
 for(const editedLines of ['1',[2],[-1],[1.5],[1,1],[1,0]])assert.throws(()=>save(store,{editedLines}),{status:400},JSON.stringify(editedLines));
}));
test('M42-04 only lines the reader did not produce count as edited',()=>{
 assert.deepEqual(editedLineNumbers(TEXT,TEXT),[]);
 assert.deepEqual(editedLineNumbers(TEXT,'Degree: bachelor\nGPA: 3.98/4'),[1]);
 assert.deepEqual(editedLineNumbers(TEXT,'note\n\nDegree:  bachelor \nGPA: 3.41/4'),[0]);
});

test('M42-06 the download holds the earlier profile versions that are kept',()=>withStore(store=>{
 const set=gpa=>store.updateProfile('student',{consent:true,values:{gpa:{gpa,scale:4}}});
 set(2.11);
 assert.equal(store.export('student').profileHistory.length,1);
 set(3.5);
 const {profileHistory}=store.export('student');
 assert.equal(profileHistory.length,2);
 assert.equal(profileHistory[1].previous.gpa.value.gpa,2.11);
 // A family member sees the current profile, not values the student replaced.
 assert.equal(Object.hasOwn(store.export('student',{includePersonalDetails:false}),'profileHistory'),false);
 assert.equal(Object.hasOwn(store.export('someone-else'),'profileHistory'),false);
}));

const file=(name,bytes)=>({name,size:bytes.length,arrayBuffer:async()=>Uint8Array.from(bytes).buffer});
const withBitmap=async(decode,run)=>{
 const prior=globalThis.createImageBitmap;globalThis.createImageBitmap=decode;
 try{return await run();}finally{if(prior===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=prior;}
};
const bitmap=async()=>({width:100,height:100,close:()=>{}});
const ocrLoader=async()=>({createWorker:async()=>({recognize:async()=>({data:{text:'GPA: 3.41/4'}}),terminate:async()=>{}})});
// SOI, an EXIF segment holding a thumbnail with its own end marker, a scan with
// a stuffed byte and a restart marker, then the end marker.
const thumbnail=[0xff,0xd8,0xff,0xd9];
const jpegHead=[0xff,0xd8,0xff,0xe1,0,2+thumbnail.length,...thumbnail,0xff,0xda,0,3,1,17,0xff,0,34,0xff,0xd0,51];
const jpeg=[...jpegHead,0xff,0xd9];
test('M42-02 a photo with extra bytes after its end marker is read',()=>withBitmap(bitmap,async()=>{
 for(const tail of [[],[0,0,0,0],[0x53,0x45,0x46,0x54]]){
  assert.equal((await extractDocumentText(file('photo.jpg',[...jpeg,...tail]),{ocrLoader})).text,'GPA: 3.41/4');
 }
}));
test('M42-02 a photo that was cut off is still refused',()=>withBitmap(bitmap,async()=>{
 for(const bytes of [jpegHead,jpegHead.slice(0,-3),jpegHead.slice(0,12),[0xff,0xd8,0xff]])
  await assert.rejects(()=>extractDocumentText(file('photo.jpg',bytes),{ocrLoader}),{code:'invalidImage'});
}));

const chunk=(type,data)=>{
 const body=Buffer.concat([Buffer.from(type),data]),length=Buffer.alloc(4),sum=Buffer.alloc(4);
 length.writeUInt32BE(data.length);sum.writeUInt32BE(crc32(body));return Buffer.concat([length,body,sum]);
};
const pngFile=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',Buffer.from([0,0,0,1,0,0,0,1,8,0,0,0,0])),chunk('IDAT',deflateSync(Buffer.from([0,9]))),chunk('IEND',Buffer.alloc(0))]);
const undecodable=async()=>{throw new DOMException('The source image could not be decoded.','InvalidStateError');};
test('M42-05 a damaged PNG is called invalid, not a connection problem',()=>withBitmap(undecodable,async()=>{
 const damaged=Buffer.from(pngFile);damaged[45]^=255;
 await assert.rejects(()=>extractDocumentText(file('scan.png',damaged),{ocrLoader}),{code:'invalidImage'});
 await assert.rejects(()=>extractDocumentText(file('scan.png',pngFile.subarray(0,50)),{ocrLoader}),{code:'invalidImage'});
}));
test('M42-05 a sound PNG that the device cannot open still offers the low-memory path',()=>withBitmap(undecodable,async()=>{
 await assert.rejects(()=>extractDocumentText(file('scan.png',pngFile),{ocrLoader}),{code:'extractionUnavailable'});
}));

// Each page is its text, or null for a page picture too large to draw.
const pdfOf=pages=>[file('transcript.pdf',new TextEncoder().encode('%PDF-m42')),{pdfLoader:async()=>({GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve({
 numPages:pages.length,destroy:async()=>{},
 getPage:async number=>({getTextContent:async()=>({items:pages[number-1]===null?[]:[{str:pages[number-1],hasEOL:false}]}),getViewport:()=>({width:900,height:99999}),cleanup:()=>{}})
})})}),ocrLoader}];
const withDocument=async run=>{
 const prior=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>null})};
 try{return await run();}finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
};
test('M42-03 a page that is too large does not throw away the other pages',()=>withDocument(async()=>{
 const result=await extractDocumentText(...pdfOf(['Degree: bachelor',null,'GPA: 3.41/4']));
 assert.equal(result.text,TEXT);
 assert.deepEqual(result.unfinishedPages,[2]);
 assert.equal(result.unfinishedReason,'imageDimensions');
 assert.deepEqual(result.pageProvenance.selectedPages,[1,3]);
 assert.equal(result.pageProvenance.partial,true);
}));
test('M42-03 passing the text limit keeps the pages that fit',async()=>{
 const long='x'.repeat(30000);
 const result=await extractDocumentText(...pdfOf([long,long,'GPA: 3.41/4']));
 assert.equal(result.text,long);
 assert.deepEqual(result.unfinishedPages,[2,3]);
 assert.equal(result.unfinishedReason,'extractedTextTooLarge');
});
test('M42-03 the cause is still reported when no page could be read',()=>withDocument(async()=>{
 await assert.rejects(()=>extractDocumentText(...pdfOf([null,null])),{code:'imageDimensions'});
 await assert.rejects(()=>extractDocumentText(...pdfOf(['x'.repeat(49000)])),{code:'extractedTextTooLarge'});
}));
