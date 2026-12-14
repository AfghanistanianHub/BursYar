// The plan section is rebuilt after every write and when a background sync
// finishes. What the student was doing at that moment is not in the saved plan,
// so it is carried across the redraw: typed but unsaved text, open disclosures
// and keyboard focus. Nothing here is stored or sent anywhere.
const CARD = '.dashboard-plan-card';
const cardOf = (section, id) => [...section.querySelectorAll(CARD)].find(card => card.dataset.scholarship === id);
const scopeOf = (section, id) => id ? cardOf(section, id) : section;
const peers = (scope, element) => [...scope.querySelectorAll(element.tagName)]
 .filter(node => node.className === element.className && node.textContent === element.textContent);

// Only text the student typed is a draft; a value the page filled in is not.
export function trackDrafts(section) {
 if (section.dataset.drafts) return;
 section.dataset.drafts = 'tracked';
 section.addEventListener('input', event => {
  if (event.target.id && event.target.type !== 'checkbox') event.target.dataset.draft = 'true';
 });
}

// What a control just saved is no longer a draft: its fields come back empty and
// its editor closes. Other unsaved text in the plan is left alone.
export function settleDrafts(control) {
 // An autosaving control (the status dropdown) saved its own value; a later
 // redraw must show the stored value, not restore this one over it.
 if (control?.dataset?.draft) delete control.dataset.draft;
 const group = control?.closest?.('.dashboard-plan-deadline-form, .dashboard-plan-task-form, .dashboard-plan-note-form, .dashboard-plan-task-edit');
 if (!group) return;
 for (const field of group.querySelectorAll('[data-draft]')) delete field.dataset.draft;
 if (group.matches('details')) group.open = false;
}

export function capturePlanState(section) {
 const active = section.contains(document.activeElement) ? document.activeElement : null;
 const drafts = [...section.querySelectorAll('[data-draft]')]
  .map(field => ({id: field.id, value: field.value}));
 const open = [...section.querySelectorAll('details[open]')].map(locate);
 return {drafts, open, focus: active && {...locate(active), id: active.id,
  selection: active.matches('textarea, input[type=text], input:not([type])') ? [active.selectionStart, active.selectionEnd] : null}};

 function locate(element) {
  const card = element.closest(CARD)?.dataset.scholarship ?? null;
  return {card, tag: element.tagName, element, index: peers(scopeOf(section, card) ?? section, element).indexOf(element)};
 }
}

export function restorePlanState(section, state) {
 const find = ({card, element, index}) => {
  const scope = scopeOf(section, card);
  return scope ? peers(scope, element)[index] : undefined;
 };
 const byId = id => id ? [...section.querySelectorAll('[id]')].find(node => node.id === id) : undefined;
 for (const item of state.open) { const details = find(item); if (details) details.open = true; }
 for (const {id, value} of state.drafts) {
  const field = byId(id);
  if (!field) continue;
  field.value = value;
  field.dataset.draft = 'true';
 }
 if (!state.focus || (document.activeElement && document.activeElement !== document.body)) return;
 const target = byId(state.focus.id) ?? find(state.focus) ?? cardOf(section, state.focus.card)?.querySelector('h3');
 if (!target) return;
 if (target.matches('h2, h3')) target.tabIndex = -1;
 target.focus({preventScroll: true});
 if (state.focus.selection && target.setSelectionRange) target.setSelectionRange(...state.focus.selection);
}
