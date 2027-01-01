import {dashboardCopy, requirementStateCopy} from './dashboard-copy.js';
import {mountPersonalDetails} from './personal-details.js';
import {mountAccountSecurity} from './account-security.js';
import {authText} from './auth-copy.js';
import {formatLocalizedDate} from './localized-date.js';
import {localizedNumberFormat} from './localized-number.js';
import {documentLibrarySnapshot, mountDocuments, openPendingDocument} from './documents.js';
import {buildReadiness, recommendLeads} from './dashboard-progress.js';
import {loadProfile, profileSnapshot, subscribeProfile} from './profile-cache.js';
import {researchScholarships, researchSourceUrl} from './research-catalog.js';
import {getSavedResearchIds,clearSavedResearch,syncResearchSaved} from './research-explorer.js';
import {mountVerifications} from './verifications.js';
import {getInferenceToken} from './auth.js';
import {betaText} from './public-beta-copy.js';
import {rateLimitText} from './rate-limit-copy.js';
import {legalRoutes,legalLinkCopy} from './legal-routes.js';
import {isLegalTextApproved} from '../engine/legal-status.js';
import {actionLabel,authState,capabilityOutcome,describeAuthOutcome,subscribeAuthStatus} from './auth-status.js';
import {documentRequest} from './document-request.js';
import {accountId, awaitAccount, onAccountChange} from './account-scope.js';
import {buildAssessmentPlan, planProgress, reassess, requirementState, SOURCE_PLAN_PREFIX } from './assessment-plan.js';
import {clearPlans, loadOutbox, loadPlans, removePlan, savePlan, setPlanStep, updatePlan} from './plan-store.js';
import {planTaskHeading, renderPlanManagement} from './plan-details.js';
import {sortByDeadline} from './plan-record.js';
import {syncPlans} from './plan-sync.js';
import {actionText} from './gap-actions.js';
import {capturePlanState, restorePlanState, settleDrafts, trackDrafts} from './plan-redraw.js';
import {researchNote} from './research-notes.js';
import {logoMark} from './logo-mark.js';
import {journeyReviewTitle, mountJourneyReview} from './journey-review.js';

const paths = {
 home: 'M3 10l9-7 9 7v10h-6v-6H9v6H3z',
 documents: 'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6',
 saved: 'M6 4h12v17l-6-4-6 4z',
 assessments: 'M20 11v9H4V4h11m-7 8 3 3 10-10',
 account: 'M5 20v-2a7 7 0 0 1 14 0v2M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 verifications: 'M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6zM8.5 12l2.5 2.5 4.5-5',
 privacy: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3'
};
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
const illustration = `<svg class="dashboard-illustration" aria-hidden="true" viewBox="0 0 216 150" fill="none"
 stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
 <path d="M29 12h95l28 28v69a9 9 0 0 1-9 9H29a9 9 0 0 1-9-9V21a9 9 0 0 1 9-9Z"/>
 <path d="M124 12v19a9 9 0 0 0 9 9h19M37 32h55M37 45h42M37 62h96v40H37zm0 13h96m-96 14h96m-29-27v40"/>
 <path d="M46 69h42m-42 13h29m-29 13h36" stroke="#a5b995" stroke-width="4"/>
 <circle cx="148" cy="97" r="25" fill="#fdfbf8"/>
 <path d="m167 115 22 22a4 4 0 0 0 6-6l-22-22M136 91h24m-24 8h18m-18 8h12"/>
 </svg>`;

import {dashboardRoutes as routes, isDashboardRoute, journeyReviewRoute} from './dashboard-route.js';
export {isDashboardRoute};
const lastPlanSync = new Map();
const autoPlanSync = new Set();
const lastSavedSync = new Map();
const autoSavedSync = new Set();
// Links written for the public tools page, resolved to the dashboard view that
// holds the same tool. `mount` is the lazy module that fills it.
const toolLinks = {
 '#local-assessment': {route:'assessments', target:'#local-workflow-mount', mount:'offline'},
 '#local-workflow-mount': {route:'assessments', target:'#local-workflow-mount', mount:'offline'},
 '#assistant': {route:'assessments', target:'#assistant', mount:'analysis'},
 '#/check': {route:'assessments', target:'#assistant', mount:'analysis'},
 '#eligibility-mount': {route:'assessments', target:'#eligibility-mount', mount:'eligibility'},
 '#next-steps': {route:'assessments', target:'#next-steps'},
 '#documents-mount': {route:'documents', target:'#documents-mount', mount:'workspace'},
 '#profile-mount': {route:'documents', target:'#profile-mount', mount:'workspace'},
 '#academic-evidence-mount': {route:'documents', target:'#academic-evidence-mount', mount:'workspace'},
 '#academic-profile-mount': {route:'documents', target:'#academic-profile-mount', mount:'workspace'},
 '#language-profile-mount': {route:'documents', target:'#language-profile-mount', mount:'workspace'},
 '#/prepare': {route:'documents', target:'#profile-mount', mount:'workspace'}
};
// Evidence a student can supply themselves, and the tool that records it. The
// remaining kinds come from an institution, so they get no shortcut.
const evidenceTool = {
 language_test:'#documents-mount', degree_document:'#documents-mount',
 academic_record:'#documents-mount', status_document:'#profile-mount'
};
const toolsByRoute = {
 documents:['#documents-mount','#profile-mount','#academic-evidence-mount','#academic-profile-mount','#language-profile-mount'],
 assessments:['#assistant','#local-workflow-mount','#eligibility-mount','#next-steps']
};
// A document correction changes the profile the plans were assessed against.
// The reader emits one event; the plan list's own recheck button performs the
// re-evaluation, so there is exactly one implementation of that request.
document.addEventListener('bursyar:reassess', () => {
 const button = document.querySelector('[data-plan-recheck]');
 if (button && !button.disabled) button.click();
});
export function mountStudentDashboard(root, {language, brand, languageLabel, skipLabel, getStatus, ensure = () => Promise.resolve(), getDisplayName = () => '', getAccount = () => null, onAuthAction = () => {}, onLeave = () => {}}) {
 const t = dashboardCopy[language] ?? dashboardCopy.en;
 const evidenceCopy = requirementStateCopy[language] ?? requirementStateCopy.en;
 const site = root.previousElementSibling;
 const siteTitle = document.title;
 const accountControls = site.querySelector('#account-controls');
 const originalAccount = accountControls.parentElement;
 const accountFooter = accountControls.nextElementSibling;
 const originalLanguage = site.querySelector('#language');
 const number = localizedNumberFormat(language);
 const count = (value, forms) => `${number.format(value)} ${forms[value === 1 ? 0 : 1]}`;
 // Device-scoped plan storage. A blocked partition is a supported state, not a
 // crash: the panel says it cannot show plans instead of failing the route.
 const storage = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
 const hostOf = value => { try { return new URL(value).host || null; } catch { return null; } };
 const statusLabelFor = status => t[status === 'met' ? 'planStatusMet' : status === 'not_met' ? 'planStatusNotMet' : 'planStatusUnknown'];
 const tagFor = status => t[status === 'met' ? 'planMetTag' : status === 'not_met' ? 'planNotMetTag' : 'planUnknownTag'];
 const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
 const navigation = Object.entries(routes).map(([key,href]) => `
  <a class="dashboard-nav-link" href="${href}">${icon(key)}
   <span class="dashboard-nav-full">${t[key]}</span>
   <span class="dashboard-nav-short">${t['mobile'+key[0].toUpperCase()+key.slice(1)]}</span>
  </a>`).join('');
 root.innerHTML = `
  <a class="skip-link" href="#dashboard-title">${skipLabel}</a>
  <header class="dashboard-header">
   <a class="dashboard-brand" href="#top" aria-label="${t.website}"><span class="logo-mark" aria-hidden="true">${logoMark}</span><span class="dashboard-brand-name"></span></a>
   <div class="dashboard-header-actions">
    <select id="dashboard-language" aria-label="${languageLabel}"></select>
    <details class="account dashboard-account"><summary aria-label="${t.account}">${icon('account')}</summary></details>
   </div>
  </header>
  <div class="dashboard-layout">
   <nav class="dashboard-nav" aria-label="${t.navLabel ?? t.home}">${navigation}</nav>
   <main class="dashboard-main">
    <h1 id="dashboard-title" tabindex="-1"></h1>
    <div id="auth-banner" class="auth-banner" role="status" aria-live="polite" hidden></div>
    <div class="dashboard-panel"></div>
   </main>
  </div>`;
 root.querySelector('.dashboard-brand-name').textContent = brand;
 const account = root.querySelector('.dashboard-account');
 const picker = root.querySelector('#dashboard-language');
 picker.append(...Array.from(originalLanguage.options, option => option.cloneNode(true)));
 picker.value = language;
 picker.addEventListener('change', () => {
  originalLanguage.value = picker.value;
  originalLanguage.dispatchEvent(new Event('change'));
 });
 const panel = root.querySelector('.dashboard-panel');
 const title = root.querySelector('h1');
 const authBanner = root.querySelector('#auth-banner');
 // A single, always-present view title: an empty <h1> is a semantics defect.
 title.textContent = t.title;
 // Sign-in outcomes must not hide inside the closed account menu. The banner
 // sits in the page flow below the title and redraws from the shared store on
 // every state change or remount.
 function renderAuthBanner() {
  if (!authBanner) return;
  const account = getAccount();
  const view = describeAuthOutcome(authState(), language, account);
  if (!view) {
   authBanner.hidden = true;
   authBanner.replaceChildren();
   return;
  }
  authBanner.hidden = false;
  authBanner.dataset.tone = view.tone;
  authBanner.dataset.kind = view.kind;
  authBanner.setAttribute('role', view.tone === 'error' ? 'alert' : 'status');
  authBanner.setAttribute('aria-busy', String(!!view.busy));
  const titleNode = document.createElement('strong');
  titleNode.className = 'auth-banner-title';
  titleNode.textContent = view.title;
  const bodyNode = document.createElement('p');
  bodyNode.className = 'auth-banner-body';
  bodyNode.dir = 'auto';
  bodyNode.textContent = view.body;
  authBanner.replaceChildren(titleNode, bodyNode);
  if (view.actions?.length) {
   const actions = document.createElement('div');
   actions.className = 'auth-banner-actions';
   for (const action of view.actions) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.authAction = action;
    button.className = action === 'signOut' ? 'auth-banner-secondary' : 'auth-banner-primary';
    button.textContent = actionLabel(language, action);
    button.disabled = !!view.busy;
    button.addEventListener('click', () => { void onAuthAction(action); });
    actions.append(button);
   }
   authBanner.append(actions);
  }
 }
 const parked = new Map();
 const mountEpoch = Symbol('dashboard');
 root.__dashboardMountEpoch = mountEpoch;
 let view;
 let reviewRequested = false;
 let savedNotice = '';
 let savedRenderToken = 0;
 let shownReconcileKey = '';
 let renderedAccess = null;
 let renderedAccount = null;
 const alive = () => root.isConnected && root.__dashboardMountEpoch === mountEpoch;
 const currentAccountUid = () => getAccount()?.uid ?? null;
 // The auth capability belongs to the account that was signed in when the
 // probe answered. After an account switch, the old account's enrolled answer
 // is never reused for the new account until a new probe starts for it.
 let capabilityAccount = currentAccountUid();
 let lastCapability = authState().capability;
 const currentAccess = () => {
  if (capabilityAccount !== currentAccountUid()) return 'checking';
  return capabilityOutcome(authState().capability, getAccount());
 };
 // A capability re-check for the SAME already confirmed account must not tear
 // down a mounted private view (or its in-flight plan sync). Defer to the
 // confirmed state while that refresh is in flight; a different account never
 // inherits the previous account's confirmed access, and any settled
 // non-enrolled answer still replaces the view immediately.
 const visibleAccess = () => {
  const access = currentAccess();
  const account = currentAccountUid();
  if (access === 'checking' && renderedAccess === 'enrolled' && account !== null && account === renderedAccount && capabilityAccount === account) return 'enrolled';
  return access;
 };
 function restoreTools() {
  for (const [node, placeholder] of parked) placeholder.replaceWith(node);
  parked.clear();
 }
 // Private routes and primary actions open only after the server confirms
 // pilot enrolment. Email verification and enrolment stay separate: an
 // unverified address gets its own message and never an "enrol" claim.
 function updateNav(access) {
  const privateAccess = access === 'enrolled';
  for (const link of root.querySelectorAll('.dashboard-nav-link')) {
   const href = link.getAttribute('href');
   link.hidden = !privateAccess && href !== routes.home && href !== routes.account;
  }
 }
 function renderAccessPanel(access = visibleAccess()) {
  const key = access === 'unverified' ? 'Unverified' : access === 'not_enrolled' ? 'NotEnrolled' : access === 'checking' ? 'Checking' : 'Unavailable';
  const text = {...t, ...betaText(language, 'dashboard')};
  const accessTitle = text[`access${key}Title`] ?? text.accessUnavailableTitle;
  const accessBody = text[`access${key}Body`] ?? text.accessUnavailableBody;
  panel.innerHTML = `<section class="dashboard-access" data-access-state="${access}" aria-labelledby="dashboard-access-title">
   <h2 id="dashboard-access-title">${escapeHtml(accessTitle)}</h2>
   <p class="dashboard-note">${escapeHtml(accessBody)}</p>
   <div class="dashboard-access-actions"><a class="dashboard-action" href="#research-explorer-mount">${escapeHtml(t.browse)}</a></div>
  </section>`;
 }
 function renderCurrentView() {
  if (!alive()) return;
  const access = visibleAccess();
  renderedAccess = access;
  renderedAccount = currentAccountUid();
  updateNav(access);
  panel.replaceChildren();
  if (view === 'review') return;
  if (view !== 'account' && access !== 'enrolled') {
   restoreTools();
   renderAccessPanel(access);
   return;
  }
  if (view === 'home') {
   renderHome();
   // The home summary reports document status, so the private workspace has to
   // exist even when the reader never opened it on the public site.
   void ensure('workspace');
  }
  else if (view === 'saved') void renderSaved();
  else if (view === 'verifications') mountVerifications(panel, language);
  else if (view === 'account') renderAccount(access);
  else attachTools(access);
 }
 function syncAccessFromStatus() {
  if (!alive() || !view || view === 'review') return;
  const access = visibleAccess();
  if (access === renderedAccess) return;
  if (access !== 'enrolled') restoreTools();
  renderCurrentView();
 }
 let pendingLeadSource = null;
 let pendingTool = null;
 let pendingPlan = null;
 // The plan the student left to add evidence for, so Documents can lead back.
 let returnPlan = null;
 // Show a borrowed tool that already sits in this panel and put the keyboard in it.
 async function revealTool(link) {
  const started = view;
  if (link.mount) await ensure(link.mount);
  if (view !== started || !root.isConnected) return;
  const target = panel.querySelector(link.target);
  if (!target) return;
  if (link.target === '#local-workflow-mount') {
   const {openLocalWorkflow} = await import('./local-workflow.js');
   if (view === started && openLocalWorkflow(target)) return;
  }
  const disclosure = target.tagName === 'DETAILS' ? target : target.querySelector(':scope > details');
  if (disclosure) disclosure.open = true;
  if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
  target.focus({preventScroll:true});
  target.scrollIntoView({behavior:'instant', block:'start'});
 }
 function focusPlan(scholarshipId) {
  const card = [...panel.querySelectorAll('.dashboard-plan-card')].find(item => item.dataset.scholarship === scholarshipId);
  const heading = card?.querySelector('h3') ?? panel.querySelector('#dashboard-plan-title');
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({preventScroll:true});
  heading.scrollIntoView({behavior:'instant', block:'start'});
 }
 // Documents opened from a plan keeps one way back to that same plan.
 function renderReturn() {
  if (!returnPlan) return;
  const bar = document.createElement('aside');
  bar.className = 'dashboard-return';
  bar.setAttribute('aria-label', t.planReturnLabel);
  const text = document.createElement('p');
  text.append(`${t.planReturnNote} `);
  const name = document.createElement('bdi');
  name.textContent = returnPlan.title;
  text.append(name);
  const link = document.createElement('a');
  link.className = 'dashboard-action';
  link.href = routes.assessments;
  link.dataset.returnPlan = returnPlan.id;
  link.textContent = t.planReturn;
  bar.append(text, link);
  panel.append(bar);
 }
 function attachTools(access = visibleAccess()) {
  if (access !== 'enrolled') { renderAccessPanel(access); return; }
  // The plan comes before the assessment tool. A student returning to this route
  // should see what they already assessed, and what it asks of them, before the
  // form that produces another assessment.
  if (view === 'assessments') {
   const section = document.createElement('section');
   section.className = 'dashboard-plan';
   section.id = 'dashboard-plan';
   section.hidden = true;
   section.setAttribute('aria-labelledby', 'dashboard-plan-title');
   panel.append(section);
   void renderPlanSection(section).then(() => {
    if (!pendingPlan || view !== 'assessments') return;
    const id = pendingPlan;
    pendingPlan = null;
    focusPlan(id);
   });
  }
  if (view === 'documents') renderReturn();
  // Borrowed tools keep the public page's styles: this container carries the
  // same scope they were written for, so a panel looks the same in both places.
  const tools = document.createElement('div');
  tools.className = 'dashboard-tools site bx-workbench';
  panel.append(tools);
  for (const selector of toolsByRoute[view] ?? []) {
   const node = site.querySelector(selector);
   const placeholder = document.createComment('Dashboard tool');
   if (!node) continue;
   node.replaceWith(placeholder);
   parked.set(node, placeholder);
   tools.append(node);
  }
  if (view === 'documents') void ensure('workspace');
  else if (view === 'assessments') {
   void Promise.all([ensure('analysis'),ensure('offline'),ensure('eligibility')]).then(() => {
    const workflow = panel.querySelector('.local-workflow');
    if (workflow) workflow.open = true;
    if (view !== 'assessments' || !pendingLeadSource) return;
    const assistant = panel.querySelector('#assistant');
    const form = assistant?.querySelector('#analyze-form');
    const input = form?.querySelector('#source-url');
    const source = pendingLeadSource;
    pendingLeadSource = null;
    if (!input || !root.isConnected) return;
    assistant.open = true;
    form.dispatchEvent(new CustomEvent('bursyar:select-source',{detail:source}));
    input.scrollIntoView({behavior:'instant',block:'start'});
    input.focus({preventScroll:true});
   });
  }
 }
 function renderHome() {
  const {documents, assessment} = getStatus();
  const saved = getSavedResearchIds().length;
  const {profile, state: profileState} = profileSnapshot();
  // A plan is durable, so a returning student has an assessment even when this
  // session never ran one. Reading the store keeps the ledger from claiming
  // "no assessments" beside a saved plan.
  const owner = accountId();
  const plans = owner ? loadPlans(storage(), owner).entries : [];
  const readiness = buildReadiness({profile, documents, assessment: !!assessment || plans.length > 0, savedCount: saved, profileState});
  const library = documentLibrarySnapshot();
  const stepLabels = {profile:t.stepProfile, documents:t.stepDocuments, assessment:t.stepAssessment, shortlist:t.stepShortlist};
  const stepDetails = {
   profile: () => readiness.steps[0].state === 'unavailable' ? (profileState === 'unavailable' ? (betaText(language, 'dashboard')?.profileNotEnrolled ?? t.profileNotEnrolled) : t.profileTemporary) :
    readiness.steps[0].state === 'unknown' ? t.stateUnknown :
    readiness.steps[0].count ? count(readiness.steps[0].count,t.factCount) : t.stateTodo,
   documents: () => documents === undefined ? t.stateUnknown :
    documents === null ? t.unavailableDocuments :
    !documents.total ? t.noDocuments :
    documents.pending ? count(documents.pending,t.documentReview) : count(documents.total,t.documentCount),
   assessment: () => plans.length ? count(plans.length, t.planCount) : assessment ? t.assessmentReady : t.noAssessment,
   shortlist: () => saved ? count(saved,t.savedCount) : t.noSaved
  };
  const stateLabels = {done:t.stateDone, next:t.stateNext, not_started:t.stateTodo, unknown:t.stateUnknown, unavailable:t.stateUnavailable};
  // One primary action, chosen from the same data as the checklist. It never
  // claims eligibility, and a loading document list is not shown as "add one".
  let next;
  if (!readiness.next) next = {title:t.allDone, action:t.openDocuments, route:'documents'};
  else if (readiness.next === 'profile') next = {title:t.nextProfileTitle, action:t.nextProfileAction, route:'documents'};
  else if (readiness.next === 'documents') next = documents?.pending ?
   {title:t.review, action:t.reviewAction, route:'documents', review:true} :
   {title:t.add, action:t.add, route:'documents'};
  else if (readiness.next === 'assessment') next = {title:assessment ? t.assessmentLink : t.assess, action:t.openAssessments, route:'assessments'};
  else next = {title:t.nextShortlistTitle, action:t.nextShortlistAction, route:'saved'};

  const leads = recommendLeads(researchScholarships, profile);
  const leadItems = leads.rows.map(row => {
   const source = researchSourceUrl(row.sourceUrl);
   const deadline = row.deadline
    ? `<span class="dashboard-tag dashboard-deadline-tag"><time datetime="${escapeHtml(row.deadline)}">${escapeHtml(formatLocalizedDate(row.deadline, language))}</time><span class="dashboard-deadline-note">${escapeHtml(t.leadsRecordedDeadline)}</span></span>`
    : `<span class="dashboard-tag dashboard-deadline-tag">${escapeHtml(t.leadsUnknownDeadline)}</span>`;
   return `<li class="dashboard-lead">
    <h3 class="dashboard-scholarship-title" lang="en" dir="ltr">${escapeHtml(row.title)}</h3>
    <p class="dashboard-lead-meta" lang="en" dir="ltr">${escapeHtml([row.provider,row.country].filter(Boolean).join(' · '))}</p>
    ${researchNote(row.id, language) ? `<p class="dashboard-lead-note">${escapeHtml(researchNote(row.id, language))}</p>` : ''}
    <p class="dashboard-lead-tags">${deadline}${row.freshness === 'fresh' ? '' : `<span class="dashboard-tag warn">${t.leadsStale}</span>`}</p>
    <div class="dashboard-lead-actions">${source ? `<a class="dashboard-lead-source" href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">${t.leadsSource}</a> <a class="dashboard-text-link" href="${routes.assessments}" data-dashboard-lead-source="${escapeHtml(source)}">${t.leadsReview}</a>` : `<span class="dashboard-lead-source">${t.noSource}</span>`}</div>
   </li>`;
  }).join('');
  let leadsBody;
  if (profileState !== 'ready') leadsBody = `<p class="dashboard-note">${profileState === 'idle' || profileState === 'loading' ? t.stateUnknown : profileState === 'unavailable' ? (betaText(language, 'dashboard')?.profileNotEnrolled ?? t.profileNotEnrolled) : t.profileTemporary}</p>`;
  else if (!leads.level) leadsBody = `<p class="dashboard-note">${t.leadsNoLevel}</p>`;
  else if (!leads.rows.length) leadsBody = `<p class="dashboard-note">${t.leadsNoMatch}</p>`;
  else leadsBody = `<ul class="dashboard-leads">${leadItems}</ul><a class="dashboard-text-link" href="#research-explorer-mount">${t.leadsBrowse}</a>`;

  const recent = [...(library.items ?? [])]
   .filter(item => item.uploadedAt && Number.isFinite(Date.parse(item.uploadedAt)))
   .sort((a,b) => Date.parse(b.uploadedAt) - Date.parse(a.uploadedAt))
   .slice(0,3);
  const recentBody = recent.length ? `<ul class="dashboard-activity">${recent.map(item =>
   `<li><time datetime="${escapeHtml(item.uploadedAt)}">${escapeHtml(formatLocalizedDate(item.uploadedAt, language, {time: true}))}</time><span>${item.reviewed ? t.recentReviewed : t.recentUploaded}</span></li>`).join('')}</ul>` :
   `<p class="dashboard-note">${library.known ? t.recentEmpty : t.stateUnknown}</p>`;

  panel.innerHTML = `<section class="dashboard-next" aria-labelledby="dashboard-next-title">
   <div class="dashboard-next-copy">
    <p class="dashboard-next-label">${t.next}</p>
    <h2 id="dashboard-next-title">${next.title}</h2>
    <a class="dashboard-action" href="${routes[next.route]}" ${next.review ? 'data-dashboard-review' : ''}>${next.action}</a>
   </div>${illustration}</section>
   <section class="dashboard-readiness" aria-labelledby="dashboard-readiness-title">
    <div class="dashboard-section-head">
     <h2 id="dashboard-readiness-title">${t.readinessTitle}</h2>
     <p class="dashboard-progress-count">${number.format(readiness.done)} / ${number.format(readiness.steps.length)}</p>
    </div>
    <p class="dashboard-note">${t.readinessNote}</p>
    <ol class="dashboard-steps">
     ${readiness.steps.map(step => `<li class="dashboard-step" data-state="${step.state}">
      <div><h3>${stepLabels[step.key]}</h3><p>${stepDetails[step.key]()}</p></div>
      <span class="dashboard-step-state">${stateLabels[step.state]}</span></li>`).join('')}
    </ol>
    ${readiness.unavailable && profileState !== 'unavailable' ? `<p class="dashboard-note dashboard-retry"><span role="status">${t.statusTemporary}</span> <button type="button" class="dashboard-text-link" data-dashboard-retry>${t.retryStatus}</button></p>` : ''}
   </section>
   <section class="dashboard-leads-section" aria-labelledby="dashboard-leads-title">
    <h2 id="dashboard-leads-title">${t.leadsTitle}</h2>
    <p class="dashboard-note">${t.leadsNote}</p>
    ${leadsBody}
   </section>
   <section class="dashboard-recent" aria-labelledby="dashboard-recent-title">
    <div class="dashboard-section-head"><h2 id="dashboard-recent-title">${t.recentTitle}</h2>
     <a class="dashboard-text-link" href="${routes.documents}">${t.openDocuments}</a></div>
    ${recentBody}
   </section>`;
  // The profile is private and only fetched once per page; the cache announces
  // the result so the checklist and leads fill in without a reload.
  void loadProfile(profileLoader);
  panel.querySelector('[data-dashboard-retry]')?.addEventListener('click', event => {
   // A temporary failure (503, offline, a cold start) is retried only when the
   // student asks; the document list is requested again by remounting it.
   event.currentTarget.disabled = true;
   const mount = document.querySelector('#documents-mount');
   if (mount) mountDocuments(mount, language);
   void loadProfile(profileLoader, {retry: true}).then(() => { if (view === 'home' && root.isConnected) renderHome(); });
  });
 }
 const profileLoader = async () => {
  const token = await getInferenceToken();
  return documentRequest('/api/profile', {token});
 };
 // The application plan turns one reviewed assessment into a durable record the
 // student can return to: each unmet or unknown requirement keeps its quoted
 // source line, the action it needs, the evidence that would resolve it, and a
 // note the student can tick off. Nothing here is submitted anywhere.
 async function renderPlanSection(section, message = '') {
  if (!section) return;
  const account = await awaitAccount();
  // A language switch or a route change detaches the section while the identity
  // question is in flight; painting then would write into a removed document.
  if (!section.isConnected) return;
  // Unsaved text belongs to the account that typed it, never to the next one.
  const kept = account && section.dataset.account === account ? capturePlanState(section) : null;
  section.dataset.account = account ?? '';
  trackDrafts(section);
  section.replaceChildren();
  if (!account) {
   section.hidden = true;
   return;
  }
  section.hidden = false;
  const actions = actionText[language] ?? actionText.en;
  const {entries, state} = loadPlans(storage(), account);
  // An earlier successful sync says nothing about what was changed since. While
  // anything is still queued, the plan is a device copy and must say so.
  const lastSync = lastPlanSync.get(account) ?? null;
  const syncState = lastSync?.status === 'synced' && loadOutbox(storage(), account).length ? null : lastSync;
  const head = document.createElement('div');
  head.className = 'dashboard-section-head';
  const heading = document.createElement('h2');
  heading.id = 'dashboard-plan-title';
  heading.tabIndex = -1;
  heading.textContent = t.planTitle;
  head.append(heading);
  const toolbar = document.createElement('div');
  toolbar.className = 'dashboard-plan-toolbar';
  if (entries.length) {
   const total = document.createElement('p');
   total.className = 'dashboard-progress-count';
   total.textContent = count(entries.length, t.planCount);
   const hasCatalogPlan = entries.some(entry => !entry.record.plan.scholarshipId.startsWith(SOURCE_PLAN_PREFIX));
      const recheck = document.createElement('button');
   recheck.type = 'button';
   recheck.className = 'dashboard-plan-recheck';
   recheck.dataset.planRecheck = 'true';
   recheck.textContent = t.planRecheck;
   recheck.addEventListener('click', async () => {
    recheck.disabled = true;
    status.textContent = t.planRechecking;
    const started = account;
    try {
     const token = await getInferenceToken();
     let failed = 0;
     // Re-evaluating reads the current reviewed catalog and the current private
     // profile on the server, so new evidence changes the answer without the
     // student re-entering anything.
     for (const entry of loadPlans(storage(), started).entries) {
            if (entry.record.plan.scholarshipId.startsWith(SOURCE_PLAN_PREFIX)) continue;
      try {
       const result = await documentRequest('/api/evaluate', {token, method: 'POST', body: {scholarshipId: entry.record.plan.scholarshipId}});
       const plan = buildAssessmentPlan({
        scholarshipId: entry.record.plan.scholarshipId, title: entry.record.plan.title, sourceUrl: entry.record.plan.sourceUrl,
        sourceDigest: result.results?.[0]?.source?.digest ?? null, results: result.results,
        summary: result.summary, coverage: result.coverage, evaluatedAt: new Date().toISOString(),
        // The reviewed guidance becomes durable preparation steps with stable
        // ids, so a recheck updates them instead of duplicating them.
        qualificationActions: result.qualificationActions, languageGuidance: result.languageGuidance
       });
       if (!plan) { failed += 1; continue; }
       savePlan(storage(), started, plan);
      } catch { failed += 1; }
     }
     if (await awaitAccount() !== started) return;
     await renderPlanSection(section, failed ? t.planRecheckPartial : t.planRecheckDone);
    } catch {
     status.textContent = t.planRecheckPartial;
    } finally {
     recheck.disabled = false;
    }
   });
   head.append(total);
   if (hasCatalogPlan) toolbar.append(recheck);
  }
  // Cross-device sync is attempted once per account per page load, then only on
  // request. A backend without plan storage is a supported state: the panel
  // says the plan stays on this device instead of failing or hiding it.
  if (!autoPlanSync.has(account)) {
   autoPlanSync.add(account);
   void (async () => {
    try {
     const token = await getInferenceToken();
     const result = await syncPlans({storage: storage(), accountId: account, request: (path, init) => documentRequest(path, {token, ...init})});
     lastPlanSync.set(account, result);
     if (result.status === 'synced' && result.pushed + result.pulled + result.dropped + result.conflicts + result.removed > 0 && section.isConnected) {
      await renderPlanSection(section, result.conflicts ? t.planSyncConflict : t.planSyncDone);
     } else if (section.isConnected && ['offline', 'unsupported'].includes(result.status)) {
      await renderPlanSection(section, '');
     }
    } catch { /* the device copy remains authoritative */ }
   })();
  }
  if (entries.length) {
   const sync = document.createElement('p');
   sync.className = 'dashboard-plan-sync';
   sync.dataset.state = syncState?.status ?? 'idle';
   sync.textContent = syncState
    ? (syncState.status === 'synced' ? t.planSyncSynced : syncState.status === 'offline' ? t.planSyncOffline : syncState.status === 'unsupported' ? t.planSyncUnsupported : syncState.status === 'storageFull' ? t.planSyncStorageFull : syncState.status === 'partial' ? t.planSyncFailed : t.planSyncLocal)
    : t.planSyncLocal;
   const now = document.createElement('button');
   now.type = 'button';
   now.className = 'dashboard-plan-recheck';
   now.textContent = t.planSyncNow;
   now.hidden = syncState?.status === 'unsupported';
   now.addEventListener('click', async () => {
    now.disabled = true;
    status.textContent = t.planSyncing;
    try {
     const token = await getInferenceToken();
     const result = await syncPlans({storage: storage(), accountId: account, request: (path, init) => documentRequest(path, {token, ...init})});
     lastPlanSync.set(account, result);
     if (await awaitAccount() !== account) return;
     await renderPlanSection(section, result.status === 'synced' ? (result.conflicts ? t.planSyncConflict : t.planSyncDone) : result.status === 'unsupported' ? t.planSyncUnsupported : result.status === 'storageFull' ? t.planSyncStorageFull : t.planSyncFailed);
    } catch {
     status.textContent = t.planSyncFailed;
    } finally {
     now.disabled = false;
    }
   });
   toolbar.prepend(sync, now);
  }
  const note = document.createElement('p');
  note.className = 'dashboard-note';
  note.textContent = t.planNote;
  const body = document.createElement('div');
  body.className = 'dashboard-plan-body';
  const status = document.createElement('p');
  status.className = 'dashboard-plan-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.textContent = message;
  if (!entries.length) {
   const empty = document.createElement('p');
   body.classList.add('dashboard-plan-empty');
   empty.textContent = state === 'unavailable' ? t.planUnavailableStorage : t.planEmpty;
   body.append(empty);
   if (state !== 'unavailable') {
    const link = document.createElement('a');
    link.className = 'dashboard-action';
    link.href = '#local-assessment';
    link.textContent = t.planAssess;
    body.append(link);
   }
   section.replaceChildren(head, note, body, status);
   if (kept) restorePlanState(section, kept);
   return;
  }
  // The application list is deadline-driven: the nearest recorded date first,
  // undated applications last, and never a fabricated date in between.
  for (const entry of sortByDeadline(entries)) {
   const plan = entry.record.plan;
   // Every management change is a local write first: it is persisted and
   // queued before the account is asked, so a refused or failed request never
   // loses the student's edit.
   const commit = async (updater, message = t.planSyncLocal, focus = null) => {
    const control = document.activeElement;
    if (await awaitAccount() !== account) return;
    const result = updatePlan(storage(), account, plan.scholarshipId, updater);
    if (!result.ok) { status.textContent = t.planSaveFailed; return; }
    settleDrafts(control);
    await renderPlanSection(section, message);
    // The section is rebuilt after every write; keyboard users return to the
    // control they used instead of the top of the page.
    if (focus) section.querySelector(`[data-scholarship="${plan.scholarshipId}"] ${focus}`)?.focus();
   };
   const card = document.createElement('article');
   card.className = 'dashboard-plan-card';
   card.dataset.scholarship = plan.scholarshipId;
   card.dataset.summary = plan.summary;
   const cardHead = document.createElement('div');
   cardHead.className = 'dashboard-plan-head';
   const title = document.createElement('h3');
   // Scholarship titles are English catalogue titles. Isolate them as LTR on
   // RTL pages so dates, punctuation and alignment stay consistent.
   title.className = 'dashboard-scholarship-title';
   title.lang = 'en';
   title.dir = 'ltr';
   title.textContent = plan.title ?? hostOf(plan.sourceUrl) ?? plan.scholarshipId;
   const chip = document.createElement('span');
   chip.className = 'dashboard-tag plan-status';
   chip.dataset.status = plan.summary;
   chip.textContent = statusLabelFor(plan.summary);
   cardHead.append(title, chip);
   const meta = document.createElement('p');
   meta.className = 'dashboard-plan-meta';
   const time = document.createElement('time');
   time.dateTime = plan.evaluatedAt;
   time.textContent = formatLocalizedDate(plan.evaluatedAt, language);
   meta.append(`${t.planAssessed} `, time);
   const tags = document.createElement('span');
   tags.className = 'dashboard-plan-tags';
   for (const [key, value] of [['met', 'met'], ['notMet', 'not_met'], ['unknown', 'unknown']]) {
    if (!plan.counts[key]) continue;
    const tag = document.createElement('span');
    tag.className = 'dashboard-tag';
    tag.dataset.status = value;
    tag.textContent = `${tagFor(value)} ${number.format(plan.counts[key])}`;
    tags.append(tag);
   }
   const progress = planProgress(plan, entry.record.done);
   let progressNode = null;
   if (progress.total) {
    progressNode = document.createElement('span');
    progressNode.className = 'dashboard-plan-progress';
    progressNode.textContent = `${number.format(progress.completed)} / ${number.format(progress.total)} ${t.planStepsProgress}`;
    tags.append(progressNode);
   }
   meta.append(tags);
   const source = document.createElement(plan.sourceUrl ? 'a' : 'span');
   source.className = 'dashboard-plan-source';
   if (plan.sourceUrl) {
    source.href = plan.sourceUrl;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    source.textContent = t.leadsSource;
   } else source.textContent = t.noSource;
   meta.append(source);
   card.append(cardHead);
   if (plan.barriers.length) {
    const list = document.createElement('ol');
    list.className = 'dashboard-plan-barriers';
    const updateNextStep = () => {
      const items = [...list.children].sort((first, second) =>
        Number(first.dataset.done === 'true') - Number(second.dataset.done === 'true') ||
        Number(first.dataset.order) - Number(second.dataset.order));
      list.append(...items);
      const next = list.querySelector('li:not([data-done="true"])');
      for (const label of list.querySelectorAll('.dashboard-plan-next-label')) {
        label.hidden = label.parentElement !== next;
      }
    };
    for (const [index, barrier] of plan.barriers.entries()) {
          const item = document.createElement('li');
     item.dataset.status = barrier.status;
     item.dataset.order = String(index);
     const taskHeading = document.createElement('h4');
     taskHeading.className = 'dashboard-plan-task-heading';
     taskHeading.id = `plan-task-heading-${plan.scholarshipId}-${index}`;
     taskHeading.textContent = planTaskHeading(barrier, plan, {t, number});
     item.append(taskHeading);

     const top = document.createElement('div');
     top.className = 'dashboard-plan-barrier-head';
     const tag = document.createElement('span');
     tag.className = 'dashboard-tag';
     tag.dataset.status = barrier.status;
    tag.textContent = evidenceCopy[requirementState(barrier)];
     top.append(tag);
     if (barrier.sourceUrl) {
      const link = document.createElement('a');
      link.className = 'dashboard-plan-source';
      link.href = barrier.sourceUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = t.leadsSource;
      top.append(link);
     }
     const nextLabel = document.createElement('span');
     nextLabel.className = 'dashboard-plan-next-label';
     nextLabel.textContent = t.planNextAction;
     const action = document.createElement('p');
     action.className = 'dashboard-plan-action';
     action.textContent = actions[barrier.actionCode] ?? actions.clarify_evidence;
     item.append(nextLabel, action, top);
     const details = document.createElement('details');
     details.className = 'dashboard-plan-action-evidence';
     const summary = document.createElement('summary');
     summary.textContent = t.planQuote;
     details.append(summary);
     if (barrier.excerpt) {
      const quote = document.createElement('blockquote');
      quote.dir = 'auto';
      quote.textContent = barrier.excerpt;
      details.append(quote);
    }
    const evidence = document.createElement('p');
     evidence.className = 'dashboard-plan-evidence';
     evidence.textContent = `${t.planEvidenceLabel} ${t.planEvidence[barrier.evidenceKind] ?? t.planEvidence.requirement_confirmation}`;
     item.append(evidence);
     if (evidenceTool[barrier.evidenceKind]) {
      const supply = document.createElement('a');
      supply.className = 'dashboard-text-link dashboard-plan-supply';
      supply.href = routes.documents;
      supply.dataset.evidenceTool = evidenceTool[barrier.evidenceKind];
      supply.dataset.evidencePlan = plan.scholarshipId;
      supply.dataset.evidenceTitle = title.textContent;
      supply.textContent = t.planSupply;
      item.append(supply);
     }
     if (barrier.excerpt) item.append(details);
     const step = plan.steps.find(candidate => candidate.requirementId === barrier.id);
     if (step) {
      const label = document.createElement('label');
      label.className = 'dashboard-plan-step';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = entry.record.done.includes(step.id);
      item.dataset.done = String(box.checked);
      box.addEventListener('change', async () => {
       if (await awaitAccount() !== account) return;
       setPlanStep(storage(), account, plan.scholarshipId, step.id, box.checked);
       item.dataset.done = String(box.checked);
       const done = new Set(entry.record.done);
       if (box.checked) done.add(step.id); else done.delete(step.id);
       entry.record.done = [...done];
       updateNextStep();
      box.focus();
       if (progressNode) progressNode.textContent = `${number.format(plan.steps.filter(candidate => done.has(candidate.id)).length)} / ${number.format(plan.steps.length)} ${t.planStepsProgress}`;
      });
      const text = document.createElement('span');
      text.textContent = t.planStepRecord;
      label.append(box, text);
      item.append(label);
     }
     list.append(item);
    }
    updateNextStep();
    card.append(list);
  } else {
    const clear = document.createElement('p');
    clear.className = 'dashboard-note';
    clear.textContent = t.planNoBarriers;
    card.append(clear);
   }
   const scope = document.createElement('details');
   scope.className = 'dashboard-plan-scope';
   const scopeHeading = document.createElement('summary');
  scopeHeading.textContent = `${evidenceCopy.support} · ${t.planAssessmentScope}`;
   const scopeNote = document.createElement('p');
   scopeNote.className = 'dashboard-note';
   scopeNote.textContent = t.planAssessmentScopeNote;
   scope.append(scopeHeading, scopeNote);
  const limitations = document.createElement('p');
  limitations.className = 'dashboard-note';
  limitations.textContent = evidenceCopy.scope;
  scope.append(limitations);
  const requirements = document.createElement('ul');
  for (const requirement of plan.requirements) {
   const item = document.createElement('li');
   const state = document.createElement('strong');
   state.textContent = evidenceCopy[requirementState(requirement)];
   item.append(state);
   if (requirement.excerpt) {
    const quote = document.createElement('blockquote');
    quote.dir = 'auto';
    quote.textContent = requirement.excerpt;
    item.append(quote);
   }
   requirements.append(item);
  }
  scope.append(requirements);
   card.append(meta, scope);
   // Qualification and language guidance are preparation steps too. They are
   // rendered from the stored plan, so they survive reloads and devices, and a
   // tick is the student's own note that the evidence is in hand.
   const guidance = plan.steps.filter(step => step.kind === 'qualification' || step.kind === 'language');
   if (guidance.length) {
    const block = document.createElement('div');
    block.className = 'dashboard-plan-guidance';
    const heading = document.createElement('p');
    heading.className = 'dashboard-plan-guidance-title';
    heading.textContent = t.planGuidanceTitle;
    const note = document.createElement('p');
    note.className = 'dashboard-note';
    note.textContent = t.planGuidanceNote;
    const list = document.createElement('ul');
    list.className = 'dashboard-plan-guidance-list';
    for (const step of guidance) {
     const item = document.createElement('li');
     item.dataset.kind = step.kind;
     const label = document.createElement('label');
     label.className = 'dashboard-plan-step';
     const box = document.createElement('input');
     box.type = 'checkbox';
     box.checked = entry.record.done.includes(step.id);
     box.addEventListener('change', async () => {
      if (await awaitAccount() !== account) return;
      setPlanStep(storage(), account, plan.scholarshipId, step.id, box.checked);
      const done = new Set(entry.record.done);
      if (box.checked) done.add(step.id); else done.delete(step.id);
      entry.record.done = [...done];
     });
     const text = document.createElement('span');
     text.textContent = t.planGuidanceLabels[step.actionCode] ?? step.actionCode.replace(/_/g, ' ');
     label.append(box, text);
     item.append(label);
     // A language step's evidence and trigger are the engine's English prose;
     // the plan card shows the localized equivalent instead of that sentence.
     const languageStep = step.kind === 'language';
     if (step.requiredEvidence) {
      const need = document.createElement('p');
      need.className = 'dashboard-plan-guidance-need';
      const evidence = languageStep ? t.planGuidanceLanguageNeed : (t.planGuidanceEvidence[step.requiredEvidence] ?? step.requiredEvidence);
      need.textContent = `${t.planGuidanceEvidenceLabel} ${evidence}`;
      item.append(need);
     }
     if (step.reassessWhen) {
      const when = document.createElement('p');
      when.className = 'dashboard-plan-field-note';
      const trigger = languageStep ? t.planGuidanceLanguageReassess : (t.planGuidanceReassess[step.reassessWhen] ?? step.reassessWhen);
      when.textContent = `${t.planGuidanceReassessLabel} ${trigger}`;
      item.append(when);
     }
     if (step.sourceUrl) {
      const link = document.createElement('a');
      link.className = 'dashboard-plan-source';
      link.href = step.sourceUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = t.leadsSource;
      item.append(link);
     }
     list.append(item);
    }
    block.append(heading, note, list);
    card.append(block);
   }
   // A recheck may have replaced the reviewed source itself. That is not the
   // same as "your evidence changed", so it is reported on its own.
   if (entry.record.previous?.statuses) {
    const diff = reassess(
     {statuses: entry.record.previous.statuses, sourceDigest: entry.record.previous.digest},
     {requirements: plan.requirements, sourceDigest: plan.sourceDigest}
    );
    if (diff.sourceChanged) {
     const warn = document.createElement('p');
     warn.className = 'dashboard-plan-delta warn';
     warn.textContent = t.planSourceChanged;
     card.append(warn);
    } else if (diff.changed) {
     const delta = document.createElement('div');
     delta.className = 'dashboard-plan-delta';
     const deltaTitle = document.createElement('p');
     deltaTitle.textContent = t.planDeltaTitle;
     const list = document.createElement('ul');
     for (const [value, label] of [
      [diff.improved.length, t.planDeltaMet],
      [diff.worsened.length, t.planDeltaAttention],
      [diff.added.length, t.planDeltaAdded],
      [diff.removed.length, t.planDeltaRemoved]
     ]) {
      if (!value) continue;
      const item = document.createElement('li');
      const amount = document.createElement('bdi');
      amount.textContent = number.format(value);
      item.append(amount, ` ${label}`);
      list.append(item);
     }
     delta.append(deltaTitle, list);
     card.append(delta);
    }
   }
   // Deadlines, self-reported status, notes and history belong to the record,
   // not to the evaluation, so they are rendered from the record alone.
   renderPlanManagement(card, entry, {t, language, formatDate: formatLocalizedDate, commit});
   const footer = document.createElement('div');
   footer.className = 'dashboard-plan-footer';
   const remove = document.createElement('button');
   remove.type = 'button';
   remove.className = 'dashboard-plan-remove';
   remove.textContent = t.planRemove;
   remove.addEventListener('click', async () => {
    if (await awaitAccount() !== account) return;
    const removed = removePlan(storage(), account, plan.scholarshipId);
    await renderPlanSection(section, removed.removed ? t.planRemoved : t.planRecheckPartial);
    section.querySelector('h2')?.focus();
    // Removing the last plan empties the list, and the list owns the sync
    // button. Push the tombstone now so another device observes the deletion
    // instead of waiting for a fresh page load.
    void (async () => {
     try {
      const token = await getInferenceToken();
      const result = await syncPlans({storage: storage(), accountId: account, request: (path, init) => documentRequest(path, {token, ...init})});
      lastPlanSync.set(account, result);
     } catch { /* the queued delete is retried on the next sync */ }
    })();
   });
   footer.append(remove);
   card.append(footer);
   body.append(card);
  }
  const device = document.createElement('p');
  device.className = 'dashboard-note dashboard-plan-device';
  device.textContent = t.planDevice;
  // The device note is only true when the account copy is absent or offline.
  device.hidden = syncState?.status === 'synced';
  section.replaceChildren(head, note, toolbar, status, body, device);
  if (kept) restorePlanState(section, kept);
 }
 function runSavedSync({announce = false, reconcile = null} = {}) {
  return (async () => {
   const account = await awaitAccount();
   if (!account) return;
   if (visibleAccess() !== 'enrolled') return;
   const token = await getInferenceToken();
   if(accountId()!==account)return;
   const result = await syncResearchSaved({
    accountId: account,
    request: (path, init) => documentRequest(path, {token, ...init}),
    reconcile
   });
   if(accountId()!==account)return;
   lastSavedSync.set(account, result);
   if (announce) {
    savedNotice = result.status === 'synced' ? t.savedSyncDone
     : result.status === 'needsConfirmation' ? ''
     : result.status === 'offline' ? t.savedSyncOffline
     : result.status === 'unsupported' ? t.savedSyncUnsupported
     : t.savedSyncFailed;
   }
   if (view === 'saved' && alive()) void renderSaved();
  })().catch(() => {
   if (announce) {
    savedNotice = t.savedSyncFailed;
    if (view === 'saved' && alive()) void renderSaved();
   }
  });
 }
 async function renderSaved() {
  const request = ++savedRenderToken;
  let saved = new Set(getSavedResearchIds());
  let rows = researchScholarships.filter(row => saved.has(row.id));
  // Account resolution must finish before deciding whether synchronization is
  // available. Starting on Saved used to leave the account scope unstarted, so
  // the sync control stayed hidden and the list never reached the account.
  const account = await awaitAccount();
  if (request !== savedRenderToken || view !== 'saved' || !alive() || visibleAccess() !== 'enrolled') return;
  saved = new Set(getSavedResearchIds());
  rows = researchScholarships.filter(row => saved.has(row.id));
  const syncState = account ? lastSavedSync.get(account) : null;
  const reconcile = syncState?.status === 'needsConfirmation' && typeof syncState.erasedAt === 'string' ? syncState : null;
  // A prompt is new whenever it appears or its exact snapshot/watermark changes.
  // An unchanged re-render (for example after a language switch) keeps the
  // student's current focus instead of moving it back to the heading.
  const reconcileKey = reconcile ? `${account ?? ''}|${reconcile.erasedAt}|${reconcile.ids.join('|')}` : '';
  const reconcileAppeared = Boolean(reconcileKey) && reconcileKey !== shownReconcileKey;
  shownReconcileKey = reconcileKey;
  const listIsSynced=syncState?.status==='synced'&&JSON.stringify([...saved])===JSON.stringify(syncState.ids);
  const note = document.createElement('p');
  note.textContent = listIsSynced ? t.savedSyncSynced
   : reconcile || syncState?.status === 'needsConfirmation' ? t.savedSyncLocal
   : syncState?.status === 'offline' ? t.savedSyncOffline
   : syncState?.status === 'unsupported' ? t.savedSyncUnsupported
   : account ? t.savedSyncLocal : t.savedNote;
  const browse = document.createElement('a');
  browse.className = 'dashboard-action';
  browse.href = '#research-explorer-mount';
  browse.textContent = t.browse;
  const syncButton = document.createElement('button');
  syncButton.type = 'button';
  syncButton.className = 'dashboard-action';
  syncButton.dataset.savedSync = '';
  syncButton.textContent = t.planSyncNow;
  syncButton.hidden = !account || !!reconcile;
  syncButton.addEventListener('click', () => {
   syncButton.disabled = true;
   savedNotice = t.planSyncing;
   status.textContent = savedNotice;
   void runSavedSync({announce: true}).finally(() => { syncButton.disabled = false; });
  });
  const status = document.createElement('p');
  status.setAttribute('role','status');
  status.textContent = savedNotice;
  // The privacy note tells people to clear this list here, so this view must
  // actually offer that action.
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'dashboard-action';
  clear.dataset.savedClear = '';
  clear.textContent = t.clearSaved;
  clear.hidden = !rows.length || !!reconcile;
  clear.addEventListener('click', () => {
   savedNotice = clearSavedResearch().cleared ? t.clearedSaved : t.privacyError;
   void renderSaved().then(() => {
    if (view === 'saved' && alive()) panel.querySelector(savedNotice===t.clearedSaved ? '.dashboard-saved-empty a' : '[data-saved-clear]')?.focus();
   });
   if (account) void runSavedSync();
  });
  let reconcileBox = null;
  if (reconcile) {
   reconcileBox = document.createElement('section');
   reconcileBox.className = 'dashboard-saved-reconcile';
   reconcileBox.dataset.savedReconcile = '';
   reconcileBox.setAttribute('aria-labelledby', 'dashboard-saved-reconcile-title');
   reconcileBox.setAttribute('aria-live', 'polite');
   const heading = document.createElement('h3');
   heading.id = 'dashboard-saved-reconcile-title';
   // Programmatic focus target for the confirmation prompt; not in the Tab order.
   heading.tabIndex = -1;
   heading.textContent = t.savedReconcileTitle;
   const formatErased = value => {
    try {
     const date = new Date(value);
     if (!Number.isFinite(date.getTime())) return value;
     // Pashto ships no browser date pattern, so the shared formatter builds the
     // date instead of letting the confirmation print an English one.
     return formatLocalizedDate(date, language, {time: true});
    } catch { return value; }
   };
   const body = document.createElement('p');
   body.dir = 'auto';
   body.textContent = t.savedReconcileBody.replace('{date}', formatErased(reconcile.erasedAt));
   const keepNote = document.createElement('p');
   keepNote.textContent = t.savedReconcileKeepNote;
   const keep = document.createElement('button');
   keep.type = 'button';
   keep.className = 'dashboard-action';
   keep.dataset.savedReconcileKeep = '';
   keep.textContent = t.savedReconcileKeep;
   const discardNote = document.createElement('p');
   discardNote.textContent = t.savedReconcileDiscardNote;
   const discard = document.createElement('button');
   discard.type = 'button';
   discard.className = 'dashboard-action';
   discard.dataset.savedReconcileDiscard = '';
   discard.textContent = t.savedReconcileDiscard;
   const resolve = choice => {
    keep.disabled = true;
    discard.disabled = true;
    savedNotice = t.planSyncing;
    status.textContent = savedNotice;
    void runSavedSync({announce: true, reconcile: {choice, erasedAt: reconcile.erasedAt, ids: [...reconcile.ids]}}).finally(() => {
     keep.disabled = false;
     discard.disabled = false;
    });
   };
   keep.addEventListener('click', () => resolve('keep'));
   discard.addEventListener('click', () => resolve('discard'));
   const options = document.createElement('div');
   options.className = 'dashboard-saved-reconcile-choices';
   const keepOption = document.createElement('div');
   keepOption.className = 'dashboard-saved-reconcile-option';
   keepOption.append(keepNote, keep);
   const discardOption = document.createElement('div');
   discardOption.className = 'dashboard-saved-reconcile-option';
   discardOption.append(discardNote, discard);
   options.append(keepOption, discardOption);
   reconcileBox.append(heading, body, options);
  }
  const list = document.createElement(rows.length ? 'ul' : 'h2');
  if (!rows.length) list.textContent = t.noSaved;
  else {
   list.className = 'dashboard-saved-list';
   for (const row of rows) {
    const item = document.createElement('li');
    const source = researchSourceUrl(row.sourceUrl);
    const label = document.createElement(source ? 'a' : 'span');
    label.className = 'dashboard-scholarship-title';
    label.lang = 'en';
    label.dir = 'ltr';
    label.textContent = row.title;
    if (source) {
     label.href = source;
     label.target = '_blank';
     label.rel = 'noopener noreferrer';
    } else label.append(` · ${t.noSource}`);
    item.append(label);
    const limit = researchNote(row.id, language);
    if (limit) {
     const text = document.createElement('p');
     text.className = 'dashboard-lead-note';
     text.textContent = limit;
     item.append(text);
    }
    list.append(item);
   }
  }
  const actions = document.createElement('div');
  actions.className = 'dashboard-saved-actions';
  actions.append(browse,syncButton,clear);
  // Re-renders happen after async sync work (and on clear) while the student
  // may still have focus on a control in this panel. Restore it instead of
  // dropping keyboard focus to the document body.
  const focused = panel.contains(document.activeElement) ? document.activeElement : null;
  const focusKey = focused?.matches('.dashboard-saved-empty a') ? '.dashboard-saved-empty a'
   : focused?.matches('[data-saved-reconcile-keep]') ? '[data-saved-reconcile-keep]'
   : focused?.matches('[data-saved-reconcile-discard]') ? '[data-saved-reconcile-discard]'
   : focused?.matches('[data-saved-clear]') ? '[data-saved-clear]' : null;
  const focusedLink = focusKey ? null : focused?.tagName === 'A' ? focused : null;
  const focusLinks = focusedLink ? [...panel.querySelectorAll('a')] : [];
  const focusIndex = focusedLink ? focusLinks.indexOf(focusedLink) : -1;
  const focusHref = focusedLink?.getAttribute('href') ?? null;
  if (!rows.length) {
   const empty = document.createElement('section');
   empty.className = 'dashboard-saved-empty';
   empty.append(list,note,actions);
   panel.replaceChildren(...(reconcileBox ? [reconcileBox] : []), empty, status);
  } else panel.replaceChildren(...(reconcileBox ? [reconcileBox] : []), list, note, actions, status);
  if (reconcileAppeared) panel.querySelector('#dashboard-saved-reconcile-title')?.focus({preventScroll:true});
  else if (focusKey) panel.querySelector(focusKey)?.focus({preventScroll:true});
  else if (focusIndex >= 0) {
   const nextLinks = [...panel.querySelectorAll('a')];
   const matching = focusHref ? nextLinks.find(link => link.getAttribute('href') === focusHref) : null;
   (matching ?? nextLinks[Math.min(focusIndex,nextLinks.length - 1)])?.focus({preventScroll:true});
  }
  if (account && currentAccess() === 'enrolled' && !autoSavedSync.has(account)) {
   autoSavedSync.add(account);
   void runSavedSync();
  }
 }
 function refreshPersonalDetails() {
  const current = panel.querySelector('[data-personal-details]');
  if (!current) return;
  const next = current.cloneNode(false);
  current.replaceWith(next);
  mountPersonalDetails(next, {language, signIn: t.signInRequired, displayName: getDisplayName(), account: getAccount()});
 }
 function legalLinks() {
  const legal = legalLinkCopy[language] ?? legalLinkCopy.en;
  const draft = isLegalTextApproved() ? '' : ` (${legal.draft})`;
  return `<nav class="dashboard-legal" aria-labelledby="dashboard-legal-title"><h2 id="dashboard-legal-title">${escapeHtml(legal.settings)}</h2><ul><li><a href="${legalRoutes.privacy}">${escapeHtml(legal.privacy + draft)}</a></li><li><a href="${legalRoutes.terms}">${escapeHtml(legal.terms + draft)}</a></li></ul></nav>`;
 }
 function renderAccount(access = visibleAccess()) {
  if (access !== 'enrolled') {
   // Sign-in settings (providers, verification, sign-out) belong to Firebase
   // and stay available. Private profile data, export and deletion require
   // confirmed pilot access and would only fail, so they are not offered here.
   panel.innerHTML = `<div data-account-security></div><p class="dashboard-note dashboard-access-account" data-access-state="${access}">${escapeHtml(betaText(language, 'dashboard')?.accessAccountNote ?? t.accessAccountNote)}</p>${legalLinks()}`;
   void mountAccountSecurity(panel.querySelector('[data-account-security]'), {language});
   return;
  }
  // Settings, then the student's own details, then their data. Download and
  // deletion are separate blocks with their own explanation, so a student
  // reaching for a copy never lands on the destructive action.
  const a = authText(language);
  panel.innerHTML = `<div data-account-security></div><div data-personal-details></div><section class="dashboard-privacy" aria-labelledby="account-data-title">
   <h2 id="account-data-title">${t.privacy}</h2>
   <p>${t.privacyNote}</p>
   <div class="privacy-split">
    <section class="privacy-block" aria-labelledby="account-export-title">
     <h3 id="account-export-title">${escapeHtml(a.exportTitle)}</h3>
     <p>${escapeHtml(a.exportNote)}</p>
     <button type="button" class="dashboard-action" data-privacy="export">${t.exportData}</button>
    </section>
    <section class="privacy-block privacy-block-danger" aria-labelledby="account-delete-title">
     <h3 id="account-delete-title">${escapeHtml(a.deleteTitle)}</h3>
     <p>${escapeHtml(a.deleteNote)}</p>
     <button type="button" class="dashboard-action danger" data-privacy="delete">${t.deleteData}</button>
    </section>
   </div>
   <p class="privacy-status" role="status"></p>
   <p class="privacy-note">${t.deleteLocalNote}</p></section>${legalLinks()}`;
  void mountAccountSecurity(panel.querySelector('[data-account-security]'), {language});
  refreshPersonalDetails();
  const status = panel.querySelector('.privacy-status');
  const [exportButton, deleteButton] = panel.querySelectorAll('[data-privacy]');
  let confirming = false, timer;
  exportButton.addEventListener('click', async () => {
   exportButton.disabled = true; status.textContent = t.privacyBusy;
   try {
    const token = await getInferenceToken();
    const data = await documentRequest('/api/export', {token});
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'}));
    const link = document.createElement('a');
    link.href = url; link.download = 'bursyar-my-data.json';
    document.body.append(link);
    try { link.click(); }
    finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
    status.textContent = t.exported;
   } catch (error) { status.textContent = error.code === 'rateLimitError' ? rateLimitText(language) : t[error.code] ?? t.privacyError; }
   finally { exportButton.disabled = false; }
  });
  deleteButton.addEventListener('click', async () => {
   if (!confirming) {
    confirming = true; deleteButton.textContent = t.deleteConfirm;
    timer = setTimeout(() => { confirming = false; deleteButton.textContent = t.deleteData; }, 8000);
    return;
   }
   clearTimeout(timer); confirming = false;
   exportButton.disabled = deleteButton.disabled = true; status.textContent = t.privacyBusy;
   try {
    // The erase applies to the account signed in when the student confirmed.
    // Its device plans and synced saved scholarships are the ones cleared,
    // even if the account changes while the request is in flight.
    const erased = await awaitAccount();
    const token = await getInferenceToken();
    if(!erased||accountId()!==erased)throw Error('Account changed');
    await documentRequest('/api/erase', {token, method: 'DELETE'});
    // "Delete all my data" must include device-only plans and synced saved list.
    if (erased) {
     clearPlans(storage(), erased);
     clearSavedResearch({clearSyncMeta: true,accountId:erased});
     lastSavedSync.delete(erased);
     autoSavedSync.delete(erased);
    }
    status.textContent = t.deleted;
    refreshPersonalDetails();
    // Documents and verifications now belong to an empty account: remount them
    // so no stale record stays visible after deletion.
    document.dispatchEvent(new CustomEvent('bursyar:identity'));
   } catch (error) { status.textContent = error.code === 'mutationUncertain' ? t.deleteUncertain : error.code === 'unavailableError' ? t.deleteRetry : error.code === 'rateLimitError' ? rateLimitText(language) : (t[error.code] ?? t.privacyError); }
   finally {
    deleteButton.textContent = t.deleteData;
    exportButton.disabled = deleteButton.disabled = false;
   }
  });
 }
 function sync(signedIn, focus = false) {
  renderAuthBanner();
  if (journeyReviewRoute !== null && location.hash === journeyReviewRoute) {
   restoreTools();
   view = 'review';
   root.classList.add('dashboard-review-mode');
   root.hidden = false;
   site.hidden = true;
   panel.replaceChildren();
   title.textContent = journeyReviewTitle(language);
   mountJourneyReview(panel, language);
   return;
  }
  root.classList.remove('dashboard-review-mode');
  // A private dashboard deep link is preserved while signed out: the public site
  // is shown, and the pending route opens as soon as the visitor signs in.
  const next = signedIn && Object.keys(routes).find(key => routes[key] === location.hash);
  const entry = site.querySelector('#dashboard-entry');
  if (entry) entry.hidden = !signedIn;
  if (view === next) return;
  if (next !== 'saved') shownReconcileKey = '';
  const wasOpen = !!view;
  restoreTools();
  view = next;
  if (view !== 'assessments') { pendingLeadSource = null; pendingPlan = null; }
  // The way back is offered only on the page the student was sent to.
  if (view !== 'documents') returnPlan = null;
  root.hidden = !view;
  site.hidden = !!view;
  panel.replaceChildren();
  if (!view) {
   document.title = siteTitle;
   // Leaving the dashboard (sign-out or a public route) must not keep the
   // account menu open over the public page or over the next sign-in's banner.
   // <details> has no close() method: clear its open state directly.
   account.open = false;
   // Re-inserting an already attached control would remove it and drop focus
   // from the open account dialog; only bring it back from the dashboard.
   if (accountControls.parentElement !== originalAccount) originalAccount.insertBefore(accountControls, accountFooter);
   if (wasOpen) {
    // The tools are back in the public page: let the shell show the view that
    // holds this destination before focus and scroll are applied to it.
    onLeave();
    const target = document.getElementById(location.hash.slice(1)) ?? site.querySelector('#top');
    if (target) {
     const disclosure = target.closest('details');
     if (disclosure) disclosure.open = true;
     target.tabIndex = -1;
     target.focus({preventScroll:true});
     target.scrollIntoView({block:'start'});
    }
   }
   return;
  }
  originalAccount.close?.();
  account.append(accountControls);
  title.textContent = view === 'home' ? t.title : t[view];
  // Every dashboard view is a separate location for history, bookmarks and
  // screen-reader view changes, so the tab title must follow it.
  document.title = `${title.textContent} · ${brand}`;
  for (const link of root.querySelectorAll('.dashboard-nav-link')) {
   if (link.hash === routes[view]) link.setAttribute('aria-current','page');
   else link.removeAttribute('aria-current');
  }
  renderCurrentView();
  if (focus) {
   // Mark this focus as part of the route change so the heading is announced
   // without painting a ring that looks like a validation error.
   title.classList.add('is-route-focus');
   title.focus({preventScroll:true});
   window.scrollTo(0,0);
  }
  if (view === 'documents' && reviewRequested) openPendingDocument(panel.querySelector('#documents-mount'));
  reviewRequested = false;
  if (pendingTool) {
   const link = pendingTool;
   pendingTool = null;
   if (link.route === view) void revealTool(link);
  }
 }
 // The root element survives every render, so replace its handler instead of
 // adding another one each time the dashboard is mounted.
 const onClick = event => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a');
  if (!link) return;
  if (link.hasAttribute('data-dashboard-lead-source')) {
    pendingLeadSource = researchSourceUrl(link.dataset.dashboardLeadSource);
  }
  if (link.hasAttribute('data-dashboard-review')) reviewRequested = true;
  if (link.dataset.returnPlan) pendingPlan = link.dataset.returnPlan;
  if (link.dataset.evidenceTool) {
   returnPlan = {id:link.dataset.evidencePlan, title:link.dataset.evidenceTitle};
   pendingTool = toolLinks[link.dataset.evidenceTool];
  }
  // Only same-page links are ours; an official source may carry any fragment.
  const tool = link.getAttribute('href')?.startsWith('#') ? toolLinks[link.hash] : null;
  if (tool) {
   event.preventDefault();
   if (tool.route === view) void revealTool(tool);
   else { pendingTool = tool; location.hash = routes[tool.route]; }
   return;
  }
  if (link.hash === '#dashboard-title') {
   event.preventDefault();
   const target = root.querySelector(link.hash);
   if (target) {
    target.tabIndex = -1;
    // The reader moved focus deliberately, so the visible focus indicator applies.
    target.classList.remove('is-route-focus');
    target.focus({preventScroll:true});
   }
  }
 };
 root.__dashboardCleanup?.();
 const unsubscribeAuthStatus = subscribeAuthStatus(() => {
  if (!root.isConnected) return;
  const nextCapability = authState().capability;
  if (nextCapability !== lastCapability) {
   lastCapability = nextCapability;
   capabilityAccount = currentAccountUid();
  }
  renderAuthBanner();
  syncAccessFromStatus();
 });
 const onExternalSavedChange = event => {
  if (!alive() || view !== 'saved' || visibleAccess() !== 'enrolled') return;
  const detail = event.detail ?? {};
  const current = accountId();
  if (detail.accountId && detail.accountId !== current) return;
  // Another tab changed this account's local saved state. Re-run sync so an
  // open erasure prompt is rebound to the new snapshot and watermark instead
  // of remaining a clickable decision for an older list.
  void runSavedSync({announce: false});
 };
 document.addEventListener('bursyar:research-saved-external', onExternalSavedChange);
 root.addEventListener('click', onClick);
 root.__dashboardCleanup = () => {
  document.removeEventListener('bursyar:research-saved-external', onExternalSavedChange);
  root.removeEventListener('click', onClick);
  unsubscribeAuthStatus();
 };
 subscribeProfile(() => {
  // A detached dashboard (language switch rebuilt the shell) must not paint
  // into the removed document, and a profile refresh must never replace the
  // access panel with private home controls for an unenrolled/unverified account.
  if (!alive() || view !== 'home') return;
  if (visibleAccess() !== 'enrolled') { renderCurrentView(); return; }
  renderHome();
 });
 const refreshAccountViews = () => {
  if (!alive() || !view) return;
  const access = visibleAccess();
  if (access !== renderedAccess) { renderCurrentView(); return; }
  if (access !== 'enrolled') return;
  if (view === 'home') renderHome();
  else if (view === 'saved') void renderSaved();
  else if (view === 'assessments') {
   const section = panel.querySelector('#dashboard-plan');
   if (section) void renderPlanSection(section);
  }
 };
 // A saved assessment and an identity change both alter these views.
 document.addEventListener('bursyar:plan', refreshAccountViews);
 document.addEventListener('bursyar:open-plan', event => {
  if (!root.isConnected) return;
  if (view === 'assessments') focusPlan(event.detail);
  else pendingPlan = event.detail;
 });
 // A newly verified address keeps the same account id but changes what the
 // server allows, so an open settings page reloads its personal details.
 document.addEventListener('bursyar:identity', () => {
  if (!root.isConnected || view !== 'account') return;
  if (visibleAccess() !== 'enrolled') renderCurrentView();
  else refreshPersonalDetails();
 });
 let displayedAccount = accountId();
 let displayedName = getDisplayName();
 onAccountChange(() => {
  const currentAccount = accountId();
  shownReconcileKey = '';
  if (view === 'account' && currentAccount !== displayedAccount) {
   if (visibleAccess() !== 'enrolled') renderCurrentView();
   else refreshPersonalDetails();
  }
  displayedAccount = currentAccount;
  refreshAccountViews();
 });
 return {sync, update() {
  renderAuthBanner();
  // The provider name can arrive after the page was drawn.
  if (view === 'account' && getDisplayName() !== displayedName) {
   if (visibleAccess() !== 'enrolled') { renderCurrentView(); return; }
   refreshPersonalDetails();
  }
  displayedName = getDisplayName();
  if (view === 'home') {
   if (visibleAccess() !== 'enrolled') { renderCurrentView(); return; }
   const focused = panel.contains(document.activeElement) ? document.activeElement : null;
   const index = [...panel.querySelectorAll('a')].indexOf(focused);
   renderHome();
   if (index >= 0) panel.querySelectorAll('a')[index]?.focus({preventScroll:true});
  } else if (view === 'saved') {
   // renderSaved() preserves focus on the matching source/browse link itself.
   if (visibleAccess() !== 'enrolled') renderCurrentView();
   else void renderSaved();
  }
 }};
}
