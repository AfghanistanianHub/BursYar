// The one scholarship card used on the landing page and the list, plus the
// shared deadline / funding / caution helpers the detail page also reads.
import {icon} from './icons.js';
import {flagStack} from './flags.js';
import {formatDay, daysUntil} from './format.js';
import {ui, fill} from './copy.js';
import {researchDestinations, researchLabel, researchDeadlineOn, researchDeadlineState, researchSourceUrl, researchFreshness, researchCheckedBy, researchApplicantEligibility} from '../research-catalog.js';
import {researchCopy} from '../research-copy.js';
import {scholarshipPath} from '../router.js';

export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

export function levelLabel(row, language) {
 const c = ui(language);
 const t = researchCopy[language] ?? researchCopy.en;
 return row.degrees.length ? row.degrees.map(degree => c.level[degree] ?? researchLabel(degree, language)).join(' · ') : t.degreeUnknown;
}
export function fundingLabel(row, language) {
 const c = ui(language);
 return c.funding[row.funding === 'full' ? 'full' : row.funding === 'partial' ? 'partial' : 'unknown'];
}
// A recorded deadline is the source's claim, never a confirmed date: the chip
// says when, and the tooltip / detail page says it is unconfirmed.
export function deadlineChip(row, language, now = new Date()) {
 const c = ui(language).deadline;
 const day = researchDeadlineOn(row);
 const state = researchDeadlineState(row, now);
 if (!day) return {state: 'unknown', text: c.unknown, icon: 'help'};
 if (state === 'past') return {state: 'past', text: c.passed, icon: 'circle-x', date: formatDay(day, language)};
 const days = daysUntil(day, now);
 const text = days === 0 ? c.today : fill(c.closes, {date: formatDay(day, language)});
 return {state: days <= 14 ? 'soon' : 'upcoming', text, icon: 'calendar-clock', date: formatDay(day, language), days};
}
export function deadlineChipHtml(row, language, now) {
 const chip = deadlineChip(row, language, now);
 return `<span class="ui-deadline" data-deadline="${chip.state}">${icon(chip.icon, {size: 15})}<span>${esc(chip.text)}</span></span>`;
}
// Every per-row safeguard, as plain sentences. Rendered once: in the card's
// info tooltip and in the detail page's "before you rely on this" list.
export function cautionList(row, language, now = new Date()) {
 const t = researchCopy[language] ?? researchCopy.en;
 const items = [];
 if (researchDeadlineOn(row)) items.push(['deadline', researchDeadlineState(row, now) === 'past' ? t.past : ui(language).deadline.recorded]);
 if (researchFreshness(row, now) === 'stale') items.push(['freshness', t.checkStale]);
 const checkedBy = researchCheckedBy(row);
 if (checkedBy) items.push(['provenance', checkedBy === 'automated_source_read' ? t.checkAutomated : t.checkHuman]);
 const eligibility = researchApplicantEligibility(row);
 items.push(['eligibility', t[eligibility === 'applicant_eligible' ? 'eligibilityEligible' : eligibility === 'applicant_restricted' ? 'eligibilityRestricted' : 'eligibilityUnreviewed']]);
 return items;
}
export function countryLine(row, language) {
 return researchLabel(row.country, language);
}

export function scholarshipCard(row, language, {saved = null, now = new Date(), headingLevel = 3} = {}) {
 const c = ui(language);
 const source = researchSourceUrl(row.sourceUrl);
 const detail = scholarshipPath(row.id);
 const tipId = `tip-${row.id}`;
 const h = `h${headingLevel}`;
 const freshness = researchFreshness(row, now);
 const checkedBy = researchCheckedBy(row);
 const eligibility = researchApplicantEligibility(row);
 const cautions = cautionList(row, language, now).map(([kind, text]) => `<li data-caution="${kind}">${esc(text)}</li>`).join('');
 return `<article class="ui-card ui-scholarship" data-id="${esc(row.id)}"${freshness === 'stale' ? ' data-freshness="stale"' : ''}${checkedBy ? ` data-checked-by="${esc(checkedBy)}"` : ''} data-eligibility="${esc(eligibility)}">
  <div class="ui-scholarship-top">
   <p class="ui-scholarship-meta">${flagStack(researchDestinations(row))}<span>${esc(countryLine(row, language))}</span><span aria-hidden="true">·</span><span>${esc(levelLabel(row, language))}</span></p>
   <span class="ui-tip">
    <button type="button" class="ui-icon-button ui-tip-trigger" aria-describedby="${tipId}" aria-label="${esc(c.common.verifyTip)}">${icon('info', {size: 16})}</button>
    <span role="tooltip" id="${tipId}" class="ui-tip-body"><strong>${esc(c.common.verifyTip)}</strong><ul>${cautions}</ul></span>
   </span>
  </div>
  <${h} class="ui-scholarship-title" lang="en" dir="ltr"><a href="${detail}">${esc(row.title)}</a></${h}>
  <p class="ui-scholarship-provider" lang="en" dir="ltr">${esc(row.provider)}</p>
  <div class="ui-scholarship-chips">${deadlineChipHtml(row, language, now)}<span class="ui-badge" data-funding="${esc(row.funding ?? 'unknown')}">${icon('wallet', {size: 14})}${esc(fundingLabel(row, language))}</span></div>
  <div class="ui-scholarship-actions">
   <a class="ui-button ui-button-secondary ui-button-sm" href="${detail}">${esc(c.common.viewDetails)} ${icon('arrow-right', {size: 14})}</a>
   ${source ? `<a class="ui-button ui-button-ghost ui-button-sm" href="${esc(source)}" target="_blank" rel="noopener noreferrer">${esc(c.common.official)} ${icon('arrow-up-right', {size: 14})}<span class="sr-only"> ${esc(c.common.newTab)}</span></a>` : ''}
   ${saved === null ? '' : `<button type="button" class="ui-icon-button ui-save" data-research-save="${esc(row.id)}" aria-pressed="${saved}" aria-label="${esc(saved ? c.list.saved : c.list.save)}: ${esc(row.title)}">${icon(saved ? 'bookmark-check' : 'bookmark', {size: 18})}</button>`}
  </div>
 </article>`;
}
