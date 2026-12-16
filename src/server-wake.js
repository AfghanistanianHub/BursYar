// Wakes the BursYar API before a request that must be sent only once.
//
// The API runs on a host that sleeps when idle and needs about a minute to
// start. A request sent while it starts is answered by the host or the Vercel
// proxy (a loading page, a gateway error or a timeout) and never reaches
// BursYar, so the student only saw "the server was starting up, try again".
// An AI reading must not be sent twice (each one spends the shared AI budget),
// so instead of repeating it this asks the free GET /health until BursYar
// itself answers, and only then is the reading sent, once.

export const WAKE_MS = 90000;
export const WAKE_STEP_MS = 5000;
const PROBE_TIMEOUT_MS = 20000;

const isJson = response => /application\/json/i.test(response.headers?.get?.('content-type') ?? '');

// One probe. Returns 'awake', 'protection' (the Vercel sign-in that guards the
// site has expired; waiting will not help) or 'asleep'.
async function probe(fetchImpl, credentials, signal) {
 let response;
 try {
  response = await fetchImpl('/health', {method: 'GET', credentials, redirect: 'manual', cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(PROBE_TIMEOUT_MS)])});
 } catch (error) {
  if (signal.aborted) throw error;
  return 'asleep';
 }
 if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) return 'protection';
 if (!isJson(response)) {
  response.body?.cancel?.().catch?.(() => {});
  return response.status === 401 || response.status === 403 ? 'protection' : 'asleep';
 }
 const data = await response.json().catch(() => null);
 return response.ok && data?.ok === true ? 'awake' : 'asleep';
}

// Resolves to {awake:true} once BursYar answers, or {awake:false, kind} when
// it did not answer in time ('waking') or the site sign-in expired
// ('protection'). `onWaiting` is called once, after the first probe that finds
// the server asleep, so a quick answer shows no waiting message.
export async function waitForServer({fetchImpl = (...args) => fetch(...args), credentials = 'omit', signal = new AbortController().signal, onWaiting = () => {}, wakeMs = WAKE_MS, stepMs = WAKE_STEP_MS, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), now = () => Date.now()} = {}) {
 const deadline = now() + wakeMs;
 let told = false;
 for (;;) {
  const state = await probe(fetchImpl, credentials, signal);
  if (state === 'awake') return {awake: true};
  if (state === 'protection') return {awake: false, kind: 'protection'};
  if (!told) { told = true; onWaiting(); }
  if (now() + stepMs > deadline) return {awake: false, kind: 'waking'};
  await sleep(stepMs);
  if (signal.aborted) throw signal.reason ?? Object.assign(Error('Aborted'), {name: 'AbortError'});
 }
}
