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

// One walkthrough replaces the former route, evidence-story and discovery
// scenes, which each re-explained document → evidence → requirement → verdict.
// The fictional transcript illustration and its scroll motion stay; the detailed
// fictional example and the verdict explainer open on request.
function walkthroughSection({state, copy, storyCopy, documentCopy, welcome}) {
 const optionNotes = copy.chain.options;
 const arts = ['document', 'evidence', 'requirement', 'route'];
 return `<section class="guided-entry by-story-scene bx-walkthrough" id="getting-started" aria-labelledby="guided-entry-heading">
 <div class="by-story-scene-copy">
  <p class="by-story-eyebrow bx-eyebrow">${esc(copy.chain.eyebrow)}</p>
  <h2 id="guided-entry-heading">${esc(copy.chain.title)}</h2>
  <p class="bx-walk-lead">${esc(copy.story.lead)}</p>
  <ol class="bx-walk-steps">
   ${copy.chain.steps.map(([index, title, note], i) => `<li><span class="bx-step-art" aria-hidden="true">${stepArt[arts[i]]}</span><span class="bx-walk-step-copy"><strong><span class="bx-walk-index">${esc(index)}</span> ${esc(title)}</strong><span>${esc(note)}</span></span></li>`).join('')}
  </ol>
  <a class="by-story-link" href="#guided-demo" data-open="#guided-demo">${esc(copy.story.cta)} ${arrow}</a>
 </div>
 <div class="by-story-visual" aria-hidden="true">
  <div class="by-story-paper" lang="en">
   <span class="by-story-paper-fold"></span>
   <span class="by-story-paper-chrome"><i></i><i></i><i></i></span>
   <span class="by-story-paper-sheet">
    <span class="by-story-paper-kicker">${esc(documentCopy.kicker)}</span>
    <strong class="by-story-paper-school">${esc(documentCopy.school)}</strong>
    <span class="by-story-paper-rows">
     <span><i>Advanced Mathematics</i><b>A</b></span>
     <span><i>English Literature</i><b>B+</b></span>
     <span><i>Physics</i><b>A−</b></span>
     <span><i>Computer Science</i><b>A−</b></span>
    </span>
    <span class="by-story-paper-award"><i>${esc(documentCopy.award)}</i><b>B.Sc.</b></span>
    <span class="by-story-paper-gpa"><i>${esc(documentCopy.gpa)}</i><b>3.72 / 4.00</b></span>
    <span class="by-story-paper-registrar"><i>${esc(documentCopy.registrar)}<span class="by-story-paper-caret"></span></i><b>${esc(documentCopy.registrarName)}</b></span>
   </span>
   <span class="by-story-paper-seal">${documentCopy.seal}</span>
  </div>
  <svg class="by-story-route" viewBox="0 0 520 330" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Concept illustration: one document becomes evidence, and that evidence branches into two possible routes."><path class="by-story-lane by-story-lane-a" d="M196 170 H255 Q280 170 280 145 V120 Q280 96 307 96 H348"/><path class="by-story-lane by-story-lane-b" d="M280 170 V228 Q280 252 306 252 H348"/><circle cx="280" cy="170" r="5"/><circle cx="348" cy="96" r="4"/><circle cx="348" cy="252" r="4"/><g class="by-story-particles"><circle class="by-story-particle by-story-particle-a" r="3.6" style="--d:58%"/><circle class="by-story-particle by-story-particle-a" r="2.6" style="--d:78%"/><circle class="by-story-particle by-story-particle-a" r="3" style="--d:92%"/><circle class="by-story-particle by-story-particle-b" r="3.6" style="--d:54%"/><circle class="by-story-particle by-story-particle-b" r="2.6" style="--d:76%"/><circle class="by-story-particle by-story-particle-b" r="3" style="--d:90%"/></g></svg>
  <div class="by-story-evidence"><span class="by-story-evidence-symbol">✓</span><div class="by-story-outcome"><small>${esc(storyCopy.outcome)}</small><strong>${esc(storyCopy.degree)}</strong><span class="by-story-outcome-status" data-state="met">${esc(storyCopy.met)}</span></div></div>
  <div class="by-story-unknown"><span class="by-story-unknown-symbol">?</span><div class="by-story-outcome"><small>${esc(storyCopy.outcome)}</small><strong>${esc(storyCopy.language)}</strong><span class="by-story-outcome-status" data-state="unknown">${esc(storyCopy.unknown)}</span></div></div>
 </div>
 <p class="by-story-footnote">${esc(copy.story.footnote)}</p>
 <div class="bx-walk-foot">
   <div class="bx-startbar" aria-label="${esc(copy.chain.start)}">
    ${optionNotes.map(([title, note, route]) => `<a href="${taskRouteHref(route)}" data-task-route="${route}" class="guided-option"><span class="guided-icon" aria-hidden="true">${route === 'find' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>' : route === 'check' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 4h14v16H5z"/><path d="M8.5 9h7M8.5 13h7M8.5 17h4"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.9-3.6 3.7-5.5 7-5.5s6.1 1.9 7 5.5"/></svg>'}</span><span class="bx-copy"><strong>${esc(title)}</strong><span>${esc(note)}</span></span><span class="bx-arrow">${arrow}</span></a>`).join('')}
   </div>
   <p class="bx-note bx-walk-reassurance">${esc(copy.chain.reassurance)}</p>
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
</section>`;
}

// The single discovery section: three catalogue examples, then the full
// research explorer in place (the #/find route opens it here).
function opportunitySection({copy, state, t, ed}) {
 return `<section class="editorial-selected bx-section" id="editorial-selected" aria-labelledby="editorial-selected-heading">
 <div class="bx-inner">
 <div class="editorial-selected-grid">
 <div class="editorial-selected-heading">
  <p class="bx-eyebrow">${esc(copy.opportunities.label)}</p>
  <h2 id="editorial-selected-heading">${esc(copy.opportunities.title)}</h2>
  <p class="editorial-research-disclaimer">${esc(copy.opportunities.note)}</p>
  <a class="editorial-browse-all" href="${taskRouteHref('find')}" data-task-route="find">${esc(copy.opportunities.browse)} ${arrow}</a>
 </div>
 <div class="editorial-opportunities">
 ${researchScholarships.slice(0, 3).map((row, i) => {
  const source = researchSourceUrl(row.sourceUrl);
  return `<article class="editorial-opportunity">
    <span class="editorial-opportunity-num">${String(i + 1).padStart(2, '0')}</span>
    <div class="editorial-opportunity-body">
      <p class="editorial-opportunity-meta">${esc(researchLabel(row.country, state.language))} · ${esc(row.degrees.map((degree) => researchLabel(degree, state.language)).join(' / '))}</p>
      <h3 dir="auto">${esc(row.title)}</h3>
      <p class="editorial-opportunity-provider" dir="auto">${esc(row.provider)}</p>
      <p class="editorial-opportunity-compare">${esc(copy.opportunities.compare)} · <a href="${esc(source ?? '#research-explorer')}" ${source ? 'target="_blank" rel="noopener noreferrer"' : 'data-open=".resources"'}>${esc(copy.opportunities.open)} ${arrow}</a></p>
    </div>
   </article>`;
 }).join('')}
 </div>
 </div>
 <details class="resources" id="resources"><summary>${esc(copy.resources.open)}</summary><div id="research-explorer-mount"></div><section id="explore" class="section"><div class="section-top"><div><p class="eyebrow">${esc(ed.scholarships)}</p><h2>${esc(t.scholarships)}</h2></div><span class="sample-note">${esc(t.demo)}</span></div><div class="filters"><label><span class="sr-only">${esc(t.search)}</span><input id="search" type="search" value="${esc(state.q)}" placeholder="${esc(t.search)}" autocomplete="off"></label><label><span class="sr-only">${esc(t.country)}</span><select id="country"><option value="all">${esc(t.allCountries)}</option>${['Canada', 'Germany', 'Japan'].map((x) => `<option value="${x}" ${state.country === x ? 'selected' : ''}>${esc(localizedCountry(x, state.language))}</option>`).join('')}</select></label><label><span class="sr-only">${esc(t.degree)}</span><select id="level"><option value="all">${esc(t.allLevels)}</option>${['Undergraduate', 'Masters', 'PhD'].map((x) => `<option value="${x}" ${state.level === x ? 'selected' : ''}>${esc(localizedLevel(x, state.language))}</option>`).join('')}</select></label></div><div id="sample-results"><p class="count" role="status"></p><div id="sample-listing"></div></div><div id="detail" aria-live="polite"></div></section><section class="section about" id="about"><p class="eyebrow">${esc(ed.about)}</p><h2>${esc(t.missionTitle)}</h2><p>${esc(t.missionCopy)}</p></section></details>
 </div>
</section>`;
}

function workbenchSection({copy, welcome, analysisWorkspaceCopy, state, j, t, pathfinder}) {
 return `<section class="bx-section bx-workspace" aria-labelledby="bx-workbench-title">
 <div class="bx-inner">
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
  <a class="header-start primary-link" href="#getting-started">${esc(startLabel)}</a>
 </div>
</header>
<main id="top" tabindex="-1">
 <section class="hero bx-hero">
  <div class="bx-hero-inner">
   <div class="hero-copy bx-hero-copy">
    <p class="bx-eyebrow">${esc(copy.kicker)}</p>
    <h1>${ed.headlineHtml}</h1>
    <p class="bx-lead">${esc(ed.lead)}</p>
    <div class="hero-actions"><a class="primary-link" href="#documents-mount" data-open=".workspace">${esc(j.startDocuments)}</a><a class="primary-link secondary" href="#research-explorer-mount" data-open=".resources">${esc(ed.explore)} <span aria-hidden="true">↗&#xfe0e;</span></a></div>
    <p class="bx-hero-note">${esc(copy.heroNote)}</p>
   </div>
   <div class="bx-hero-visual">
    <div class="bx-landing-art" aria-hidden="true">
     <svg viewBox="0 0 560 440" width="560" height="440" xmlns="http://www.w3.org/2000/svg" fill="none">
      <rect x="80" y="38" width="356" height="354" rx="32" fill="#E7EFF6"/>
      <rect x="216" y="46" width="240" height="300" rx="14" fill="#C9DCEB" stroke="#B8CDDF"/>
      <rect x="173" y="78" width="240" height="300" rx="14" fill="#D9E6F1" stroke="#C1D3E2"/>
      <rect x="130" y="110" width="240" height="300" rx="14" fill="#FFFFFF" stroke="#CBD8E3"/>
      <path d="M162 151h97" stroke="#21496D" stroke-width="9" stroke-linecap="round"/>
      <path d="M162 185h176m-176 20h150m-150 20h169m-169 106h135m-135 20h111" stroke="#CBD8E3" stroke-width="5" stroke-linecap="round"/>
      <rect x="151" y="252" width="196" height="52" rx="8" fill="#E7EFF6"/>
      <path d="M166 272h119" stroke="#21496D" stroke-width="6" stroke-linecap="round"/>
      <path d="M166 286h87" stroke="#AFC5D8" stroke-width="4" stroke-linecap="round"/>
      <path d="M348 278h32q16 0 16 16v12h22" stroke="#21496D" stroke-width="2" stroke-dasharray="4 5"/>
      <rect x="395" y="299" width="128" height="94" rx="14" fill="#FFFFFF" stroke="#CBD8E3"/>
      <circle cx="422" cy="326" r="12" fill="#E8F1EC"/><path d="m416 326 4 4 8-9" stroke="#216847" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M442 326h57m-80 25h80m-80 14h58" stroke="#AFC5D8" stroke-width="5" stroke-linecap="round"/>
     </svg>
    </div>
    <details class="bx-hero-demo"><summary>${esc(copy.story.cta)}</summary>${heroInstrument(state.language)}</details>
   </div>
  </div>
 </section>
 ${walkthroughSection({state, copy, storyCopy, documentCopy, welcome: localizedWelcome})}
 ${opportunitySection({copy, state, t, ed})}
 ${workbenchSection({copy, welcome: localizedWelcome, analysisWorkspaceCopy, state, j, t, pathfinder: pathfinderPanel({copy, pathUI, fmt, j, language:state.language, legend: {met: trustCopy.met, notMet: trustCopy.notMet, unknown: trustCopy.unknown}})})}
</main>
${footer({copy, t, ed})}
</div>
<div id="student-dashboard" hidden></div>`;
}
