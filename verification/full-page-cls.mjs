import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const THRESHOLD = 0.10;
const port = 4181;
const url = 'http://127.0.0.1:' + port;
const report = [];
mkdirSync('motion-evidence', { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'inherit' });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser;

try {
  for (let i = 0; i < 100; i++) {
    if (await fetch(url).then(response => response.ok).catch(() => false)) break;
    if (i === 99) throw Error('Preview server not ready');
    await sleep(200);
  }
  browser = await chromium.launch();
  for (const language of ['en', 'fa', 'ps']) {
    for (const width of [320, 390, 768, 1024, 1440, 1920]) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      await context.addInitScript(value => localStorage.setItem('bursyar-language', value), language);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => {
        const metrics = { lcp: null, cls: 0, total: 0, shifts: [] };
        let windowStart = 0, lastShift = 0, windowValue = 0;
        const describe = node => {
          if (!node) return 'null';
          if (node.nodeType === 3) node = node.parentElement;
          if (!node || node.nodeType !== 1) return String(node);
          return node.tagName.toLowerCase() + (node.id ? '#' + node.id : '') +
            (typeof node.className === 'string' && node.className ? '.' + node.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
        };
        const observe = (type, callback, options = {}) => {
          if (!PerformanceObserver.supportedEntryTypes.includes(type)) return;
          new PerformanceObserver(list => list.getEntries().forEach(callback)).observe({ type, buffered: true, ...options });
        };
        observe('largest-contentful-paint', entry => { metrics.lcp = entry.startTime; });
        observe('layout-shift', entry => {
          if (entry.hadRecentInput) return;
          if (!windowValue || entry.startTime - lastShift > 1000 || entry.startTime - windowStart > 5000) {
            windowStart = entry.startTime;
            windowValue = 0;
          }
          lastShift = entry.startTime;
          windowValue += entry.value;
          metrics.cls = Math.max(metrics.cls, windowValue);
          metrics.total += entry.value;
          metrics.shifts.push({
            value: entry.value,
            startTime: entry.startTime,
            scrollY: window.scrollY,
            sources: (entry.sources || []).map(source => describe(source.node))
          });
        });
        window.__fullPageCls = metrics;
      });
      await page.goto(url);
      await page.locator('.by-story-visual').waitFor();
      await page.evaluate(() => document.fonts.ready);
      await sleep(300);
      const step = await page.evaluate(() => Math.max(200, Math.round(innerHeight * 0.75)));
      const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      for (let y = 0; y <= total; y += step) {
        await page.evaluate(value => scrollTo(0, value), y);
        await sleep(120);
      }
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await sleep(500);
      // The tools sit in their own view; open it the way a reader does, with a
      // click, so the swap is user-initiated, then walk its panels too.
      await page.locator('.editorial-browse-all').click();
      await page.locator('#tools').waitFor();
      await sleep(600);
      for (const selector of ['#assistant', '.pathfinder-dashboard', 'details.resources', 'footer']) {
        await page.locator(selector).scrollIntoViewIfNeeded();
        await sleep(180);
      }
      await page.evaluate(() => scrollTo(0, 0));
      await sleep(200);
      const metrics = await page.evaluate(() => window.__fullPageCls);
      const result = {
        language,
        width,
        cls: Number(metrics.cls.toFixed(4)),
        totalShift: Number(metrics.total.toFixed(4)),
        lcp: metrics.lcp == null ? null : Math.round(metrics.lcp),
        shifts: metrics.shifts.filter(shift => shift.value > 0.0005),
        horizontalOverflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
        errors
      };
      report.push(result);
      console.log('FULL_PAGE_CLS', JSON.stringify(result));
      assert.ok(!result.horizontalOverflow, `${language} ${width}: horizontal overflow`);
      assert.deepEqual(errors, [], `${language} ${width}: page errors`);
      assert.ok(result.cls <= THRESHOLD,
        `${language} ${width}: full-page CLS ${result.cls} exceeds ${THRESHOLD}; ${JSON.stringify(result.shifts)}`);
      await context.close();
    }
  }
} finally {
  writeFileSync('motion-evidence/full-page-cls.json', JSON.stringify(report, null, 2));
  await browser?.close();
  server.kill();
}
