const R=process.env.AUDIT_ROOT+'/';const {DocumentStore}=await import(R+'engine/documents.js');const {assessScholarship}=await import(R+'engine/eligibility.js');
const s=DocumentStore.memory(),d=s.upload('stu',{consent:true,mime:'text/plain',text:'Degree: bachelor\nGPA: 2.41/4.0\n',extractionMethod:'local_image_ocr'});
const p=s.review('stu',d.id,Object.fromEntries(d.pending.map(c=>[c.id,{action:'accept'}])));console.log('stored GPA uncertain:',p.gpa.uncertain);
const a=assessScholarship([{id:'gpa',type:'minimum_gpa',gpaMin:3,scale:4,sourceUrl:'https://example.edu',sourceExcerpt:'fixture',ambiguous:false}],p);
console.log('summary:',a.summary,'| response mentions uncertainty:',/uncertain/i.test(JSON.stringify(a)));
