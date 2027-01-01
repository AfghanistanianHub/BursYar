// Mission 52B final reconciliation: CLS and font-swap layout stability.
//
// Serves the production build locally and delays every WOFF2 request by 900 ms
// so the fallback font is painted first and the swap happens in front of the
// observer. Chromium reports the Layout Instability API CLS; Firefox and WebKit
// in this environment do not expose `layout-shift`, so all three browsers also
// get a geometry-diff probe of the hero, header, card and footer text: the
// snapshot taken before fonts arrive is compared with the settled snapshot.
//
// M52_BROWSER=chromium|firefox|webkit selects the engine (default chromium).
// Output: docs/mission52b/evidence/after/mission52b-stability-<browser>.json
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {mkdirSync, writeFileSync} from 'node:fs';
import {join, extname, resolve} from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = process.env.M52_DIST ? resolve(process.env.M52_DIST) : join(ROOT, 'dist');
const OUT = join(ROOT, 'docs', 'mission52b', 'evidence', 'after');
mkdirSync(OUT, {recursive: true});
const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.wasm': 'application/wasm', '.traineddata': 'application/octet-stream'};

function serve() {
 return new Promise(resolve => {
  const server = createServer(async (req, res) => {
   try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = join(DIST, path === '/' ? 'index.html' : path.slice(1));
    if (!file.startsWith(DIST)) throw Error('outside dist');
    const data = await readFile(file);
    res.writeHead(200, {'content-type': MIME[extname(file)] ?? 'application/octet-stream'});
    res.end(data);
   } catch { res.writeHead(404); res.end('no'); }
  });
  server.listen(0, '127.0.0.1', () => resolve(server));
 });
}

const browserName = (process.env.M52_BROWSER ?? 'chromium').toLowerCase();
const pw = await import('@playwright/test');
const launcher = pw[browserName] ?? pw.chromium;
const executablePath = browserName === 'chromium'
 ? process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
 : browserName === 'firefox'
  ? process.env.PLAYWRIGHT_FIREFOX_EXECUTABLE_PATH
  : process.env.WEBKIT_EXECUTABLE_PATH;
const server = await serve();
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await launcher.launch({...(executablePath ? {executablePath} : {}), args: browserName === 'chromium' ? ['--no-sandbox'] : []});

// A local() @font-face with size-adjust is how the app supplies metric-matched
// fallback faces. Firefox in this Linux container loads the face but ignores
// size-adjust (width stays 100% instead of 50%), so its fallback paints at raw
// DejaVu metrics. Detect that engine limitation instead of attributing it to the app.
async function detectMetricFallback() {
 const page = await browser.newPage();
 try {
  await page.setContent(`<style>
   @font-face{font-family:'M52Probe';src:local('DejaVu Serif');size-adjust:50%}
   span{position:absolute;font-size:32px;white-space:nowrap;visibility:hidden}
  </style><span id="probe" style="font-family:M52Probe">The quick brown fox 12345</span><span id="raw" style="font-family:'DejaVu Serif'">The quick brown fox 12345</span>`);
  await page.evaluate(() => document.fonts.ready);
  const widths = await page.evaluate(() => ({probe: document.getElementById('probe').getBoundingClientRect().width, raw: document.getElementById('raw').getBoundingClientRect().width}));
  const ratio = widths.raw > 0 ? widths.probe / widths.raw : 1;
  return {supported: ratio > 0.4 && ratio < 0.6, ratio: +ratio.toFixed(3), note: ratio > 0.4 && ratio < 0.6 ? 'local() size-adjust applied' : 'engine ignores size-adjust on local() fallback faces' };
 } finally { await page.close(); }
}
const metricFallback = await detectMetricFallback();
console.log(`METRIC_FALLBACK ${browserName}: ${metricFallback.supported ? 'supported' : 'NOT SUPPORTED'} (ratio ${metricFallback.ratio}; ${metricFallback.note})`);

const WIDTHS = [320, 360, 390, 430, 768, 1024, 1440, 1920];
const LANGS = ['en', 'fa', 'ps'];
const CLS_LIMIT = 0.10;
// Reflow is vertical: a line wrapping or a block growing moves content down.
// Horizontal drift is text-advance difference inside a fixed bar (nav links,
// buttons); it must still stay bounded and page height is checked separately.
const VERTICAL_SHIFT_LIMIT = 32;
const HORIZONTAL_DRIFT_LIMIT = 40;
const HEIGHT_LIMIT = 250;
const SELECTORS = ['#bx-hero-title', '.bx-lead', '.hero-actions', '.bx-hero-note', '.v0-card', '.v0-card-intro h3', '.site header', '.editorial-nav', '.header-tools', '#about h2', '.bx-footer-brand strong'];
const checks = [];
const check = (lang, width, mode, item, ok, detail = '') => {
 checks.push({lang, width, mode, item, ok: !!ok, detail: String(detail).slice(0, 500)});
 if (!ok) console.log(`FAIL ${lang}/${width}/${mode} ${item}: ${String(detail).slice(0, 260)}`);
};

async function snapshot(page) {
 return page.evaluate(selectors => {
  const rects = {};
  for (const selector of selectors) {
   const el = document.querySelector(selector);
   if (!el) continue;
   const r = el.getBoundingClientRect();
   const s = getComputedStyle(el);
   if (r.width < 1 || r.height < 1 || s.visibility === 'hidden' || s.display === 'none') continue;
   rects[selector] = {x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1)};
  }
  return {
   rects,
   // Local metric-matched fallback faces also appear in document.fonts; count only webfont faces.
   loadedWebfonts: [...document.fonts].filter(f => f.status === 'loaded' && /^(Inter|Vazirmatn|Noto Naskh Arabic|Newsreader Variable)$/.test(f.family.replace(/["']/g, ''))).length,
   fontStatus: document.fonts.status,
   overflow: document.documentElement.scrollWidth - innerWidth,
   height: document.documentElement.scrollHeight
  };
 }, SELECTORS);
}

async function waitForShell(page) {
 await page.waitForSelector('.v0-card', {state: 'attached'});
 await page.waitForSelector('.hero-actions', {state: 'attached'});
 await page.waitForSelector('.bx-footer-brand strong', {state: 'attached'});
 await page.waitForTimeout(450);
}

async function measure(lang, width, slowFont, mode) {
 const context = await browser.newContext({viewport: {width, height: 900}, reducedMotion: 'reduce'});
 await context.addInitScript(l => { try { localStorage.setItem('bursyar-language', l); } catch {} }, lang);
 const page = await context.newPage();
 const errors = [];
 page.on('pageerror', error => errors.push(error.message));
 await page.addInitScript(() => {
  window.__m52cls = {total: 0, entries: []};
  try {
   new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
     if (entry.hadRecentInput) continue;
     window.__m52cls.total += entry.value;
     if (entry.value >= 0.002) window.__m52cls.entries.push({
      value: +entry.value.toFixed(4),
      startTime: Math.round(entry.startTime),
      sources: (entry.sources || []).slice(0, 5).map(source => ({
       node: source.node ? `${source.node.tagName}.${String(source.node.className || '').slice(0, 35)}` : '?',
       prev: source.previousRect ? {x: Math.round(source.previousRect.x), y: Math.round(source.previousRect.y), w: Math.round(source.previousRect.width), h: Math.round(source.previousRect.height)} : null,
       curr: source.currentRect ? {x: Math.round(source.currentRect.x), y: Math.round(source.currentRect.y), w: Math.round(source.currentRect.width), h: Math.round(source.currentRect.height)} : null
      }))
     });
    }
   }).observe({type: 'layout-shift', buffered: true});
  } catch { /* Layout Instability API not available in this engine */ }
  window.__m52layoutShiftSupported = (PerformanceObserver.supportedEntryTypes || []).includes('layout-shift');
 });
 let releaseFonts = () => {};
 if (slowFont) {
  const gate = new Promise(resolve => { releaseFonts = resolve; });
  await page.route('**/*.woff2', async route => {
   await gate;
   await route.continue().catch(() => {});
  });
 }
 await page.goto(base, {waitUntil: 'domcontentloaded'});
 await waitForShell(page);
 let before = null;
 if (slowFont) {
  before = await snapshot(page);
  releaseFonts();
  await page.waitForFunction(() => [...document.fonts].some(f => f.status === 'loaded' && /^(Inter|Vazirmatn|Noto Naskh Arabic|Newsreader Variable)$/.test(f.family.replace(/["']/g, ''))), null, {timeout: 5000}).catch(() => {});
 } else {
  await page.evaluate(() => document.fonts.ready).catch(() => {});
 }
 await page.evaluate(() => document.fonts.ready).catch(() => {});
 await page.waitForTimeout(1100);
 const after = await snapshot(page);
 const observed = await page.evaluate(() => ({
  supported: window.__m52layoutShiftSupported,
  cls: +window.__m52cls.total.toFixed(4),
  entries: window.__m52cls.entries
 }));
 const geometry = [];
 let maxY = 0, maxX = 0, maxW = 0, maxH = 0, maxMove = 0, footerDy = 0;
 if (before) {
  for (const selector of Object.keys(before.rects)) {
   const a = before.rects[selector], b = after.rects[selector];
   if (!b) { geometry.push({selector, missingAfter: true}); continue; }
   const diff = {selector, dx: +(b.x - a.x).toFixed(1), dy: +(b.y - a.y).toFixed(1), dw: +(b.w - a.w).toFixed(1), dh: +(b.h - a.h).toFixed(1), inFirstViewport: a.y + a.h <= 900};
   geometry.push(diff);
   // The footer tracks cumulative document height below the viewport, not a visible layout shift.
   if (selector === '.bx-footer-brand strong') { footerDy = diff.dy; continue; }
   if (!diff.inFirstViewport) continue;
   maxY = Math.max(maxY, Math.abs(diff.dy));
   maxX = Math.max(maxX, Math.abs(diff.dx));
   maxW = Math.max(maxW, Math.abs(diff.dw));
   maxH = Math.max(maxH, Math.abs(diff.dh));
   maxMove = Math.max(maxMove, Math.abs(diff.dx), Math.abs(diff.dy), Math.abs(diff.dw), Math.abs(diff.dh));
  }
 }
 check(lang, width, mode, 'no page errors', errors.length === 0, errors.join('; '));
 if (observed.supported) check(lang, width, mode, `CLS <= ${CLS_LIMIT}`, observed.cls <= CLS_LIMIT, `CLS ${observed.cls}`);
 const geometryVerified = slowFont && metricFallback.supported;
 let limitation = '';
 if (slowFont) {
  check(lang, width, mode, 'fallback snapshot captured before webfonts load', before.loadedWebfonts === 0, `web fonts loaded=${before.loadedWebfonts}, fonts=${before.fontStatus}`);
  if (geometryVerified) {
   check(lang, width, mode, `first-viewport vertical reflow <= ${VERTICAL_SHIFT_LIMIT}px`, Math.max(maxY, maxH) <= VERTICAL_SHIFT_LIMIT, `vertical=${Math.max(maxY, maxH)} y=${maxY} h=${maxH}`);
   check(lang, width, mode, `first-viewport horizontal drift <= ${HORIZONTAL_DRIFT_LIMIT}px`, Math.max(maxX, maxW) <= HORIZONTAL_DRIFT_LIMIT, `horizontal=${Math.max(maxX, maxW)} x=${maxX} w=${maxW}`);
   check(lang, width, mode, `page height changes <= ${HEIGHT_LIMIT}px`, Math.abs(after.height - before.height) <= HEIGHT_LIMIT, `${before.height}->${after.height}`);
  } else {
   limitation = `${metricFallback.note}; font-swap geometry with metric-matched fallback is NOT VERIFIED in this engine`;
  }
 }
 check(lang, width, mode, 'no horizontal overflow after fonts settle', after.overflow <= 1, `overflow=${after.overflow}`);
 const result = {lang, width, mode, fontGate: slowFont ? 'held until shell rendered' : 'normal', layoutShiftSupported: observed.supported, metricFallbackSupported: metricFallback.supported, fontSwapStabilityVerified: geometryVerified || !slowFont, limitation, cls: observed.cls, entries: observed.entries, geometry: before ? {verifiedAgainstMetricFallback: geometryVerified, ...(limitation ? {notVerified: limitation} : {}), maxX, maxY, maxW, maxH, maxMove, heightDelta: after.height - before.height, footerDy, beforeLoadedWebfonts: before.loadedWebfonts, items: geometry} : null, errors};
 await context.close();
 return result;
}

try {
 const results = [];
 for (const lang of LANGS) {
  for (const width of WIDTHS) {
   const result = await measure(lang, width, true, 'slow-font-swap');
   results.push(result);
   console.log(`STABILITY ${browserName} ${lang}-${width} slow: cls=${result.cls}${result.layoutShiftSupported ? '' : ' (unsupported)'} maxMove=${result.geometry.maxMove} heightDelta=${result.geometry.heightDelta}`);
  }
 }
 for (const lang of LANGS) {
  for (const width of [390, 1440]) {
   const result = await measure(lang, width, false, 'normal-load');
   results.push(result);
   console.log(`STABILITY ${browserName} ${lang}-${width} normal: cls=${result.cls}${result.layoutShiftSupported ? '' : ' (unsupported)'}`);
  }
 }
 const failed = checks.filter(item => !item.ok);
 const supported = results[0]?.layoutShiftSupported ?? false;
 const summary = {
  mission: '52B-final', browser: browserName, date: new Date().toISOString(), base,
  fontGate: 'WOFF2 requests held until the shell rendered with fallback fonts, then released', widths: WIDTHS, languages: LANGS,
  layoutShiftApiSupported: supported,
  metricFallbackSupported: metricFallback.supported,
  metricFallbackProbe: metricFallback,
  fontSwapVerification: {
   clsApi: supported ? 'available (official Layout Instability API)' : 'unavailable in this engine (geometry diff used)',
   metricFallbackGeometry: metricFallback.supported ? 'verified' : 'NOT VERIFIED (engine ignores size-adjust on local() fallback faces)'
  },
  thresholds: {cls: CLS_LIMIT, verticalShiftPx: VERTICAL_SHIFT_LIMIT, horizontalDriftPx: HORIZONTAL_DRIFT_LIMIT, pageHeightPx: HEIGHT_LIMIT},
  total: checks.length, passed: checks.length - failed.length, failed: failed.length,
  conclusions: results, checks
 };
 writeFileSync(join(OUT, `mission52b-stability-${browserName}.json`), JSON.stringify(summary, null, 2));
 console.log(`MISSION52B_STABILITY ${browserName}: ${summary.passed}/${summary.total} checks passed, ${failed.length} failed; layout-shift API ${supported ? 'available' : 'unavailable'}; metric fallback ${metricFallback.supported ? 'supported' : 'NOT SUPPORTED (font-swap geometry NOT VERIFIED)'}`);
 for (const item of failed.slice(0, 20)) console.log(`FAILED ${item.lang}/${item.width}/${item.mode} ${item.item} ${item.detail}`);
 if (failed.length) process.exitCode = 1;
} finally {
 await browser.close();
 await new Promise(resolve => server.close(resolve));
}
