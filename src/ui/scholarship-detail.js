// Scholarship detail page. Facts come only from the research catalogue row; no
// requirement is shown unless it was extracted, and every caveat appears once.
import {researchScholarships, researchDestinations, researchSourceUrl, researchCheckedOn, researchCheckedBy} from '../research-catalog.js';
import {pagePaths} from '../router.js';
import {ui} from './copy.js';
import {icon} from './icons.js';
import {flagStack} from './flags.js';
import {formatDay} from './format.js';
import {esc, levelLabel, fundingLabel, deadlineChip, cautionList, countryLine} from './scholarship-card.js';

export function renderScholarshipDetail(root, id, language = 'en', now = new Date()) {
 if (!root) return null;
 const c = ui(language), d = c.detail;
 const row = researchScholarships.find(item => item.id === id);
 if (!row) {
  root.innerHTML = `<div class="ui-container ui-empty ui-page-body"><span class="ui-empty-icon">${icon('file-search', {size: 28})}</span><h1 id="scholarship-title" tabindex="-1">${esc(d.notFound)}</h1><a class="ui-button ui-button-primary" href="${pagePaths.scholarships}">${esc(d.notFoundAction)}</a></div>`;
  return null;
 }
 const source = researchSourceUrl(row.sourceUrl);
 const chip = deadlineChip(row, language, now);
 const checked = researchCheckedOn(row);
 const by = researchCheckedBy(row);
 const fact = (label, value, extra = '') => `<div class="ui-fact"><dt>${esc(label)}</dt><dd>${value}${extra}</dd></div>`;
 root.innerHTML = `<header class="ui-page-head"><div class="ui-container">
  <a class="ui-backlink" href="${pagePaths.scholarships}">${icon('arrow-left', {size: 16})}${esc(d.back)}</a>
  <p class="ui-scholarship-meta">${flagStack(researchDestinations(row))}<span>${esc(countryLine(row, language))}</span><span aria-hidden="true">·</span><span>${esc(levelLabel(row, language))}</span></p>
  <h1 id="scholarship-title" tabindex="-1" lang="en" dir="ltr">${esc(row.title)}</h1>
  <p class="ui-lead" lang="en" dir="ltr">${esc(row.provider)}</p>
 </div></header>
 <div class="ui-container ui-page-body ui-detail">
  <div class="ui-detail-main ui-stack">
   <section class="ui-card ui-panel" aria-labelledby="detail-req"><h2 id="detail-req">${esc(d.requirements)}</h2>
    <div class="ui-empty ui-empty-inline"><span class="ui-empty-icon">${icon('list', {size: 24})}</span><p><strong>${esc(d.requirementsEmpty)}</strong> ${esc(d.requirementsHint)}</p>${source ? `<button type="button" class="ui-button ui-button-primary" data-research-prepare="${esc(row.id)}">${esc(d.checkSource)}</button>` : ''}</div>
   </section>
   <section class="ui-callout" aria-labelledby="detail-before"><h2 id="detail-before">${icon('info', {size: 18})}${esc(d.before)}</h2><ul>${cautionList(row, language, now).map(([kind, text]) => `<li data-caution="${kind}">${esc(text)}</li>`).join('')}</ul></section>
  </div>
  <aside class="ui-card ui-detail-facts" aria-labelledby="detail-facts">
   <h2 id="detail-facts">${esc(d.facts)}</h2>
   <dl>
    ${fact(d.deadline, `<span class="ui-deadline" data-deadline="${chip.state}">${icon(chip.icon, {size: 15})}<span>${esc(chip.text)}</span></span>`)}
    ${fact(d.level, esc(levelLabel(row, language)))}
    ${fact(d.funding, esc(fundingLabel(row, language)), row.funding && row.funding !== 'unknown' ? `<small>${esc(c.funding.reported)}</small>` : '')}
    ${fact(d.destination, esc(countryLine(row, language)))}
    ${fact(d.checked, esc(checked ? formatDay(checked, language) : c.deadline.unknown), by ? `<small>${esc(by === 'automated_source_read' ? d.automated : d.human)}</small>` : '')}
   </dl>
   ${source ? `<a class="ui-button ui-button-primary ui-button-block" href="${esc(source)}" target="_blank" rel="noopener noreferrer">${esc(d.openSource)} ${icon('arrow-up-right', {size: 16})}<span class="sr-only"> ${esc(c.common.newTab)}</span></a>
   <button type="button" class="ui-button ui-button-secondary ui-button-block" data-research-prepare="${esc(row.id)}">${icon('file-search', {size: 16})}${esc(d.checkSource)}</button>` : ''}
  </aside>
 </div>`;
 return row;
}
