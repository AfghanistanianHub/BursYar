// Accept a misread GPA from a scanned PDF, unedited vs edited elsewhere, then look at the stored fact.
const {DocumentStore}=await import(process.env.AUDIT_ROOT+'/engine/documents.js');
const text='ACADEMIC RECORD\nDegree: bachelor\nGPA: 3.6/4.0\n';
for(const [name,prov] of [['unedited',true],['edited elsewhere (page ranges dropped by the browser)',false]]){const s=DocumentStore.memory();
 const d=s.upload('stu',{consent:true,mime:'text/plain',text,extractionMethod:'local_pdf_text_or_ocr',...(prov?{pageProvenance:{pageCount:1,selectedPages:[1],partial:false,pages:[{page:1,method:'ocr',chars:text.length,start:0,end:text.length}]}}:{})});
 s.review('stu',d.id,Object.fromEntries(d.pending.map(c=>[c.id,{action:'accept'}])));const p=s.profile('stu');console.log(name,'-> stored gpa uncertain:',p.gpa?.uncertain??false,'origin',p.gpa?.origin);}
