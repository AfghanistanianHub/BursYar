// A direct link to a tool must open at the tool's heading even when the main
// stylesheet arrives after the application script, as it can on a slow
// connection. Runs on the built SPA; only the stylesheet is delayed.
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {preview} from 'vite';

const server = await preview({preview: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
const cases = ['en', 'fa', 'ps'].flatMap(language => ['find', 'check', 'prepare'].flatMap(route => [0, 1200].map(delay => ({language, route, delay}))));
const failures = [];
try {
  const run = async ({language, route, delay}) => {
    const context = await browser.newContext({viewport: {width: 390, height: 844}, reducedMotion: 'reduce'});
    const page = await context.newPage();
    await page.addInitScript(value => localStorage.setItem('bursyar-language', value), language);
    await page.route('**/*', async request => {
      const url = new URL(request.request().url());
      if (url.origin !== origin) return request.abort();
      if (url.pathname === '/health' || url.pathname.startsWith('/api/')) return request.fulfill({status: 503, json: {}});
      if (delay && /\/index-[^/]*\.css$/.test(url.pathname)) await new Promise(resolve => setTimeout(resolve, delay));
      return request.continue();
    });
    await page.goto(`${origin}/#/${route}`);
    await page.locator('html[data-boot-css-ready=true]').waitFor({state: 'attached'});
    await page.locator('#bx-workbench-title').waitFor();
    await page.waitForTimeout(700);
    const top = await page.locator('#bx-workbench-title').evaluate(heading => Math.round(heading.getBoundingClientRect().top));
    const name = `${language} #/${route} stylesheet delay ${delay}ms: heading top ${top}px`;
    try { assert.ok(top >= 0 && top < 450, name); console.log('ok   ' + name); } catch { failures.push(name); console.error('FAIL ' + name); }
    await context.close();
  };
  const queue = [...cases];
  await Promise.all([0, 1, 2].map(async () => { while (queue.length) await run(queue.shift()); }));
} finally { await browser.close(); await server.close(); }
console.log(`${cases.length - failures.length}/${cases.length} late stylesheet checks passed`);
process.exit(failures.length ? 1 : 0);
