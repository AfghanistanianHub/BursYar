import {logoMark} from './logo-mark.js';
import {heroInstrument} from './hero-instrument.js';
import {homeCopy} from './home-copy.js';
import {approvedStoryCopy} from './approved-story-copy.js';
import {researchScholarships, researchLabel, researchSourceUrl, researchFreshness, researchDeadlineState, researchDeadlineOn} from './research-catalog.js';
import {taskRouteHref} from './task-routes.js';
import {countOf} from './localized-number.js';
import {legalRoutes,legalLinkCopy} from './legal-routes.js';
import {isLegalTextApproved} from '../engine/legal-status.js';

// The homepage shell: one narrative from document to decision. It receives the
// localized tables render() already owns so a language switch rebuilds the same
// structure with different words, never a different app. Every chapter carries the
// same three graphic ideas — the sheet, the hairline route and the verdict — so the
// page reads as one instrument rather than a stack of panels.
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

const arrow = '<span class="bx-dir-icon" aria-hidden="true">↗</span>';

const stepArt = {
 document: '<svg viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M10 6h16l8 8v24H10z"/><path d="M26 6v8h8"/><path d="M15 20h14M15 25h14M15 30h9"/></svg>',
 evidence: '<svg viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M8 12h28M8 22h18M8 32h12"/><path d="M28 24l6 6-6 6" stroke-linecap="round"/><path d="M34 30H20"/></svg>',
 requirement: '<svg viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="13" r="4"/><circle cx="11" cy="24" r="4"/><circle cx="11" cy="35" r="4"/><path d="M20 13h15M20 24h15M20 35h9"/></svg>',
 route: '<svg viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 22h9c6 0 6-10 12-10h7M17 22c6 0 6 10 12 10h7"/><path d="M32 8l4 4-4 4M32 28l4 4-4 4"/></svg>'
};

// Pictures, not first letters: in Dari "degree" and "GPA" both begin with «م».
const floatIcons = {
 degree: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l9-4 9 4-9 4-9-4z"/><path d="M7 11v4c1.5 1.5 3 2 5 2s3.5-.5 5-2v-4"/></svg>',
 grades: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 19V11M12 19V6M19 19v-5"/></svg>'
};

// The fictional transcript and its two sample outcomes. It is the hero's
// picture of the product: one document, read into evidence, branching into a
// met and an unknown requirement. Decorative; the caption says it is fictional.
function evidenceVisual({storyCopy, footnote, language, fmt}) {
 const v0Copy = {
  en:{document:'YOUR DOCUMENT',requirement:'REQUIREMENT',path:'YOUR SCHOLARSHIP PATH',overview:'Readiness overview',scholarship:'Scholarship readiness',example:'Example analysis',caption:'FROM INFORMATION TO CLARITY',gpa:'GPA',requirements:'Requirement status',reviewed:'3 reviewed',missing:'Missing',unclear:'Unclear',needsReview:'Needs review',evidenceUnavailable:'Evidence unavailable',based:'Based on provided information and criteria',statusMet:'Met',statusNotMet:'Not met',statusUnknown:'Unknown',belowMinimum:'Below the stated minimum'},
  fa:{document:'سند شما',requirement:'شرط',path:'مسیر بورسیهٔ شما',overview:'نمای کلی آمادگی',scholarship:'آمادگی برای بورسیه',example:'تحلیل نمونه',caption:'از اطلاعات تا شفافیت',gpa:'معدل',requirements:'وضعیت شرایط',reviewed:'۳ بازبینی‌شده',missing:'مفقود',unclear:'نامشخص',needsReview:'نیاز به بازبینی',evidenceUnavailable:'مدرک در دسترس نیست',based:'بر اساس اطلاعات و معیارهای ارائه‌شده',statusMet:'برآورده شده',statusNotMet:'برآورده نشده',statusUnknown:'نامشخص',belowMinimum:'کمتر از حداقل اعلام‌شده'},
  ps:{document:'ستاسو سند',requirement:'شرط',path:'ستاسو د بورس لاره',overview:'د چمتووالي کتنه',scholarship:'د بورس چمتووالی',example:'د ارزونې بېلګه',caption:'له معلوماتو تر روڼتیا',gpa:'اوسط',requirements:'د شرایطو وضعیت',reviewed:'۳ بیاکتل شوي',missing:'نشته',unclear:'ناڅرګند',needsReview:'بیاکتنې ته اړتیا',evidenceUnavailable:'ثبوت موجود نه دی',based:'د ورکړل شویو معلوماتو او معیارونو پر اساس',statusMet:'پوره شوی',statusNotMet:'ناپوره',statusUnknown:'نامعلوم',belowMinimum:'له ټاکلي لږ تر لږه حد څخه کم'}
 }[language] ?? {
  document:'YOUR DOCUMENT',requirement:'REQUIREMENT',path:'YOUR SCHOLARSHIP PATH',overview:'Readiness overview',scholarship:'Scholarship readiness',example:'Example analysis',caption:'FROM INFORMATION TO CLARITY',gpa:'GPA',requirements:'Requirement status',reviewed:'3 reviewed',missing:'Missing',unclear:'Unclear',needsReview:'Needs review',evidenceUnavailable:'Evidence unavailable',based:'Based on provided information and criteria',statusMet:'Met',statusNotMet:'Not met',statusUnknown:'Unknown',belowMinimum:'Below the stated minimum'
 };
 return `<figure class="bx-hero-visual" aria-label="${esc(footnote)}">
 <div class="v0-story-visual" aria-hidden="true">
  <div class="v0-grid"></div>
  <div class="v0-orbit v0-orbit-a"></div><div class="v0-orbit v0-orbit-b"></div>
  <div class="v0-line v0-line-a"></div><div class="v0-line v0-line-b"></div><div class="v0-line v0-line-c"></div><div class="v0-line v0-line-d"></div>
  <div class="v0-float v0-float-a"><div class="v0-float-icon">${floatIcons.degree}</div><div class="v0-float-copy"><span>${esc(v0Copy.document)}</span><strong>${esc(storyCopy.paperAward)}</strong></div></div>
  <div class="v0-float v0-float-b"><div class="v0-float-icon">${floatIcons.grades}</div><div class="v0-float-copy"><span>${esc(v0Copy.document)}</span><strong>${esc(v0Copy.gpa)}</strong></div></div>
  <div class="v0-float v0-float-c"><div class="v0-float-icon">✓</div><div class="v0-float-copy"><span>${esc(v0Copy.requirement)}</span><strong>${esc(storyCopy.degree)}</strong></div></div>
  <div class="v0-card">
  <div class="v0-card-top"><div class="v0-brand"><span class="v0-brand-mark">✳</span><span>${esc(v0Copy.overview)}<small>${esc(v0Copy.scholarship)}</small></span></div><span class="v0-example-label">${esc(v0Copy.example)}</span></div>
  <div class="v0-card-body"><div class="v0-card-intro"><div><span class="v0-overline">${esc(v0Copy.path)}</span><h3>${esc(storyCopy.degree)}</h3><p>${esc(storyCopy.outcome)}</p></div></div><div class="v0-divider"></div><div class="v0-status-head"><span>${esc(v0Copy.requirements)}</span><span>${esc(v0Copy.reviewed)}</span></div><div class="v0-status-list">
    <div class="v0-status-row"><span class="v0-status-icon met">✓</span><span class="v0-status-text">${esc(storyCopy.paperAward)}<small>${esc(storyCopy.met)}</small></span><span class="v0-status-pill met">${esc(v0Copy.statusMet)}</span></div>
    <div class="v0-status-row"><span class="v0-status-icon missing">×</span><span class="v0-status-text">${esc(v0Copy.gpa)}<small>${esc(v0Copy.belowMinimum)}</small></span><span class="v0-status-pill missing">${esc(v0Copy.statusNotMet)}</span></div>
    <div class="v0-status-row"><span class="v0-status-icon unclear">?</span><span class="v0-status-text">${esc(storyCopy.language)}<small>${esc(storyCopy.unknown)}</small></span><span class="v0-status-pill unclear">${esc(v0Copy.statusUnknown)}</span></div>
   </div></div>
   <div class="v0-card-bottom"><span>${esc(v0Copy.based)}</span><span class="bx-dir-icon" aria-hidden="true">→</span></div>
  </div>
  <div class="v0-illustration-meta"><div class="v0-caption"><span class="v0-caption-dot" aria-hidden="true"></span>${esc(v0Copy.caption)}</div><div class="v0-index">${esc(countOf(language, 1, 4))}</div></div>
 </div>
 <figcaption class="by-story-footnote">${esc(footnote)}</figcaption>
</figure>`;
}

function walkthroughSection({state, copy, welcome, trustCopy, fmt}) {
 const arts = ['document', 'evidence', 'requirement', 'route'];
 const v0 = approvedStoryCopy[state.language] ?? approvedStoryCopy.en;
 const route = taskRouteHref;
 const chapters = v0.navigation.chapters;
 return `<section class="guided-entry bx-section bx-walkthrough" id="getting-started" aria-labelledby="guided-entry-heading">
 <div class="v0-approved-story">
  <nav class="v0-story-thread" aria-label="${esc(v0.navigation.label)}">
   <div class="v0-story-thread-inner"><span>${esc(v0.documents.profile)}</span><div class="v0-story-chapters">${chapters.map(([target,label]) => `<a href="#${target}" data-story-target="${target}">${esc(label)}</a>`).join('')}</div><span class="v0-story-count" aria-hidden="true">${esc(countOf(state.language, 1, chapters.length))}</span></div>
   <div class="v0-story-progress" aria-hidden="true"><span></span></div>
  </nav>
  <section class="v0-scene v0-documents-scene" id="how" data-story-scene aria-labelledby="approved-documents-heading">
   <div class="v0-story-inner">
    <div class="v0-documents-layout">
     <div class="v0-section-copy">
      <p class="v0-section-kicker">${esc(v0.documents.eyebrow)}</p>
      <h2 id="approved-documents-heading">${esc(v0.documents.title)} <br><em>${esc(v0.documents.accent)}</em></h2>
      <p>${esc(v0.documents.lead)}</p>
      <a class="v0-inline-link" href="${route('prepare')}" data-task-route="prepare">${esc(v0.documents.action)} ${arrow}</a>
     </div>
     <div class="v0-document-stage" role="img" aria-label="${esc(v0.documents.overview)}">
      <div class="v0-stage-grid" aria-hidden="true"></div>
      <div class="v0-folder">
       <div class="v0-folder-head"><span>${esc(v0.documents.profile)}</span><span>${esc(v0.documents.overview)}</span></div>
       ${v0.documents.files.map(([title,note],index) => `<div class="v0-file-row"><span class="v0-file-icon" data-tone="${index}" aria-hidden="true">${['▤','✓','＋'][index]}</span><span><strong>${esc(title)}</strong><small>${esc(note)}</small></span>${index < 2 ? '<span class="v0-file-check" aria-hidden="true">✓</span>' : ''}</div>`).join('')}
      </div>
      <span class="v0-stage-caption">${esc(v0.documents.note)}</span>
     </div>
    </div>
    <div class="v0-document-steps">
     <div class="bx-walk-head">
      <div><p class="bx-eyebrow">${esc(copy.chain.eyebrow)}</p><h2 id="guided-entry-heading">${esc(v0.documents.stepsTitle)}</h2></div>
      <p class="bx-walk-lead">${esc(copy.story.lead)}</p>
     </div>
     <ol class="bx-walk-steps">${copy.chain.steps.map(([index,title,note],i) => `<li><span class="bx-step-art" aria-hidden="true">${stepArt[arts[i]]}</span><span class="bx-walk-step-copy"><span class="bx-walk-index">${esc(index)}</span><strong>${esc(title)}</strong><span>${esc(note)}</span></span></li>`).join('')}</ol>
     <div class="bx-walk-foot"><details class="bx-sample-demo"><summary>${esc(copy.story.cta)}</summary>${heroInstrument(state.language)}</details></div>
    </div>
   </div>
  </section>
  <section class="v0-scene v0-requirements-scene" id="requirements-story" data-story-scene aria-labelledby="approved-requirements-heading">
   <div class="v0-story-inner">
    <div class="v0-center-copy"><p class="v0-section-kicker">${esc(v0.requirements.eyebrow)}</p><h2 id="approved-requirements-heading">${esc(v0.requirements.title)} <br><em>${esc(v0.requirements.accent)}</em></h2><p>${esc(v0.requirements.lead)}</p></div>
    <section class="v0-reasoning-system" aria-label="${esc(v0.requirements.system)}">
     <div class="v0-system-header"><div><span>${esc(v0.requirements.example)}</span><h3>${esc(v0.requirements.system)}</h3></div><a href="${route('check')}" data-task-route="check">${esc(copy.workbench.source)} ${arrow}</a></div>
    <div class="v0-system-flow"><div class="v0-evidence-journey" aria-hidden="true"><span class="v0-evidence-packet">▤</span><span class="v0-evidence-packet">▤</span><span class="v0-evidence-packet">▤</span></div>${v0.requirements.columns.map(([heading,items],index) => `${index ? '<span class="v0-system-connector bx-dir-icon" aria-hidden="true">→</span>' : ''}<div class="v0-system-column"><h4>${esc(heading)}</h4><ul>${items.map((item,itemIndex) => `<li data-column="${index}" data-item="${itemIndex}"><span${index === 4 ? ' class="bx-dir-icon"' : ''} aria-hidden="true">${index === 3 ? ['✓','×','?'][itemIndex] : index === 4 ? '↗' : '·'}</span>${esc(item)}</li>`).join('')}</ul></div>`).join('')}</div>
    </section>
    <p class="v0-transition-line"><span></span>${esc(v0.requirements.transition)}<span></span></p>
   </div>
  </section>
  <section class="v0-scene v0-clarity-scene" id="clarity" data-story-scene aria-labelledby="approved-clarity-heading">
   <div class="v0-story-inner v0-split v0-split-reverse">
    <div class="v0-section-copy"><p class="v0-section-kicker">${esc(v0.clarity.eyebrow)}</p><h2 id="approved-clarity-heading">${esc(v0.clarity.title)} <br><em>${esc(v0.clarity.accent)}</em></h2><p>${esc(v0.clarity.lead)}</p><a class="v0-inline-link" href="${route('check')}" data-task-route="check">${esc(copy.workbench.source)} ${arrow}</a></div>
    <div class="v0-clarity-card"><div class="v0-clarity-head"><div><span>${esc(v0.clarity.example)}</span><h3>${esc(v0.clarity.cardTitle)}</h3></div></div>
     ${v0.clarity.items.map(([title,description,status,tone]) => `<article class="v0-clarity-row"><span class="v0-status-icon" data-status="${tone}" aria-hidden="true">${tone === 'met' ? '✓' : tone === 'missing' ? '×' : '?'}</span><div><h4>${esc(title)}</h4><p>${esc(description)}</p></div><span class="v0-status-pill" data-status="${tone}">${esc(status)}</span></article>`).join('')}
     <p class="v0-clarity-note">${esc(v0.clarity.sourceNote)}</p>
    </div>
   </div>
  </section>
  <section class="v0-scene v0-evidence-scene" id="evidence" data-story-scene aria-labelledby="approved-evidence-heading">
   <div class="v0-story-inner v0-evidence-inner"><div class="v0-center-copy"><p class="v0-section-kicker">${esc(v0.evidence.eyebrow)}</p><h2 id="approved-evidence-heading">${esc(v0.evidence.title)} <br><em>${esc(v0.evidence.accent)}</em></h2><p>${esc(v0.evidence.lead)}</p></div>
    <ol class="v0-evidence-flow">${v0.evidence.steps.map(([title,note],index) => `<li><span class="v0-evidence-icon${index === 1 ? ' bx-dir-icon' : ''}" aria-hidden="true">${['▤','↗','⌕','?'][index]}</span><strong>${esc(title)}</strong><small>${esc(note)}</small></li>`).join('')}</ol>
   </div>
  </section>
  <section class="v0-scene v0-uncertainty-scene" id="uncertainty" data-story-scene aria-labelledby="approved-uncertainty-heading">
   <div class="v0-story-inner v0-split"><div class="v0-section-copy"><p class="v0-section-kicker">${esc(v0.uncertainty.eyebrow)}</p><h2 id="approved-uncertainty-heading">${esc(v0.uncertainty.title)} <br><em>${esc(v0.uncertainty.accent)}</em></h2><p>${esc(v0.uncertainty.lead)}</p></div>
    <div class="v0-uncertainty-card"><div class="v0-uncertainty-head"><span class="v0-status-icon" data-status="unclear" aria-hidden="true">?</span><strong>${esc(v0.uncertainty.status)}</strong></div><p>${esc(v0.uncertainty.prompt)}</p>
     <div class="v0-uncertainty-options">${v0.uncertainty.options.map(([key,label]) => `<button type="button" data-story-choice="${key}" aria-pressed="${key === 'evidence'}">${esc(label)}</button>`).join('')}</div>
     <div class="v0-uncertainty-output" aria-live="polite"><span>${esc(v0.uncertainty.paths.evidence[0])}</span><p>${esc(v0.uncertainty.paths.evidence[1])}</p><a href="${route(v0.uncertainty.paths.evidence[3])}" data-story-branch-link>${esc(v0.uncertainty.paths.evidence[2])} ${arrow}</a></div>
    </div>
   </div>
  </section>
  <section class="v0-scene v0-journey-scene" id="journey" data-story-scene aria-labelledby="approved-journey-heading">
   <div class="v0-story-inner"><div class="v0-journey-heading"><div><p class="v0-section-kicker">${esc(v0.journey.eyebrow)}</p><h2 id="approved-journey-heading">${esc(v0.journey.title)} <br><em>${esc(v0.journey.accent)}</em></h2></div><p>${esc(v0.journey.lead)}</p></div>
    <ol class="v0-journey-path">${v0.journey.points.map(([kicker,title,note,task],index) => `<li data-step="${index}"><span class="v0-journey-node${index === 2 ? ' bx-dir-icon' : ''}" aria-hidden="true">${index === 0 ? '✓' : index === 1 ? '✳' : '↗'}</span><div><small>${esc(kicker)}</small><h3>${esc(title)}</h3><p>${esc(note)}</p><a href="${route(task)}" data-task-route="${task}">${esc({prepare: v0.documents.action, check: copy.workbench.source, find: copy.opportunities.browse}[task])} ${arrow}</a></div></li>`).join('')}</ol>
   </div>
  </section>
  <section class="v0-support-section" id="evidence-support" aria-labelledby="v0-support-heading"><div class="v0-story-inner"><div class="v0-section-copy"><p class="v0-section-kicker">${esc(v0.confidence.eyebrow)}</p><h2 id="v0-support-heading">${esc(v0.confidence.title)}</h2><p>${esc(v0.confidence.lead)}</p></div>
  <div class="v0-support-grid">${v0.confidence.cards.map(([title,detail,limit],index) => `<article class="v0-support-card" data-level="${index}"><span class="v0-support-badge">${esc(title)}</span><span class="v0-support-example">${esc(v0.confidence.exampleLabel)} · ${esc(title)}</span><p>${esc(detail)}</p><p>${esc(limit)}</p><button type="button" data-support-toggle="${index}" aria-expanded="false" aria-controls="v0-support-limits-${index}">${esc(v0.confidence.explore)} <span aria-hidden="true">⌄</span></button><div class="v0-support-limits" id="v0-support-limits-${index}" hidden><strong>${esc(v0.integrity.cards[1][0])}</strong><ul>${v0.confidence.can.map(item => `<li>${esc(item)}</li>`).join('')}</ul><strong>${esc(v0.integrity.cards[2][0])}</strong><ul>${v0.confidence.cannot.map(item => `<li>${esc(item)}</li>`).join('')}</ul></div></article>`).join('')}</div>
   <p class="v0-support-statement"><span aria-hidden="true"></span>${esc(v0.confidence.statement)}</p>
  </div></section>
  <section class="v0-integrity-section" id="assessment-integrity" aria-labelledby="v0-integrity-heading"><div class="v0-story-inner"><div class="v0-section-copy"><p class="v0-section-kicker">${esc(v0.integrity.eyebrow)}</p><h2 id="v0-integrity-heading">${esc(v0.integrity.title)}</h2><p>${esc(v0.integrity.lead)}</p></div>
   <div class="v0-integrity-grid">${v0.integrity.cards.map(([title,items,note],index) => `<article class="v0-integrity-card"><span class="v0-integrity-icon" aria-hidden="true">${['⌕','▦','◇'][index]}</span><h3>${esc(title)}</h3><ul>${items.map(item => `<li><span aria-hidden="true">${index === 2 ? '×' : '✓'}</span>${esc(item)}</li>`).join('')}</ul><p>${esc(note)}</p></article>`).join('')}</div><p class="v0-integrity-note">${esc(v0.integrity.note)}</p>
   <details class="trust-explainer" id="trust-explainer"><summary>${esc(trustCopy.summary)}</summary><div class="trust-body"><p class="trust-intro">${esc(trustCopy.intro)}</p><div class="trust-columns" role="list">${[[trustCopy.source,trustCopy.sourceNote,'source'],[trustCopy.ai,trustCopy.aiNote,'interpretation'],[trustCopy.human,trustCopy.humanNote,'human']].map(([title,note,kind]) => `<div class="trust-cell" role="listitem"><span class="trust-pill" data-kind="${kind}">${esc(title)}</span><p>${esc(note)}</p></div>`).join('')}</div><div class="trust-states" role="list">${[[trustCopy.met,trustCopy.metNote,'met'],[trustCopy.notMet,trustCopy.notMetNote,'not_met'],[trustCopy.unknown,trustCopy.unknownNote,'unknown']].map(([title,note,kind]) => `<div class="trust-state" role="listitem"><span class="trust-verdict" data-status="${kind}">${esc(title)}</span><span>${esc(note)}</span></div>`).join('')}</div><p class="trust-offline">${esc(trustCopy.offline)}</p></div></details>
  </div></section>
 </div>
</section>`;
}

function closingSection({language}) {
 const copy = approvedStoryCopy[language] ?? approvedStoryCopy.en;
 return `<section class="v0-closing-section" id="start-assessment" aria-labelledby="v0-closing-heading"><div class="v0-closing-inner"><span aria-hidden="true">✳</span><p class="v0-section-kicker">${esc(copy.closing.eyebrow)}</p><h2 id="v0-closing-heading">${esc(copy.closing.title)} <br><em>${esc(copy.closing.accent)}</em></h2><p>${esc(copy.closing.lead)}</p><a class="primary-link" href="${taskRouteHref('check')}" data-task-route="check">${esc(copy.closing.action)} ${arrow}</a></div></section>`;
}

// The homepage leads with rows a student can still act on: a source checked
// inside its recheck window and a deadline that has not passed, soonest deadline
// first. Stale or past rows only fill places that are left, so a closed round
// (or one whose details nobody has re-read) is never the first place to begin.
export function featuredResearchScholarships(rows = researchScholarships, now = new Date(), count = 3) {
 const rank = (row) => (researchDeadlineState(row, now) === 'past' ? 2 : 0) + (researchFreshness(row, now) === 'fresh' ? 0 : 1);
 return rows
  .map((row, index) => ({row, index, rank: rank(row), deadline: researchDeadlineOn(row) ?? '9999-12-31'}))
  .sort((a, b) => a.rank - b.rank || a.deadline.localeCompare(b.deadline) || a.index - b.index)
  .slice(0, count)
  .map(({row}) => row);
}

// The homepage offers places to begin, so a closed round is never one of them,
// even when that leaves fewer than three.
export function openFeaturedScholarships(rows = researchScholarships, now = new Date(), count = 3) {
 return featuredResearchScholarships(rows, now, count).filter((row) => researchDeadlineState(row, now) !== 'past');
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
 ${openFeaturedScholarships().map((row) => {
  const source = researchSourceUrl(row.sourceUrl);
  return `<article class="editorial-opportunity">
    <p class="editorial-opportunity-meta">${esc(researchLabel(row.country, state.language))} · ${esc(row.degrees.map((degree) => researchLabel(degree, state.language)).join(' / '))}</p>
    <h3 class="scholarship-title" lang="en" dir="ltr">${esc(row.title)}</h3>
    <p class="editorial-opportunity-provider" lang="en" dir="ltr">${esc(row.provider)}</p>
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
 return `<details class="resources" id="resources"><summary>${esc(copy.resources.open)}</summary><div id="research-explorer-mount"></div><section class="section about" id="about"><p class="eyebrow">${esc(ed.about)}</p><h2>${esc(t.missionTitle)}</h2><p>${esc(t.missionCopy)}</p></section></details>`;
}

// The tools view. It is not part of the homepage: main.js shows it in place of
// the homepage sections when a task route (#/find, #/check, #/prepare) or a
// link to one of its tools is opened, and returns to the homepage otherwise.
// One sentence per task route, so Scholarships does not open with a paragraph
// about profiles and documents.
const routeLeads = {
 en: {find: 'Browse scholarship leads and open each official source before you rely on it.', check: 'Bring a public scholarship link and review the official source before any reading.', prepare: 'Add your profile and documents. You decide what is saved.'},
 fa: {find: 'فرصت‌های بورسیه را ببینید و پیش از اعتماد، منبع رسمی هر کدام را باز کنید.', check: 'پیوند عمومی یک بورسیه را وارد کنید و پیش از هر خوانش، منبع رسمی را بررسی کنید.', prepare: 'پروفایل و مدارک خود را اضافه کنید. خودتان تعیین می‌کنید چه چیزی ذخیره شود.'},
 ps: {find: 'د بورس فرصتونه وګورئ او مخکې له باور، د هر یوه رسمي سرچینه پرانیزئ.', check: 'د یوه بورس عامه لینک ورکړئ او له هرې لوستنې مخکې رسمي سرچینه وګورئ.', prepare: 'خپل پروفایل او اسناد ورزیات کړئ. تاسو ټاکئ چې څه خوندي شي.'}
};
function workbenchSection({copy, ed, welcome, trustCopy, analysisWorkspaceCopy, state, j, t, fmt, pathfinder, library}) {
 return `<section class="bx-section bx-workspace" id="tools" aria-labelledby="bx-workbench-title">
 <div class="bx-inner">
  <a class="bx-tools-back" href="#top">${esc(copy.toolsBack)}</a>
  <div class="bx-section-head">
   <div><p class="bx-eyebrow" id="bx-workbench-eyebrow" data-routes="prepare">${esc(copy.workbench.eyebrow)}</p><h1 id="bx-workbench-title" tabindex="-1" data-default-title="${esc(copy.workbench.title)}" data-find="${esc(ed.scholarships)}" data-check="${esc(ed.check)}" data-prepare="${esc(ed.prepare)}">${esc(copy.workbench.title)}</h1></div>
   <p class="bx-lead" id="bx-workbench-lead" data-default-lead="${esc(copy.workbench.lead + ' ' + copy.workbench.toolsNote)}" data-find="${esc(routeLeads[state.language]?.find ?? routeLeads.en.find)}" data-check="${esc(routeLeads[state.language]?.check ?? routeLeads.en.check)}" data-prepare="${esc(routeLeads[state.language]?.prepare ?? routeLeads.en.prepare)}">${esc(copy.workbench.lead)} ${esc(copy.workbench.toolsNote)}</p>
  </div>
  <div class="bx-workbench">
   <details class="journey-more"><summary>${esc(copy.workbench.guidance)}</summary><div id="journey-nav-mount"></div><section id="workspace-overview" aria-label="${esc(t.brand)}"></section></details>
   <details class="guided-demo" id="guided-demo"><summary>${esc(copy.workbench.example)}</summary><p class="guided-demo-note">${esc(welcome.demoNote)}</p><section id="analysis-workspace" aria-label="${esc((analysisWorkspaceCopy[state.language] ?? analysisWorkspaceCopy.en).title)}"></section></details>
  <details class="assistant" id="assistant"><summary>${esc(copy.workbench.source)}</summary><div class="bx-assistant-body"><div class="v0-assessment-layout"><div class="v0-assessment-main"><h2 id="assistant-heading">${esc(welcome.understand)}</h2><p class="assistant-copy">${esc(welcome.understandNote)}</p><form id="analyze-form" class="v0-analysis-form"><div id="source-entry"></div><div id="source-text" hidden><label for="requirements">${esc(t.inputLabel)}</label><textarea id="requirements" minlength="30" maxlength="12000" placeholder="${esc(t.inputPlaceholder)}" required rows="7" dir="auto"></textarea></div><div id="analysis-consent" hidden><button type="submit" class="primary-link">${esc(t.translate)}</button></div><section id="requirements-step" hidden><h2 tabindex="-1">${fmt.format(2)} · ${esc(j.requirements)}</h2><a class="next-link" href="#eligibility-mount" data-open="#eligibility-example">${esc(j.eligibility)}</a></section></form></div><aside class="v0-analysis-aside"><h3>${esc(trustCopy.summary)}</h3><p>${esc(trustCopy.intro)}</p><div class="v0-analysis-statuses" role="list"><div role="listitem"><span data-status="met" aria-hidden="true">✓</span><p><strong>${esc(trustCopy.met)}</strong> ${esc(trustCopy.metNote)}</p></div><div role="listitem"><span data-status="not_met" aria-hidden="true">×</span><p><strong>${esc(trustCopy.notMet)}</strong> ${esc(trustCopy.notMetNote)}</p></div><div role="listitem"><span data-status="unknown" aria-hidden="true">?</span><p><strong>${esc(trustCopy.unknown)}</strong> ${esc(trustCopy.unknownNote)}</p></div></div></aside><section id="analysis-result" class="status v0-analysis-results" role="status" aria-live="polite" hidden></section></div></div></details>
   <div id="local-workflow-mount"></div>
   <div id="eligibility-mount"></div>
   ${pathfinder}
   <details class="workspace"><summary>${esc(copy.workbench.setup)}</summary><div id="documents-mount"></div><p class="bx-nodoc-skip"><span>${esc(copy.workbench.noDocsNote)}</span> <a href="#profile-mount">${esc(copy.workbench.noDocsAction)} ${arrow}</a></p><div id="profile-mount"></div><div id="academic-evidence-mount"></div><div id="academic-profile-mount"></div><div id="language-profile-mount"></div></details>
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
     <a href="${outcomeHrefs[i]}" data-open="${outcomeOpen[i]}">${esc(copy.pathfinder.outcomeCta[i])} ${arrow}</a>
    </li>`).join('')}
  </ul>
 </div>
 <details class="pathfinder-map"><summary>${esc(mapLabel)}</summary><div class="pathfinder-map-canvas"></div></details>
</div>
</details>`;
}

function footer({copy, t, ed, language}) {
 // Until the owner approves the final legal text, the policy links say they
 // are drafts (Mission 34 public-beta rule); that is honest, not unfinished UI.
 const legal = legalLinkCopy[language] ?? legalLinkCopy.en;
 const draft = isLegalTextApproved() ? '' : ` (${legal.draft})`;
 return `<footer class="bx-footer"><div class="bx-footer-grid">
  <div class="bx-footer-brand"><strong>${esc(t.brand)}</strong><p>${esc(copy.footer.tagline)}</p><p class="bx-note">${esc(copy.footer.privacyNote)}</p></div>
  <div><h2>${esc(copy.footer.explore)}</h2><ul><li><a href="${taskRouteHref('find')}">${esc(ed.scholarships)}</a></li><li><a href="${taskRouteHref('check')}">${esc(ed.check)}</a></li><li><a href="#getting-started">${esc(copy.chain.start)}</a></li></ul></div>
  <div><h2>${esc(copy.footer.trust)}</h2><ul><li><a href="#trust-explainer">${esc(copy.footer.howItWorks)}</a></li><li><a href="#editorial-selected">${esc(copy.footer.sources)}</a></li><li><a href="${legalRoutes.privacy}">${esc(legal.privacy + draft)}</a></li><li><a href="${legalRoutes.terms}">${esc(legal.terms + draft)}</a></li></ul></div>
  <div><h2>${esc(copy.footer.account)}</h2><ul><li><a href="${taskRouteHref('prepare')}">${esc(copy.footer.signIn)}</a></li><li><a href="#dashboard">${esc(copy.footer.dashboard)}</a></li></ul></div>
 </div><div class="bx-footer-base"><span dir="auto">${esc(copy.footer.rights)}</span><span dir="auto">${esc(t.footnote)}</span></div></footer>`;
}

export function homeShell({state, translations, ed, dashboardCopy, journeyCopy, analysisWorkspaceCopy, fmt, trustCopy, storyCopy, pathUI, welcome}) {
 const t = translations[state.language];
 const j = journeyCopy[state.language];
 const copy = homeCopy[state.language] ?? homeCopy.en;
 const startLabel = state.language === 'fa' ? 'شروع' : state.language === 'ps' ? 'پیل' : 'Get started';
 const closeDialogLabel = state.language === 'fa' ? 'بستن' : state.language === 'ps' ? 'تړل' : 'Close';
 // One link per task route, so no two header links open the same panel.
 const navTasks = [['find', ed.scholarships], ['check', ed.check], ['prepare', ed.prepare]];
 const navLabel = state.language === 'fa' ? 'ناوبری اصلی' : state.language === 'ps' ? 'اصلي لارښود' : 'Main navigation';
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
 <a class="logo" href="#top" aria-label="${esc(t.brand)}"><span class="logo-mark" aria-hidden="true">${logoMark}</span><span>${esc(t.brand)}</span></a>
 <nav class="editorial-nav" aria-label="${esc(navLabel)}">${navTasks.map(([route,label])=>`<a href="${taskRouteHref(route)}" data-task-route="${route}">${esc(label)}</a>`).join('')}<a href="#about" data-open=".resources">${esc(ed.about)}</a></nav>
 <details class="bx-menu"><summary aria-label="${esc(navLabel)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></summary><nav class="bx-menu-panel" aria-label="${esc(navLabel)}"><a class="compact-nav-home" href="#top">${esc(copy.home)}</a>${navTasks.map(([route,label])=>`<a href="${taskRouteHref(route)}" data-task-route="${route}">${esc(label)}</a>`).join('')}<a href="#about" data-open=".resources">${esc(ed.about)}</a><a href="#documents-mount" data-open=".workspace">${esc(startLabel)}</a></nav></details>
 <a class="dashboard-entry" id="dashboard-entry" href="#dashboard" hidden>${esc(dashboardCopy[state.language].home)}</a>
 <div class="header-tools">
  <details class="account"><summary aria-label="${esc(j.account)}"><svg class="account-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.9-3.6 3.7-5.6 7.2-5.6s6.3 2 7.2 5.6"/></svg><span class="account-label">${esc(j.account)}</span></summary><dialog class="account-dialog" aria-labelledby="account-dialog-title"><div class="bx-dialog-head"><h2 id="account-dialog-title"></h2><form method="dialog" class="bx-dialog-close-form"><button class="bx-dialog-close" type="submit" aria-label="${esc(closeDialogLabel)}"><span aria-hidden="true">×</span></button></form></div><div id="account-controls"></div><form method="dialog"><button class="bx-auth-browse" type="submit"></button></form></dialog></details>
  <label class="language"><span class="sr-only">${esc(t.language)}</span><select id="language" aria-label="${esc(t.language)}"><option value="en" ${state.language === 'en' ? 'selected' : ''}>English</option><option value="fa" ${state.language === 'fa' ? 'selected' : ''}>دری</option><option value="ps" ${state.language === 'ps' ? 'selected' : ''}>پښتو</option></select></label>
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
    <div class="hero-actions"><a class="primary-link" href="#documents-mount" data-open=".workspace">${esc(j.startDocuments)}</a><a class="primary-link secondary" href="#research-explorer-mount" data-open=".resources">${esc(ed.explore)} <span class="bx-dir-icon" aria-hidden="true">↗&#xfe0e;</span></a></div>
    <p class="bx-hero-note">${esc(copy.heroNote)}</p>
   </div>
   ${evidenceVisual({storyCopy, footnote: copy.story.footnote, language: state.language, fmt})}
  </div>
 </section>
 ${walkthroughSection({state, copy, welcome: localizedWelcome, trustCopy, fmt})}
 ${opportunitySection({copy, state})}
 ${closingSection({language: state.language})}
 ${workbenchSection({copy, ed, welcome: localizedWelcome, trustCopy, analysisWorkspaceCopy, state, j, t, fmt, library: researchLibrary({copy, state, t, ed}), pathfinder: pathfinderPanel({copy, pathUI, fmt, j, language:state.language, legend: {met: trustCopy.met, notMet: trustCopy.notMet, unknown: trustCopy.unknown}})})}
 <section id="legal" aria-labelledby="legal-title"></section>
</main>
${footer({copy, t, ed, language: state.language})}
</div>
<div id="student-dashboard" hidden></div>`;
}
