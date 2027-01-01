import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ukStudyVisaNotice,appendUkStudyVisaNotice,UK_VISA_GUIDANCE_URL} from '../src/visa-guidance.js';
const ids=['oxford-clarendon-exclusions','cambridge-jameel-phd','oxford-basij-rasikh-masters','chevening-2027','gates-cambridge-2027','mespom-2027'];
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('UK Study visa guidance is informational, scoped and localized',()=>{
 for(const lang of ['en','fa','ps'])for(const id of ids){const n=ukStudyVisaNotice(id,lang);assert.ok(n.text.length>100);assert.ok(n.label);assert.equal(n.url,UK_VISA_GUIDANCE_URL);}
 for(const id of ['sfu-communication-phd-2027','eth-zurich-esop-2027','nyuad-2027','auaf-online','constructor',null])assert.equal(ukStudyVisaNotice(id),null);
 assert.match(ukStudyVisaNotice(ids[0]).text,/separate from scholarship eligibility/);
 assert.match(ukStudyVisaNotice(ids[0]).text,/outside the UK/);
 assert.match(ukStudyVisaNotice(ids[0]).text,/eligible in-country/);
 assert.deepEqual(ukStudyVisaNotice(ids[0],'unknown'),ukStudyVisaNotice(ids[0],'en'));
});
test('DOM warning uses text and a fixed official HTTPS link; unrelated rows are untouched',()=>{
 const ownerDocument={createElement(tag){return {tag,children:[],append(...nodes){this.children.push(...nodes);}}}};
 const parent={ownerDocument,children:[],append(...nodes){this.children.push(...nodes);}};
 assert.equal(appendUkStudyVisaNotice(parent,'sfu-communication-phd-2027'),null);assert.equal(parent.children.length,0);
 const element=appendUkStudyVisaNotice(parent,ids[1],'fa');assert.equal(parent.children.length,1);assert.equal(element.children[0],ukStudyVisaNotice(ids[1],'fa').text);assert.equal(element.children[2].href,UK_VISA_GUIDANCE_URL);assert.equal(element.children[2].rel,'noopener noreferrer');
});
test('reviewed selection, history, assessment result, research and saved plans all use the notice; new copy is pending',()=>{
 const local=read('src/local-workflow.js');for(const snippet of ['appendUkStudyVisaNotice(sourceInfo,select.value,language)','appendUkStudyVisaNotice(item,p.id,language)','appendUkStudyVisaNotice(output,scholarshipId,language)'])assert.ok(local.includes(snippet),snippet);
 assert.match(read('src/research-explorer.js'),/ukStudyVisaNotice\(row.id,lang\)/);assert.match(read('src/plan-details.js'),/appendUkStudyVisaNotice\(wrapper,record.scholarshipId,options.language\)/);
 const registry=JSON.parse(read('docs/TRANSLATION-REVIEW.json'));for(const key of ['ukStudentVisaWarning','ukStudentVisaSource']){const row=registry.pendingStrings.find(r=>r.source==='src/research-copy.js'&&r.key===key);assert.equal(row.status,'PENDING');for(const lang of ['en','fa','ps'])assert.ok(read('src/research-copy.js').includes(row[lang]));}
});
