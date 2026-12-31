// Mission 56 regression check for field boundaries (BY-01), forced-colours
// focus (BY-03) and keyboard focus in the sideways strips (BY-09, BY-17). Real app through Vite,
// mocked auth and API, no network. MISSION56_ENGINE=firefox|webkit picks another
// engine. Forced colours here are Chromium's emulation, which is not a test on
// real Windows High Contrast.
import assert from 'node:assert/strict';
import {chromium, firefox, webkit} from '@playwright/test';
import {createServer} from 'vite';

const engineName = process.env.MISSION56_ENGINE ?? 'chromium';
const engine = {chromium, firefox, webkit}[engineName];
const server = await createServer({server: {host: '127.0.0.1', port: 0, hmr: false}, logLevel: 'error'});
await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}/`;
const browser = await engine.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
const authModule = signedIn => `
  const user = ${signedIn ? "{uid:'mission56-student'}" : 'null'};
  export async function onAuthChange(observer){observer(user);return ()=>{};}
  export async function signIn(){} export async function signOut(){}
  export async function getInferenceToken(){if(!user)throw Error('Sign in required');return user.uid;}
  export async function accountAction(name){if(name==='takeRedirectIssue')return null;throw Object.assign(Error('mock'),{code:'auth/invalid-credential'});}
  export async function currentAccount(){return user?{uid:user.uid,displayName:'Synthetic Student',email:'synthetic.student@example.test',emailVerified:true,usesPassword:true,providers:['password']}:null;}
  export async function getAccountCapability(){return {authenticated:!!user,enrolled:!!user,enrollment:user?'pilot':'closed_pilot'};}
  export function keepSignedIn(){return false;} export function setKeepSignedIn(){}
  export function identityEndsSession(){return false;} export async function recheckIdentity(){return user;}`;

async function open(language, width, hash = '', {signedIn = false, height = 900, ...options} = {}) {
  const context = await browser.newContext({viewport: {width, height}, reducedMotion: 'reduce', ...options});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(value => localStorage.setItem('bursyar-language', value), language);
  await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authModule(signedIn)}));
  await page.route('**/api/**', route => route.fulfill({json: new URL(route.request().url()).pathname === '/api/documents' ? [] : {}}));
  await page.goto(base + hash);
  await page.locator('#top').waitFor({state: 'attached'});
  await page.evaluate(() => document.fonts.ready);
  return {page, errors, close: () => context.close()};
}

// Every visible field boundary, measured against both sides of its border line.
const boundaries = page => page.evaluate(() => {
  const parse = colour => { const m = colour.match(/[\d.]+/g).map(Number); return m.length < 4 ? [...m, 1] : m; };
  const luminance = ([r, g, b]) => [r, g, b].map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const behind = node => { for (; node; node = node.parentElement) { const c = parse(getComputedStyle(node).backgroundColor); if (c[3] > .95) return c; } return [255, 255, 255, 1]; };
  return [...document.querySelectorAll('input:not([type=hidden],[type=checkbox],[type=radio],[type=file]),select,textarea,.file-control')]
    .filter(node => node.checkVisibility() && !node.disabled && node.getBoundingClientRect().height > 1)
    // The language menus are labelled buttons in form: text and chevron identify them, not a box.
    .filter(node => !node.matches('#language,#dashboard-language'))
    .map(node => {
      const s = getComputedStyle(node);
      const border = parse(s.borderTopColor);
      return {field: node.id || node.name || node.className || node.tagName, border: s.borderTopColor, width: parseFloat(s.borderTopWidth),
        ratio: border[3] < 1 ? 0 : Math.min(ratio(border, behind(node.parentElement)), ratio(border, behind(node)))};
    });
});
const settle = page => page.waitForTimeout(300);
async function assertBoundaries(page, label, minimum = 1) {
  const fields = await boundaries(page);
  assert.ok(fields.length >= minimum, `${label}: ${fields.length} fields rendered`);
  for (const field of fields) assert.ok(field.width >= 1 && field.ratio >= 3, `${label}: ${JSON.stringify(field)}`);
}

const openDialog = async page => {
  await page.locator('.account > summary').click();
  await page.locator('.account-dialog button.bx-auth-primary').first().waitFor();
};
const publicPages = [['#/find', '#research-search'], ['#/check', '#source-url'], ['#/prepare', '#documents, #documents-mount']];
const dashboardPages = [['#dashboard/documents', '#documents'], ['#dashboard/assessments', '#dashboard-title'], ['#dashboard/verifications', '#dashboard-title'], ['#dashboard/account', '#dashboard-title']];
const openAll = page => page.evaluate(() => { for (const node of document.querySelectorAll('details:not(.account)')) node.open = true; });

const checks = [];
for (const language of ['en', 'fa', 'ps']) {
  for (const width of [390, 1440]) {
    checks.push([`${language} ${width}: every field boundary reaches 3:1 at rest`, async () => {
      for (const [hash, ready] of publicPages) {
        const {page, close} = await open(language, width, hash);
        await page.locator(ready).first().waitFor();
        await openAll(page); await settle(page);
        // #/prepare may show a sign-in prompt instead of the upload form.
        await assertBoundaries(page, hash, hash === '#/prepare' ? 0 : 1);
        await close();
      }
      for (const [hash, ready] of dashboardPages) {
        const {page, close} = await open(language, width, hash, {signedIn: true});
        await page.locator(ready).first().waitFor();
        await page.locator('#student-dashboard :is(input,select,textarea):visible').first().waitFor();
        await openAll(page); await settle(page);
        await assertBoundaries(page, hash);
        await close();
      }
      const {page, close} = await open(language, width);
      await openDialog(page); await settle(page);
      await assertBoundaries(page, 'account dialog', 2);
      await close();
    }]);
  }
  checks.push([`${language}: hover, focus and invalid keep 3:1, and dividers keep the approved colour`, async () => {
    for (const [hash, selector, signedIn] of [['#/find', '#research-search', false], ['#/check', '#source-url', false], ['#dashboard/account', '.account-name-form input', true]]) {
      const {page, close} = await open(language, 1440, hash, {signedIn});
      const field = page.locator(selector);
      await field.waitFor();
      await field.hover(); await settle(page); await assertBoundaries(page, `${selector} hover`);
      await field.focus(); await settle(page); await assertBoundaries(page, `${selector} focus`);
      await field.evaluate(node => node.setAttribute('aria-invalid', 'true')); await settle(page);
      await assertBoundaries(page, `${selector} invalid`);
      const divider = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--line').trim().toUpperCase());
      assert.equal(divider, '#D8D0C8');
      await close();
    }
  }]);

  if (engineName === 'chromium') for (const [name, hash, signedIn, steps] of [
    ['find', '#/find', false], ['check', '#/check', false], ['prepare', '#/prepare', false], ['home', '', false], ['dialog', '', false],
    ['dashboard documents', '#dashboard/documents', true], ['dashboard assessments', '#dashboard/assessments', true], ['dashboard account', '#dashboard/account', true]
  ]) checks.push([`${language}: forced colours outline every keyboard stop, unclipped (${name})`, async () => {
    const {page, close} = await open(language, 390, hash, {signedIn, forcedColors: 'active'});
    if (signedIn) await page.locator('#student-dashboard:not([hidden]) h1').waitFor();
    if (name === 'dialog') await openDialog(page);
    await page.waitForTimeout(700);
    assert.ok(await page.evaluate(() => matchMedia('(forced-colors: active)').matches));
    const seen = new Set();
    let stops = 0;
    for (let i = 0; i < 160; i++) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => {
        const node = document.activeElement;
        if (!node || node === document.body) return null;
        node.dataset.m56 ??= String(Math.random());
        // The native file input is transparent; its wrapper carries the ring.
        const shown = node.matches('.file-control > input') ? node.parentElement : node;
        const s = getComputedStyle(shown);
        const reach = parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
        const r = shown.getBoundingClientRect();
        const clips = [];
        for (let p = shown.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
          const c = getComputedStyle(p);
          if (shown.closest('dialog') === p) break;
          const q = p.getBoundingClientRect();
          if (c.overflowX !== 'visible' && (r.left - reach < q.left - .5 || r.right + reach > q.right + .5)) clips.push(p.className || p.id || p.tagName);
          if (/hidden|clip/.test(c.overflowY) && (r.top - reach < q.top - .5 || r.bottom + reach > q.bottom + .5)) clips.push(p.className || p.id || p.tagName);
        }
        return {key: node.dataset.m56, name: `${node.tagName}#${node.id}.${node.className} ${node.textContent.trim().slice(0, 24)}`, style: s.outlineStyle, width: parseFloat(s.outlineWidth), colour: s.outlineColor, back: s.backgroundColor, clips};
      });
      if (!stop) { if (stops) break; continue; }
      if (seen.has(stop.key)) break;
      seen.add(stop.key); stops++;
      assert.ok(stop.style !== 'none' && stop.width >= 2, `no outline: ${JSON.stringify(stop)}`);
      assert.doesNotMatch(stop.colour, /^rgba.*, 0\)$/, `transparent outline: ${JSON.stringify(stop)}`);
      assert.deepEqual(stop.clips, [], `clipped outline: ${JSON.stringify(stop)}`);
    }
    assert.ok(stops >= (name === 'dialog' ? 5 : 8), `${stops} stops`);
    await close();
  }]);

  for (const [width, height] of [[320, 700], [390, 844], [667, 375], [1440, 900]]) {
    checks.push([`${language} ${width}: each focused chapter is fully visible and only the strip moves`, async () => {
      const {page, errors, close} = await open(language, width, '', {height});
      const links = page.locator('.v0-story-chapters a');
      const total = await links.count();
      assert.equal(total, 6);
      await page.locator('.v0-story-thread').evaluate(node => window.scrollTo({top: node.getBoundingClientRect().top + scrollY + 60, behavior: 'instant'}));
      const measure = () => page.evaluate(() => {
        const strip = document.querySelector('.v0-story-chapters');
        const [r, q] = [document.activeElement.getBoundingClientRect(), strip.getBoundingClientRect()];
        const s = getComputedStyle(document.activeElement);
        return {index: [...strip.children].indexOf(document.activeElement), cut: Math.max(q.left - r.left, r.right - q.right, q.top - r.top, r.bottom - q.bottom), outside: parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset), ring: s.outlineStyle,
          mask: getComputedStyle(strip).maskImage, top: Math.round(r.top), y: Math.round(scrollY), sideways: scrollX, inView: r.top >= 0 && r.bottom <= innerHeight};
      });
      // Real key presses, forwards then backwards: this is how a student arrives.
      const start = {y: await page.evaluate(() => Math.round(scrollY))};
      await links.first().focus();
      await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
      for (const [key, order] of [['Tab', [1, 2, 3, 4, 5]], ['Shift+Tab', [4, 3, 2, 1, 0]]]) for (const index of order) {
        await page.keyboard.press(key);
        await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
        const state = await measure();
        const label = `chapter ${index + 1} by ${key} from y=${start.y}: ${JSON.stringify(state)}`;
        assert.equal(state.index, index, label);
        assert.ok(state.cut <= .5, label);
        assert.ok(state.outside <= 0 && state.ring === 'solid' && state.mask === 'none', label);
        assert.ok(state.y === start.y && state.sideways === 0 && state.inView, label);
      }
      assert.deepEqual(errors, []);
      await close();
    }]);
  }
  for (const [name, strip, item] of [['Explore limits button', '.v0-support-grid', '.v0-support-card > button'], ['opportunity link', '.editorial-opportunities', '.editorial-opportunity-source']])
  checks.push([`${language}: each focused ${name} is fully visible in its phone strip`, async () => {
    for (const width of [320, 390]) {
      const {page, close} = await open(language, width, '', {height: 844});
      const items = page.locator(`${strip} ${item}`);
      await items.first().waitFor();
      assert.equal(await items.count(), 3);
      await items.first().focus();
      for (const [key, order] of [['Tab', [1, 2]], ['Shift+Tab', [1, 0]]]) for (const index of order) {
        await page.keyboard.press(key); await settle(page);
        const state = await page.evaluate(([outer, inner]) => {
          const [r, q] = [document.activeElement.getBoundingClientRect(), document.activeElement.closest(outer)?.getBoundingClientRect()];
          return {index: [...document.querySelectorAll(`${outer} ${inner}`)].indexOf(document.activeElement), left: r.left - q?.left, right: q?.right - r.right};
        }, [strip, item]);
        assert.equal(state.index, index);
        // The ring reaches 6px outside the control.
        assert.ok(state.left >= 6 && state.right >= 6, `${width}px ${key}: ${JSON.stringify(state)}`);
      }
      await close();
    }
  }]);
  checks.push([`${language}: pressing a half-visible chapter does not move it from under the pointer`, async () => {
    const {page, close} = await open(language, 390, '', {height: 844});
    await page.locator('.v0-story-thread').evaluate(node => window.scrollTo({top: node.getBoundingClientRect().top + scrollY + 60, behavior: 'instant'}));
    const point = await page.evaluate(() => {
      const strip = document.querySelector('.v0-story-chapters');
      const q = strip.getBoundingClientRect();
      const link = [...strip.children].find(node => { const r = node.getBoundingClientRect(); return (r.right > q.right && r.left < q.right - 8) || (r.left < q.left && r.right > q.left + 8); });
      if (!link) return null;
      const r = link.getBoundingClientRect();
      return {x: (Math.max(r.left, q.left) + Math.min(r.right, q.right)) / 2, y: (r.top + r.bottom) / 2, href: link.getAttribute('href')};
    });
    if (point) {
      const before = await page.locator('.v0-story-chapters').evaluate(node => node.scrollLeft);
      await page.mouse.move(point.x, point.y); await page.mouse.down();
      assert.equal(await page.locator('.v0-story-chapters').evaluate(node => node.scrollLeft), before);
      await page.mouse.up();
      await page.waitForFunction(href => location.hash === href, point.href);
    }
    await close();
  }]);
}

const failures = [];
let next = 0;
await Promise.all(Array.from({length: Number(process.env.MISSION56_WORKERS ?? 4)}, async () => {
  while (next < checks.length) {
    const [name, run] = checks[next++];
    try { await run(); console.log('ok   ' + name); } catch (error) { failures.push(name); console.error('FAIL ' + name + '\n     ' + String(error.message).split('\n').slice(0, 5).join('\n     ')); }
  }
}));
await browser.close();
await server.close();
console.log(`${checks.length - failures.length}/${checks.length} Mission 56 browser checks passed (${engineName})`);
process.exitCode = failures.length ? 1 : 0;
