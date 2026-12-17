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
async function probe(fetchImpl, credentials, signal, timeoutMs) {
 let response;
 try {
  response = await fetchImpl('/health', {method: 'GET', credentials, redirect: 'manual', cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])});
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
 if (signal.aborted) throw signal.reason;
 return response.ok && data?.ok === true ? 'awake' : 'asleep';
}

// Resolves to {awake:true} once BursYar answers, or {awake:false, kind} when
// it did not answer in time ('waking') or the site sign-in expired
// ('protection'). `onWaiting` is called once, after the first probe that finds
// the server asleep, so a quick answer shows no waiting message.
// The sleep itself must release promptly on navigation or cancellation.
function abortableSleep(ms, signal) {
 return new Promise((resolve, reject) => {
  if (signal.aborted) return reject(signal.reason);
  const done = () => { clearTimeout(timer); signal.removeEventListener('abort', abort); resolve(); };
  const abort = () => { clearTimeout(timer); signal.removeEventListener('abort', abort); reject(signal.reason); };
  const timer = setTimeout(done, ms);
  signal.addEventListener('abort', abort, {once:true});
 });
}

export async function waitForServer({fetchImpl = (...args) => fetch(...args), credentials = 'omit', signal = new AbortController().signal, onWaiting = () => {}, wakeMs = WAKE_MS, stepMs = WAKE_STEP_MS, sleep = abortableSleep, now = () => performance.now()} = {}) {
 if (!Number.isFinite(wakeMs) || wakeMs <= 0 || !Number.isFinite(stepMs) || stepMs <= 0) throw new RangeError('Invalid server wake timing');
 const deadline = now() + wakeMs;
 const expiration = AbortSignal.timeout(Math.ceil(wakeMs));
 const bounded = AbortSignal.any([signal, expiration]);
 let told = false;
 const notify = () => { if (!told && !bounded.aborted) { told = true; onWaiting(); } };
 const timeoutResult = {awake:false, kind:'waking'};
 for (;;) {
  if (signal.aborted) throw signal.reason;
  const remaining = Math.ceil(deadline - now());
  if (expiration.aborted || remaining <= 0) return timeoutResult;
  // A slow first probe should show feedback before its network timeout.
  const feedback = setTimeout(notify, Math.min(1500, remaining));
  let state;
  try {
   state = await probe(fetchImpl, credentials, bounded, Math.min(PROBE_TIMEOUT_MS, remaining));
  } catch (error) {
   if (signal.aborted) throw signal.reason;
   if (expiration.aborted) return timeoutResult;
   throw error;
  } finally { clearTimeout(feedback); }
  if (signal.aborted) throw signal.reason;
  if (expiration.aborted || now() >= deadline) return timeoutResult;
  if (state === 'awake') return {awake:true};
  if (state === 'protection') return {awake:false, kind:'protection'};
  notify();
  const pause = Math.min(stepMs, Math.max(0, deadline - now()));
  try { await sleep(pause, bounded); }
  catch (error) { if (signal.aborted) throw signal.reason; if (expiration.aborted) return timeoutResult; throw error; }
 }
}
