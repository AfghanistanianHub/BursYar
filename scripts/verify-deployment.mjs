#!/usr/bin/env node
// Served-build integrity gate. READY metadata and a green CI run are not enough:
// this checks the HTML the host actually returns, the JavaScript and CSS those
// tags load, and the hero the browser actually renders.
//
//   node scripts/verify-deployment.mjs \
//     --url https://<deployment> \
//     --expected <full-sha>
//
// Vercel Authentication is not disabled. Supply a short-lived automation bypass
// through the environment only; it is never printed:
//
//   BURSYAR_BYPASS_TOKEN=... node scripts/verify-deployment.mjs ...
//   VERCEL_AUTOMATION_BYPASS_SECRET=... node scripts/verify-deployment.mjs ...
//
// Options:
//   --no-dom             HTTP/asset checks only
//   --screenshot <path>  write the rendered viewport after the DOM assertions
//   --timeout <ms>       navigation timeout (default 60000)
//
// The exit code is 0 only when every check passes. A 302 to Vercel SSO is a
// failure with an explicit message rather than an unverifiable pass.
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {chromium} from '@playwright/test';

const args = new Map();
for (let index = 2; index < process.argv.length; index += 1) {
  const key = process.argv[index];
  if (!key.startsWith('--')) continue;
  const next = process.argv[index + 1];
  if (next && !next.startsWith('--')) {
    args.set(key, next);
    index += 1;
  } else {
    args.set(key, '1');
  }
}

const targetUrl = (args.get('--url') ?? process.env.BURSYAR_DEPLOY_URL ?? '').trim();
const expected = (args.get('--expected') ?? process.env.BURSYAR_EXPECTED_SHA ?? '').trim().toLowerCase();
const bypass = (process.env.BURSYAR_BYPASS_TOKEN ?? process.env.VERCEL_AUTOMATION_BYPASS_SECRET ?? '').trim();
const timeout = Number(args.get('--timeout') ?? 60000);
const requireDom = !args.has('--no-dom');
const screenshot = args.get('--screenshot');
const headers = bypass ? {'x-vercel-protection-bypass': bypass} : {};

const failures = [];
const passes = [];
const pass = (message) => { passes.push(message); console.log(`PASS ${message}`); };
const fail = (message) => { failures.push(message); console.log(`FAIL ${message}`); };
const note = (message) => console.log(`INFO ${message}`);

function finish() {
  const report = {
    event: 'deployment_integrity',
    passed: failures.length === 0,
    url: targetUrl,
    expected,
    authenticatedBy: bypass ? 'bypass-header' : 'none',
    checks: passes.length,
    failures,
  };
  console.log(JSON.stringify(report, null, 2));
  process.exit(failures.length === 0 ? 0 : 1);
}

function absolute(asset, base) {
  try {
    return new URL(asset, base).toString();
  } catch {
    return '';
  }
}

async function fetchAsset(url, label) {
  const response = await fetch(url, {redirect: 'follow', headers, signal: AbortSignal.timeout(timeout)});
  if (response.status !== 200) {
    fail(`${label} returned ${response.status} (${url})`);
    return '';
  }
  const type = response.headers.get('content-type') ?? '';
  const body = await response.text();
  pass(`${label} returned 200 (${type || 'no content-type'}, ${body.length} bytes)`);
  return body;
}

function check(condition, message) {
  if (condition) pass(message);
  else fail(message);
}

if (!/^https?:\/\//i.test(targetUrl)) {
  fail('a deployment URL is required: --url <https://...> or BURSYAR_DEPLOY_URL');
  finish();
}
if (!/^[0-9a-f]{7,40}$/.test(expected)) {
  fail('an expected commit is required: --expected <sha> or BURSYAR_EXPECTED_SHA');
  finish();
}

let finalUrl = targetUrl;
let html = '';
let responseStatus = 0;
try {
  let response = await fetch(targetUrl, {redirect: 'manual', headers, signal: AbortSignal.timeout(timeout)});
  responseStatus = response.status;
  let location = response.headers.get('location') ?? '';
  if ([301, 302, 303, 307, 308].includes(response.status)) {
    if (/vercel\.com\/sso-api|\/login\?next=/i.test(location)) {
      fail('the host redirected to Vercel Authentication; supply BURSYAR_BYPASS_TOKEN or verify the deployed DOM while signed in');
      finish();
    }
    finalUrl = absolute(location, targetUrl);
    response = await fetch(finalUrl, {redirect: 'follow', headers, signal: AbortSignal.timeout(timeout)});
    responseStatus = response.status;
    finalUrl = response.url || finalUrl;
  } else {
    finalUrl = response.url || targetUrl;
  }
  check(responseStatus === 200, `GET / returned ${responseStatus}`);
  const type = response.headers.get('content-type') ?? '';
  check(type.includes('text/html'), `the shell is HTML (${type || 'no content-type'})`);
  html = await response.text();
  pass(`the shell is ${html.length} bytes at ${finalUrl}`);
} catch (error) {
  fail(`the deployment could not be read: ${error.message}`);
  finish();
}

const stamp = html.match(/<meta\s+name="bursyar-build"\s+content="([^"]+)"/i)?.[1]?.toLowerCase() ?? '';
check(stamp === expected, `the HTML build stamp is ${stamp || 'missing'} (expected ${expected})`);
check(/id="app"/.test(html), 'the app shell mount is present');

const scriptTag = html.match(/<script[^>]*\bsrc="([^"]+\.js)"[^>]*>/i)?.[1] ?? '';
const styleTag = html.match(/<link[^>]*\bhref="([^"]+\.css)"[^>]*>/i)?.[1] ?? '';
check(Boolean(scriptTag), `the shell loads a JavaScript entry (${scriptTag || 'missing'})`);
check(Boolean(styleTag), `the shell loads a stylesheet (${styleTag || 'missing'})`);

let javascript = '';
let stylesheet = '';
if (scriptTag) javascript = await fetchAsset(absolute(scriptTag, finalUrl), 'entry JavaScript');
if (styleTag) stylesheet = await fetchAsset(absolute(styleTag, finalUrl), 'entry stylesheet');

if (javascript) {
  // __BURS_BUILD__ is compiled into the bundle. This ties the loaded asset to the
  // revision independently of the HTML meta tag and the file name.
  check(javascript.toLowerCase().includes(expected), `the loaded JavaScript carries build ${expected}`);
  check(/Pause evidence flow/.test(javascript), 'the loaded JavaScript contains the evidence-flow control');
  check(!/Pause animation/.test(javascript), 'the loaded JavaScript does not contain the legacy pause copy');
  check(/by-sheet/.test(javascript), 'the loaded JavaScript renders the document-sheet canopy');
}
if (stylesheet) {
  for (const marker of ['.by-sheet', '.hero-evidence-flow', '.hero-stage-rail', '.by-motion']) {
    check(stylesheet.includes(marker), `the loaded stylesheet contains ${marker}`);
  }
}

if (requireDom) {
  let browser;
  try {
    browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu']});
    const context = await browser.newContext({
      viewport: {width: 1440, height: 1000},
      extraHTTPHeaders: headers,
    });
    const page = await context.newPage();
    await page.goto(finalUrl, {waitUntil: 'domcontentloaded', timeout});
    await page.waitForSelector('.hero-evidence-flow', {timeout});
    pass('the rendered page contains .hero-evidence-flow');

    const bodyText = await page.locator('body').innerText();
    check(/Pause evidence flow/.test(bodyText), 'the rendered page exposes “Pause evidence flow”');
    check(!/Pause animation/.test(bodyText), 'the rendered page does not expose “Pause animation”');

    const sheets = await page.locator('#by-hero-cables .by-sheet').count();
    check(sheets >= 8, `the rendered canopy contains ${sheets} document sheets (minimum 8)`);
    const tiles = await page.locator('#by-hero-cables .by-tile').count();
    check(tiles >= 8, `the rendered canopy contains ${tiles} document tiles (minimum 8)`);
    const stages = await page.locator('.hero-stage-rail li').count();
    check(stages === 4, `the rendered hero exposes ${stages} reading stages (expected 4)`);
    check(await page.locator('.hero-document-reader').count() === 1, 'the original document reader is rendered');
    check(await page.locator('.document-demo').count() === 1, 'the institutional comparison is rendered');
    check(await page.locator('[data-demo-read]').count() === 1, 'the sample transcript action is rendered');

    const build = await page.locator('.site-build').getAttribute('data-build').catch(() => null);
    check((build ?? '').toLowerCase() === expected, `the footer exposes build ${build || 'missing'}`);
    const visibleBuild = (await page.locator('.site-build').innerText().catch(() => '')).trim();
    check(visibleBuild.toLowerCase().includes(expected.slice(0, 7)), `the visible footer revision is ${visibleBuild || 'missing'}`);

    const lang = await page.locator('html').getAttribute('lang');
    note(`rendered language=${lang || 'unknown'} sheets=${sheets} tiles=${tiles} stages=${stages}`);

    if (screenshot) {
      const path = resolve(screenshot);
      mkdirSync(dirname(path), {recursive: true});
      await page.screenshot({path, fullPage: false});
      writeFileSync(`${path}.json`, JSON.stringify({url: finalUrl, expected, build, sheets, tiles, stages, lang}, null, 2));
      note(`screenshot written to ${path}`);
    }
  } catch (error) {
    fail(`the rendered DOM could not be verified: ${error.message}`);
  } finally {
    await browser?.close().catch(() => {});
  }
}

finish();
