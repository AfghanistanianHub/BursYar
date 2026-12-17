// A tab that stays open across a deploy still runs the old main script. Its lazy
// chunks (analyser, research list, dashboard...) have content hashes that the new
// deployment no longer serves, so each import gets a 404 and the panel stays empty.
// Vite reports that as a cancelable `vite:preloadError` event. Reload once to pick
// up the current build; if a reload just happened, stop and let the caller explain.
export const STALE_BUILD_KEY = 'bursyar-stale-build-reload';
export const STALE_BUILD_WINDOW_MS = 60_000;

export function installStaleBuildReload({win = globalThis.window, storage, now = () => Date.now(), reload, onGiveUp} = {}) {
 if (!win?.addEventListener) return () => {};
 const store = storage ?? (() => {try {return win.sessionStorage;} catch {return undefined;}})();
 const doReload = reload ?? (() => win.location.reload());
 const listener = event => {
  // Never let the failed import throw on into a half-mounted panel while reloading.
  event.preventDefault?.();
  // Without storage a reload could repeat forever, so only reload once it is recorded.
  let recorded = false;
  try {
   const last = Number(store.getItem(STALE_BUILD_KEY)) || 0;
   if (!(last && now() - last < STALE_BUILD_WINDOW_MS)) {
    store.setItem(STALE_BUILD_KEY, String(now()));
    recorded = true;
   }
  } catch {/* storage missing or blocked */}
  if (recorded) doReload();
  else onGiveUp?.(event.payload);
 };
 win.addEventListener('vite:preloadError', listener);
 return () => win.removeEventListener('vite:preloadError', listener);
}
