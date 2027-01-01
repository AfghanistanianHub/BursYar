// A tab that stays open across a deploy still runs the old main script. Its lazy
// chunks (analyser, research list, dashboard...) have content hashes that the new
// deployment no longer serves, so each import fails.
//
// A failed import is not always an old deployment: a phone losing its connection
// produces the same Vite `vite:preloadError` event. Reloading on that event loses
// a selected document, a running reading, or reviewed text. This module therefore
// separates the two cases:
//   - A genuinely newer deployment is proven by fetching the page HTML without
//     cache and comparing its `bursyar-build` stamp with the running page.
//   - Offline, network, timeout and unknown failures never reload. They show a
//     non-destructive notice with bounded retry and keep all in-memory work.
//   - A proven deployment reloads once only when no registered work guard reports
//     unsaved work. Otherwise the student must explicitly confirm a reload that
//     would discard unsaved work.
//
// Existing callers and tests without a DOM (a plain EventTarget in unit tests)
// keep the original once-per-window reload contract.
export const STALE_BUILD_KEY = 'bursyar-stale-build-reload';
export const STALE_BUILD_WINDOW_MS = 60_000;
export const STALE_BUILD_PROBE_TIMEOUT_MS = 4_000;
export const STALE_BUILD_MAX_RETRIES = 3;

const workGuards = new Set();

// A module with unsaved in-memory work registers a predicate. It must return
// true only while discarding that work would hurt the student. The returned
// function removes the guard.
export function registerStaleBuildWorkGuard(guard) {
 if (typeof guard !== 'function') return () => {};
 workGuards.add(guard);
 return () => { workGuards.delete(guard); };
}

export function staleBuildWorkAtRisk() {
 for (const guard of [...workGuards]) {
  try { if (guard() === true) return true; } catch { /* a broken guard must not block recovery */ }
 }
 return false;
}

// Read the build stamp that vite.config.js writes into index.html.
export function extractBuildStamp(html) {
 const text = String(html ?? '');
 const match = /<meta\s+[^>]*name=["']bursyar-build["'][^>]*>/i.exec(text);
 if (!match) return '';
 const content = /\bcontent=["']([^"']*)["']/i.exec(match[0]);
 return content ? content[1].trim() : '';
}

// Pure classification, kept separate so the decision is easy to test.
//   deployment: the served page has a different, non-empty build stamp
//   network:    the page could not be checked, or it is the same deployment
//   offline:    the browser reports no connection
//   unknown:    there is no build stamp to compare (for example local dev)
export function classifyPreloadFailure({online = true, currentStamp = '', servedStamp = '', probeFailed = false} = {}) {
 if (online === false) return 'offline';
 if (probeFailed) return 'network';
 if (currentStamp && servedStamp) return servedStamp === currentStamp ? 'network' : 'deployment';
 return 'unknown';
}

export const staleBuildCopy = {
 en: {
  networkTitle: 'Connection interrupted',
  networkBody: 'This section did not finish loading. Check your connection, then try again. Nothing you already entered was changed.',
  workSafeBody: 'Your selected file, finished pages and edited text are still here. Check your connection, then try again when you are ready.',
  offlineTitle: 'You appear to be offline',
  offlineBody: 'Reconnect to continue. Your selected file, finished pages and edited text are still here.',
  retry: 'Try again',
  retrying: 'Trying again…',
  retryStillOffline: 'Still no connection. Your work is safe. Reconnect, then try again.',
  retryLimit: 'The connection still did not answer. Your work is safe. Reconnect or reload the page when you are ready.',
  restoredTitle: 'Connection restored',
  restoredBody: 'You can try the section again. Nothing you already entered was changed.',
  dismiss: 'Dismiss',
  updateTitle: 'A newer version of BursYar is available',
  updateBody: 'Reload the page to get the latest version.',
  updateRiskBody: 'Reloading now will discard unsaved document work. Keep working and save it first, or reload and discard the unsaved work.',
  keepWorking: 'Keep working',
  reload: 'Reload page',
  reloadDiscard: 'Reload and discard unsaved work',
  updateFailedTitle: 'The page could not update by itself',
  updateFailedBody: 'Save your work, then reload the page to get the latest version.',
  updateNotice: 'A newer version is ready. Save your work before you reload.',
  confirmAgain: 'Reloading will discard unsaved work. Select the discard button again to reload.'
 },
 fa: {
  networkTitle: 'ارتباط قطع شد',
  networkBody: 'این بخش کامل بارگیری نشد. اتصال خود را بررسی و دوباره تلاش کنید. اطلاعاتی که تا حالا وارد کرده‌اید تغییر نکرده است.',
  workSafeBody: 'فایل انتخاب‌شده، صفحه‌های تمام‌شده و متن ویرایش‌شدهٔ شما هنوز همین‌جا هستند. اتصال خود را بررسی کنید و هر زمان آماده بودید دوباره تلاش کنید.',
  offlineTitle: 'به نظر می‌رسد آفلاین هستید',
  offlineBody: 'برای ادامه دوباره وصل شوید. فایل انتخاب‌شده، صفحه‌های تمام‌شده و متن ویرایش‌شدهٔ شما هنوز همین‌جا هستند.',
  retry: 'تلاش دوباره',
  retrying: 'در حال تلاش دوباره…',
  retryStillOffline: 'هنوز ارتباطی نیست. کار شما محفوظ است. دوباره وصل شوید و سپس تلاش کنید.',
  retryLimit: 'ارتباط هنوز پاسخ نداد. کار شما محفوظ است. هر زمان آماده بودید دوباره وصل شوید یا صفحه را تازه کنید.',
  restoredTitle: 'ارتباط برقرار شد',
  restoredBody: 'می‌توانید دوباره این بخش را باز کنید. اطلاعاتی که وارد کرده‌اید تغییر نکرده است.',
  dismiss: 'بستن',
  updateTitle: 'نسخهٔ تازه‌تری از بورس‌یار در دسترس است',
  updateBody: 'برای گرفتن آخرین نسخه، صفحه را دوباره بارگیری کنید.',
  updateRiskBody: 'بارگیری دوباره اکنون کار ذخیره‌نشدهٔ سند را از بین می‌برد. اول کار را ادامه دهید و ذخیره کنید، یا دوباره بارگیری کنید و کار ذخیره‌نشده را دور بیندازید.',
  keepWorking: 'ادامهٔ کار',
  reload: 'بارگیری دوبارهٔ صفحه',
  reloadDiscard: 'بارگیری دوباره و حذف کار ذخیره‌نشده',
  updateFailedTitle: 'صفحه نتوانست خودش را به‌روز کند',
  updateFailedBody: 'کار خود را ذخیره کنید، سپس برای گرفتن آخرین نسخه صفحه را دوباره بارگیری کنید.',
  updateNotice: 'نسخهٔ تازه آماده است. پیش از بارگیری دوباره کار خود را ذخیره کنید.',
  confirmAgain: 'بارگیری دوباره کار ذخیره‌نشده را از بین می‌برد. برای بارگیری دوباره دکمهٔ حذف را دوباره بزنید.'
 },
 ps: {
  networkTitle: 'اړیکه پرې شوه',
  networkBody: 'دا برخه بشپړه راوړل نه شوه. خپله اړیکه وګورئ، بیا هڅه وکړئ. هغه معلومات چې مخکې مو ولیکل بدل شوي نه دي.',
  workSafeBody: 'ټاکلی فایل، بشپړې شوې پاڼې او سم شوی متن ستاسو لا هم دلته دي. خپله اړیکه وګورئ او کله چې چمتو یاست بیا هڅه وکړئ.',
  offlineTitle: 'ښکاري چې آفلاین یاست',
  offlineBody: 'د دوام لپاره بیا وښلئ. ټاکلی فایل، بشپړې شوې پاڼې او سم شوی متن ستاسو لا هم دلته دي.',
  retry: 'بیا هڅه وکړئ',
  retrying: 'بیا هڅه کېږي…',
  retryStillOffline: 'لا هم اړیکه نشته. ستاسو کار خوندي دی. بیا وښلئ، بیا هڅه وکړئ.',
  retryLimit: 'اړیکې لا هم ځواب ورنه کړ. ستاسو کار خوندي دی. کله چې چمتو یاست بیا وښلئ یا پاڼه تازه کړئ.',
  restoredTitle: 'اړیکه بیا ټینګه شوه',
  restoredBody: 'کولای شئ دا برخه بیا وګورئ. هغه معلومات چې مخکې مو ولیکل بدل شوي نه دي.',
  dismiss: 'تړل',
  updateTitle: 'د بورس‌یار نوی نسخه شته',
  updateBody: 'د وروستي نسخې لپاره پاڼه بیا راواخلئ.',
  updateRiskBody: 'اوس بیا راوړل به ستاسو ساتل شوي سند کار له منځه یوسي. لومړی کار ته دوام ورکړئ او وساتئ، یا بیا یې راواخلئ او ناساته کار له منځه یوسئ.',
  keepWorking: 'کار ته دوام ورکړئ',
  reload: 'پاڼه بیا راواخلئ',
  reloadDiscard: 'بیا راواخلئ او ناساته کار له منځه یوسئ',
  updateFailedTitle: 'پاڼه پخپله تازه نه شوه',
  updateFailedBody: 'خپل کار وساتئ، بیا د وروستي نسخې لپاره پاڼه بیا راواخلئ.',
  updateNotice: 'نوی نسخه چمتو دی. تر بیا راوړلو مخکې خپل کار وساتئ.',
  confirmAgain: 'بیا راوړل به ناساته کار له منځه یوسي. د بیا راوړلو لپاره د له منځه وړلو تڼۍ بیا وټکوئ.'
 }
};

function languageFor(win) {
 const lang = win?.document?.documentElement?.lang;
 if (staleBuildCopy[lang]) return lang;
 try {
  const stored = win?.localStorage?.getItem?.('bursyar-language');
  if (staleBuildCopy[stored]) return stored;
 } catch { /* storage may be blocked */ }
 return 'en';
}

function makeDomUi(win) {
 let node = null;
 let keyHandler = null;
 let currentView = null;
 let inerted = [];
 const clearKeyHandler = () => { if (keyHandler) { win.document?.removeEventListener?.('keydown', keyHandler); keyHandler = null; } };
 const restoreInert = () => {
  for (const [element, value] of inerted) {
   try { element.inert = value; } catch { /* old engines */ }
  }
  inerted = [];
 };
 const inertBackground = doc => {
  restoreInert();
  for (const child of Array.from(doc.body.children ?? [])) {
   if (child === node || ['SCRIPT', 'STYLE', 'LINK', 'TEMPLATE'].includes(child.tagName)) continue;
   inerted.push([child, child.inert === true]);
   try { child.inert = true; } catch { inerted.pop(); }
  }
 };
 const hide = () => {
  clearKeyHandler();
  restoreInert();
  if (node?.parentNode) node.parentNode.removeChild(node);
  node = null;
  currentView = null;
 };
 const show = view => {
  currentView = view;
  const doc = win.document;
  if (!doc?.body || typeof doc.createElement !== 'function') return false;
  if (!node) {
   node = doc.createElement('div');
   node.className = 'stale-build-notice';
   node.dataset.notice = view.kind;
   doc.body.append(node);
  }
  node.dataset.notice = view.kind;
  node.replaceChildren();
  node.setAttribute('role', view.modal ? 'alertdialog' : 'status');
  if (view.modal) node.setAttribute('aria-modal', 'true');
  else node.removeAttribute('aria-modal');
  const heading = doc.createElement('h2');
  heading.className = 'stale-build-notice-title';
  heading.id = `stale-build-title-${view.kind}`;
  heading.textContent = view.title;
  node.setAttribute('aria-labelledby', heading.id);
  const body = doc.createElement('p');
  body.className = 'stale-build-notice-body';
  body.textContent = view.body;
  node.append(heading, body);
  if (view.message) {
   const feedback = doc.createElement('p');
   feedback.className = 'stale-build-notice-feedback';
   feedback.setAttribute('role', 'alert');
   feedback.textContent = view.message;
   node.append(feedback);
  }
  if (view.actions?.length) {
   const row = doc.createElement('div');
   row.className = 'stale-build-notice-actions';
   for (const action of view.actions) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = action.primary ? 'primary-link' : 'text-button';
    button.dataset.action = action.id;
    button.textContent = action.label;
    button.disabled = action.disabled === true;
    if (action.id === view.focusAction) button.autofocus = true;
    button.addEventListener('click', () => { action.onClick?.(); });
    row.append(button);
   }
   node.append(row);
  }
  if (view.modal) {
   clearKeyHandler();
   inertBackground(doc);
   keyHandler = event => {
    if (currentView?.kind !== view.kind) return;
    if (event.key === 'Escape') {
     event.preventDefault();
     view.actions?.find(action => action.id === 'keep-working')?.onClick?.();
     return;
    }
    if (event.key !== 'Tab') return;
    const items = Array.from(node.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'));
    if (!items.length) { event.preventDefault(); return; }
    const first = items[0], last = items[items.length - 1], active = doc.activeElement;
    if (event.shiftKey && (active === first || !node.contains(active))) {
     event.preventDefault();
     try { last.focus?.(); } catch { /* focus is optional */ }
    } else if (!event.shiftKey && (active === last || !node.contains(active))) {
     event.preventDefault();
     try { first.focus?.(); } catch { /* focus is optional */ }
    }
   };
   doc.addEventListener('keydown', keyHandler);
   const focusTarget = node.querySelector(`[data-action="${view.focusAction ?? 'keep-working'}"]:not([disabled])`) ?? node.querySelector('button:not([disabled])');
   try { focusTarget?.focus?.({preventScroll: true}); } catch { /* focus is optional */ }
  } else {
   restoreInert();
  }
  return true;
 };
 return {show, hide};
}

function defaultProbe({win, fetchImpl, timeoutMs = STALE_BUILD_PROBE_TIMEOUT_MS}) {
 const nav = win?.navigator;
 if (nav?.onLine === false) return Promise.resolve({kind: 'offline'});
 const doc = win?.document;
 const selector = 'meta[name="bursyar-build"]';
 const meta = doc?.querySelector?.(selector) ?? doc?.querySelector?.(`meta[name='bursyar-build']`);
 const currentStamp = String(meta?.getAttribute?.('content') ?? meta?.content ?? '').trim();
 if (!currentStamp) return Promise.resolve({kind: 'unknown', currentStamp: ''});
 const doFetch = fetchImpl ?? win?.fetch ?? globalThis.fetch;
 if (typeof doFetch !== 'function') return Promise.resolve({kind: 'network', probeFailed: true, currentStamp});
 let controller = null, timer = null;
 const setT = win?.setTimeout ?? setTimeout;
 const clearT = win?.clearTimeout ?? clearTimeout;
 try {
  if (typeof AbortController === 'function') {
   controller = new AbortController();
   timer = setT(() => { try { controller.abort(); } catch { /* ignore */ } }, timeoutMs);
  }
 } catch { controller = null; }
 const href = String(win?.location?.href ?? 'http://localhost/').split('#')[0];
 return Promise.resolve().then(() => doFetch(href, {cache: 'no-store', credentials: 'same-origin', headers: {accept: 'text/html'}, ...(controller ? {signal: controller.signal} : {})}))
  .then(async response => {
   if (!response?.ok) return {kind: 'network', probeFailed: true, currentStamp};
   const html = await response.text();
   const servedStamp = extractBuildStamp(html);
   if (!servedStamp) return {kind: 'unknown', currentStamp};
   return {kind: servedStamp === currentStamp ? 'network' : 'deployment', currentStamp, servedStamp};
  })
  .catch(() => ({kind: 'network', probeFailed: true, currentStamp}))
  .finally(() => { if (timer) clearT(timer); });
}

// The controller is exported so tests can await the asynchronous decision
// without timers. installStaleBuildReload attaches it to the browser event.
export function createStaleBuildController({
 win = globalThis.window,
 storage,
 now = () => Date.now(),
 reload,
 onGiveUp,
 probeServedBuild,
 currentBuild,
 fetchImpl,
 ui,
 retryDelayMs = 250,
 maxRetries = STALE_BUILD_MAX_RETRIES
} = {}) {
 const store = storage ?? (() => {try {return win?.sessionStorage;} catch {return undefined;}})();
 const doReload = reload ?? (() => win?.location?.reload?.());
 const riskGuard = (win && typeof win.staleBuildWorkAtRisk === 'function') ? () => win.staleBuildWorkAtRisk() : staleBuildWorkAtRisk;
 const notice = ui ?? (win?.document?.body ? makeDomUi(win) : null);
 const state = {busy: false, retries: 0, kind: null, pendingView: null, lastReloadAt: 0};
 let onlineHandler = null;

 const rememberReload = () => {
  try {
   const last = Number(store?.getItem?.(STALE_BUILD_KEY)) || 0;
   if (last && now() - last < STALE_BUILD_WINDOW_MS) return false;
   store.setItem(STALE_BUILD_KEY, String(now()));
   state.lastReloadAt = now();
   return true;
  } catch { return false; }
 };

 const copy = () => staleBuildCopy[languageFor(win)];
 const hide = () => { state.kind = null; state.pendingView = null; notice?.hide?.(); };
 const hasWork = () => { try { return riskGuard() === true; } catch { return false; } };

 const showNetwork = (kind, {restored = false} = {}) => {
  const c = copy();
  const offline = kind === 'offline' || win?.navigator?.onLine === false;
  state.kind = offline ? 'offline' : 'network';
  state.pendingView = null;
  const retryAtLimit = state.retries >= maxRetries;
  const view = {
   kind: offline ? 'offline' : (restored ? 'restored' : 'network'),
   title: restored && !offline ? c.restoredTitle : offline ? c.offlineTitle : c.networkTitle,
   body: restored && !offline ? c.restoredBody : hasWork() ? c.workSafeBody : offline ? c.offlineBody : c.networkBody,
   message: state.retryMessage ?? '',
   actions: [
    {id: 'retry', label: c.retry, primary: true, disabled: retryAtLimit && !(restored && !offline), onClick: () => { void retryFromNotice(); }},
    {id: 'dismiss', label: c.dismiss, onClick: () => hide()}
   ]
  };
  notice?.show?.(view);
  state.pendingView = view;
 };

 const showUpdateBlocked = (servedStamp, {confirming = false} = {}) => {
  const c = copy();
  state.kind = 'deployment';
  const view = {
   kind: 'deployment',
   modal: true,
   title: c.updateTitle,
   body: c.updateRiskBody,
   message: confirming ? c.confirmAgain : '',
   focusAction: 'keep-working',
   actions: [
    {id: 'keep-working', label: c.keepWorking, primary: true, onClick: () => { hideRefreshConfirm(); }},
    {id: 'reload-discard', label: c.reloadDiscard, onClick: () => confirmDiscardReload(servedStamp)}
   ]
  };
  notice?.show?.(view);
  state.pendingView = view;
 };

 const hideRefreshConfirm = () => {
  const c = copy();
  // Keep a small, non-blocking reminder so the student still knows an update is
  // waiting after choosing to keep working. It never reloads by itself.
  state.kind = 'update-waiting';
  const view = {
   kind: 'update-waiting',
   title: c.updateTitle,
   body: c.updateRiskBody,
   actions: [
    {id: 'reload-later', label: c.reloadDiscard, onClick: () => confirmDiscardReload(state.pendingStamp ?? '')},
    {id: 'dismiss', label: c.dismiss, onClick: () => hide()}
   ]
  };
  notice?.show?.(view);
  state.pendingView = view;
 };

 const confirmDiscardReload = servedStamp => {
  // A second explicit click on the discard action is the confirmation. No
  // automatic reload happens while a work guard reports unsaved work.
  if (!state.discardConfirmArmed) {
   state.discardConfirmArmed = true;
   state.pendingStamp = servedStamp ?? state.pendingStamp;
   const c = copy();
   state.kind = 'deployment';
   const view = {
    kind: 'deployment',
    modal: true,
    title: c.updateTitle,
    body: c.updateRiskBody,
    message: c.confirmAgain,
    focusAction: 'keep-working',
    actions: [
     {id: 'keep-working', label: c.keepWorking, primary: true, onClick: () => { state.discardConfirmArmed = false; hideRefreshConfirm(); }},
     {id: 'reload-discard', label: c.reloadDiscard, onClick: () => confirmDiscardReload(servedStamp)}
    ]
   };
   notice?.show?.(view);
   state.pendingView = view;
   return;
  }
  state.discardConfirmArmed = false;
  // The student explicitly confirmed discarding work. Recording the reload
  // window is best effort; it must not block a confirmed reload when storage is
  // blocked (automatic reloads still require a successful record).
  rememberReload();
  hide();
  doReload();
 };

 const showUpdateFailed = () => {
  const c = copy();
  state.kind = 'update-failed';
  const view = {
   kind: 'update-failed',
   title: c.updateFailedTitle,
   body: c.updateFailedBody,
   actions: [
    {id: 'reload', label: c.reload, primary: true, onClick: () => { rememberReload(); hide(); doReload(); }},
    {id: 'dismiss', label: c.dismiss, onClick: () => hide()}
   ]
  };
  notice?.show?.(view);
  state.pendingView = view;
 };

 const reportGiveUp = payload => {
  if (typeof onGiveUp === 'function') onGiveUp(payload);
 };

 const handleDeployment = servedStamp => {
  state.discardConfirmArmed = false;
  state.pendingStamp = servedStamp;
  if (hasWork()) { showUpdateBlocked(servedStamp); return; }
  if (rememberReload()) { hide(); doReload(); return; }
  showUpdateFailed();
 };

 const retryFromNotice = async () => {
  if (state.busy) return;
  if (state.retries >= maxRetries) {
   const c = copy();
   state.retryMessage = c.retryLimit;
   showNetwork(state.kind === 'offline' ? 'offline' : 'network', {restored: state.kind === 'restored'});
   return;
  }
  state.retries += 1;
  state.busy = true;
  state.retryMessage = copy().retrying;
  const wasOffline = state.kind === 'offline';
  showNetwork(wasOffline ? 'offline' : 'network', {restored: state.kind === 'restored'});
  let result;
  try { result = await probe(); }
  catch { result = {kind: 'network', probeFailed: true}; }
  finally { state.busy = false; }
  if (result?.kind === 'deployment') {
   state.retryMessage = '';
   handleDeployment(result.servedStamp);
   return;
  }
  if (result?.kind === 'offline' || win?.navigator?.onLine === false) {
   state.retryMessage = state.retries >= maxRetries ? copy().retryLimit : copy().retryStillOffline;
   showNetwork('offline');
   return;
  }
  // Only claim the connection is restored when the probe verified the served
  // build. An unknown stamp or failed probe leaves the section status unproven.
  if (result?.probeFailed !== true && result?.kind !== 'unknown' && result?.kind !== 'offline') {
   state.retryMessage = '';
   showNetwork('network', {restored: true});
   return;
  }
  state.retryMessage = state.retries >= maxRetries ? copy().retryLimit : copy().retryStillOffline;
  showNetwork('network');
 };

 const probe = async () => {
  if (typeof probeServedBuild === 'function') {
   const result = await probeServedBuild({win, currentStamp: currentStampFor(win), fetchImpl, timeoutMs: STALE_BUILD_PROBE_TIMEOUT_MS});
   if (!result) return {kind: 'network', probeFailed: true};
   if (result.kind) return result;
   if (typeof result.servedStamp === 'string') {
    const stamp = currentStampFor(win);
    return {...result, kind: classifyPreloadFailure({online: win?.navigator?.onLine !== false, currentStamp: stamp, servedStamp: result.servedStamp, probeFailed: result.probeFailed === true})};
   }
   return {kind: 'network', probeFailed: true};
  }
  const raw = await defaultProbe({win, fetchImpl});
  if (raw.kind !== 'network' && raw.kind !== 'unknown') return raw;
  return {...raw, kind: classifyPreloadFailure({online: win?.navigator?.onLine !== false, currentStamp: raw.currentStamp ?? currentStampFor(win), servedStamp: raw.servedStamp ?? '', probeFailed: raw.probeFailed === true})};
 };

 const currentStampFor = target => {
  if (typeof currentBuild === 'string' && currentBuild) return currentBuild;
  const meta = target?.document?.querySelector?.('meta[name="bursyar-build"]');
  return String(meta?.getAttribute?.('content') ?? meta?.content ?? '').trim();
 };

 const handle = async payload => {
  if (state.busy) return;
  state.busy = true;
  try {
   let result;
   try { result = await probe(); } catch { result = {kind: 'network', probeFailed: true}; }
   let kind = result.kind;
   if (kind === 'deployment') {
    const current = currentStampFor(win);
    if (result.servedStamp && current && result.servedStamp === current) kind = 'network';
   }
   if (kind === 'deployment') { handleDeployment(result.servedStamp); return; }
   // A transient failure never reloads, even when no document is selected.
   // Reset retry budget for a fresh failure event.
   state.retries = 0;
   state.retryMessage = '';
   showNetwork(kind === 'offline' || win?.navigator?.onLine === false ? 'offline' : 'network');
  } finally {
   state.busy = false;
  }
 };

 // When the connection returns, allow a new bounded probe/retry. If the student
 // has unsaved work, only the explicit update prompt can reload.
 const attachOnline = () => {
  if (onlineHandler || !win?.addEventListener) return;
  onlineHandler = () => {
   state.retries = 0;
   state.retryMessage = '';
   // Nothing failed to load, or the student closed the notice: this page still
   // works, so a new release must not reload it.
   if (state.busy || !state.kind) return;
   state.busy = true;
   Promise.resolve().then(probe).then(result => {
    state.busy = false;
    if (!state.kind) return;
    if (result?.kind === 'deployment') { handleDeployment(result.servedStamp); return; }
    if (state.kind === 'network' || state.kind === 'offline' || state.kind === 'restored') {
     const healthy = result?.probeFailed !== true && result?.kind !== 'unknown' && result?.kind !== 'offline';
     showNetwork(result?.kind === 'offline' ? 'offline' : 'network', {restored: healthy});
    }
   }).catch(() => {
    state.busy = false;
    if (state.kind === 'network' || state.kind === 'offline') showNetwork('network');
   });
  };
  win.addEventListener('online', onlineHandler);
 };

 attachOnline();
 return {
  handle,
  probe: () => probe(),
  state,
  retriesFromNotice: retryFromNotice,
  isWorkAtRisk: hasWork,
  dispose: () => {
   if (onlineHandler && win?.removeEventListener) win.removeEventListener('online', onlineHandler);
   onlineHandler = null;
   notice?.hide?.();
  }
 };
}

export function installStaleBuildReload(options = {}) {
 const win = options.win ?? globalThis.window;
 if (!win?.addEventListener) return () => {};
 const storageOption = options.storage ?? (() => {try {return win.sessionStorage;} catch {return undefined;}});
 const resolveStorage = () => typeof storageOption === 'function' ? storageOption() : storageOption;
 const now = options.now ?? (() => Date.now());
 const reload = options.reload ?? (() => win.location.reload());
 const onGiveUp = options.onGiveUp;
 const event = options.eventName ?? 'vite:preloadError';
 const canUseDom = Boolean(win.document?.body || options.ui || options.probeServedBuild);
 let controller = null;

 // Plain EventTarget (unit tests, no DOM): keep the original contract — reload
 // once per window when storage can record it, otherwise give up.
 const legacyListener = ev => {
  ev.preventDefault?.();
  let recorded = false;
  try {
   const store = resolveStorage();
   const last = Number(store?.getItem?.(STALE_BUILD_KEY)) || 0;
   if (!(last && now() - last < STALE_BUILD_WINDOW_MS)) {
    store?.setItem?.(STALE_BUILD_KEY, String(now()));
    recorded = true;
   }
  } catch { /* storage missing or blocked */ }
  if (recorded) reload();
  else onGiveUp?.(ev.payload);
 };

 if (!canUseDom) {
  win.addEventListener(event, legacyListener);
  return () => win.removeEventListener(event, legacyListener);
 }

 controller = createStaleBuildController({
    win,
  storage: resolveStorage(),
  now,
  reload,
  onGiveUp,
  probeServedBuild: options.probeServedBuild,
  currentBuild: options.currentBuild,
  fetchImpl: options.fetchImpl,
  ui: options.ui,
  retryDelayMs: options.retryDelayMs,
  maxRetries: options.maxRetries
 });
 const listener = ev => {
  // Never let the failed import throw into a half-mounted panel.
  ev.preventDefault?.();
  void controller.handle(ev.payload);
 };
 win.addEventListener(event, listener);
 const dispose = () => {
  win.removeEventListener(event, listener);
  controller.dispose();
 };
 dispose.handle = controller.handle;
 dispose.controller = controller;
 return dispose;
}
