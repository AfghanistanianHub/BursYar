// Mission 39 parser probe. Usage: node parser-adversarial.mjs <repo root>   (uses the real DocumentStore)
import {pathToFileURL} from 'node:url';import {resolve,join} from 'node:path';import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';
const {DocumentStore}=await import(pathToFileURL(resolve(process.argv[2],'engine/documents.js')).href);
const s=new DocumentStore(join(mkdtempSync(join(tmpdir(),'m39-')),'d.db'));
const cases=[ // [class, text, expectation: 'none' = no awarded claim should be staged; 'flag' = may be staged but must be flagged; 'conflict'; 'ok']
['negated','Degree: Bachelor of Science (incomplete)','none'],['negated','Degree: Bachelor of Science - not awarded','none'],['negated','Degree: No bachelor degree','none'],['negated','Degree: Bachelor of Science expected 2027','none'],['negated','Degree: Bachelor (revoked)','none'],
['negated-next-line','Degree: Bachelor of Science\nStatus: NOT COMPLETED','none'],['negated-next-line','Degree: Bachelor of Science\n(incomplete)','none'],['negated-next-line','Degree: Master of Arts\nExpected completion: 2028','none'],['negated-next-line-exact','Degree: bachelor\nStatus: withdrawn','none'],
['gpa-qualifier','GPA: 3.80/4.0 (minimum required)','none'],['gpa-qualifier','GPA: 3.80/4.0 (projected)','none'],['gpa-qualifier','GPA: 3.80/4.0 (not final)','none'],['gpa-qualifier','Cumulative GPA: 3.90 / 4.0 (class average)','none'],['gpa-qualifier','GPA: 3.80/4.0 (out of 100: 62)','none'],['gpa-qualifier','GPA: 3.2/4.0 (WES)','flag'],
['misattributed','ADMISSION REQUIREMENTS\nGPA: 3.50 / 4.00\nIELTS Academic: overall 7.0, listening 7.0, reading 7.0, writing 7.0, speaking 7.0','none'],['misattributed',"Father's record\nDegree: Master of Science",'none'],['misattributed','Supervisor: Dr. Example\nDegree: PhD','none'],
['ambiguous-abbrev','Degree: MA','flag'],['ambiguous-abbrev','Degree: BA','flag'],['ambiguous-abbrev','Degree: med','flag'],['ambiguous-abbrev','Degree: Doctor of Medicine','flag'],
['ocr-garble','GPA: 3.80/4','ok'],['ocr-garble','GPA: 38/4.0','none'],['ocr-garble','GPA: 3 80/4.0','none'],['ocr-garble','GPA: 3,8/4,0','flag'],['ocr-garble','GPA: 4.0/5.0','ok'],['ocr-garble','Cumulative GPA: 05 / 5','none'],
['language','IELTS Academic: overall=7.0 listening=7.0 reading=7.0 writing=7.0','none'],['language','IELTS Academic: overall 7.0; listening 9.0; reading 9.0; writing 9.0; speaking 9.0','flag'],['language-inconsistent','IELTS Academic: overall=9.0; listening=4.0; reading=4.0; writing=4.0; speaking=4.0','flag'],['language-inconsistent','TOEFL iBT: overall=110; listening=10; reading=10; writing=10; speaking=10','flag'],['language-inconsistent','TOEFL iBT: overall 110, listening 10, reading 10, writing 10, speaking 10','flag'],['language','IELTS General Training: overall=7.0; listening=7.0; reading=7.0; writing=7.0; speaking=7.0','none'],['language','IELTS Academic: overall 7.0; listening 7.0; reading 7.0; writing 7.0; speaking 7.0 (practice test)','none'],
['localized','مدرک تحصیلی: لیسانس','ok'],['localized-normalized','مدرك تحصيلي؛ ليسانس','flag'],['localized-normalized','معدل: ۳٫۸/۴','flag'],['localized-negated','مدرک تحصیلی: لیسانس (ناتمام)','none'],['localized-negated','مدرک تحصیلی: لیسانس\nوضعیت: ناتمام','none'],
['conflict','Degree: bachelor\nDegree: Master of Science','conflict'],['conflict','GPA: 3.2/4.0\nCumulative GPA: 3.7 / 4.0','conflict'],['conflict-partial','Degree: Bachelor of Science\nDegree: Masters of Sciense','conflict'],['conflict-partial','GPA: 3.8/4.0\nCumulative GPA: 2.1O / 4.0','conflict'],['duplicate-same','Degree: bachelor\nDegree: bachelor','conflict'],
['lost-label','DEGREE: Bachelor of Science','flag'],['lost-label','Degree awarded: Bachelor of Science','flag'],['lost-label','CGPA 3.45 out of 4.00','flag'],['percent','GPA: 85/100','none'],
];
let bad=0;const rows=[];
for(const [c,text,e] of cases){let rec;try{rec=s.upload('u'+rows.length,{consent:true,mime:'text/plain',text});}catch(x){rec={pending:[],consistency:'ERR '+x.status};}
 const p=rec.pending.map(x=>`${x.field}=${JSON.stringify(x.value)}${x.uncertain?' [uncertain]':''}`);
 const conflict=rec.consistency==='discrepancy_requires_review';
 const ok=e==='none'?!p.length:e==='flag'?(!p.length||rec.pending.every(x=>x.uncertain)):e==='conflict'?conflict:p.length>0;
 if(!ok)bad++;rows.push(ok);console.log(`${ok?'PASS':'FAIL'} [${c}] ${JSON.stringify(text)} expect=${e} => ${conflict?'CONFLICT':p.join(' | ')||'nothing'}`);}
console.log(`total ${cases.length} fail ${bad}`);
