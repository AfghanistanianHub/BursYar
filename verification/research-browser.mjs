// Offline UI fixtures: no identity, personal data, source retrieval or inference.
import {researchNotes} from '../src/research-notes.js';
import {researchScholarships,researchFreshness} from '../src/research-catalog.js';
import {currentCheckedPrograms} from '../src/verified-programs.js';
import {chromium,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {analyzeFromTop} from './axe-from-top.mjs';
import {createServer} from 'vite';
const server=await createServer({server:{host:'127.0.0.1',port:0}});
await server.listen();
const url=`http://127.0.0.1:${server.httpServer.address().port}`;
let browser;
try {
 browser=await chromium.launch({headless:true});
 for(const language of ['en','fa','ps']) {
  const context=await browser.newContext({viewport:{width:390,height:844}});
  const page=await context.newPage();
  await page.addInitScript(lang=>localStorage.setItem('bursyar-language',lang),language);
  let paidRequests=0;
  await page.route('**/api/**',route=>{if(route.request().method()==='POST')paidRequests++;return route.fulfill({status:503,contentType:'application/json',body:'{}'});});
  await page.goto(url);
  await page.locator('.bx-hero a[href="#documents-mount"]').click();
  await expect(page.locator('.workspace')).toHaveAttribute('open','');
  await page.goto(url+'/#top');
  await page.locator('.bx-hero a[href="#research-explorer-mount"]').click();
  await expect(page.locator('.resources')).toHaveAttribute('open','');
  // The "recently checked" block lists a program only while its check is recent
  // and its published window can still be acted on; otherwise it is absent.
  if(currentCheckedPrograms().length){
   await expect(page.locator('.verified-programs article')).toHaveCount(1);
   await expect(page.locator('.verified-programs')).toContainText('ETH Zurich');
   await page.locator('[data-verified-prepare]').click();
   await expect(page.locator('#source-url')).toHaveValue('https://ethz.ch/students/en/studies/financial/scholarships/excellencescholarship.html');
   await expect(page.locator('#source-approved')).not.toBeChecked();
   await page.goBack();
   await expect(page.locator('html')).toHaveAttribute('data-view', /^(home|tools)$/);
  } else await expect(page.locator('.verified-programs')).toHaveCount(0);
  await page.goto(url+'/#/find');
  await expect(page.locator('#research-search')).toBeVisible();
  expect(paidRequests).toBe(0);
  await expect(page.locator('#research-explorer > .listing article')).toHaveCount(13);
  await expect(page.locator('#research-filter-drawer')).not.toHaveAttribute('open','');
  const firstCardY=await page.locator('#research-explorer > .listing article').first().evaluate(el=>Math.round(el.getBoundingClientRect().top+window.scrollY));
  expect(firstCardY,`${language} mobile first scholarship card offset`).toBeLessThan(650);
  await page.locator('#research-filter-drawer > summary').click();
  await expect(page.locator('#research-filter-drawer')).toHaveAttribute('open','');
  await page.locator('#research-country').selectOption('Canada');
  await expect(page.locator('#research-filter-drawer > summary')).toHaveAttribute('data-active-count','1');
  await expect(page.locator('#research-explorer > .listing article')).toHaveCount(2);
  await expect(page.locator('#research-explorer > .listing')).toContainText('Margaret McNamara');
  await expect(page.locator('#research-explorer > .listing')).toContainText('Simon Fraser University');
  await page.locator('#research-reset-filters').click();
  await expect(page.locator('#research-explorer > .listing article')).toHaveCount(13);
  await page.locator('#research-funding').selectOption('full');
  await expect(page.locator('#research-explorer > .listing article')).toHaveCount(4);
  await page.locator('#research-funding').selectOption('all');
  for(const [query,id] of [['Twente','uts-twente-2027'],['Radboud','radboud-2027']]){
   await page.locator('#research-search').fill(query);
   await expect(page.locator('.research-card-note')).toHaveText(researchNotes[language][id]);
   // The recheck badge follows the row's own check date, so this stays right after a re-date.
   const stale=researchFreshness(researchScholarships.find(row=>row.id===id))==='stale';
   await expect(page.locator('.research-freshness')).toHaveCount(stale?1:0);
  }
  await page.locator('#research-search').fill('Gates');
  await expect(page.locator('#research-explorer > .listing article')).toHaveCount(1);
  await expect(page.locator('.research-freshness')).toHaveCount(researchFreshness(researchScholarships.find(row=>row.id==='gates-cambridge-2027'))==='stale'?1:0);
  await page.locator('[data-research-prepare]').click();
  await expect(page.locator('#source-url')).toHaveValue('https://www.gatescambridge.org/apply/timeline/');
  await expect(page.locator('#source-approved')).not.toBeChecked();
  await expect(page.locator('#source-url')).toBeFocused();
  expect(paidRequests).toBe(0);
  await expect(page.locator('#bx-workbench-title')).toBeVisible();
  await page.locator('#manual-source').click();
  await page.locator('#requirements').fill('Synthetic source text about Cambridge; not valid for a different scholarship.');
  await page.locator('#source-approved').check();
  await page.goBack();
  await expect(page.locator('#research-search')).toHaveValue('Gates');
  await page.locator('#research-search').fill('KAUST');
  await page.locator('[data-research-prepare="kaust-2027"]').click();
  await expect(page.locator('#source-url')).toHaveValue(researchScholarships.find(row=>row.id==='kaust-2027').sourceUrl);
  await expect(page.locator('#source-url')).toBeFocused();
  await expect(page.locator('#requirements')).toHaveValue('');
  await expect(page.locator('#source-approved')).not.toBeChecked();
  await page.goBack();
  await expect(page.locator('html')).toHaveAttribute('data-view', /^(home|tools)$/);
  await page.locator('[data-research-save]').click();
  await expect(page.locator('[data-research-save]')).toHaveAttribute('aria-pressed','true');
  await page.locator('#research-search').fill('');
  if(!(await page.locator('#research-filter-drawer').evaluate(el=>el.open)))await page.locator('#research-filter-drawer > summary').click();
  await page.locator('#research-saved-only').check();
  await expect(page.locator('#research-explorer > .listing article')).toHaveCount(1);
  await page.locator('#language').selectOption(language==='en'?'fa':'en');
  await expect(page.locator('#research-saved-only')).toBeChecked();
  await expect(page.locator('#research-explorer > .listing article')).toHaveCount(1);
  await page.locator('#language').selectOption(language);
  const downloadPromise=page.waitForEvent('download');
  await page.locator('#research-export').click();
  const download=await downloadPromise;
  const stream=await download.createReadStream();let body='';for await(const chunk of stream)body+=chunk;
  const data=JSON.parse(body);expect(data.entries).toHaveLength(1);expect(data.verification).toBe('needs_reverification');
  await page.reload();await page.locator('.resources').evaluate(el=>el.open=true);
  if(!(await page.locator('#research-filter-drawer').evaluate(el=>el.open)))await page.locator('#research-filter-drawer > summary').click();
  await page.locator('#research-saved-only').check();
  await expect(page.locator('#research-explorer > .listing article')).toHaveCount(1);
  await page.locator('#research-clear').click();
  await expect(page.locator('#research-explorer > .listing article')).toHaveCount(0);
  await expect(page.locator('#research-export')).toBeDisabled();
  await page.locator('#research-saved-only').uncheck();
  // "Confirmed no fee / no IELTS" filters only render once some row is confirmed;
  // until then they could only ever empty the list, so they must be absent.
  for(const [id,field] of [['research-no-fee','feeVerified'],['research-no-ielts','englishVerified']]){
   if(!researchScholarships.some(row=>row[field]===true)){await expect(page.locator(`#${id}`)).toHaveCount(0);continue;}
   await page.locator(`#${id}`).check();
   await expect(page.locator('#research-explorer > .listing article')).toHaveCount(0);
   await page.locator(`#${id}`).uncheck();
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
  await page.screenshot({path:`verification/artifacts/${language}-connected-research-mobile.png`,fullPage:true});
  const a11y=await analyzeFromTop(page, new AxeBuilder({page}).include('#research-explorer').withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']));
  expect(a11y.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))).toEqual([]);
  const overviewA11y=await analyzeFromTop(page, new AxeBuilder({page}).include('#workspace-overview').withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']));
  expect(overviewA11y.violations.map(x=>x.id)).toEqual([]);
  expect(paidRequests).toBe(0);
  console.log(`${language}: search, save, reload, export, clear, strict filters, mobile layout, axe passed; zero POST requests`);
  await context.close();
 }
}finally{await browser?.close();await server.close();}
