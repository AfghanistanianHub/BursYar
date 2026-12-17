import { accountId, awaitAccount } from './account-scope.js';
import { buildAssessmentPlan, SOURCE_PLAN_PREFIX } from './assessment-plan.js';
import { dashboardCopy } from './dashboard-copy.js';
import { savePlan } from './plan-store.js';
import {journeyCopy} from './journey-copy.js';
import {planGaps,actionText} from './gap-actions.js';
import {assessScholarship,simulate} from '../engine/eligibility.js';

// A visibly fictional rule set: not an actual admissions policy or an official verification.
const fixture=[
 {id:'degree',type:'minimum_degree',minimum:'bachelor',ambiguous:false,sourceUrl:'https://example.org/demo-only',sourceExcerpt:'FICTIONAL DEMO: Applicants need a bachelor degree.'},
 {id:'english',type:'ielts_academic',test:'IELTS Academic',overallMin:6.5,eachBandMin:6,ambiguous:false,sourceUrl:'https://example.org/demo-only',sourceExcerpt:'FICTIONAL DEMO: IELTS Academic 6.5 overall, no band below 6.0.'}
];
// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).
export const eligibilityCopy={
 en:{title:'Explore your eligibility',disclaimer:'Offline illustration using fictional requirements. No document or score is verified. This does not assess any real scholarship.',degree:'Your highest degree (self-declared)',missing:'Not provided',secondary:'Secondary school',bachelor:'Bachelor',master:'Master',doctorate:'Doctorate',overall:'IELTS overall',bands:['Listening','Reading','Writing','Speaking'],test:'I have an IELTS Academic result (self-declared)',real:'Current profile assessment',future:'What if all four IELTS bands reach this score?',simulate:'Compare hypothetical scenario',state:{met:'Listed requirements met (not verified)',not_met:'One or more requirements not met',unknown:'Cannot determine: information missing or unsupported'},next:'A missing test certificate does not mean your English is weak. Check which tests the actual university accepts before booking.',fiction:'Fictional scholarship requirements',hypothetical:'Hypothetical result — not your verified profile',yes:'Yes',no:'No'},
 fa:{title:'بررسی شرایط تحصیلی',disclaimer:'نمونه آفلاین با شرایط کاملاً فرضی است. هیچ سند یا نمره‌ای تأیید نشده و این ارزیابی مربوط به بورسیه واقعی نیست.',degree:'بالاترین مدرک تحصیلی (اظهار کاربر)',missing:'ارائه نشده',secondary:'مکتب',bachelor:'لیسانس',master:'ماستری',doctorate:'دوکتورا',overall:'نمرهٔ کل آیلتس',bands:['شنیدن','خواندن','نوشتن','صحبت کردن'],test:'نتیجه آیلتس اکادمیک دارم (اظهار کاربر)',real:'ارزیابی اطلاعات فعلی',future:'اگر نمره هر چهار مهارت آیلتس به این مقدار برسد؟',simulate:'مقایسه سناریوی فرضی',state:{met:'شروط نمونه برآورده شده‌اند (تأیید نشده)',not_met:'یک یا چند شرط برآورده نشده است',unknown:'به علت اطلاعات ناکافی نتیجه مشخص نیست'},next:'نداشتن سند زبان به معنای ضعف انگلیسی نیست. پیش از ثبت‌نام آزمون، شرایط پذیرش دانشگاه واقعی را بررسی کنید.',fiction:'شرایط بورسیه فرضی',hypothetical:'نتیجه فرضی است؛ پروفایل واقعی تغییر نکرده',yes:'بله',no:'خیر'},
 ps:{title:'د وړتوب ارزونه',disclaimer:'دا یوازې د فرضي شرایطو آفلاین بېلګه ده. هېڅ سند یا نمره نه ده تایید شوې او د واقعي بورس ارزونه نه ده.',degree:'لوړه زده کړه (ستاسې وینا)',missing:'نه ده ورکړل شوې',secondary:'ثانوي',bachelor:'لېسانس',master:'ماسټري',doctorate:'دوکتورا',overall:'د IELTS عمومي نمره',bands:['اورېدل','لوستل','لیکل','خبرې کول'],test:'د IELTS Academic پایله لرم (خپله وینا)',real:'د اوسني پروفایل ارزونه',future:'که د IELTS د څلورو مهارتونو نمرې دې کچې ته ورسېږي؟',simulate:'د فرضي حالت پرتله',state:{met:'د بېلګې شرطونه پوره دي (نه دي تایید شوي)',not_met:'ځینې شرطونه نه دي پوره شوي',unknown:'د معلوماتو د نشتوالي له امله نامعلوم'},next:'د ژبې سند نه لرل د انګلیسي کمزوري نه ثابتوي. د ازموینې له ثبت مخکې د پوهنتون شرطونه وګورئ.',fiction:'د فرضي بورس شرطونه',hypothetical:'فرضی پایله؛ اصلي پروفایل نه دی بدل شوی',yes:'هو',no:'نه'}
};
let savedFields={},approvedProfile={},lastScenario=false,lastExclusion=null,demoOpen=false,lastCompilation=null;
document.addEventListener('bursyar:identity',()=>{savedFields={};approvedProfile={};lastScenario=false;lastExclusion=null;lastCompilation=null;demoOpen=false;document.dispatchEvent(new CustomEvent('bursyar:compilation',{detail:null}));});
// A language switch re-dispatches the same compilation while remounting the
// analyser. Only a genuinely new (or cleared) compilation invalidates the
// hypothetical scenarios the reader already compared.
document.addEventListener('bursyar:compilation',event=>{const next=event.detail??null;if(next===lastCompilation)return;lastCompilation=next;lastScenario=false;lastExclusion=null;});
document.addEventListener('bursyar:profile',event=>{
 lastScenario=false;lastExclusion=null;approvedProfile=event.detail??{};
 savedFields={degree:approvedProfile.degree?.value??'',hasTest:!!approvedProfile.languageTest,deferredOffer:approvedProfile.deferredOffer?.value===undefined?'':String(approvedProfile.deferredOffer.value),continuingSameDegree:approvedProfile.continuingSameDegree?.value===undefined?'':String(approvedProfile.continuingSameDegree.value)};
 const test=approvedProfile.languageTest?.value;
 if(test){savedFields.testType=test.test;savedFields.overall=test.overall;const sections=test.bands??test.sections??{};for(const key of ['listening','reading','writing','speaking'])savedFields[key]=sections[key]??'';}
 document.dispatchEvent(new CustomEvent('bursyar:compilation',{detail:document.querySelector('#analyze-form')?.analysis?.data?.compilation??null}));
});
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const eligibilityExtra={en:{flags:'Oxford scholarship exclusions (separate from course admissions)',deferredOffer:'Deferred graduate offer',continuingSameDegree:'Continuing the same Oxford degree next year',future:'Hypothetically remove a reported exclusion',apply:'Compare exclusion scenario'},fa:{flags:'محرومیت‌های بورسیهٔ آکسفورد (جدا از پذیرش دوره)',deferredOffer:'پذیرش تحصیلات تکمیلی با شروع به‌تعویق‌افتاده',continuingSameDegree:'ادامهٔ همان دورهٔ آکسفورد در سال آینده',future:'حذف فرضی یک مانع گزارش‌شده',apply:'مقایسهٔ حالت فرضی'},ps:{flags:'د اکسفورډ د بورس محرومیتونه (له منلو جلا)',deferredOffer:'ځنډول شوی د لوړو زده کړو وړاندیز',continuingSameDegree:'راتلونکی کال د اکسفورډ د هماغې دورې دوام',future:'راپور شوی خنډ په فرضي ډول لیرې کول',apply:'د فرضي حالت پرتله'}};
export const eligibilityOrigins={en:{unknown:'Unknown fact',user_declared:'your declaration',document_extracted:'reviewed document, not verified',issuer_verified:'issuer-verified fact',source:'source',degree:'degree',english:'English test',gpa:'GPA',continuity:'Enrolment status',languageTest:'language test',deferredOffer:'deferred offer',continuingSameDegree:'continuing the same degree'},fa:{unknown:'اطلاعات نامشخص',user_declared:'اظهار شما',document_extracted:'سند بازبینی‌شده، تأیید نشده',issuer_verified:'اطلاعات تأییدشدهٔ صادرکننده',source:'منبع',degree:'مدرک',english:'آزمون زبان',gpa:'معدل',continuity:'وضعیت ثبت‌نام',languageTest:'آزمون زبان',deferredOffer:'پذیرش به‌تعویق‌افتاده',continuingSameDegree:'ادامهٔ همان دوره'},ps:{unknown:'نامعلوم معلومات',user_declared:'ستاسې وینا',document_extracted:'بیاکتل شوی سند، نه دی تایید شوی',issuer_verified:'د صادرونکي تایید شوي معلومات',source:'سرچینه',degree:'سند',english:'د ژبې ازموینه',gpa:'معدل',continuity:'د نوملیکنې حالت',languageTest:'د ژبې ازموینه',deferredOffer:'ځنډول شوی وړاندیز',continuingSameDegree:'د هماغې دورې دوام'}};
export const eligibilityLiveCopy={en:'Selected AI interpretations and retained source conditions; coverage is incomplete. Source authenticity, completeness and translations are unverified. This is not an admissions decision.',fa:'فقط شرایط انتخاب‌شده از برداشت هوش مصنوعی. اعتبار منبع، کامل بودن و ترجمه‌ها تأیید نشده است. این تصمیم پذیرش نیست.',ps:'یوازې د مصنوعي ځیرکتیا له خوا ټاکل شوي شرطونه. د سرچینې اعتبار، بشپړتیا او ژباړې نه دي تایید شوي. دا د منلو پرېکړه نه ده.'};
export const eligibilityExample={en:'Optional fictional example — not a scholarship assessment',fa:'نمونهٔ فرضی اختیاری — ارزیابی بورسیه نیست',ps:'اختیاري فرضي بېلګه — د بورس ارزونه نه ده'};
export function mountEligibility(root,language='en',compilation=null){
 const t=eligibilityCopy[language]||eligibilityCopy.en;
 const extra=eligibilityExtra[language];
 const origins=eligibilityOrigins[language];
 // A present but malformed/empty compilation is not the fictional demo.
 // Fail closed to UNKNOWN rather than silently assessing demo requirements.
 const rules=compilation==null?fixture:(Array.isArray(compilation.rules)?compilation.rules:[]);
 const liveCopy=eligibilityLiveCopy;
 if(!root)return;
 const example=eligibilityExample[language];
 root.innerHTML=`${!compilation?`<details id="eligibility-example" ${demoOpen?'open':''}><summary>${escape(example)}</summary>`:''}<section class="section" id="eligibility-demo" aria-labelledby="eligibility-heading">
 <h2 id="eligibility-heading">${compilation?'3 · ':''}${escape(compilation?journeyCopy[language].eligibility:t.title)}</h2>
 <p role="note">${escape(compilation?liveCopy[language]:t.disclaimer)}</p><details><summary>${escape(journeyCopy[language].facts)}</summary><ul>${rules.map(r=>`<li dir="auto">${escape(r.sourceExcerpt)}</li>`).join('')}</ul></details>
 <form id="eligibility-form">
 <div class="field"><label for="eligibility-degree">${escape(t.degree)}</label><select id="eligibility-degree" name="degree"><option value="">${escape(t.missing)}</option>${['secondary','bachelor','master','doctorate'].map(x=>`<option value="${x}">${escape(t[x])}</option>`).join('')}</select></div>
 <div class="consent-field"><input id="eligibility-hastest" name="hasTest" type="checkbox"><label for="eligibility-hastest">${escape(t.test)}</label></div>
 <div class="eligibility-scores" hidden><div class="field"><label for="eligibility-overall">${escape(t.overall)}</label><input id="eligibility-overall" name="overall" type="number" min="0" max="9" step=".5" placeholder="—"></div>
 ${['listening','reading','writing','speaking'].map((x,i)=>`<div class="field"><label for="eligibility-${x}">${escape(t.bands[i])}</label><input id="eligibility-${x}" name="${x}" type="number" min="0" max="9" step=".5" placeholder="—"></div>`).join('')}</div>
 ${rules.some(r=>r.type==='boolean_exclusion')?`<fieldset><legend>${escape(extra.flags)}</legend>${['deferredOffer','continuingSameDegree'].map(key=>`<div class="field"><label for="eligibility-${key}">${escape(extra[key])}</label><select id="eligibility-${key}" name="${key}"><option value="">${escape(t.missing)}</option><option value="true">${escape(t.yes)}</option><option value="false">${escape(t.no)}</option></select></div>`).join('')}</fieldset>`:''}
 <p><strong>${escape(t.real)}</strong></p><output id="eligibility-result" aria-live="polite"></output><ol id="eligibility-details"></ol>
 <details class="scenarios"><summary>${escape(journeyCopy[language].scenarios)}</summary><div class="field"><label for="eligibility-future-score">${escape(t.future)}</label><input id="eligibility-future-score" name="futureScore" type="number" min="0" max="9" step=".5" value="7"></div>
 <div class="secondary-actions"><button class="primary-link secondary" type="button" id="eligibility-simulate">${escape(t.simulate)}</button></div>
 <output id="eligibility-future" aria-live="polite"></output>${rules.some(r=>r.type==='boolean_exclusion')?`<div class="field"><label for="exclusion-override">${escape(extra.future)}</label><select id="exclusion-override"><option value="deferredOffer">${escape(extra.deferredOffer)}</option><option value="continuingSameDegree">${escape(extra.continuingSameDegree)}</option></select></div><div class="secondary-actions"><button class="primary-link secondary" type="button" id="exclusion-simulate">${escape(extra.apply)}</button></div><output id="exclusion-future" aria-live="polite"></output>`:''}</details></form><p>${escape(t.next)}</p></section>${!compilation?'</details>':''}`;
 root.querySelector('#eligibility-example')?.addEventListener('toggle',event=>{demoOpen=event.currentTarget.open;});
 const form=root.querySelector('#eligibility-form'),scores=form.querySelector('.eligibility-scores');
 form.addEventListener('submit',event=>event.preventDefault());
 const asFact=value=>({value,origin:'user_declared',claimIds:[]});
 function snapshot(){
  const degree=form.elements.namedItem('degree').value;
  const profile=structuredClone(approvedProfile);delete profile.degree;delete profile.languageTest;if(degree)profile.degree=asFact(degree);
  if(form.elements.namedItem('hasTest').checked){
   const field=x=>{const value=form.elements.namedItem(x).value;return value===''?null:Number(value)};
   const scores=Object.fromEntries(['listening','reading','writing','speaking'].map(x=>[x,field(x)]));
   profile.languageTest=savedFields.testType==='TOEFL iBT'?asFact({test:'TOEFL iBT',overall:field('overall'),sections:scores}):asFact({test:'IELTS Academic',overall:field('overall'),bands:scores});
  }
  for(const key of ['deferredOffer','continuingSameDegree']){const control=form.elements.namedItem(key);if(control){delete profile[key];if(control.value!=='')profile[key]=asFact(control.value==='true');}}
  for(const key of Object.keys(profile))if(JSON.stringify(profile[key].value)===JSON.stringify(approvedProfile[key]?.value))profile[key]=structuredClone(approvedProfile[key]);
  return profile;
 }
 for(const [name,value] of Object.entries(savedFields)){const el=form.elements.namedItem(name);if(el){if(el.type==='checkbox')el.checked=value;else el.value=value;}}
 if (compilation && rules.length) {
   const labels = dashboardCopy[language] ?? dashboardCopy.en;
   const save = document.createElement('button');
   save.type = 'button';
   save.className = 'primary-link secondary';
   save.textContent = labels.saveSourcePlan;
   const status = document.createElement('p');
   status.setAttribute('role', 'status');
   form.querySelector('#eligibility-details').after(save, status);
   save.addEventListener('click', async () => {
     const analysis = document.querySelector('#analyze-form')?.analysis;
     if (analysis?.data?.compilation !== compilation) return;
     const assessment = assessScholarship(rules, snapshot());
     save.disabled = true;
     status.textContent = '';
     try {
       const owner = await awaitAccount();
       if (!owner) {
         status.textContent = labels.sourcePlanSignIn;
         return;
       }
       const source = new URL(analysis.url);
       if (source.protocol !== 'https:' || source.username || source.password) throw new Error('source');
       source.hash = '';
       const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source.href));
       if (accountId() !== owner || !save.isConnected ||
           document.querySelector('#analyze-form')?.analysis !== analysis) return;
       const id = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
       const plan = buildAssessmentPlan({
         scholarshipId: SOURCE_PLAN_PREFIX + id,
         sourceUrl: source.href,
         sourceDigest: analysis.data.sourceDigest,
         results: assessment.results,
         summary: assessment.summary === 'met' ? 'unknown' : assessment.summary,
         coverage: 'incomplete',
       });
       const saved = plan ? savePlan(localStorage, owner, plan) : null;
       if (saved?.reason === 'capacity') { status.textContent = labels.sourcePlanFull ?? labels.sourcePlanFailed; return; }
       if (!saved?.ok) throw new Error('storage');
       status.textContent = labels.sourcePlanSaved;
       document.dispatchEvent(new Event('bursyar:plan'));
     } catch {
       status.textContent = labels.sourcePlanFailed;
     } finally {
       save.disabled = false;
     }
   });
 }
 function render(){
  savedFields={...savedFields,...Object.fromEntries([...form.elements].filter(el=>el.name).map(el=>[el.name,el.type==='checkbox'?el.checked:el.value]))};
  scores.hidden=!form.elements.namedItem('hasTest').checked;const assessment=assessScholarship(rules,snapshot());form.querySelector('#eligibility-result').dataset.status=assessment.summary;form.querySelector('#eligibility-result').textContent=t.state[assessment.summary];
  const gaps=planGaps(assessment);form.querySelector('#eligibility-details').innerHTML=assessment.results.map(r=>`<li data-status="${r.status}" data-requirement="${escape(r.requirementId)}"><p>${escape(t.state[r.status])}</p><blockquote class="eligibility-condition" dir="auto">${escape(r.source.excerpt)}</blockquote><details><summary>${escape(journeyCopy[language].facts)}</summary><p class="evidence-chain" dir="auto">${escape(origins[r.requirementId]??r.requirementId)} → ${escape(origins.source)} → ${escape(r.usedFacts.map(f=>(origins[f.field]??f.field)+' ('+(origins[f.origin]??f.origin)+')').join('; ')||origins.unknown)}</p></details>${gaps.some(g=>g.requirementId===r.requirementId)?`<p>${escape(actionText[language][gaps.find(g=>g.requirementId===r.requirementId).action])}</p>`:''}</li>`).join('');form.querySelector('#eligibility-future').textContent='';delete form.querySelector('#eligibility-future').dataset.status;if(form.querySelector('#exclusion-future')){form.querySelector('#exclusion-future').textContent='';delete form.querySelector('#exclusion-future').dataset.status;}}
 form.addEventListener('input',()=>{lastScenario=false;lastExclusion=null;render();});form.addEventListener('change',()=>{lastScenario=false;lastExclusion=null;render();});
 form.querySelector('#eligibility-simulate').addEventListener('click',()=>{
  const value=form.elements.namedItem('futureScore').value;
  if(!form.elements.namedItem('hasTest').checked || value==='' || !Number.isInteger(Number(value)*2)||Number(value)<0||Number(value)>9||savedFields.testType==='TOEFL iBT'){
   form.querySelector('#eligibility-future').textContent=t.state.unknown;return;
  }
  const profile=snapshot(),hypothetical=structuredClone(profile.languageTest.value);
  // A hypothetical overall alone cannot define four consistent band scores.
  // Model an explicit equal-band scenario rather than retaining incompatible real scores.
  hypothetical.overall=Number(value);
  hypothetical.bands=Object.fromEntries(['listening','reading','writing','speaking'].map(key=>[key,Number(value)]));
  const compared=simulate(rules,profile,{languageTest:hypothetical});
  lastScenario=true;form.querySelector('#eligibility-future').dataset.status=compared.scenario.summary;
  form.querySelector('#eligibility-future').textContent=t.hypothetical+': '+t.state[compared.scenario.summary];
 });
 form.querySelector('#exclusion-simulate')?.addEventListener('click',()=>{lastExclusion=form.querySelector('#exclusion-override').value;const result=simulate(rules,snapshot(),{[lastExclusion]:false});const target=form.querySelector('#exclusion-future');target.dataset.status=result.scenario.summary;target.textContent=t.hypothetical+': '+t.state[result.scenario.summary];});
 render();if(lastExclusion&&form.querySelector('#exclusion-simulate')){form.querySelector('#exclusion-override').value=lastExclusion;form.querySelector('#exclusion-simulate').click();}if(lastScenario)form.querySelector('#eligibility-simulate').click();
}
