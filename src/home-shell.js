import {heroInstrument} from './hero-instrument.js';
import {researchScholarships} from './research-catalog.js';
import {pagePaths} from './router.js';
import {ui} from './ui/copy.js';
import {icon} from './ui/icons.js';
import {illustration} from './ui/illustrations.js';
import {scholarshipCard, esc} from './ui/scholarship-card.js';

// The application shell: one header, one footer and one <section data-page> per
// route. main.js shows the active page; every tool keeps a single mount point,
// so the signed-in dashboard can still borrow them by id.

const statusIcon = {met: 'circle-check', unknown: 'help', not_met: 'circle-x', recheck: 'refresh'};
export function statusBadge(status, label, extra = '') {
 return `<span class="ui-status${extra ? ` ${extra}` : ''}" data-status="${status}">${icon(statusIcon[status] ?? 'help', {size: 14})}${esc(label)}</span>`;
}

const logo = `<svg viewBox="0 0 42 42" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M21 34c-6-5-11-5-17-4V11c7-1 12 1 17 5 5-4 10-6 17-5v19c-6-1-11-1-17 4Z"/><path d="M21 16v18"/><path d="M21 4a7 7 0 0 0-7 7c0 5 7 11 7 11s7-6 7-11a7 7 0 0 0-7-7Z"/><circle cx="21" cy="11" r="2.5"/></svg>`;

function pageHead({eyebrow, title, lead, id}) {
 return `<header class="ui-page-head"><div class="ui-container">
  <p class="ui-eyebrow">${esc(eyebrow)}</p>
  <h1 id="${id}" tabindex="-1">${esc(title)}</h1>
  ${lead ? `<p class="ui-lead">${esc(lead)}</p>` : ''}
 </div></header>`;
}

function languageSelect(state, c, id = 'language') {
 return `<label class="ui-language">${icon('globe', {size: 16})}<span class="sr-only">${esc(c.lang.label)}</span><select id="${id}" aria-label="${esc(c.lang.label)}">${['en', 'fa', 'ps'].map(code => `<option value="${code}" ${state.language === code ? 'selected' : ''} lang="${code}">${esc(c.lang[code])}</option>`).join('')}</select></label>`;
}

function header({state, c, t, dashboardCopy, j}) {
 const links = [['scholarships', c.nav.scholarships], ['check', c.nav.check], ['how', c.nav.how]];
 const nav = links.map(([page, label]) => `<a href="${pagePaths[page]}" data-nav="${page}">${esc(label)}</a>`).join('');
 return `<header class="ui-header">
 <div class="ui-container ui-header-row">
  <a class="ui-logo" href="/" aria-label="${esc(t.brand)} — ${esc(c.nav.home)}">${logo}<span>${esc(t.brand)}</span></a>
  <nav class="ui-nav" aria-label="${esc(c.nav.label)}">${nav}</nav>
  <div class="ui-header-tools">
   ${languageSelect(state, c)}
   <a class="dashboard-entry ui-button ui-button-ghost ui-button-sm" id="dashboard-entry" href="#dashboard" hidden>${icon('dashboard', {size: 16})}${esc(dashboardCopy[state.language].home)}</a>
   <details class="account"><summary class="ui-button ui-button-primary ui-button-sm">${icon('user', {size: 16})}<span class="account-label">${esc(c.account.signIn)}</span></summary><dialog class="account-dialog" aria-labelledby="account-dialog-title"><h2 id="account-dialog-title"></h2><div id="account-controls"></div><form method="dialog"><button class="bx-auth-browse" type="submit"></button></form></dialog></details>
   <details class="ui-drawer"><summary class="ui-icon-button" aria-label="${esc(c.nav.menu)}">${icon('menu', {size: 22})}</summary>
    <nav class="ui-drawer-panel" aria-label="${esc(c.nav.label)}">
     <a href="/" data-nav="home">${esc(c.nav.home)}</a>${nav}
     <a href="${pagePaths.workspace}" data-nav="workspace">${esc(c.nav.workspace)}</a>
     <a href="${pagePaths.profile}" data-nav="profile">${esc(c.nav.profile)}</a>
     <div class="ui-drawer-language">${languageButtons(state, c)}</div>
    </nav>
   </details>
  </div>
 </div>
</header>`;
}

function languageButtons(state, c) {
 return `<div class="ui-segmented" role="group" aria-label="${esc(c.lang.label)}">${['en', 'fa', 'ps'].map(code => `<button type="button" data-set-language="${code}" lang="${code}" aria-pressed="${state.language === code}">${esc(c.lang[code])}</button>`).join('')}</div>`;
}

// The one accent phrase of the hero: Fraunces italic in English, a highlighter
// stroke in Dari and Pashto (Arabic script has no italic).
function accentTitle(title, accent) {
 const at = accent ? title.indexOf(accent) : -1;
 if (at < 0) return esc(title);
 return `${esc(title.slice(0, at))}<em class="ui-accent">${esc(accent)}</em>${esc(title.slice(at + accent.length))}`;
}

// A fictional transcript drawn as abstract lines: no words, so it needs no
// translation and cannot be mistaken for a real record. Two highlighted lines
// are the evidence the card in front reads; the dashed route carries it over.
const transcriptSheet = `<svg class="ui-sheet" viewBox="0 0 300 380" aria-hidden="true" focusable="false">
 <path class="ui-sheet-paper" d="M8 6h236l48 48v318H8z"/>
 <path class="ui-sheet-fold" d="M244 6v48h48"/>
 <circle class="ui-sheet-seal" cx="236" cy="104" r="26"/><circle class="ui-sheet-seal" cx="236" cy="104" r="18"/>
 <rect class="ui-sheet-ink" x="32" y="40" width="120" height="10" rx="2"/>
 <rect class="ui-sheet-line" x="32" y="62" width="168" height="6" rx="3"/>
 <rect class="ui-sheet-line" x="32" y="78" width="96" height="6" rx="3"/>
 <rect class="ui-sheet-mark" x="26" y="146" width="188" height="20" rx="3"/>
 <rect class="ui-sheet-mark" x="26" y="226" width="140" height="20" rx="3"/>
 ${[152, 172, 192, 212, 232, 252, 272, 292].map((y, i) => `<rect class="ui-sheet-line" x="32" y="${y}" width="${[150, 120, 176, 132, 104, 168, 140, 112][i]}" height="6" rx="3"/><rect class="ui-sheet-line" x="232" y="${y}" width="36" height="6" rx="3"/>`).join('')}
 <path class="ui-sheet-rule" d="M32 322h236"/>
 <rect class="ui-sheet-ink" x="200" y="336" width="68" height="8" rx="2"/>
 <path class="ui-route" d="M214 156c40 0 70 20 92 52"/>
</svg>`;

function assessmentMock(c) {
 const m = c.landing.mock;
 const label = {met: c.status.met, unknown: c.status.unknown, not_met: c.status.notMet};
 return `<figure class="ui-hero-visual" aria-label="${esc(m.label)} — ${esc(m.fictional)}">
  ${transcriptSheet}
  <div class="ui-mock">
   <div class="ui-mock-head">
    <div><p class="ui-mock-kicker">${esc(m.label)} <span class="ui-badge ui-badge-neutral">${esc(m.fictional)}</span></p><p class="ui-mock-title">${esc(m.programme)}</p></div>
   </div>
   <div class="ui-mock-summary"><div class="ui-mock-summary-text"><strong>${esc(m.summary)}</strong><span>${esc(m.notMetCount)}</span></div>
    <div class="ui-progress" aria-hidden="true"><span data-status="met" style="--w:50%"></span><span data-status="not_met" style="--w:25%"></span><span data-status="unknown" style="--w:25%"></span></div></div>
   <ul class="ui-mock-rows">${m.rows.map(([name, status, evidence], i) => `<li style="--i:${i}"><div><strong>${esc(name)}</strong><span>${esc(evidence)}</span></div>${statusBadge(status, label[status], 'ui-stamp')}</li>`).join('')}</ul>
   <p class="ui-mock-next">${icon('route', {size: 16})}<span>${esc(m.next)}</span></p>
  </div>
 </figure>`;
}

function landingPage({state, c}) {
 const l = c.landing;
 const verdictLabel = {met: c.status.met, unknown: c.status.unknown, not_met: c.status.notMet};
 return `<section class="ui-page" data-page="home" aria-labelledby="home-title">
 <section class="ui-hero"><div class="ui-container ui-hero-grid">
  <div class="ui-hero-copy">
   <p class="ui-eyebrow">${esc(l.eyebrow)}</p>
   <h1 id="home-title" tabindex="-1">${accentTitle(l.title, l.titleAccent)}</h1>
   <p class="ui-lead">${esc(l.lead)}</p>
   <div class="ui-actions"><a class="ui-button ui-button-primary ui-button-lg" href="${pagePaths.scholarships}">${esc(l.primary)} ${icon('arrow-right', {size: 18})}</a><a class="ui-button ui-button-secondary ui-button-lg" href="${pagePaths.check}">${esc(l.secondary)}</a></div>
   <ul class="ui-trustline">${l.trust.map(item => `<li>${icon('check', {size: 16})}${esc(item)}</li>`).join('')}</ul>
  </div>
  ${assessmentMock(c)}
 </div></section>

 <section class="ui-section ui-section-alt" id="getting-started-steps" aria-labelledby="how-title"><div class="ui-container">
  <div class="ui-section-head"><div><h2 id="how-title">${esc(l.howTitle)}</h2></div><a class="ui-link" href="${pagePaths.how}">${esc(l.howLink)} ${icon('arrow-right', {size: 16})}</a></div>
  <ol class="ui-steps ui-route-steps">${l.steps.map(([title, note], i) => `<li><span class="ui-step-index">${new Intl.NumberFormat(state.language).format(i + 1)}</span><h3>${esc(title)}</h3><p>${esc(note)}</p></li>`).join('')}</ol>
 </div></section>

 <section class="ui-section" aria-labelledby="featured-title"><div class="ui-container">
  <div class="ui-section-head"><div><h2 id="featured-title">${esc(l.featuredTitle)}</h2></div><a class="ui-link" href="${pagePaths.scholarships}">${esc(l.featuredAll)} ${icon('arrow-right', {size: 16})}</a></div>
  <p class="ui-banner" role="note">${icon('info', {size: 18})}<span><strong>${esc(c.list.banner)}</strong> ${esc(c.list.bannerMore)}</span></p>
  <div class="ui-grid ui-grid-3" id="featured-scholarships">${researchScholarships.slice(0, 3).map(row => scholarshipCard(row, state.language)).join('')}</div>
 </div></section>

 <section class="ui-section ui-section-alt" aria-labelledby="verdict-title"><div class="ui-container">
  <div class="ui-section-head"><div><h2 id="verdict-title">${esc(l.verdictTitle)}</h2></div></div>
  <ul class="ui-grid ui-grid-3 ui-verdicts">${l.verdicts.map(([status, , note]) => `<li class="ui-card ui-verdict" data-status="${status}">${statusBadge(status, verdictLabel[status], 'ui-stamp')}<p>${esc(note)}</p></li>`).join('')}</ul>
 </div></section>

 <section class="ui-section" aria-labelledby="trust-title"><div class="ui-container">
  <h2 id="trust-title" class="ui-h3-center">${esc(l.trustTitle)}</h2>
  <ul class="ui-trust">${l.trustItems.map(([name, title, note]) => `<li><span class="ui-trust-icon">${icon(name, {size: 20})}</span><div><h3>${esc(title)}</h3><p>${esc(note)}</p></div></li>`).join('')}</ul>
 </div></section>

 <section class="ui-band-ink" aria-labelledby="cta-title"><div class="ui-container">
  <div class="ui-cta"><div><h2 id="cta-title">${esc(l.ctaTitle)}</h2><p>${esc(l.ctaLead)}</p></div><a class="ui-button ui-button-primary ui-button-lg" href="${pagePaths.check}">${esc(l.ctaButton)} ${icon('arrow-right', {size: 18})}</a></div>
 </div></section>
</section>`;
}

function scholarshipsPage({c}) {
 return `<section class="ui-page" data-page="scholarships" aria-labelledby="scholarships-title" hidden>
 ${pageHead({eyebrow: c.nav.scholarships, title: c.list.title, lead: c.list.lead, id: 'scholarships-title'})}
 <div class="ui-container ui-page-body">
  <p class="ui-banner" role="note">${icon('info', {size: 18})}<span><strong>${esc(c.list.banner)}</strong> ${esc(c.list.bannerMore)}</span></p>
  <div id="research-explorer-mount"></div>
 </div>
</section>`;
}

function detailPage() {
 return `<section class="ui-page" data-page="scholarship" aria-labelledby="scholarship-title" hidden><div id="scholarship-detail-mount"></div></section>`;
}

function checkPage({c, t, j, welcome}) {
 const k = c.check;
 return `<section class="ui-page" data-page="check" aria-labelledby="check-title" hidden>
 ${pageHead({eyebrow: k.eyebrow, title: k.title, lead: k.lead, id: 'check-title'})}
 <div class="ui-container ui-page-body ui-narrow">
  <div class="ui-card ui-panel assistant" id="assistant">
   <h2 id="assistant-heading" class="sr-only">${esc(welcome.understand)}</h2>
   <form id="analyze-form"><div id="source-entry"></div><div id="source-text" hidden><label for="requirements">${esc(t.inputLabel)}</label><textarea id="requirements" minlength="30" maxlength="12000" placeholder="${esc(t.inputPlaceholder)}" required rows="7" dir="auto"></textarea></div><div id="analysis-consent" hidden><button type="submit" class="primary-link">${esc(t.translate)}</button></div><section id="requirements-step" hidden><h2 tabindex="-1">${esc(j.requirements)}</h2><div role="status" id="analysis-result" class="status" hidden></div><a class="next-link" href="#eligibility-mount">${esc(j.eligibility)}</a></section></form>
  </div>
  <section class="ui-offline" aria-labelledby="offline-title"><div><h2 id="offline-title">${esc(k.offlineTitle)}</h2><p>${esc(k.offlineLead)}</p></div><div id="local-workflow-mount"></div></section>
 </div>
</section>`;
}

function workspacePage({c, copy, j, legend}) {
 const w = c.workspace;
 const targets = ['#ws-profile', '#ws-source', '#ws-assessment', '#next-steps'];
 const outcomeLinks = [pagePaths.scholarships, pagePaths.profile, pagePaths.check];
 return `<section class="ui-page" data-page="workspace" aria-labelledby="workspace-title" hidden>
 ${pageHead({eyebrow: w.eyebrow, title: w.title, lead: w.lead, id: 'workspace-title'})}
 <div class="ui-container ui-page-body">
  <nav aria-label="${esc(w.overview)}"><ol class="ui-stepper">${w.steps.map(([title, note], i) => `<li><a href="${targets[i]}"><span class="ui-stepper-index">${i + 1}</span><span><strong>${esc(title)}</strong><small>${esc(note)}</small></span></a></li>`).join('')}</ol></nav>
  <div class="ui-stack">
   <div class="ui-ws-pair">
   <section class="ui-card ui-panel" id="ws-profile" aria-labelledby="ws-profile-title"><div class="ui-panel-head"><span class="ui-panel-index">1</span><div><h2 id="ws-profile-title">${esc(w.steps[0][0])}</h2><p>${esc(w.profileLead)}</p></div><a class="ui-button ui-button-secondary ui-button-sm" href="${pagePaths.profile}">${esc(w.openProfile)} ${icon('arrow-right', {size: 16})}</a></div><div id="workspace-overview" hidden></div></section>
   <section class="ui-card ui-panel" id="ws-source" aria-labelledby="ws-source-title"><div class="ui-panel-head"><span class="ui-panel-index">2</span><div><h2 id="ws-source-title">${esc(w.steps[1][0])}</h2><p>${esc(w.sourceLead)}</p></div><a class="ui-button ui-button-secondary ui-button-sm" href="${pagePaths.check}">${esc(w.openCheck)} ${icon('arrow-right', {size: 16})}</a></div></section>
   </div>
   <section class="ui-card ui-panel" id="ws-assessment" aria-labelledby="ws-assessment-title"><div class="ui-panel-head"><span class="ui-panel-index">3</span><div><h2 id="ws-assessment-title">${esc(w.steps[2][0])}</h2></div></div><div id="eligibility-mount"></div></section>
   <section class="ui-card ui-panel pathfinder-panel" id="pathfinder" aria-labelledby="ws-next-title"><div class="ui-panel-head"><span class="ui-panel-index">4</span><div><h2 id="ws-next-title">${esc(w.steps[3][0])}</h2><p>${esc(copy.pathfinder.note)}</p></div></div>
    <section id="next-steps" aria-label="${esc(j.next)}"><div id="next-actions"><p class="empty-note">${esc(copy.pathfinder.empty)} <a href="${pagePaths.check}">${esc(copy.pathfinder.emptyCta)}</a></p></div></section>
    <ul class="ui-outcomes" aria-label="${esc(copy.pathfinder.legendTitle)}">${copy.pathfinder.outcomes.map(([status, title, note], i) => `<li data-status="${status}">${statusBadge(status, status === 'met' ? legend.met : status === 'not_met' ? legend.notMet : legend.unknown)}<h3>${esc(title)}</h3><p>${esc(note)}</p><a class="ui-link" href="${outcomeLinks[i]}">${esc(copy.pathfinder.outcomeCta[i])} ${icon('arrow-right', {size: 16})}</a></li>`).join('')}</ul>
   </section>
  </div>
 </div>
</section>`;
}

function demoPage({state, c, t, analysisWorkspaceCopy, welcome}) {
 const d = c.demo;
 return `<section class="ui-page" data-page="demo" aria-labelledby="demo-title" hidden>
 ${pageHead({eyebrow: d.eyebrow, title: d.title, id: 'demo-title'})}
 <div class="ui-container ui-page-body ui-stack">
  <p class="ui-banner ui-banner-neutral" role="note">${icon('sparkles', {size: 18})}<span><strong>${esc(c.common.fictional)}.</strong> ${esc(d.lead)}</span></p>
  <div class="ui-card ui-panel guided-demo" id="guided-demo"><p class="guided-demo-note">${esc(welcome.demoNote)}</p><section id="analysis-workspace" aria-label="${esc((analysisWorkspaceCopy[state.language] ?? analysisWorkspaceCopy.en).title)}"></section></div>
  <section class="ui-card ui-panel" id="getting-started">${heroInstrument(state.language)}</section>
  <section class="ui-panel-plain" id="explore" aria-labelledby="sample-title">
   <div class="ui-section-head"><div><h2 id="sample-title">${esc(d.listingsTitle)}</h2><p class="ui-muted">${esc(d.listingsLead)}</p></div></div>
   <div class="ui-filterbar"><label class="ui-field ui-field-grow"><span class="sr-only">${esc(t.search)}</span><span class="ui-input-icon">${icon('search', {size: 18})}<input id="search" type="search" value="${esc(state.q)}" placeholder="${esc(t.search)}" autocomplete="off"></span></label><label class="ui-field"><span class="sr-only">${esc(t.country)}</span><select id="country"><option value="all">${esc(t.allCountries)}</option>${['Canada', 'Germany', 'Japan'].map(x => `<option value="${x}" ${state.country === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label><label class="ui-field"><span class="sr-only">${esc(t.degree)}</span><select id="level"><option value="all">${esc(t.allLevels)}</option>${['Undergraduate', 'Masters', 'PhD'].map(x => `<option value="${x}" ${state.level === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label></div>
   <div id="sample-results"><p class="count ui-muted" role="status"></p><div id="sample-listing"></div></div><div id="detail" aria-live="polite"></div>
  </section>
 </div>
</section>`;
}

function profilePage({c}) {
 const p = c.profile;
 const ids = ['profile-mount', 'academic-evidence-mount', 'documents-mount'];
 return `<section class="ui-page" data-page="profile" aria-labelledby="profile-title" hidden>
 ${pageHead({eyebrow: p.eyebrow, title: p.title, lead: p.lead, id: 'profile-title'})}
 <div class="ui-container ui-page-body">
  <div class="ui-tabs" role="tablist" aria-label="${esc(p.tabsLabel)}">${p.tabs.map((label, i) => `<button type="button" role="tab" id="tab-${ids[i]}" aria-controls="panel-${ids[i]}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${icon(['user', 'graduation', 'file'][i], {size: 16})}${esc(label)}</button>`).join('')}</div>
  ${ids.map((id, i) => `<div class="ui-tabpanel" role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}" tabindex="0" ${i ? 'hidden' : ''}><div id="${id}"></div></div>`).join('')}
 </div>
</section>`;
}

function howPage({c}) {
 const h = c.how;
 const verdictLabel = {met: c.status.met, unknown: c.status.unknown, not_met: c.status.notMet};
 return `<section class="ui-page" data-page="how" aria-labelledby="how-page-title" hidden>
 ${pageHead({eyebrow: h.eyebrow, title: h.title, lead: h.lead, id: 'how-page-title'})}
 <div class="ui-container ui-page-body ui-stack" id="trust-explainer">
  <ol class="ui-steps">${c.landing.steps.map(([title, note], i) => `<li><span class="ui-step-index">${i + 1}</span><h2 class="ui-step-title">${esc(title)}</h2><p>${esc(note)}</p></li>`).join('')}</ol>
  <ul class="ui-grid ui-grid-3">${h.layers.map(([title, note], i) => `<li class="ui-card ui-feature"><span class="ui-trust-icon">${icon(['file-search', 'sparkles', 'badge-check'][i], {size: 20})}</span><h2>${esc(title)}</h2><p>${esc(note)}</p></li>`).join('')}</ul>
  <section aria-labelledby="how-verdicts"><h2 id="how-verdicts">${esc(h.verdictsTitle)}</h2><ul class="ui-grid ui-grid-3 ui-verdicts">${c.landing.verdicts.map(([status, , note]) => `<li class="ui-card ui-verdict" data-status="${status}">${statusBadge(status, verdictLabel[status], 'ui-stamp')}<p>${esc(note)}</p></li>`).join('')}</ul><p class="ui-muted ui-note">${esc(h.offline)}</p></section>
  <section class="ui-card ui-panel" aria-labelledby="how-limits" id="about"><h2 id="how-limits">${esc(h.limitsTitle)}</h2><ul class="ui-checklist">${h.limits.map(item => `<li>${icon('info', {size: 16})}${esc(item)}</li>`).join('')}</ul></section>
 </div>
</section>`;
}

function privacyPage({c}) {
 const p = c.privacy;
 return `<section class="ui-page" data-page="privacy" aria-labelledby="privacy-title" hidden>
 ${pageHead({eyebrow: p.eyebrow, title: p.title, lead: p.lead, id: 'privacy-title'})}
 <div class="ui-container ui-page-body ui-narrow"><ul class="ui-privacy">${p.items.map(([title, note], i) => `<li><span class="ui-trust-icon">${icon(['globe', 'shield', 'lock', 'user', 'check'][i], {size: 20})}</span><div><h2>${esc(title)}</h2><p>${esc(note)}</p></div></li>`).join('')}</ul></div>
</section>`;
}

function notFoundPage({c}) {
 return `<section class="ui-page" data-page="notfound" aria-labelledby="notfound-title" hidden><div class="ui-container ui-empty ui-page-body">
  ${illustration('lost')}<h1 id="notfound-title" tabindex="-1">${esc(c.notFound.title)}</h1><p>${esc(c.notFound.lead)}</p><a class="ui-button ui-button-primary" href="/">${esc(c.notFound.action)}</a>
 </div></section>`;
}

function footer({state, c, t, dashboardCopy}) {
 const col = (title, links) => `<div><h2>${esc(title)}</h2><ul>${links.map(([href, label]) => `<li><a href="${href}">${esc(label)}</a></li>`).join('')}</ul></div>`;
 return `<footer class="ui-footer"><div class="ui-container">
  <div class="ui-footer-grid">
   <div class="ui-footer-brand"><a class="ui-logo" href="/">${logo}<span>${esc(t.brand)}</span></a><p>${esc(c.footer.tagline)}</p>${languageButtons(state, c)}</div>
   ${col(c.footer.explore, [[pagePaths.scholarships, c.nav.scholarships], [pagePaths.check, c.nav.check], [pagePaths.demo, c.nav.demo]])}
   ${col(c.footer.product, [[pagePaths.workspace, c.nav.workspace], [pagePaths.profile, c.nav.profile], ['#dashboard', dashboardCopy[state.language].home]])}
   ${col(c.footer.trust, [[pagePaths.how, c.nav.how], [pagePaths.privacy, c.nav.privacy]])}
  </div>
  <div class="ui-footer-base"><span>${esc(c.footer.rights)}</span><span>${esc(c.footer.verify)}</span></div>
 </div></footer>`;
}

export function homeShell({state, translations, dashboardCopy, journeyCopy, analysisWorkspaceCopy, homeCopy, welcome, legend}) {
 const t = translations[state.language];
 const j = journeyCopy[state.language];
 const c = ui(state.language);
 const copy = homeCopy[state.language] ?? homeCopy.en;
 const ctx = {state, c, t, j, copy, dashboardCopy, analysisWorkspaceCopy, welcome, legend};
 return `<div class="site"><a class="skip-link" href="#top">${esc(t.skipToContent)}</a>
${header(ctx)}
<main id="top" tabindex="-1">
 ${landingPage(ctx)}
 ${scholarshipsPage(ctx)}
 ${detailPage(ctx)}
 ${checkPage(ctx)}
 ${workspacePage(ctx)}
 ${demoPage(ctx)}
 ${profilePage(ctx)}
 ${howPage(ctx)}
 ${privacyPage(ctx)}
 ${notFoundPage(ctx)}
</main>
${footer(ctx)}
</div>
<div id="student-dashboard" hidden></div>`;
}
