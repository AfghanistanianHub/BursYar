import {researchNote} from './research-notes.js';
import {ukStudyVisaNotice} from './visa-guidance.js';
import {researchStatusNote,researchStatusText} from './research-status.js';
import {getCurrentAccountId} from './research-account.js';
import {checkedPrograms,currentCheckedPrograms,programWindow,verifiedProgramCopy} from './verified-programs.js';
import {researchScholarships,researchCountries,filterResearch,researchLabel,researchDeadlineState,researchDeadlineOn,researchCheckedOn,researchCheckedBy,researchFreshness,researchApplicantEligibility,researchSourceUrl,loadResearchSaved,saveResearchIds,exportResearchSaved} from './research-catalog.js';
import {researchCopy} from './research-copy.js';
import {searchByMeaning,semanticCopy} from './research-semantic.js';
import {clearSavedSyncMeta,recordSavedLocalChange,syncSavedScholarships} from './saved-sync.js';
import {localizedNumberFormat} from './localized-number.js';
import {formatLocalizedDate} from './localized-date.js';
// Closed rounds stay readable as history, after everything that may still be open.
const closedLast=rows=>[...rows].sort((a,b)=>(researchDeadlineState(a)==='past')-(researchDeadlineState(b)==='past'));
// Format public window and check timestamps in the interface's own numerals and
// date pattern. Stored ISO values and window logic stay unchanged (M52-13).
export function verifiedProgramDates(row, language = 'en'){
 return {
  opens: formatLocalizedDate(row?.window?.opens, language),
  closes: formatLocalizedDate(row?.window?.closes, language),
  checkedAt: formatLocalizedDate(row?.checkedAt, language, {time: true})
 };
}
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Discovery state contains no profile or document data. Keep it across shell
// language rerenders without remounting any analysis/auth workflows on search.
const state={q:'',country:'all',degree:'all',funding:'all',noFee:false,noIelts:false,hidePast:false,savedOnly:false};
let saved=null;
let storageFailed=false;
let savedAccountId;
let savedScopeEpoch=0;
const SAVED_KEY='bursyar:research-saved:v1';
const SYNC_KEY_PREFIX='bursyar:research-saved-sync:v1:account:';
const scopedSavedKey=uid=>uid?`${SAVED_KEY}:account:${encodeURIComponent(uid)}`:SAVED_KEY;
const scopedSyncKey=uid=>uid?`${SYNC_KEY_PREFIX}${encodeURIComponent(uid)}`:null;
if(typeof document!=='undefined')document.addEventListener('bursyar:identity',()=>{syncSavedScope();});
const rawStorage=()=>{try{return globalThis.localStorage??null;}catch{return null;}};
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
 if(uid!==savedAccountId){savedAccountId=uid;savedScopeEpoch++;}
 // localStorage is the shared authoritative copy for this account. Another
 // tab may have saved, removed or discarded records since this module looked,
 // so every read is fresh, including reads before destructive operations.
 saved=loadResearchSaved(storage());
 storageFailed=false;
 return saved;
}
export function getSavedResearchIds(){syncSavedScope();return [...saved];}
// Apply an already-synced account list without marking it as an unsynced local edit.
export function setSavedResearchIds(ids){
 syncSavedScope();
 const next=Array.isArray(ids)?ids.filter(id=>typeof id==='string'&&researchScholarships.some(row=>row.id===id)):[];
 saved=[...new Set(next)];
 storageFailed=!saveResearchIds(storage(),saved);
 notifySaved();
 return [...saved];
}
// Clear the browser-local saved list from any view (the dashboard saved page)
// and keep this module's copy in sync with storage.
export function clearSavedResearch({clearSyncMeta=false,accountId=getCurrentAccountId()}={}){
 if(accountId!==getCurrentAccountId()){
  const local=rawStorage();
  if(accountId&&clearSyncMeta){
   const prefix=key=>key+':account:'+encodeURIComponent(accountId);
   const cleared=saveResearchIds({setItem:(key,value)=>local.setItem(prefix(key),value)},[]);
   clearSavedSyncMeta(local,accountId);return {cleared,saved:[]};
  }
  return {cleared:false,saved:[]};
 }
 syncSavedScope();
 const previous=[...saved];
 saved=[];storageFailed=!saveResearchIds(storage(),saved);
 const uid=getCurrentAccountId();
 if(uid){
  if(clearSyncMeta)clearSavedSyncMeta(rawStorage(),uid);
  else recordSavedLocalChange(rawStorage(),uid,{removed:previous});
 }
 notifySaved();
 return {cleared:!storageFailed,saved:getSavedResearchIds()};
}
export async function syncResearchSaved({accountId=getCurrentAccountId(),request,reconcile=null}={}){
 syncSavedScope();
 const epoch=savedScopeEpoch;
 const allowedIds=researchScholarships.map(row=>row.id);
 return syncSavedScholarships({
  storage:rawStorage(),
  accountId,
  request,
  reconcile,
  allowedIds,
  isCurrent:()=>getCurrentAccountId()===accountId&&epoch===savedScopeEpoch,
  readLocal:()=>getSavedResearchIds(),
  writeLocal:ids=>{if(getCurrentAccountId()!==accountId||epoch!==savedScopeEpoch)return false;setSavedResearchIds(ids);return !storageFailed;}
 });
}
const notifySaved=()=>{if(typeof document!=='undefined')document.dispatchEvent(new Event('bursyar:research-saved'));};
const notifySavedExternal=(accountId,key)=>{if(typeof document!=='undefined')document.dispatchEvent(new CustomEvent('bursyar:research-saved-external',{detail:{accountId,key}}));};
function onSavedStorage(event){
 const uid=getCurrentAccountId();
 const savedKey=scopedSavedKey(uid),syncKey=scopedSyncKey(uid);
 if(event.key!==null&&event.key!==savedKey&&event.key!==syncKey)return;
 const before=saved===null?null:saved.join('|');
 syncSavedScope();
 if(event.key===savedKey||event.key===null){
  const changed=before===null||before!==saved.join('|');
  if(changed)notifySavedExternal(uid,event.key);
  // The local repaint listener only redraws when the list actually changed.
  notifySaved();
 }else if(event.key===syncKey){
  notifySavedExternal(uid,event.key);
 }
}
const savedStorageHost=typeof window!=='undefined'?window:globalThis;
if(typeof savedStorageHost.addEventListener==='function'){
 if(savedStorageHost.__bursyarSavedStorageBound)savedStorageHost.removeEventListener?.('storage',savedStorageHost.__bursyarSavedStorageBound);
 savedStorageHost.__bursyarSavedStorageBound=onSavedStorage;
 savedStorageHost.addEventListener('storage',onSavedStorage);
}
// Another view (the dashboard saved page) can clear the list while this library
// is already mounted. Repaint only when its module copy actually changed, so a
// save click does not lose focus to a redundant re-render.
let repaint=null;
const savedKey=()=>saved===null?'':saved.join('|');
let paintedSaved=null;
if(typeof document!=='undefined')document.addEventListener('bursyar:research-saved',()=>{
 if(repaint&&saved!==null&&savedKey()!==paintedSaved)repaint();
});
export function mountResearchExplorer(root,language='en') {
 if(!root)return;
 repaint=null;
 const lang=researchCopy[language]?language:'en';const t=researchCopy[lang],v=verifiedProgramCopy[lang];
 syncSavedScope();
 const number=localizedNumberFormat(lang);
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

 const supportsFeeFilter=researchScholarships.some(row=>row.feeVerified===true);
 const supportsEnglishFilter=researchScholarships.some(row=>row.englishVerified===true);
 let filtersOpen=null;
 const countActiveFilters=()=>Number(state.country!=='all')+Number(state.degree!=='all')+Number(state.funding!=='all')+Number(state.noFee)+Number(state.noIelts)+Number(state.hidePast)+Number(state.savedOnly);
 const isDesktopFilters=()=>typeof window!=='undefined'&&window.innerWidth>=768;
 function render(focusId=null,selection=null){
  paintedSaved=savedKey();
  // Keep the native search element mounted while filtering. Replacing it on
  // every keystroke breaks IME composition, mobile keyboards and focus.
  const existingSearch=root.querySelector('#research-search');
  const lexical=filterResearch(researchScholarships,state);
  const candidates=semantic?.query===state.q
   ? filterResearch(researchScholarships,{...state,q:''})
   : [];
  const related=(semantic?.ids??[]).map(id=>candidates.find(row=>row.id===id)).filter(Boolean);
  const rows=[...lexical,...related.filter(row=>!lexical.includes(row))].filter(row=>!state.savedOnly||saved.includes(row.id));
  const programs=currentCheckedPrograms();
  const activeFilters=countActiveFilters();
  const drawerOpen=filtersOpen!==null?filtersOpen:(isDesktopFilters()||activeFilters>0);
  const filterSummary=activeFilters?t.filtersActive.replace('{n}',number.format(activeFilters)):t.filtersToggle;
  // Cautions that are true of every listed card are said once above the list;
  // a card keeps only what is particular to it (a closed round, a stale check,
  // a human or eligibility review that differs from the rest).
  const sharedProvenance=rows.length>1&&rows.every(row=>researchCheckedBy(row)==='automated_source_read');
  const sharedEligibility=rows.length>1&&rows.every(row=>researchApplicantEligibility(row)==='unreviewed');
  const sharedNotes=[sharedProvenance&&['provenance',t.checkAutomated],sharedEligibility&&['eligibility',t.eligibilityUnreviewed]].filter(Boolean);
  root.innerHTML=`<section id="research-explorer" class="section" aria-labelledby="research-title">
   <h2 id="research-title">${esc(t.title)}</h2>
   ${programs.length?`<aside class="verified-programs" aria-label="${esc(v.heading)}"><h3>${esc(v.heading)}</h3><p>${esc(v.note)}</p>${programs.map(p=>{const {opens,closes,checkedAt}=verifiedProgramDates(p,lang);return `<article class="scholarship"><h4 class="scholarship-title" lang="en" dir="ltr">${esc(p.title)}</h4><p>${esc(v[programWindow(p)])}</p><p>${esc(v.window)}: <bdi>${esc(opens)} – ${esc(closes)}</bdi> (<bdi lang="en" dir="ltr">${esc(p.window.cutoffPublished)}</bdi>)</p><p>${esc(v.checked)}: <bdi>${esc(checkedAt)}</bdi></p><details><summary>${esc(v.details)}</summary><p lang="en" dir="ltr">${esc(p.funding)}</p><p lang="en" dir="ltr">${esc(p.conditions)}</p></details><div class="card-bottom"><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(v.source)}</a><button type="button" data-verified-prepare="${esc(p.id)}">${esc(v.prepare)}</button></div></article>`;}).join('')}</aside>`:''}
   <p class="research-notice">${esc(t.notice)}</p>
   <div class="research-search-bar"><label class="research-search-label" for="research-search"><span>${esc(t.search)}</span><input id="research-search" type="search" dir="auto" value="${esc(state.q)}" autocomplete="off"></label></div>
   ${semanticEnabled?`<button type="button" class="text-button" aria-describedby="research-semantic-status" id="research-semantic" ${request||state.q.trim().length<3?'disabled':''}>${esc(semanticLabel)}</button><p id="research-semantic-status" role="status">${esc(status)}</p>`:''}
   <div class="research-toolbar"><p class="research-count" role="status">${esc(t.count)}: <bdi>${number.format(rows.length)}</bdi> · ${esc(t.savedCount)}: <bdi>${number.format(saved.length)}</bdi></p>${activeFilters?`<button type="button" class="text-button research-reset-inline" id="research-reset-filters">${esc(t.resetFilters)}</button>`:''}</div>
   <details class="research-filter-drawer" id="research-filter-drawer" ${drawerOpen?'open':''}>
    <summary class="research-filter-summary" data-active-count="${activeFilters}"><span class="research-filter-summary-label">${esc(filterSummary)}</span>${activeFilters?`<span class="research-active-badge" aria-hidden="true">${number.format(activeFilters)}</span>`:''}</summary>
    <div class="research-filter-panel">
     <div class="filters research-filters">
      <label for="research-country">${esc(t.country)}<select id="research-country"><option value="all">${esc(t.allCountries)}</option>${countries.map(country=>`<option value="${esc(country)}" ${country===state.country?'selected':''}>${esc(researchLabel(country,lang))}</option>`).join('')}</select></label>
      <label for="research-degree">${esc(t.degree)}<select id="research-degree"><option value="all">${esc(t.allDegrees)}</option>${['bachelor','master','phd'].map(degree=>`<option value="${degree}" ${degree===state.degree?'selected':''}>${esc(researchLabel(degree,lang))}</option>`).join('')}</select></label>
      <label for="research-funding">${esc(t.funding)}<select id="research-funding"><option value="all">${esc(t.allFunding)}</option>${[['full','fullFunding'],['partial','partialFunding'],['unknown','unknownFunding']].map(([value,label])=>`<option value="${value}" ${state.funding===value?'selected':''}>${esc(t[label])}</option>`).join('')}</select></label>
     </div>
     <div class="research-toggles">${[['no-fee','noFee',supportsFeeFilter],['no-ielts','noIelts',supportsEnglishFilter],['hide-past','hidePast',true],['saved-only','savedOnly',true]].filter(([, ,supported])=>supported).map(([id,key])=>`<label><input id="research-${id}" type="checkbox" ${state[key]?'checked':''}> ${esc(t[key])}</label>`).join('')}</div>
     ${supportsFeeFilter||supportsEnglishFilter?`<p class="muted research-filters-note">${esc(t.filtersNote)}</p>`:''}
    </div>
   </details>
   <p class="research-storage-error" role="status">${storageFailed?esc(t.storageError):''}</p>
   ${sharedNotes.length?`<ul class="research-shared-cautions" aria-label="${esc(t.notice)}">${sharedNotes.map(([kind,text])=>`<li class="research-${kind}">${esc(text)}</li>`).join('')}</ul>`:''}
   <div class="listing">${closedLast(rows).map(row=>{
    const source=researchSourceUrl(row.sourceUrl);const deadline=researchDeadlineOn(row);const deadlineState=researchDeadlineState(row);const eligibility=researchApplicantEligibility(row);const checkedOn=researchCheckedOn(row);const checkedBy=researchCheckedBy(row);const freshness=researchFreshness(row);
    const deadlineNote=t[deadlineState==='past'?'past':deadlineState==='unknown'?'unknown':'unconfirmed'];
    const eligibilityNote=t[eligibility==='applicant_eligible'?'eligibilityEligible':eligibility==='applicant_restricted'?'eligibilityRestricted':'eligibilityUnreviewed'];
    // Every safeguard stays on every card; they are grouped as one caution list
    // instead of loose paragraphs so they read as a set, not as body copy. An
    // empty list is never rendered, so no blank caution bar can remain (M52-01).
    const cautions=[];
    const visaNotice=ukStudyVisaNotice(row.id,lang);
    if(visaNotice)cautions.push(`<li class="uk-study-visa-notice">${esc(visaNotice.text)} <a href="${esc(visaNotice.url)}" target="_blank" rel="noopener noreferrer">${esc(visaNotice.label)}</a></li>`);
    if(deadlineState==='past')cautions.push(`<li class="research-round-closed" data-round="closed">${esc(researchStatusText('roundClosed',lang))}</li>`);
    if(freshness==='stale')cautions.push(`<li class="research-freshness" data-freshness="stale">${esc(t.checkStale)}</li>`);
    if(checkedBy&&!sharedProvenance)cautions.push(`<li class="research-provenance" data-checked-by="${esc(checkedBy)}">${esc(checkedBy==='automated_source_read'?t.checkAutomated:t.checkHuman)}</li>`);
    if(!sharedEligibility)cautions.push(`<li class="research-eligibility" data-eligibility="${esc(eligibility)}">${esc(eligibilityNote)}</li>`);
    return `<article class="scholarship research-card"><p class="research-card-meta">${esc(researchLabel(row.country,lang))} · ${row.degrees.length?row.degrees.map(d=>esc(researchLabel(d,lang))).join(' / '):esc(t.degreeUnknown)}</p><h3 class="scholarship-title" lang="en" dir="ltr">${esc(row.title)}</h3><p class="research-card-provider" lang="en" dir="ltr">${esc(row.provider)}</p><p class="research-card-tags"><span class="pill">${esc(t.needsReview)}</span><span>${esc(t[row.funding==='full'?'fullFunding':row.funding==='partial'?'partialFunding':'unknownFunding'])}</span></p>${researchNote(row.id,lang)?`<p class="research-card-note">${esc(researchNote(row.id,lang))}</p>`:''}${researchStatusNote(row.id,lang)?`<p class="research-card-note">${esc(researchStatusNote(row.id,lang))}</p>`:''}<p class="research-card-dates"><span>${esc(t.checked)}: <bdi>${esc(checkedOn?formatLocalizedDate(checkedOn,lang):t.unknown)}</bdi></span><span>${esc(t.deadline)}: <bdi>${esc(deadline?formatLocalizedDate(deadline,lang):t.unknown)}</bdi>${deadline?` · ${esc(deadlineNote)}`:''}</span></p>${cautions.length?`<ul class="research-cautions">${cautions.join('')}</ul>`:''}<div class="card-bottom">${source?`<a href="${esc(source)}" target="_blank" rel="noopener noreferrer">${esc(t.source)}</a>`:''}<span class="research-card-buttons"><button type="button" class="secondary" data-research-save="${esc(row.id)}" aria-pressed="${saved.includes(row.id)}">${esc(saved.includes(row.id)?t.remove:t.save)}</button>${source?`<button type="button" data-research-prepare="${esc(row.id)}">${esc(t.prepare)}</button>`:''}</span></div></article>`;
   }).join('')}</div>${rows.length?'':`<p class="empty-note">${esc(t.empty)}</p>`}
   <div class="research-footer-bar"><div class="research-actions secondary-actions"><button class="text-button" id="research-export" type="button" ${saved.length?'':'disabled'}>${esc(t.export)}</button><button class="text-button danger" id="research-clear" type="button" ${saved.length?'':'disabled'}>${esc(t.clear)}</button></div><p class="research-storage-note">${esc(t.storageNote)}</p></div></section>`;
  const newSearch=root.querySelector('#research-search');
  if(existingSearch){newSearch.replaceWith(existingSearch);existingSearch.value=state.q;existingSearch.setAttribute('aria-label',t.search);existingSearch.setAttribute('dir','auto');}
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
  const drawer=root.querySelector('#research-filter-drawer');
  drawer?.addEventListener('toggle',()=>{filtersOpen=drawer.open;});
  root.querySelector('#research-reset-filters')?.addEventListener('click',()=>{
   resetSemantic();
   state.country='all';state.degree='all';state.funding='all';state.noFee=false;state.noIelts=false;state.hidePast=false;state.savedOnly=false;
   render('research-search');
  });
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
  for(const key of ['country','degree','funding'])root.querySelector('#research-'+key).addEventListener('change',event=>{resetSemantic();state[key]=event.target.value;render('research-'+key);});
  for(const [id,key] of [['no-fee','noFee'],['no-ielts','noIelts'],['hide-past','hidePast'],['saved-only','savedOnly']])root.querySelector('#research-'+id)?.addEventListener('change',event=>{resetSemantic();state[key]=event.target.checked;render('research-'+id);});
  root.querySelectorAll('[data-research-save]').forEach(button=>button.addEventListener('click',()=>{
   syncSavedScope();
   const id=button.dataset.researchSave,wasSaved=saved.includes(id);saved=wasSaved?saved.filter(x=>x!==id):[...saved,id];
   storageFailed=!saveResearchIds(storage(),saved);
   const uid=getCurrentAccountId();if(uid)recordSavedLocalChange(rawStorage(),uid,wasSaved?{removed:[id]}:{added:[id]});
   render();notifySaved();
   (root.querySelector(`[data-research-save="${id}"]`)??root.querySelector('#research-saved-only')??root.querySelector('#research-search')).focus();
  }));
  root.querySelectorAll('[data-research-prepare], [data-verified-prepare]').forEach(button=>button.addEventListener('click',()=>{
   const row=[...researchScholarships,...checkedPrograms].find(item=>item.id===(button.dataset.researchPrepare??button.dataset.verifiedPrepare));
   const url=researchSourceUrl(row?.sourceUrl);
   if(url)document.dispatchEvent(new CustomEvent('bursyar:review-public-source',{detail:url}));
  }));
  root.querySelector('#research-clear').addEventListener('click',()=>{
   syncSavedScope();
   const previous=[...saved];
   saved=[];storageFailed=!saveResearchIds(storage(),saved);
   const uid=getCurrentAccountId();if(uid)recordSavedLocalChange(rawStorage(),uid,{removed:previous});
   render(root.querySelector('#research-filter-drawer')?.open?'research-saved-only':'research-search');notifySaved();
  });
  root.querySelector('#research-export').addEventListener('click',()=>{
   const blob=new Blob([JSON.stringify(exportResearchSaved(saved),null,2)],{type:'application/json'});
   const url=URL.createObjectURL(blob);
   try {const link=document.createElement('a');link.href=url;link.download='bursyar-public-references.json';document.body.append(link);link.click();link.remove();}
   finally {setTimeout(()=>URL.revokeObjectURL(url),1000);}
  });
  if(focusId){const input=root.querySelector('#'+focusId);input?.focus({preventScroll:true});if(selection!==null&&typeof input?.setSelectionRange==='function')input.setSelectionRange(selection,selection);}
 }
 repaint=()=>{if(root.isConnected&&saved!==null)render();};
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
