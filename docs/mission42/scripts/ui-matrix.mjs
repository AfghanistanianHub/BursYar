// Mission 42: real scan through the real page reader in one language at four widths. Usage: node ui-matrix.mjs <en|fa|ps>
import {start,img,scanPdf} from './ui-harness.mjs';import {createRequire} from 'node:module';import {join} from 'node:path';
const req=createRequire(join(process.env.AUDIT_ROOT,'package.json'));const Axe=req('@axe-core/playwright').default;
const lang=process.argv[2];let bad=0;const check=(id,ok,d='')=>{if(!ok)bad++;console.log(`${ok?'PASS':'FAIL'} ${lang} ${id} ${d}`);};
const axe=async(page,sel)=>(await new Axe({page}).include(sel).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()).violations.map(v=>v.id+':'+v.nodes.map(n=>n.target).join('|').slice(0,120));
for(const width of (process.argv[3]??'320,390,768,1440').split(',').map(Number)){const h=await start({lang,viewport:{width,height:width<700?740:900}});const {ui,page,documents}=h;const id=w=>`${width}px ${w}`;
 const over=()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
 try{for(const kind of ['pdf','photo']){
  await ui.load(kind==='pdf'?{name:'scan.pdf',mimeType:'application/pdf',buffer:await scanPdf(['en_sans200_0','plain'])}:{name:'photo.jpg',mimeType:'image/jpeg',buffer:img('en_sans200_1')}, {ocr:'eng'});
  await ui.preview.waitFor({timeout:90000});await ui.idle();
  if(kind==='pdf'){check(id('page direction'),await page.evaluate(()=>document.documentElement.dir)===(lang==='en'?'ltr':'rtl'));}
  check(id(kind+' preview no sideways scroll'),await over()<=0,String(await over()));
  const tabs=await ui.tabs.evaluateAll(b=>b.map(x=>({aria:x.getAttribute('aria-label'),text:x.innerText.trim()})));
  check(id(kind+' page tabs named by visible text'),tabs.length===(kind==='pdf'?2:1)&&tabs.every(t=>!t.aria&&t.text),JSON.stringify(tabs));
  const v=await axe(page,'.document-extraction-preview');check(id(kind+' axe preview'),!v.length,v.join(' '));
  const en=ui.preview.locator('.document-review-enlarge');const inline=await ui.preview.locator('.document-review-original img').boundingBox();
  await en.focus();await page.keyboard.press('Enter');const dlg=page.locator('dialog.document-original-dialog');await dlg.waitFor({timeout:5000});
  const b=await dlg.boundingBox(),im=await dlg.locator('img').boundingBox();
  check(id(kind+' enlarge dialog inside screen'),b.x>=0&&b.x+b.width<=width+1&&b.y>=0&&b.y+b.height<=(width<700?741:901),JSON.stringify(b));
  check(id(kind+' enlarged picture at least as wide'),im.width>=inline.width-1,`${Math.round(inline.width)} to ${Math.round(im.width)}`);
  const natural=await dlg.locator('img').evaluate(i=>[i.naturalWidth,i.naturalHeight]);console.log(`NOTE ${lang} ${id(kind+' enlarge ratio')} ${(im.width/inline.width).toFixed(2)}x, stored picture ${natural.join('x')}`);
  const dv=await axe(page,'dialog.document-original-dialog');check(id(kind+' axe dialog'),!dv.length,dv.join(' '));
  check(id(kind+' dialog has a name'),!!(await dlg.evaluate(d=>d.getAttribute('aria-label')||document.getElementById(d.getAttribute('aria-labelledby'))?.innerText)));
  await page.keyboard.press('Escape');check(id(kind+' Escape closes'),!(await dlg.isVisible()));
  check(id(kind+' focus returns to the button'),await en.evaluate(e=>document.activeElement===e));
  await ui.preview.locator('.document-preview-actions button').first().click();await page.locator('.document-source').waitFor({timeout:30000});await ui.idle();
  const l=documents.list('audit-user');const rec=l.map(x=>documents.get('audit-user',x.id)).find(r=>r.pending?.length&&r.extractionMethod===(kind==='pdf'?'local_pdf_text_or_ocr':'local_image_ocr'));
  check(id(kind+' saved as not verified, claims pending'),rec?.authenticity==='not_verified'&&rec.pending.length>0,`method=${rec?.extractionMethod} pending=${rec?.pending.map(c=>c.field+(c.uncertain?'*':''))}`);
  console.log(`NOTE ${lang} ${id(kind+' saved provenance')} ${JSON.stringify(rec?.pageProvenance??null).slice(0,200)}`);
  check(id(kind+' picture beside pending claims'),await page.locator('.document-reader-original img').isVisible());
  check(id(kind+' upload has no picture'),h.log.uploads.every(u=>!/data:image|"preview"/.test(u)));
  check(id(kind+' reader no sideways scroll'),await over()<=0,String(await over()));
  const rv=await axe(page,'#documents');check(id(kind+' axe saved reader'),!rv.length,rv.join(' '));
  check(id(kind+' profile still empty before a decision'),Object.keys(documents.profile('audit-user')).length===0);
  const sel=page.locator('.document-claim select');for(let i=0;i<await sel.count();i++)await sel.nth(i).selectOption('reject');
  await page.locator('#documents form').filter({has:page.locator('.document-claim')}).locator('button[type=submit]').click();await page.locator('.document-claim').first().waitFor({state:'detached',timeout:20000});await ui.idle();
  check(id(kind+' rejected claims never reach the profile'),Object.keys(documents.profile('audit-user')).length===0);
  check(id(kind+' picture cleared after deciding'),await page.locator('.document-reader-original').count()===0);
 }
 for(const [n,f] of [['broken pdf',{name:'b.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 broken')}],['wrong type',{name:'b.png',mimeType:'image/png',buffer:Buffer.from('hello')}]]){
  await ui.load(f);await page.waitForTimeout(400);await ui.idle();const s=(await page.locator('#documents > p[role=status]').first().textContent()).trim();check(id('error '+n+' is localized'),!!s&&(lang==='en'?/^[\x00-\x7f’“”]+$/.test(s):/[\u0600-\u06ff]/.test(s)),s);}
 check(id('nothing left the site, no console errors'),!h.log.offOrigin.length&&!h.log.csp.length&&!h.log.console.length,JSON.stringify([h.log.offOrigin,h.log.csp,h.log.console]).slice(0,300));
 }catch(e){check(id('run'),false,String(e).slice(0,400));}
 await h.stop();}
console.log(lang,'failures',bad);process.exit(bad?1:0);
