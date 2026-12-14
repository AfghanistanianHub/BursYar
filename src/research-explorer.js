import {getCurrentAccountId} from './research-account.js';
import {checkedPrograms,programWindow,verifiedProgramCopy} from './verified-programs.js';
import {researchScholarships,researchCountries,filterResearch,researchLabel,researchDeadlineState,researchDeadlineOn,researchCheckedOn,researchCheckedBy,researchFreshness,researchApplicantEligibility,researchSourceUrl,loadResearchSaved,saveResearchIds,exportResearchSaved} from './research-catalog.js';
import {researchCopy} from './research-copy.js';
import {searchByMeaning,semanticCopy} from './research-semantic.js';
import {ui,fill} from './ui/copy.js';
import {icon} from './ui/icons.js';
import {illustration} from './ui/illustrations.js';
import {formatDay} from './ui/format.js';
import {scholarshipCard} from './ui/scholarship-card.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Discovery state contains no profile or document data. Keep it across shell
// language rerenders without remounting any analysis/auth workflows on search.
const state={q:'',country:'all',degree:'all',funding:'all',deadline:'all',sort:'deadline',noFee:false,noIelts:false,hidePast:false,savedOnly:false,moreOpen:false};
// Deadline buckets and sort order for the list. A recorded date is still the
// source's unconfirmed claim; rows without one sort last, never first.
const deadlineBucket=row=>{const s=researchDeadlineState(row);return s==='past'?'past':s==='unknown'?'unknown':'upcoming';};
const rank={upcoming:0,unknown:1,past:2};
function sortRows(rows){
 const list=[...rows];
 if(state.sort==='title')return list.sort((a,b)=>a.title.localeCompare(b.title));
 if(state.sort==='checked')return list.sort((a,b)=>(researchCheckedOn(b)??'').localeCompare(researchCheckedOn(a)??''));
 return list.sort((a,b)=>rank[deadlineBucket(a)]-rank[deadlineBucket(b)]||(researchDeadlineOn(a)??'9999').localeCompare(researchDeadlineOn(b)??'9999'));
}
let saved=null;
let storageFailed=false;
let savedAccountId;
function storage(){
 try{
  const local=globalThis.localStorage;
  const uid=getCurrentAccountId();
  if(!uid)return local;
  const scopedKey=key=>key+':account:'+encodeURIComponent(uid);
  return {
   getItem:key=>local.getItem(scopedKey(key)),
   setItem:(key,value)=>local.setItem(scopedKey(key),value)
  };
 }catch{return null;}
}
function syncSavedScope(){
 const uid=getCurrentAccountId();
 if(saved!==null&&uid===savedAccountId)return;
 savedAccountId=uid;
 saved=loadResearchSaved(storage());
 storageFailed=false;
}
export function getSavedResearchIds(){syncSavedScope();return [...saved];}
// Clear the browser-local saved list from any view (the dashboard saved page)
// and keep this module's copy in sync with storage.
export function clearSavedResearch(){
 syncSavedScope();
 saved=[];storageFailed=!saveResearchIds(storage(),saved);notifySaved();
 return {cleared:!storageFailed,saved:getSavedResearchIds()};
}
const notifySaved=()=>document.dispatchEvent(new Event('bursyar:research-saved'));
export function mountResearchExplorer(root,language='en',prepareAnalysis) {
 if(!root)return;
 const lang=researchCopy[language]?language:'en';const t=researchCopy[lang],v=verifiedProgramCopy[lang];
 syncSavedScope();
 const number=new Intl.NumberFormat(lang);
 const countries=researchCountries();
 const semanticEnabled=import.meta.env?.VITE_BURSYAR_SEMANTIC_SEARCH==='1';
 const [semanticLabel,semanticLoading,semanticDone,semanticUnavailable]=semanticCopy(lang);
 let semantic=null;
 let request=null;
 let status='';
 const resetSemantic=()=>{
  request?.abort();
  request=null;
  semantic=null;
  status='';
 };

 function render(focusId=null,selection=null){
  // Keep the native search element mounted while filtering. Replacing it on
  // every keystroke breaks IME composition, mobile keyboards and focus.
  const existingSearch=root.querySelector('#research-search');
  const lexical=filterResearch(researchScholarships,state);
  const candidates=semantic?.query===state.q
   ? filterResearch(researchScholarships,{...state,q:''})
   : [];
  const related=(semantic?.ids??[]).map(id=>candidates.find(row=>row.id===id)).filter(Boolean);
  const rows=[...lexical,...related.filter(row=>!lexical.includes(row))].filter(row=>!state.savedOnly||saved.includes(row.id));
  const ordered=sortRows(rows.filter(row=>state.deadline==='all'||deadlineBucket(row)===state.deadline));
  const c=ui(lang);
  const option=(value,label,current)=>`<option value="${esc(value)}" ${value===current?'selected':''}>${esc(label)}</option>`;
  const active=state.q||state.country!=='all'||state.degree!=='all'||state.funding!=='all'||state.deadline!=='all'||state.noFee||state.noIelts||state.savedOnly;
  const recent=checkedPrograms.map(p=>{
   const status=programWindow(p);
   return `<aside class="ui-card ui-recent" aria-labelledby="recent-${esc(p.id)}"><div class="ui-recent-head"><p class="ui-eyebrow">${icon('badge-check',{size:14})}${esc(c.list.recent)}</p><span class="ui-status" data-status="${status==='reported_open'?'met':status==='recheck'?'recheck':'unknown'}">${esc(v[status])}</span></div>
    <h3 id="recent-${esc(p.id)}" lang="en" dir="ltr">${esc(p.title)}</h3>
    <p class="ui-recent-facts"><span>${icon('calendar',{size:15})}${esc(c.list.recentWindow)}: <bdi>${esc(formatDay(p.window.opens,lang))} – ${esc(formatDay(p.window.closes,lang))}</bdi></span><span>${icon('clock',{size:15})}${esc(fill(c.list.recentChecked,{date:formatDay(p.checkedAt,lang)}))}</span></p>
    <details class="ui-disclosure"><summary>${esc(v.details)}${icon('chevron-down',{size:16})}</summary><p lang="en" dir="ltr">${esc(p.funding)}</p><p lang="en" dir="ltr">${esc(p.conditions)}</p><p class="ui-quote"><span>${esc(c.list.recentQuote)}:</span> <q lang="en" dir="ltr">${esc(p.windowExcerpt)}</q></p></details>
    <div class="ui-recent-actions"><a class="ui-button ui-button-ghost ui-button-sm" href="${esc(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(v.source)} ${icon('arrow-up-right',{size:14})}</a><button type="button" class="ui-button ui-button-secondary ui-button-sm" data-verified-prepare="${esc(p.id)}">${esc(v.prepare)}</button></div></aside>`;
  }).join('');
  root.innerHTML=`<section id="research-explorer" aria-labelledby="research-title">
   <h2 id="research-title" class="sr-only">${esc(t.title)}</h2>
   <div class="ui-filterbar research-filters">
    <label class="ui-field ui-field-grow" for="research-search"><span class="sr-only">${esc(t.search)}</span><span class="ui-input-icon">${icon('search',{size:18})}<input id="research-search" type="search" value="${esc(state.q)}" autocomplete="off" placeholder="${esc(c.list.search)}"></span></label>
    <label class="ui-field" for="research-country"><span class="ui-field-label">${esc(c.list.country)}</span><select id="research-country"><option value="all">${esc(c.list.allCountries)}</option>${countries.map(country=>option(country,researchLabel(country,lang),state.country)).join('')}</select></label>
    <label class="ui-field" for="research-degree"><span class="ui-field-label">${esc(c.list.level)}</span><select id="research-degree"><option value="all">${esc(c.list.allLevels)}</option>${['bachelor','master','phd'].map(degree=>option(degree,c.level[degree],state.degree)).join('')}</select></label>
    <label class="ui-field" for="research-funding"><span class="ui-field-label">${esc(c.list.funding)}</span><select id="research-funding">${[['all','allFunding'],['full','fullFunding'],['partial','partialFunding'],['unknown','unknownFunding']].map(([value,label])=>option(value,c.list[label],state.funding)).join('')}</select></label>
    <label class="ui-field" for="research-deadline"><span class="ui-field-label">${esc(c.list.deadline)}</span><select id="research-deadline">${[['all','anyDeadline'],['upcoming','upcoming'],['past','passed'],['unknown','unknownDeadline']].map(([value,label])=>option(value,c.list[label],state.deadline)).join('')}</select></label>
   </div>
   ${semanticEnabled?`<button type="button" class="text-button" aria-describedby="research-semantic-status" id="research-semantic" ${request||state.q.trim().length<3?'disabled':''}>${esc(semanticLabel)}</button><p id="research-semantic-status" role="status">${esc(status)}</p>`:''}
   <div class="ui-toolbar">
    <p class="ui-count" role="status">${esc(ordered.length===1?c.list.resultsOne:fill(c.list.results,{n:number.format(ordered.length)}))}${saved.length?` · ${esc(fill(c.list.savedCount,{n:number.format(saved.length)}))}`:''}</p>
    <div class="ui-toolbar-end">
     <label class="ui-chip-toggle"><input id="research-saved-only" type="checkbox" ${state.savedOnly?'checked':''}>${icon('bookmark',{size:15})}${esc(c.list.savedOnly)}</label>
     <label class="ui-field ui-field-inline" for="research-sort"><span class="ui-field-label">${esc(c.list.sort)}</span><select id="research-sort">${[['deadline','sortDeadline'],['checked','sortChecked'],['title','sortTitle']].map(([value,label])=>option(value,c.list[label],state.sort)).join('')}</select></label>
    </div>
   </div>
   <details class="ui-disclosure ui-more-filters" ${state.moreOpen?'open':''}><summary>${icon('filter',{size:16})}${esc(c.list.moreFilters)}${icon('chevron-down',{size:16})}</summary>
    <div class="ui-more-body"><div class="research-toggles">${[['no-fee','noFee'],['no-ielts','noIelts']].map(([id,key])=>`<label class="ui-check"><input id="research-${id}" type="checkbox" ${state[key]?'checked':''}> ${esc(t[key])}</label>`).join('')}</div>
    <p class="ui-muted ui-small">${esc(t.filtersNote)}</p><p class="ui-muted ui-small">${esc(t.storageNote)}</p>
    <div class="research-actions"><button class="ui-button ui-button-ghost ui-button-sm" id="research-export" type="button" ${saved.length?'':'disabled'}>${icon('download',{size:15})}${esc(t.export)}</button><button class="ui-button ui-button-ghost ui-button-sm ui-danger" id="research-clear" type="button" ${saved.length?'':'disabled'}>${icon('trash',{size:15})}${esc(t.clear)}</button></div>
    ${storageFailed?`<p role="status" class="ui-error">${esc(t.storageError)}</p>`:''}</div>
   </details>
   ${recent}
   <div class="ui-grid ui-grid-3 listing">${ordered.map(row=>scholarshipCard(row,lang,{saved:saved.includes(row.id)})).join('')}</div>${ordered.length?'':`<div class="ui-empty">${illustration('empty',{size:112})}<p class="empty-note">${esc(t.empty)}</p>${active?`<button type="button" class="ui-button ui-button-secondary" id="research-reset">${esc(c.list.emptyAction)}</button>`:''}</div>`}</section>`;
  const newSearch=root.querySelector('#research-search');
  if(existingSearch){newSearch.replaceWith(existingSearch);existingSearch.value=state.q;existingSearch.setAttribute('aria-label',t.search);}
  else {
   let composing=false;
   newSearch.addEventListener('compositionstart',()=>{composing=true;});
   newSearch.addEventListener('compositionend',event=>{
    composing=false;
    if(state.q!==event.target.value)resetSemantic();
    state.q=event.target.value;
    render('research-search',event.target.selectionStart);
   });
   newSearch.addEventListener('input',event=>{
    if(state.q!==event.target.value)resetSemantic();
    state.q=event.target.value;
    if(composing||event.isComposing)return;
    render('research-search',event.target.selectionStart);
   });
  }
  root.querySelector('#research-semantic')?.addEventListener('click',async()=>{
   const query=state.q;
   const current=new AbortController();
   request=current;status=semanticLoading;render();
   try{
    current.signal.throwIfAborted();
    const candidates=filterResearch(researchScholarships,{...state,q:''}).filter(row=>!state.savedOnly||saved.includes(row.id));
    const ids=candidates.length?await searchByMeaning(query,candidates,{signal:current.signal}):[];
    if(request===current){semantic={query,ids};status=semanticDone;}
   }catch{if(request===current)status=semanticUnavailable;}
   finally{
    if(request===current){
     request=null;
     if(root.isConnected)render(root.contains(document.activeElement)?document.activeElement.id:null);
    }
   }
  });
  for(const key of ['country','degree','funding','deadline','sort'])root.querySelector('#research-'+key).addEventListener('change',event=>{resetSemantic();state[key]=event.target.value;render('research-'+key);});
  for(const [id,key] of [['no-fee','noFee'],['no-ielts','noIelts'],['saved-only','savedOnly']])root.querySelector('#research-'+id).addEventListener('change',event=>{resetSemantic();state[key]=event.target.checked;render('research-'+id);});
  root.querySelectorAll('[data-research-save]').forEach(button=>button.addEventListener('click',()=>{
   syncSavedScope();
   const id=button.dataset.researchSave;saved=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id];
   storageFailed=!saveResearchIds(storage(),saved);render();notifySaved();
   (root.querySelector(`[data-research-save="${id}"]`)??root.querySelector('#research-saved-only')).focus();
  }));
  // "Review this source" buttons are handled by one delegated listener in
  // main.js, which also serves the scholarship detail page.
  root.querySelector('.ui-more-filters')?.addEventListener('toggle',event=>{state.moreOpen=event.target.open;});
  root.querySelector('#research-reset')?.addEventListener('click',()=>{resetSemantic();Object.assign(state,{q:'',country:'all',degree:'all',funding:'all',deadline:'all',noFee:false,noIelts:false,savedOnly:false});const search=root.querySelector('#research-search');if(search)search.value='';render('research-search');});
  root.querySelector('#research-clear').addEventListener('click',()=>{saved=[];storageFailed=!saveResearchIds(storage(),saved);render('research-saved-only');notifySaved();});
  root.querySelector('#research-export').addEventListener('click',()=>{
   const blob=new Blob([JSON.stringify(exportResearchSaved(saved),null,2)],{type:'application/json'});
   const url=URL.createObjectURL(blob);
   try {const link=document.createElement('a');link.href=url;link.download='bursyar-public-references.json';document.body.append(link);link.click();link.remove();}
   finally {setTimeout(()=>URL.revokeObjectURL(url),1000);}
  });
  if(focusId){const input=root.querySelector('#'+focusId);input?.focus({preventScroll:true});if(selection!==null&&typeof input?.setSelectionRange==='function')input.setSelectionRange(selection,selection);}
 }
 render();
 function refreshSavedScope(){
  syncSavedScope();
  render();
 }
 document.addEventListener('bursyar:research-scope',refreshSavedScope);
 return ()=>{
  document.removeEventListener('bursyar:research-scope',refreshSavedScope);
  resetSemantic();
 };
}
