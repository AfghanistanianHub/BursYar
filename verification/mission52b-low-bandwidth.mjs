// Mission 52B low-bandwidth benchmark (M52-19 / Phase 4).
//
// Serves dist/ locally with production-like gzip and immutable asset caching,
// then measures cold and warm first-load performance in Chromium under CDP
// network throttling:
//   400 kbit/s  = 50,000 bytes/s, 1.6 Mbit/s = 200,000 bytes/s, 150 ms RTT
// plus an offline-start then reconnect scenario. Every condition is measured
// over repeated runs; the report keeps every run and prints median and worst.
//
// Run after `npm run build`:
//   source /tmp/pw-env.sh
//   node verification/mission52b-low-bandwidth.mjs --label after
// Optional flags: --runs=3 --langs=en,fa,ps --out=docs/mission52b/evidence/benchmarks
import {createServer} from 'node:http';
import {readFile, stat, mkdir, writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {join, extname, resolve} from 'node:path';
import {chromium} from '@playwright/test';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const argv = Object.fromEntries(process.argv.slice(2).map(arg => {
 const match = arg.match(/^--([^=]+)=(.*)$/);
 return match ? [match[1], match[2]] : [arg.replace(/^--/, ''), 'true'];
}));
const DIST = resolve(ROOT, argv.dist || 'dist');
const LABEL = argv.label || 'run';
const RUNS = Math.max(1, Number(argv.runs || 3));
const LANGS = String(argv.langs || 'en,fa,ps').split(',').map(value => value.trim()).filter(Boolean);
const OUT = resolve(ROOT, argv.out || 'docs/mission52b/evidence/benchmarks');
const NEVER = 10000;
const SHELL_TIMEOUT_MS = 25_000;
const CONDITIONS = [
 {id: '400kbps', label: '400 kbit/s', bytesPerSecond: 50_000, latency: 150},
 {id: '1600kbps', label: '1.6 Mbit/s', bytesPerSecond: 200_000, latency: 60}
];
const LANG_COPY = {
 en: {brand: 'BursYar', loading: 'Loading BursYar…'},
 fa: {brand: 'بورس‌یار', loading: 'بورس‌یار در حال بارگیری است…'},
 ps: {brand: 'بورس‌یار', loading: 'بورس‌یار راوړل کېږي…'}
};

const MIME = {
 '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
 '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
 '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
 '.woff': 'font/woff', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8',
 '.traineddata': 'application/octet-stream', '.gz': 'application/gzip'
};
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt']);

function serve() {
 const gzipCache = new Map();
 return new Promise(resolveServer => {
  const server = createServer(async (req, res) => {
   try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = join(DIST, pathname === '/' ? 'index.html' : pathname.slice(1));
    if (!file.startsWith(DIST)) throw Error('outside dist');
    const info = await stat(file).catch(() => null);
    if (!info || info.isDirectory()) {
     if (extname(pathname)) { res.writeHead(404); res.end('not found'); return; }
     file = join(DIST, 'index.html');
    }
    const ext = extname(file);
    let data = await readFile(file);
    const headers = {
     'content-type': MIME[ext] || 'application/octet-stream',
     'cache-control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
     'x-content-type-options': 'nosniff'
    };
    if (COMPRESSIBLE.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
     let gz = gzipCache.get(file);
     if (!gz) { gz = gzipSync(data, {level: 9}); gzipCache.set(file, gz); }
     data = gz;
     headers['content-encoding'] = 'gzip';
     headers['vary'] = 'Accept-Encoding';
    }
    headers['content-length'] = String(data.length);
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : data);
   } catch {
    res.writeHead(404); res.end('not found');
   }
  });
  server.listen(0, '127.0.0.1', () => resolveServer(server));
 });
}

function percentileMedian(values) {
 const sorted = [...values].sort((a, b) => a - b);
 const mid = Math.floor(sorted.length / 2);
 return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}
function summarize(runs) {
 const pick = key => runs.map(run => run[key]).filter(Number.isFinite);
 const timed = values => values.length ? {median: Math.round(percentileMedian(values)), worst: Math.round(Math.max(...values)), best: Math.round(Math.min(...values))} : null;
 return {
  runs: runs.length,
  firstVisibleTextMs: timed(pick('firstVisibleTextMs')),
  firstContentfulPaintMs: timed(pick('firstContentfulPaintMs')),
  brandVisibleMs: timed(pick('brandVisibleMs')),
  appShellReadyMs: timed(pick('appShellReadyMs')),
  transferredBytes: timed(pick('transferredBytes')),
  fontRequests: [...new Set(runs.flatMap(run => run.fontRequests))].sort(),
  fontBytes: timed(pick('fontBytes')),
  requests: timed(pick('requests'))
 };
}

async function measureLoad({browser, base, lang, condition, cold, run}) {
 const context = await browser.newContext({viewport: {width: 390, height: 844}, reducedMotion: 'reduce', serviceWorkers: 'block'});
 const page = await context.newPage();
 const client = await context.newCDPSession(page);
 await client.send('Network.enable');
 await client.send('Network.setCacheDisabled', {cacheDisabled: cold});
 await client.send('Network.emulateNetworkConditions', {
  offline: false, latency: condition.latency,
  downloadThroughput: condition.bytesPerSecond, uploadThroughput: Math.max(10_000, condition.bytesPerSecond / 4),
  connectionType: condition.id === '400kbps' ? 'cellular3g' : 'cellular4g'
 });
 if (!cold) {
  // Warm cache: load once before the measured navigation. Cache stays enabled.
  const warmup = await context.newPage();
  await warmup.addInitScript(l => { try { localStorage.setItem('bursyar-language', l); } catch {} }, lang);
  await warmup.goto(base, {waitUntil: 'load', timeout: 120_000});
  await warmup.waitForSelector('.site #top, #student-dashboard:not([hidden])', {timeout: SHELL_TIMEOUT_MS}).catch(() => {});
  await warmup.close();
 }
 await page.addInitScript(l => {
  try { localStorage.setItem('bursyar-language', l); } catch {}
  window.__m52 = {metrics: {}, resources: []};
  try {
   new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
     if (entry.name === 'first-contentful-paint') window.__m52.metrics.fcp = entry.startTime;
    }
   }).observe({type: 'paint', buffered: true});
  } catch {}
     const visible = el => {
   if (!el) return false;
   const text = (el.innerText ?? el.textContent ?? '').trim();
   if (!text) return false;
   const rect = el.getBoundingClientRect();
   const style = getComputedStyle(el);
   return rect.width > 1 && rect.height > 1 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0;
  };
  const mark = (key, value) => { if (window.__m52.metrics[key] == null) window.__m52.metrics[key] = value; };
  const poll = () => {
   const now = performance.now();
   const app = document.querySelector('#app');
   const brand = document.querySelector('[data-boot-brand], .site .logo');
   const shell = document.querySelector('.site #top, #student-dashboard:not([hidden])');
   const splash = document.getElementById('boot-splash');
   if (visible(app)) mark('firstText', now);
   if (visible(brand)) mark('brandVisible', now);
   if (visible(app) && (splash || shell)) mark('meaningfulPaint', now);
   if (visible(splash)) {
    mark('bootLang', document.documentElement.lang);
    mark('bootDir', document.documentElement.dir);
    mark('bootText', (splash.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 180));
   }
   if (shell) { mark('appShellReady', now); if (visible(shell)) mark('appReady', now); }
   requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
 }, lang);
 // Sum encoded transfer bytes from CDP events for an accurate network count.
 let transferredBytes = 0, requests = 0;
 const urls = new Map();
 client.on('Network.requestWillBeSent', event => urls.set(event.requestId, event.request.url));
 client.on('Network.loadingFinished', event => {
  transferredBytes += Number(event.encodedDataLength) || 0;
  requests += 1;
 });
 const started = performance.now();
 let response = null, failure = null;
 try {
  response = await page.goto(base, {waitUntil: 'load', timeout: 120_000});
 } catch (error) { failure = String(error?.message || error); }
 // Wait until the full shell is ready (or the page failed); the entry bundle can
 // continue lazy work, but the first shell is the user-visible finish line.
 if (!failure) {
  await page.waitForSelector('.site #top, #student-dashboard:not([hidden])', {timeout: SHELL_TIMEOUT_MS}).catch(() => {});
  await page.waitForTimeout(250);
 }
 const metrics = await page.evaluate(() => {
  const m = window.__m52?.metrics ?? {};
  const nav = performance.getEntriesByType('navigation')[0];
  const resources = performance.getEntriesByType('resource').map(entry => ({
   name: entry.name, initiatorType: entry.initiatorType, transferSize: entry.transferSize,
   encodedBodySize: entry.encodedBodySize, duration: entry.duration
  }));
  const fonts = resources.filter(r => /\.woff2?(\?|$)/i.test(r.name));
  return {
   ...m,
   domContentLoaded: nav?.domContentLoadedEventEnd ?? null,
   loadEventEnd: nav?.loadEventEnd ?? null,
   resources,
   fontResources: fonts.map(r => r.name.split('/').pop()),
   fontBytesSum: fonts.reduce((sum, r) => sum + (r.transferSize || r.encodedBodySize || 0), 0),
   shellReady: !!document.querySelector('.site #top, #student-dashboard:not([hidden])'),
   splashPresent: !!document.getElementById('boot-splash'),
   splashHidden: !document.getElementById('boot-splash') || getComputedStyle(document.getElementById('boot-splash')).display === 'none' || document.getElementById('boot-splash').getClientRects().length === 0,
   title: document.title,
   statusText: document.getElementById('boot-splash')?.textContent?.trim().replace(/\s+/g, ' ')?.slice(0, 180) ?? ''
  };
 });
 // Resource timing transferSize covers the document and subresources; fall back
 // to CDP encoded lengths when a browser does not expose them.
 const resourceBytes = metrics.resources.reduce((sum, r) => sum + (r.transferSize || r.encodedBodySize || 0), 0);
 const docBytes = response ? Number((await response.allHeaders().catch(() => ({})))['content-length'] || 0) : 0;
 const totalBytes = Math.max(transferredBytes, resourceBytes + docBytes);
 const fcp = Number.isFinite(metrics.fcp) ? Math.round(metrics.fcp) : null;
 const firstText = Number.isFinite(metrics.firstText) ? Math.round(metrics.firstText) : null;
 const result = {
  lang, condition: condition.id, mode: cold ? 'cold' : 'warm', run,
  ok: !failure && metrics.shellReady,
  failure,
  firstVisibleTextMs: fcp ?? firstText,
  firstContentfulPaintMs: fcp,
  textDomMarkedMs: firstText,
  brandVisibleMs: Number.isFinite(metrics.brandVisible) ? Math.round(metrics.brandVisible) : null,
  appShellReadyMs: Number.isFinite(metrics.appShellReady) ? Math.round(metrics.appShellReady) : null,
  domContentLoadedMs: metrics.domContentLoaded != null ? Math.round(metrics.domContentLoaded) : null,
  loadEventEndMs: metrics.loadEventEnd != null ? Math.round(metrics.loadEventEnd) : null,
  transferredBytes: Math.round(totalBytes),
  requests,
  fontRequests: metrics.fontResources,
  fontBytes: Math.round(metrics.fontBytesSum),
  bootLang: metrics.bootLang ?? null,
  bootDir: metrics.bootDir ?? null,
  bootText: metrics.bootText ?? null,
  splashHidden: metrics.splashHidden === true,
  shellReady: metrics.shellReady,
  title: metrics.title,
  measuredAfterReconnect: false
 };
 if (failure) result.elapsedUntilFailureMs = Math.round(performance.now() - started);
 await context.close();
 return result;
}

async function measureOfflineReconnect({browser, base, lang, condition, run}) {
 const context = await browser.newContext({viewport: {width: 390, height: 844}, reducedMotion: 'reduce', serviceWorkers: 'block'});
 const page = await context.newPage();
 const client = await context.newCDPSession(page);
 await client.send('Network.enable');
 await client.send('Network.setCacheDisabled', {cacheDisabled: true});
 await client.send('Network.emulateNetworkConditions', {offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0});
 await page.addInitScript(l => { try { localStorage.setItem('bursyar-language', l); } catch {} }, lang);
 let offlineFailed = false, offlineError = '';
 try { await page.goto(base, {waitUntil: 'domcontentloaded', timeout: 15_000}); }
 catch (error) { offlineFailed = true; offlineError = String(error?.message || error).split('\n')[0].slice(0, 120); }
 const offlineDocument = await page.evaluate(() => ({hasApp: !!document.querySelector('.boot-splash, .site'), text: (document.body?.innerText || '').trim().slice(0, 80)})).catch(() => ({hasApp: false, text: ''}));
 // Reconnect at the requested speed and measure the first successful load.
 await client.send('Network.emulateNetworkConditions', {
  offline: false, latency: condition.latency,
  downloadThroughput: condition.bytesPerSecond, uploadThroughput: Math.max(10_000, condition.bytesPerSecond / 4),
  connectionType: 'cellular3g'
 });
 const reconnectStarted = performance.now();
 let response = null, reconnectError = null;
 try { response = await page.goto(base, {waitUntil: 'load', timeout: 120_000}); }
 catch (error) { reconnectError = String(error?.message || error); }
 if (!reconnectError) {
  await page.waitForSelector('.site #top, #student-dashboard:not([hidden])', {timeout: SHELL_TIMEOUT_MS}).catch(() => {});
  await page.waitForTimeout(250);
 }
 const state = await page.evaluate(() => {
  const nav = performance.getEntriesByType('navigation')[0];
  const resources = performance.getEntriesByType('resource');
  const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
  const fonts = resources.filter(r => /\.woff2?(\?|$)/i.test(r.name));
  const shell = document.querySelector('.site #top, #student-dashboard:not([hidden])');
  return {
   shellReady: !!shell,
   fcp: Number.isFinite(fcp) ? fcp : null,
   loadMs: nav ? nav.loadEventEnd : null,
   fonts: fonts.map(r => r.name.split('/').pop()),
   fontBytes: fonts.reduce((sum, r) => sum + (r.transferSize || r.encodedBodySize || 0), 0),
   bytes: resources.reduce((sum, r) => sum + (r.transferSize || r.encodedBodySize || 0), 0) + (Number(nav?.transferSize) || 0)
  };
 }).catch(() => ({shellReady: false}));
 const result = {
  lang, condition: condition.id, mode: 'offline-reconnect', run,
  ok: offlineFailed && !offlineError.includes('Timeout') && !!state.shellReady,
  offlineStartFailedAsExpected: offlineFailed,
  offlineAppShellAvailable: offlineDocument.hasApp,
  offlineDocumentText: offlineDocument.text,
  offlineError,
  reconnectError,
  reconnectWallMs: Math.round(performance.now() - reconnectStarted),
  firstVisibleTextMs: state.fcp != null ? Math.round(state.fcp) : null,
  firstContentfulPaintMs: state.fcp != null ? Math.round(state.fcp) : null,
  appShellReadyMs: state.loadMs != null ? Math.round(state.loadMs) : null,
  transferredBytes: Math.round(state.bytes || 0),
  fontRequests: state.fonts || [],
  fontBytes: Math.round(state.fontBytes || 0),
  measuredAfterReconnect: true,
  shellReady: !!state.shellReady
 };
 await context.close();
 return result;
}

async function measureSlowFeedback({browser, base, lang}) {
 const context = await browser.newContext({viewport: {width: 390, height: 844}, reducedMotion: 'reduce', serviceWorkers: 'block'});
 const page = await context.newPage();
 await page.addInitScript(l => { try { localStorage.setItem('bursyar-language', l); } catch {} }, lang);
 // Hold the entry bundle for 8.5 s so the 8 s slow-connection guidance is testable
 // without making the rest of the benchmark wait on a real slow server.
 await page.route('**/assets/index-*.js', async route => {
  await new Promise(resolveDelay => setTimeout(resolveDelay, 8600)).catch(() => {});
  await route.continue().catch(() => {});
 });
 const started = performance.now();
 let error = null;
 try { await page.goto(base, {waitUntil: 'commit', timeout: 15000}); }
 catch (failure) { error = String(failure?.message || failure); }
 let slowSeen = false;
 try {
  await page.waitForFunction(() => document.documentElement.getAttribute('data-boot-slow') === 'true', null, {timeout: 13000});
  slowSeen = true;
 } catch {}
 const state = await page.evaluate(() => {
  const splash = document.getElementById('boot-splash');
  const slow = splash?.querySelector('.boot-splash-slow');
  const style = splash ? getComputedStyle(splash) : null;
  const slowStyle = slow ? getComputedStyle(slow) : null;
  return {
   lang: document.documentElement.lang,
   dir: document.documentElement.dir,
   splashVisible: !!splash && style.display !== 'none' && splash.getClientRects().length > 0,
   slowAttribute: document.documentElement.getAttribute('data-boot-slow'),
   slowVisible: !!slow && slowStyle.display !== 'none' && (slow.innerText || '').trim().length > 0,
   slowText: (slow?.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 180),
   splashText: (splash?.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 180)
  };
 }).catch(failure => ({error: String(failure?.message || failure)}));
 // Release the delayed bundle before closing so the page closes cleanly.
 await page.unroute('**/assets/index-*.js').catch(() => {});
 await context.close();
 return {
  lang, condition: '400kbps', mode: 'slow-feedback', run: 1,
  ok: slowSeen && state.splashVisible === true && state.slowVisible === true && state.lang === lang,
  slowSeen, elapsedMs: Math.round(performance.now() - started), error, ...state
 };
}

if (!existsSync(join(DIST, 'index.html'))) {
 console.error('dist/index.html is missing. Run `npm run build` first.');
 process.exit(1);
}
await mkdir(OUT, {recursive: true});
const server = await serve();
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({args: ['--no-sandbox'], executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});
const raw = [];
const startedAt = new Date().toISOString();
console.log(JSON.stringify({event: 'benchmark_start', label: LABEL, runs: RUNS, langs: LANGS, base, gzip: true}));
try {
 for (const lang of LANGS) {
  for (const condition of CONDITIONS) {
   for (const cold of [true, false]) {
    for (let run = 1; run <= RUNS; run++) {
     const result = await measureLoad({browser, base, lang, condition, cold, run});
     raw.push(result);
     console.log(JSON.stringify({event: 'load', lang, condition: condition.id, mode: result.mode, run, ok: result.ok, firstText: result.firstVisibleTextMs, fcp: result.firstContentfulPaintMs, brand: result.brandVisibleMs, shell: result.appShellReadyMs, bytes: result.transferredBytes, fonts: result.fontRequests, fontBytes: result.fontBytes, failure: result.failure}));
    }
   }
  }
  // One repeated offline/reconnect measurement per language at the hardest speed.
  for (let run = 1; run <= 2; run++) {
   const result = await measureOfflineReconnect({browser, base, lang, condition: CONDITIONS[0], run});
   raw.push(result);
   console.log(JSON.stringify({event: 'offline_reconnect', lang, run, ok: result.ok, offlineFailed: result.offlineStartFailedAsExpected, offlineApp: result.offlineAppShellAvailable, reconnectFcp: result.firstVisibleTextMs, reconnectWallMs: result.reconnectWallMs, bytes: result.transferredBytes, failure: result.reconnectError}));
  }
  // One slow-connection guidance measurement per language.
  const slow = await measureSlowFeedback({browser, base, lang});
  raw.push(slow);
  console.log(JSON.stringify({event: 'slow_feedback', lang, ok: slow.ok, slowSeen: slow.slowSeen, splashVisible: slow.splashVisible, slowVisible: slow.slowVisible, text: slow.slowText, error: slow.error}));
 }
} finally {
 await browser.close();
 await new Promise(resolveClose => server.close(resolveClose));
}
const groups = {};
for (const result of raw) {
 const key = `${result.lang}|${result.condition}|${result.mode}`;
 (groups[key] ||= []).push(result);
}
const summary = {};
for (const [key, runs] of Object.entries(groups)) {
 const [lang, condition, mode] = key.split('|');
 const okRuns = runs.filter(run => run.ok);
 const entry = summarize(okRuns.length ? okRuns : runs);
 entry.totalRuns = runs.length;
 entry.failedRuns = runs.filter(run => !run.ok).length;
 ((summary[lang] ||= {})[condition] ||= {})[mode] = entry;
}
const target = 2500;
const checks = [];
for (const lang of LANGS) {
 const cold400 = summary[lang]?.['400kbps']?.cold;
 checks.push({check: `${lang}: 400 kbit/s cold median first visible text <= ${target} ms`, pass: !!cold400?.firstVisibleTextMs && cold400.firstVisibleTextMs.median <= target, observed: cold400?.firstVisibleTextMs?.median ?? null, worst: cold400?.firstVisibleTextMs?.worst ?? null});
 checks.push({check: `${lang}: 400 kbit/s cold worst first visible text <= ${target} ms`, pass: !!cold400?.firstVisibleTextMs && cold400.firstVisibleTextMs.worst <= target, observed: cold400?.firstVisibleTextMs?.worst ?? null});
 const fonts = new Set(raw.filter(r => r.lang === lang && r.mode !== 'offline-reconnect').flatMap(r => r.fontRequests));
 const arabic = [...fonts].filter(name => /^(vazirmatn|noto-naskh)/i.test(name));
 if (lang === 'en') checks.push({check: 'en loads no Arabic-script font files', pass: arabic.length === 0, observed: arabic});
 else {
  // English scholarship titles keep their own Inter face in RTL pages (one
  // weight, 400). The English display serif and bold/medium Latin UI weights
  // are not needed and must not be pulled in by RTL chrome.
  const unnecessaryLatin = [...fonts].filter(name => /^newsreader/i.test(name) || (/^inter/i.test(name) && !/^inter-latin-400-normal/i.test(name)));
  checks.push({check: `${lang} loads no Newsreader or bold/medium Latin UI font files`, pass: unnecessaryLatin.length === 0, observed: unnecessaryLatin});
 }
}
for (const lang of LANGS) {
 // Every successful normal load must remove the overlay so it cannot block input.
 const normal = raw.filter(r => r.lang === lang && r.ok && ['cold', 'warm'].includes(r.mode));
 checks.push({check: `${lang} boot splash is hidden after the app shell renders`, pass: normal.length > 0 && normal.every(r => r.splashHidden === true), observed: normal.filter(r => !r.splashHidden).length});
 // The stored language must select the matching splash language and direction.
 const bootSamples = normal.concat(raw.filter(r => r.lang === lang && r.mode === 'offline-reconnect' && r.ok));
 const local = bootSamples.filter(r => r.bootLang === lang && r.bootDir === (lang === 'en' ? 'ltr' : 'rtl') && typeof r.bootText === 'string' && r.bootText.includes(LANG_COPY[lang].brand));
 checks.push({check: `${lang} boot splash uses localized language, brand and direction`, pass: local.length > 0, observed: local.length ? local[0].bootText : bootSamples[0]?.bootText ?? null});
 const slow = raw.find(r => r.lang === lang && r.mode === 'slow-feedback');
 checks.push({check: `${lang} slow-connection guidance appears while the bundle is still delayed`, pass: !!slow?.ok && slow.slowVisible === true && typeof slow.slowText === 'string' && slow.slowText.includes(LANG_COPY[lang].brand), observed: slow?.slowText ?? null});
}
const offlineChecks = raw.filter(r => r.mode === 'offline-reconnect');
checks.push({check: 'offline start does not show a false app shell and reconnect succeeds', pass: offlineChecks.length > 0 && offlineChecks.every(r => r.offlineAppShellAvailable === false && r.shellReady === true), observed: offlineChecks.length});
const output = {
 label: LABEL,
 startedAt,
 completedAt: new Date().toISOString(),
 environment: {
  method: 'Chromium via Playwright + CDP Network.emulateNetworkConditions; local dist server with gzip and production-like cache headers',
  latencyMs: {400: 150, 1600: 60},
  viewport: {width: 390, height: 844},
  runsPerCondition: RUNS,
  targetFirstVisibleTextMs: target,
  limitations: [
   'Local dist server and CDP throttling approximate a mobile connection; they are not a live hosted measurement.',
   'Offline first load cannot show the app because the HTML document itself is not cached (no service worker by design). The test records the browser offline failure, then measures the load after reconnect.',
   'First visible text is the browser First Contentful Paint (which contains the inline boot splash after the fix); it is not a real-device field metric.'
  ]
 },
 checks,
 passed: checks.every(c => c.pass),
 summary,
 raw
};
const file = join(OUT, `${LABEL}.json`);
await writeFile(file, JSON.stringify(output, null, 2));
console.log(JSON.stringify({event: 'summary', passed: output.passed, file, checks}, null, 2));
const table = {};
for (const lang of LANGS) {
 table[lang] = {};
 for (const condition of CONDITIONS) {
  table[lang][condition.id] = {};
  for (const mode of ['cold', 'warm']) {
   const s = summary[lang]?.[condition.id]?.[mode];
   table[lang][condition.id][mode] = s ? {firstText: s.firstVisibleTextMs, brand: s.brandVisibleMs, shell: s.appShellReadyMs, bytes: s.transferredBytes, fonts: s.fontBytes} : null;
  }
 }
 table[lang]['offline-reconnect'] = summarize(raw.filter(r => r.lang === lang && r.mode === 'offline-reconnect'));
}
console.log(JSON.stringify({event: 'table', table}, null, 2));
if (!output.passed) process.exitCode = 1;
