import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {collectRows,buildFiles} from '../scripts/mission34-translation-registry.mjs';
import {legalCopy} from '../src/legal-copy.js';
import {legalRoutes,resolveLegalRoute,legalLinkCopy} from '../src/legal-routes.js';
import {legalStatus,isLegalTextApproved} from '../engine/legal-status.js';
import {betaText} from '../src/public-beta-copy.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const rows=collectRows();

test('every Mission 34 string is registered for human review and none is approved',()=>{
 for(const [name,text] of Object.entries(buildFiles(rows)))assert.equal(read('docs/mission34/'+name),text,`${name}: run node scripts/mission34-translation-registry.mjs`);
 const register=JSON.parse(read('docs/mission34/TRANSLATION-REVIEW-MISSION34.json'));
 assert.equal(register.reviewers,null);
 assert.equal(register.pendingStrings.length,rows.length);assert.ok(rows.length>=80);
 for(const row of register.pendingStrings)assert.equal(row.status,'PENDING',row.key);
 assert.equal(JSON.parse(read('docs/TRANSLATION-REVIEW.json')).pendingStrings.length,372);
});

test('new strings are translated and keep the agreed word for university',()=>{
 for(const row of rows){
  for(const language of ['fa','ps']){
   assert.ok(row[language].trim(),`${row.key} ${language}`);
   assert.notEqual(row[language],row.en,`${row.key} ${language}`);
   assert.match(row[language],/\p{Script=Arabic}/u,`${row.key} ${language}`);
   assert.doesNotMatch(row[language],/[0-9٠-٩]/,`${row.key} ${language} uses the wrong digits`);
  }
  assert.doesNotMatch(row.fa,/پوهنتون/,row.key);
  assert.doesNotMatch(row.ps,/دانشگاه/,row.key);
 }
});

test('the policy routes resolve exactly and nothing else does',()=>{
 assert.equal(resolveLegalRoute('#/privacy'),'privacy');
 assert.equal(resolveLegalRoute('#/terms/'),'terms');
 for(const hash of ['','#/','#/privacyx','#privacy','#/terms/x','/privacy',null,undefined])assert.equal(resolveLegalRoute(hash),null,String(hash));
});

test('the policy pages stay marked as unapproved drafts and make no legal commitment',()=>{
 assert.equal(isLegalTextApproved(),false);
 assert.equal(legalStatus.approvedBy,null);
 for(const language of ['en','fa','ps']){
  const t=legalCopy[language];
  assert.ok(t.draftTitle&&t.draftBody);
  for(const page of ['privacy','terms']){assert.ok(t[page].pending.length>=5,`${language} ${page}`);assert.ok(t[page].sections.length>=5);}
 }
 const english=JSON.stringify(legalCopy.en);
 assert.doesNotMatch(english,/GDPR|CCPA|compliant|certified|\b\d+ (days|months|years)\b|\bLtd\b|\bInc\b|LLC/i);
 const view=read('src/legal-view.js');
 assert.match(view,/if\(!isLegalTextApproved\(\)\)\{/);
});

test('the policy pages are linked from the footer, registration and account settings',()=>{
 assert.match(read('src/home-shell.js'),/legalRoutes\.privacy/);
 assert.match(read('src/home-shell.js'),/legalRoutes\.terms/);
 assert.match(read('src/account-panel.js'),/legalRoutes/);
 assert.match(read('src/student-dashboard.js'),/legalRoutes/);
 for(const language of ['en','fa','ps'])assert.deepEqual(Object.keys(legalLinkCopy[language]),Object.keys(legalLinkCopy.en));
 assert.equal(legalRoutes.privacy,'#/privacy');
});

test('beta wording is not shown unless the server reports public beta',()=>{
 for(const group of ['status','dashboard','signIn'])assert.equal(betaText('en',group),undefined,group);
});
