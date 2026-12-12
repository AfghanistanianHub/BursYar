import {heroInstrument} from './hero-instrument.js';
import {homeCopy} from './home-copy.js';
import {researchScholarships, researchLabel, researchSourceUrl} from './research-catalog.js';
import {taskRouteHref} from './task-routes.js';
import {localizedCountry, localizedLevel} from './catalog.js';

// The homepage shell: one narrative from document to decision. It receives the
// localized tables render() already owns so a language switch rebuilds the same
// structure with different words, never a different app. Every chapter carries the
// same three graphic ideas — the sheet, the hairline route and the verdict — so the
// page reads as one instrument rather than a stack of panels.
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

const arrow = '<span aria-hidden="true">↗</span>';

const stepArt = {
 document: '<svg viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M10 6h16l8 8v24H10z"/><path d="M26 6v8h8"/><path d="M15 20h14M15 25h14M15 30h9"/></svg>',
 evidence: '<svg viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M8 12h28M8 22h18M8 32h12"/><path d="M28 24l6 6-6 6" stroke-linecap="round"/><path d="M34 30H20"/></svg>',
 requirement: '<svg viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="13" r="4"/><circle cx="11" cy="24" r="4"/><circle cx="11" cy="35" r="4"/><path d="M20 13h15M20 24h15M20 35h9"/></svg>',
 route: '<svg viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 22h9c6 0 6-10 12-10h7M17 22c6 0 6 10 12 10h7"/><path d="M32 8l4 4-4 4M32 28l4 4-4 4"/></svg>'
};

// The fictional transcript and its two sample outcomes. It is the hero's
// picture of the product: one document, read into evidence, branching into a
// met and an unknown requirement. Decorative; the caption says it is fictional.
function evidenceVisual({storyCopy, documentCopy, footnote, language}) {
 const v0Copy = {
  en:{document:'YOUR DOCUMENT',requirement:'REQUIREMENT',path:'YOUR SCHOLARSHIP PATH',ready:'Ready',overview:'Readiness overview',scholarship:'Scholarship readiness',requirements:'Requirement status',reviewed:'3 reviewed',missing:'Missing',unclear:'Unclear',needsReview:'Needs review',evidenceUnavailable:'Evidence unavailable',based:'Based on provided information and criteria'},
  fa:{document:'سند شما',requirement:'شرط',path:'مسیر بورس شما',ready:'آماده',overview:'نمای کلی آمادگی',scholarship:'آمادگی برای بورس',requirements:'وضعیت شرایط',reviewed:'۳ بازبینی‌شده',missing:'مفقود',unclear:'نامعلوم',needsReview:'نیاز به بازبینی',evidenceUnavailable:'مدرک در دسترس نیست',based:'بر اساس اطلاعات و معیارهای ارائه‌شده'},
  ps:{document:'ستاسو سند',requirement:'شرط',path:'ستاسو د بورس لاره',ready:'چمتو',overview:'د چمتووالی کتنه',scholarship:'د بورس چمتووالی',requirements:'د شرایطو وضعیت',reviewed:'۳ بازبینی‌شوی',missing:'نشته',unclear:'ناڅرګند',needsReview:'بیاکتنه ته اړتیا',evidenceUnavailable:'ثبوت موجود نه دی',based:'د ورکړل شویو معلوماتو او معیارونو پر اساس'}
 }[language] ?? {
  document:'YOUR DOCUMENT',requirement:'REQUIREMENT',path:'YOUR SCHOLARSHIP PATH',ready:'Ready',overview:'Readiness overview',scholarship:'Scholarship readiness',requirements:'Requirement status',reviewed:'3 reviewed',missing:'Missing',unclear:'Unclear',needsReview:'Needs review',evidenceUnavailable:'Evidence unavailable',based:'Based on provided information and criteria'
 };
 return `<figure class="bx-hero-visual" aria-label="${esc(footnote)}">
 <div class="v0-story-visual" aria-hidden="true">
  <div class="v0-grid"></div>
  <div class="v0-orbit v0-orbit-a"></div><div class="v0-orbit v0-orbit-b"></div>
  <div class="v0-line v0-line-a"></div><div class="v0-line v0-line-b"></div><div class="v0-line v0-line-c"></div><div class="v0-line v0-line-d"></div>
  <div class="v0-float v0-float-a"><div class="v0-float-icon">${esc(documentCopy.award.charAt(0))}</div><div class="v0-float-copy"><span>${esc(v0Copy.document)}</span><strong>${esc(documentCopy.award)}</strong></div></div>
  <div class="v0-float v0-float-b"><div class="v0-float-icon">${esc(documentCopy.gpa.charAt(0))}</div><div class="v0-float-copy"><span>${esc(v0Copy.document)}</span><strong>${esc(documentCopy.gpa)}</strong></div></div>
  <div class="v0-float v0-float-c"><div class="v0-float-icon">✓</div><div class="v0-float-copy"><span>${esc(v0Copy.requirement)}</span><strong>${esc(storyCopy.degree)}</strong></div></div>
  <div class="v0-card">
   <div class="v0-card-top"><div class="v0-brand"><span class="v0-brand-mark">✳</span><span>${esc(v0Copy.overview)}<small>${esc(v0Copy.scholarship)}</small></span></div></div>
   <div class="v0-card-body"><div class="v0-card-intro"><div><span class="v0-overline">${esc(v0Copy.path)}</span><h3>${esc(storyCopy.degree)}</h3><p>${esc(storyCopy.outcome)}</p></div><div class="v0-ring"><span><b>87%</b>${esc(v0Copy.ready)}</span></div></div><div class="v0-divider"></div><div class="v0-status-head"><span>${esc(v0Copy.requirements)}</span><span>${esc(v0Copy.reviewed)}</span></div><div class="v0-status-list">
    <div class="v0-status-row"><span class="v0-status-icon met">✓</span><span class="v0-status-text">${esc(documentCopy.award)}<small>${esc(storyCopy.met)}</small></span><span class="v0-status-pill met">${esc(storyCopy.met)}</span></div>
    <div class="v0-status-row"><span class="v0-status-icon missing">×</span><span class="v0-status-text">${esc(storyCopy.language)}<small>${esc(v0Copy.evidenceUnavailable)}</small></span><span class="v0-status-pill missing">${esc(v0Copy.missing)}</span></div>
    <div class="v0-status-row"><span class="v0-status-icon unclear">?</span><span class="v0-status-text">GPA<small>${esc(v0Copy.needsReview)}</small></span><span class="v0-status-pill unclear">${esc(v0Copy.unclear)}</span></div>
   </div></div>
   <div class="v0-card-bottom"><span>${esc(v0Copy.based)}</span><span aria-hidden="true">→</span></div>
  </div>
  <div class="v0-caption"><span class="v0-caption-dot"></span>FROM INFORMATION TO CLARITY</div><div class="v0-index">01 / 04</div>
 </div>
 <figcaption class="by-story-footnote">${esc(footnote)}</figcaption>
</figure>`;
}

// How it works: four steps across the page and one working sample on request.
// The hero already shows the outcome, so this section explains the stages and
// lets the reader try them; it repeats neither the start actions nor the art.
function walkthroughSection({state, copy, welcome}) {
 const arts = ['document', 'evidence', 'requirement', 'route'];
 return `<section class="guided-entry bx-section bx-walkthrough" id="getting-started" aria-labelledby="guided-entry-heading">
 <div class="bx-inner">
 <div class="bx-walk-head">
  <div><p class="bx-eyebrow">${esc(copy.chain.eyebrow)}</p>
  <h2 id="guided-entry-heading">${esc(copy.chain.title)}</h2></div>
  <p class="bx-walk-lead">${esc(copy.story.lead)}</p>
 </div>
 <ol class="bx-walk-steps">
  ${copy.chain.steps.map(([index, title, note], i) => `<li><span class="bx-step-art" aria-hidden="true">${stepArt[arts[i]]}</span><span class="bx-walk-step-copy"><span class="bx-walk-index">${esc(index)}</span><strong>${esc(title)}</strong><span>${esc(note)}</span></span></li>`).join('')}
 </ol>
 <div class="bx-walk-foot">
  <details class="bx-sample-demo"><summary>${esc(copy.story.cta)}</summary>${heroInstrument(state.language)}</details>
  <details class="trust-explainer" id="trust-explainer">
   <summary>${esc(state.language === 'fa' ? 'چطور می‌توانم به این نتیجه‌ها اعتماد کنم؟' : state.language === 'ps' ? 'پر دغو پایلو څنګه باور وکړم؟' : 'How can I trust these results?')}</summary>
   <div class="trust-body">
    <p class="trust-intro">${esc(welcome.trustIntro)}</p>
    <div class="trust-columns" role="list">
     ${[[welcome.trustSource, welcome.trustSourceNote, 'source'], [welcome.trustAi, welcome.trustAiNote, 'interpretation'], [welcome.trustHuman, welcome.trustHumanNote, 'human']].map(([title, note, kind]) => `<div class="trust-cell" role="listitem"><span class="trust-pill" data-kind="${kind}">${esc(title)}</span><p>${esc(note)}</p></div>`).join('')}
    </div>
    <div class="trust-states" role="list">
     ${[[welcome.trustMet, welcome.trustMetNote, 'met'], [welcome.trustNotMet, welcome.trustNotMetNote, 'not_met'], [welcome.trustUnknown, welcome.trustUnknownNote, 'unknown']].map(([title, note, kind]) => `<div class="trust-state" role="listitem"><span class="trust-verdict" data-status="${kind}">${esc(title)}</span><span>${esc(note)}</span></div>`).join('')}
    </div>
    <p class="trust-offline">${esc(welcome.trustOffline)}</p>
   </div>
  </details>
 </div>
 </div>
</section>`;
}

// The single discovery section: three catalogue leads across the page and one
// link to the full explorer, which lives in the tools view (#/find).
function opportunitySection({copy, state}) {
 return `<section class="editorial-selected bx-section" id="editorial-selected" aria-labelledby="editorial-selected-heading">
 <div class="bx-inner">
 <div class="editorial-selected-heading">
  <div><p class="bx-eyebrow">${esc(copy.opportunities.label)}</p>
  <h2 id="editorial-selected-heading">${esc(copy.opportunities.title)}</h2>
  <p class="editorial-research-disclaimer">${esc(copy.opportunities.note)}</p></div>
  <a class="editorial-browse-all" href="${taskRouteHref('find')}" data-task-route="find">${esc(copy.opportunities.browse)} ${arrow}</a>
 </div>
 <div class="editorial-opportunities">
 ${researchScholarships.slice(0, 3).map((row, i) => {
  const source = researchSourceUrl(row.sourceUrl);
  return `<article class="editorial-opportunity">
    <span class="editorial-opportunity-num">${String(i + 1).padStart(2, '0')}</span>
    <p class="editorial-opportunity-meta">${esc(researchLabel(row.country, state.language))} · ${esc(row.degrees.map((degree) => researchLabel(degree, state.language)).join(' / '))}</p>
    <h3 dir="auto">${esc(row.title)}</h3>
    <p class="editorial-opportunity-provider" dir="auto">${esc(row.provider)}</p>
    <p class="editorial-opportunity-compare">${esc(copy.opportunities.compare)}</p>
    <a class="editorial-opportunity-source" href="${esc(source ?? '#research-explorer')}" ${source ? 'target="_blank" rel="noopener noreferrer"' : 'data-open=".resources"'}>${esc(copy.opportunities.open)} ${arrow}</a>
   </article>`;
 }).join('')}
 </div>
 </div>
</section>`;
}

// The research library: the full explorer, the sample records and the method.
function researchLibrary({copy, state, t, ed}) {
 return `<details class="resources" id="resources"><summary>${esc(copy.resources.open)}</summary><div id="research-explorer-mount"></div><section id="explore" class="section"><div class="section-top"><div><p class="eyebrow">${esc(ed.scholarships)}</p><h2>${esc(t.scholarships)}</h2></div><span class="sample-note">${esc(t.demo)}</span></div><div class="filters"><label><span class="sr-only">${esc(t.search)}</span><input id="search" type="search" value="${esc(state.q)}" placeholder="${esc(t.search)}" autocomplete="off"></label><label><span class="sr-only">${esc(t.country)}</span><select id="country"><option value="all">${esc(t.allCountries)}</option>${['Canada', 'Germany', 'Japan'].map((x) => `<option value="${x}" ${state.country === x ? 'selected' : ''}>${esc(localizedCountry(x, state.language))}</option>`).join('')}</select></label><label><span class="sr-only">${esc(t.degree)}</span><select id="level"><option value="all">${esc(t.allLevels)}</option>${['Undergraduate', 'Masters', 'PhD'].map((x) => `<option value="${x}" ${state.level === x ? 'selected' : ''}>${esc(localizedLevel(x, state.language))}</option>`).join('')}</select></label></div><div id="sample-results"><p class="count" role="status"></p><div id="sample-listing"></div></div><div id="detail" aria-live="polite"></div></section><section class="section about" id="about"><p class="eyebrow">${esc(ed.about)}</p><h2>${esc(t.missionTitle)}</h2><p>${esc(t.missionCopy)}</p></section></details>`;
}

// The tools view. It is not part of the homepage: main.js shows it in place of
// the homepage sections when a task route (#/find, #/check, #/prepare) or a
// link to one of its tools is opened, and returns to the homepage otherwise.
function workbenchSection({copy, welcome, analysisWorkspaceCopy, state, j, t, pathfinder, library}) {
 return `<section class="bx-section bx-workspace" id="tools" aria-labelledby="bx-workbench-title">
 <div class="bx-inner">
  <a class="bx-tools-back" href="#top">${esc(copy.toolsBack)}</a>
  <div class="bx-section-head">
   <div><p class="bx-eyebrow">${esc(copy.workbench.eyebrow)}</p><h2 id="bx-workbench-title">${esc(copy.workbench.title)}</h2></div>
   <p class="bx-lead">${esc(copy.workbench.lead)} ${esc(copy.workbench.toolsNote)}</p>
  </div>
  <div class="bx-workbench">
   <details class="journey-more"><summary>${esc(copy.workbench.guidance)}</summary><div id="journey-nav-mount"></div><section id="workspace-overview" aria-label="${esc(t.brand)}"></section></details>
   <details class="guided-demo" id="guided-demo"><summary>${esc(copy.workbench.example)}</summary><p class="guided-demo-note">${esc(welcome.demoNote)}</p><section id="analysis-workspace" aria-label="${esc((analysisWorkspaceCopy[state.language] ?? analysisWorkspaceCopy.en).title)}"></section></details>
   <details class="assistant" id="assistant"><summary>${esc(copy.workbench.source)}</summary><div class="bx-assistant-body"><h2 id="assistant-heading">${esc(welcome.understand)}</h2><p class="assistant-copy">${esc(welcome.understandNote)}</p><form id="analyze-form"><div id="source-entry"></div><div id="source-text" hidden><label for="requirements">${esc(t.inputLabel)}</label><textarea id="requirements" minlength="30" maxlength="12000" placeholder="${esc(t.inputPlaceholder)}" required rows="7" dir="auto"></textarea></div><div id="analysis-consent" hidden><button type="submit" class="primary-link">${esc(t.translate)}</button></div><section id="requirements-step" hidden><h2 tabindex="-1">${'2'} · ${esc(j.requirements)}</h2><div role="status" id="analysis-result" class="status" hidden></div><a class="next-link" href="#eligibility-mount" data-open="#eligibility-example">${esc(j.eligibility)}</a></section></form></div></details>
   <div id="local-workflow-mount"></div>
   <div id="eligibility-mount"></div>
   ${pathfinder}
   <details class="workspace"><summary>${esc(copy.workbench.setup)}</summary><div id="profile-mount"></div><div id="academic-evidence-mount"></div><div id="documents-mount"></div></details>
   ${library}
  </div>
 </div>
</section>`;
}

// PathFinder lives with the other workspace tools. The live next-step result
// comes first; main.js opens this panel when an assessment writes into it.
function pathfinderPanel({copy, pathUI, fmt, j, legend, language}) {
 const mapLabel = {en:"View pathway map",fa:"دیدن نقشهٔ مسیر",ps:"د لارې نقشه وګورئ"}[language];
 const outcomeHrefs = ['#research-explorer-mount', '#documents-mount', '#research-explorer-mount'];
 const outcomeOpen = ['.resources', '.workspace', '.resources'];
 return `<details class="pathfinder-dashboard pathfinder-panel" id="pathfinder">
 <summary>${esc(copy.pathfinder.eyebrow)} · ${esc(copy.pathfinder.next)}</summary>
 <div class="pathfinder-panel-body">
 <div class="pathfinder-live">
  <section id="next-steps"><h2>${fmt.format(4)} · ${esc(j.next)}</h2><div id="next-actions"><p class="empty-note">${esc(copy.pathfinder.empty)} <a href="#assistant">${esc(copy.pathfinder.emptyCta)}</a></p></div><p>${esc(copy.pathfinder.checkNote)}</p></section>
 </div>
  <div class="pathfinder-intro"><h3 id="pathfinder-dashboard-title">${esc(copy.pathfinder.title)}</h3><p class="bx-note">${esc(copy.pathfinder.note)}</p></div>
 <div class="pf-board">
  <div class="pf-stages">
   <p class="bx-eyebrow">${esc(copy.pathfinder.legendTitle)}</p>
   <ol class="pathfinder-timeline">
    ${pathUI.steps.map((step, i) => `<li><a href="${['#research-explorer-mount', '#documents-mount', '#eligibility-mount', '#research-explorer-mount', '#next-steps'][i]}" ${i < 4 ? `data-open="${['.resources', '.workspace', '#eligibility-example', '.resources'][i]}"` : ''}><span class="pathfinder-index">${fmt.format(i + 1)}</span><span class="pathfinder-step-copy"><strong>${esc(step[0])}</strong><small>${esc(step[1])}</small></span></a></li>`).join('')}
   </ol>
  </div>
  <ul class="pf-outcomes" aria-label="${esc(copy.pathfinder.legendTitle)}">
   ${copy.pathfinder.outcomes.map(([status, title, note], i) => `<li class="pf-outcome" data-status="${status}">
     <span class="pf-outcome-node" aria-hidden="true"></span>
     <span class="pf-outcome-head"><span class="bx-status" data-status="${status}">${esc(status === 'met' ? (legend.met ?? 'Met') : status === 'not_met' ? (legend.notMet ?? 'Not met') : (legend.unknown ?? 'Unknown'))}</span><strong>${esc(title)}</strong></span>
     <p>${esc(note)}</p>
     <a href="${outcomeHrefs[i]}" data-open="${outcomeOpen[i]}">${esc(copy.pathfinder.outcomeCta[i])} <span aria-hidden="true">↗</span></a>
    </li>`).join('')}
  </ul>
 </div>
 <details class="pathfinder-map"><summary>${esc(mapLabel)}</summary><div class="pathfinder-map-canvas"></div></details>
</div>
</details>`;
}

function footer({copy, t, ed}) {
 return `<footer class="bx-footer"><div class="bx-footer-grid">
  <div class="bx-footer-brand"><strong>${esc(t.brand)}</strong><p>${esc(copy.footer.tagline)}</p><p class="bx-note">${esc(copy.footer.privacyNote)}</p></div>
  <div><h2>${esc(copy.footer.explore)}</h2><ul><li><a href="${taskRouteHref('find')}">${esc(ed.scholarships)}</a></li><li><a href="${taskRouteHref('check')}">${esc(ed.check)}</a></li><li><a href="#getting-started">${esc(copy.chain.start)}</a></li></ul></div>
  <div><h2>${esc(copy.footer.trust)}</h2><ul><li><a href="#trust-explainer">${esc(copy.footer.howItWorks)}</a></li><li><a href="#editorial-selected">${esc(copy.footer.sources)}</a></li><li><a href="#about" data-open=".resources">${esc(copy.footer.privacy)}</a></li></ul></div>
  <div><h2>${esc(copy.footer.account)}</h2><ul><li><a href="${taskRouteHref('prepare')}">${esc(copy.footer.signIn)}</a></li><li><a href="#dashboard">${esc(copy.footer.dashboard)}</a></li></ul></div>
 </div><div class="bx-footer-base"><span>${esc(copy.footer.rights)}</span><span>${esc(t.footnote)}</span></div></footer>`;
}

export function homeShell({state, translations, ed, dashboardCopy, journeyCopy, analysisWorkspaceCopy, fmt, trustCopy, storyCopy, documentCopy, pathUI, welcome}) {
 const t = translations[state.language];
 const j = journeyCopy[state.language];
 const copy = homeCopy[state.language] ?? homeCopy.en;
 const startLabel = state.language === 'fa' ? 'شروع' : state.language === 'ps' ? 'پیل' : 'Get started';
 // One link per task route, so no two header links open the same panel.
 const navTasks = [['find', ed.scholarships], ['check', ed.check], ['prepare', ed.prepare]];
 const navLabel = state.language === 'fa' ? 'ناوبری اصلی' : state.language === 'ps' ? 'اصلي تګلاره' : 'Main navigation';
 const localizedWelcome = {
  ...welcome,
  demoNote: welcome.demoNote,
  trustIntro: trustCopy.intro,
  trustSource: trustCopy.source, trustSourceNote: trustCopy.sourceNote,
  trustAi: trustCopy.ai, trustAiNote: trustCopy.aiNote,
  trustHuman: trustCopy.human, trustHumanNote: trustCopy.humanNote,
  trustMet: trustCopy.met, trustMetNote: trustCopy.metNote,
  trustNotMet: trustCopy.notMet, trustNotMetNote: trustCopy.notMetNote,
  trustUnknown: trustCopy.unknown, trustUnknownNote: trustCopy.unknownNote,
  trustOffline: trustCopy.offline
 };
 return `<div class="site"><a class="skip-link" href="#top">${esc(t.skipToContent)}</a>
<header class="header">
 <a class="logo" href="#top" aria-label="${esc(t.brand)}"><span class="logo-mark" aria-hidden="true"><svg viewBox="0 0 42 42" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"><path d="M21 34c-6-5-11-5-17-4V11c7-1 12 1 17 5 5-4 10-6 17-5v19c-6-1-11-1-17 4Z"/><path d="M21 16v18M6 33c7-1 11 0 15 3 4-3 8-4 15-3"/><path d="M21 4a7 7 0 0 0-7 7c0 5 7 11 7 11s7-6 7-11a7 7 0 0 0-7-7Z"/><circle cx="21" cy="11" r="2.5"/></svg></span><span>${esc(t.brand)}</span></a>
 <nav class="editorial-nav" aria-label="${esc(navLabel)}">${navTasks.map(([route,label])=>`<a href="${taskRouteHref(route)}" data-task-route="${route}">${esc(label)}</a>`).join('')}<a href="#about" data-open=".resources">${esc(ed.about)}</a></nav>
 <details class="bx-menu"><summary aria-label="${esc(navLabel)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></summary><nav class="bx-menu-panel" aria-label="${esc(navLabel)}">${navTasks.map(([route,label])=>`<a href="${taskRouteHref(route)}" data-task-route="${route}">${esc(label)}</a>`).join('')}<a href="#about" data-open=".resources">${esc(ed.about)}</a><a href="#getting-started">${esc(startLabel)}</a></nav></details>
 <a class="dashboard-entry" id="dashboard-entry" href="#dashboard" hidden>${esc(dashboardCopy[state.language].home)}</a>
 <div class="header-tools">
  <details class="account"><summary>${esc(j.account)}</summary><dialog class="account-dialog" aria-labelledby="account-dialog-title"><h2 id="account-dialog-title"></h2><div id="account-controls"></div><form method="dialog"><button class="bx-auth-browse" type="submit"></button></form></dialog></details>
  <label class="language"><span class="sr-only">${esc(t.language)}</span><select id="language" aria-label="${esc(t.language)}"><option value="en" ${state.language === 'en' ? 'selected' : ''}>English</option><option value="fa" ${state.language === 'fa' ? 'selected' : ''}>فارسی</option><option value="ps" ${state.language === 'ps' ? 'selected' : ''}>پښتو</option></select></label>
  <a class="header-start primary-link" href="#documents-mount" data-open=".workspace">${esc(startLabel)}</a>
 </div>
</header>
<main id="top" tabindex="-1">
 <section class="hero bx-hero" aria-labelledby="bx-hero-title">
  <div class="bx-hero-inner">
   <div class="hero-copy bx-hero-copy">
    <p class="bx-eyebrow">${esc(copy.kicker)}</p>
    <h1 id="bx-hero-title">${ed.headlineHtml}</h1>
    <p class="bx-lead">${esc(ed.lead)}</p>
    <div class="hero-actions"><a class="primary-link" href="#documents-mount" data-open=".workspace">${esc(j.startDocuments)}</a><a class="primary-link secondary" href="#research-explorer-mount" data-open=".resources">${esc(ed.explore)} <span aria-hidden="true">↗&#xfe0e;</span></a></div>
    <p class="bx-hero-note">${esc(copy.heroNote)}</p>
   </div>
   ${evidenceVisual({storyCopy, documentCopy, footnote: copy.story.footnote, language: state.language})}
  </div>
 </section>
 ${walkthroughSection({state, copy, welcome: localizedWelcome})}
 ${opportunitySection({copy, state})}
 ${workbenchSection({copy, welcome: localizedWelcome, analysisWorkspaceCopy, state, j, t, library: researchLibrary({copy, state, t, ed}), pathfinder: pathfinderPanel({copy, pathUI, fmt, j, language:state.language, legend: {met: trustCopy.met, notMet: trustCopy.notMet, unknown: trustCopy.unknown}})})}
</main>
${footer({copy, t, ed})}
</div>
<div id="student-dashboard" hidden></div>`;
}
