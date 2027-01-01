// Progressive journey navigation. Never reads or stores student information.
// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).
export const journeyNavCopy={
 en:{label:'Assessment steps',profile:'Review your profile',source:'Read a scholarship source',assessment:'Check scholarship requirements',next:'Review next steps',note:'The offline assessment uses reviewed rules; sample listings are not verified.',offline:'Use offline assessment'},
 fa:{label:'مراحل ارزیابی',profile:'بررسی پروفایل',source:'بررسی منبع بورسیه',assessment:'بررسی شرایط بورسیه',next:'بررسی گام‌های بعدی',note:'ارزیابی آفلاین بر پایه قواعد بازبینی‌شده است؛ فهرست نمونه‌ها تأیید رسمی نشده است.',offline:'شروع ارزیابی آفلاین'},
 ps:{label:'د ارزونې پړاوونه',profile:'خپل پروفایل وګورئ',source:'د بورس سرچینه وګورئ',assessment:'د بورس شرطونه وګورئ',next:'راتلونکي ګامونه',note:'آفلاین ارزونه د بیاکتل شوو قواعدو پر بنسټ ده؛ بېلګې رسمي نه دي تایید شوې.',offline:'آفلاین ارزونه پیل کړئ'}
};
export function mountJourney(root,language='en'){
 if(!root)return;
 const t=journeyNavCopy[language]||journeyNavCopy.en;
 const nav=document.createElement('nav');
 nav.className='journey-nav';nav.setAttribute('aria-label',t.label);
 const list=document.createElement('ol');
 const links=[];
 for(const [label,id,disclosure] of [[t.profile,'profile-mount','.workspace'],[t.source,'assistant',null],[t.assessment,'eligibility-mount','#eligibility-example'],[t.next,'next-steps',null]]){
  const li=document.createElement('li'),a=document.createElement('a');a.href='#'+id;a.textContent=label;
  a.addEventListener('click',event=>{
   const target=document.getElementById(id);
   if(!target || target.hidden){event.preventDefault();return;}
   if(disclosure){const details=target.closest(disclosure)??target.querySelector(disclosure);if(details)details.open=true;}
   // Do not intercept normal anchor behavior or move sensitive data to URLs.
  });
  li.append(a);list.append(li);
  links.push([a,id]);
 }
 if(typeof IntersectionObserver!=='undefined'){
  const byId=new Map(links.map(([a,id])=>[id,a]));
  const spy=new IntersectionObserver(entries=>{
   for(const entry of entries){
    if(!entry.isIntersecting)continue;
    const current=byId.get(entry.target.id);
    if(!current)continue;
    for(const [a] of links)a.removeAttribute('aria-current');
    current.setAttribute('aria-current','true');
   }
  },{rootMargin:'-25% 0px -65% 0px'});
  for(const [,id] of links){const section=document.getElementById(id);if(section)spy.observe(section);}
 }
 nav.append(list);
 const offline=document.createElement('button');offline.type='button';offline.className='journey-offline';offline.textContent=t.offline;offline.addEventListener('click',()=>{
  const reveal=()=>{
   const panel=document.querySelector('.local-workflow');
   if(!panel)return false;
   for(const [a] of links)a.removeAttribute('aria-current');
   panel.open=true;
   panel.scrollIntoView({block:'start'});
   panel.querySelector('summary')?.focus();
   return true;
  };
  if(reveal())return;
  document.dispatchEvent(new Event('bursyar:open-offline-workflow'));
  // Opening the workspace triggers its lazy module loader. Without this,
  // the shortcut can wait forever when the workspace is below the viewport.
  const workspace=document.querySelector('details.workspace');
  if(workspace&&!workspace.open)workspace.open=true;
  // Workspace modules mount asynchronously. Preserve an early user click rather
  // than silently discarding it while the offline workflow is still loading.
  offline.disabled=true;
  const observer=new MutationObserver(()=>{
   if(!reveal())return;
   observer.disconnect();
   clearTimeout(timeout);
   offline.disabled=false;
  });
  observer.observe(document.querySelector('#local-workflow-mount')??document.body,{childList:true,subtree:true});
  const timeout=setTimeout(()=>{observer.disconnect();offline.disabled=false;},8000);
  if(reveal()){observer.disconnect();clearTimeout(timeout);offline.disabled=false;}
 });nav.append(offline);
 const note=document.createElement('p');note.textContent=t.note;note.className='journey-note';nav.append(note);
 root.replaceChildren(nav);
}
