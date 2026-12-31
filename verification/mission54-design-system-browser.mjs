// Mission 54 regression check. Real app through Vite, mocked auth and API, no
// network inference. Covers Dashboard hash routing, the Explore limits
// disclosures, the three requirement states, semantic colours, and the layout
// and readability fixes. Set MISSION54_ENGINE=firefox|webkit for another engine.
import assert from 'node:assert/strict';
import {chromium, firefox, webkit} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createServer} from 'vite';

const engine = {chromium, firefox, webkit}[process.env.MISSION54_ENGINE ?? 'chromium'];
const server = await createServer({server: {host: '127.0.0.1', port: 0, hmr: false}, logLevel: 'error'});
await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}/`;
const browser = await engine.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
const authModule = signedIn => `
  const user = ${signedIn ? "{uid:'mission54-student'}" : 'null'};
  export async function onAuthChange(observer){observer(user);return ()=>{};}
  export async function signIn(){} export async function signOut(){}
  export async function getInferenceToken(){if(!user)throw Error('Sign in required');return user.uid;}
  export async function accountAction(){throw Error();} export async function currentAccount(){return null;}
  export async function getAccountCapability(){return {authenticated:!!user,enrolled:!!user,enrollment:user?'pilot':'closed_pilot'};}
  export function keepSignedIn(){return false;} export function setKeepSignedIn(){}
  export function identityEndsSession(){return false;} export async function recheckIdentity(){return user;}`;

async function open(language, width, hash = '', {signedIn = false} = {}) {
  const context = await browser.newContext({viewport: {width, height: 900}, reducedMotion: 'reduce'});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(value => localStorage.setItem('bursyar-language', value), language);
  await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authModule(signedIn)}));
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    // The academic and language panels must show their error state.
    if (path === '/api/qualification' || path === '/api/language') return route.fulfill({status: 503, json: {error: 'unavailable'}});
    return route.fulfill({json: path === '/api/documents' ? [] : {}});
  });
  await page.goto(base + hash);
  await page.locator('#top').waitFor({state: 'attached'});
  await page.evaluate(() => document.fonts.ready);
  return {page, errors, close: () => context.close()};
}
const style = (locator, ...names) => locator.evaluate((node, keys) => {
  const computed = getComputedStyle(node);
  return Object.fromEntries(keys.map(key => [key, computed[key]]));
}, names);
// Resolves a token through the page so the check follows the token, not a copied hex value.
const token = (page, name) => page.evaluate(value => {
  const probe = document.createElement('i');
  probe.style.color = `var(${value})`;
  document.querySelector('.site').append(probe);
  const colour = getComputedStyle(probe).color;
  probe.remove();
  return colour;
}, name);
const contrast = (a, b) => {
  const luminance = colour => {
    const [r, g, b2] = colour.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126 * r + .7152 * g + .0722 * b2;
  };
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + .05) / (y + .05);
};

const checks = [];
const languages = ['en', 'fa', 'ps'];
for (const language of languages) {
  checks.push([`${language}: Dashboard link explains itself when signed out`, async () => {
    const {page, errors, close} = await open(language, 1280);
    // Hash routes, not in-page anchors: no element carries this id by design.
    assert.equal(await page.locator('[id="dashboard"]').count(), 0);
    await page.locator('footer a[href="#dashboard"]').click();
    await page.waitForFunction(() => location.hash === '#dashboard' && document.querySelector('.account-dialog button.bx-auth-primary')?.checkVisibility());
    assert.deepEqual(errors, []);
    await close();
  }]);
  checks.push([`${language}: the shared-device note is as readable in the dialog as in the sign-in cards`, async () => {
    const {page, close} = await open(language, 1280, '#dashboard');
    const note = page.locator('.account-dialog .sign-in-keep > small');
    await note.waitFor();
    assert.equal((await style(note, 'fontSize')).fontSize, '13px');
    await close();
  }]);
  checks.push([`${language}: every Dashboard route renders when signed in`, async () => {
    const {page, errors, close} = await open(language, 1280, '#dashboard', {signedIn: true});
    const headings = new Set();
    for (const route of ['#dashboard', '#dashboard/documents', '#dashboard/saved', '#dashboard/assessments', '#dashboard/verifications', '#dashboard/account']) {
      await page.evaluate(hash => { location.hash = hash; }, route);
      await page.waitForFunction(previous => {
        const heading = document.querySelector('#student-dashboard h1');
        return heading?.checkVisibility() && !previous.includes(heading.textContent.trim());
      }, [...headings]);
      headings.add((await page.locator('#student-dashboard h1').first().textContent()).trim());
    }
    assert.equal(headings.size, 6);
    assert.deepEqual(errors, []);
    await close();
  }]);
  checks.push([`${language}: Explore limits keeps its semantics and shows hover and press`, async () => {
    const {page, close} = await open(language, 1280);
    const buttons = page.locator('[data-support-toggle]');
    assert.equal(await buttons.count(), 3);
    for (let index = 0; index < 3; index++) {
      const button = buttons.nth(index);
      const panel = page.locator(`#${await button.getAttribute('aria-controls')}`);
      await button.scrollIntoViewIfNeeded();
      assert.ok((await button.boundingBox()).height >= 44);
      const rest = await style(button, 'backgroundColor', 'color', 'textDecorationLine', 'transform');
      await button.hover();
      await page.waitForTimeout(250);
      const hover = await style(button, 'backgroundColor', 'color', 'textDecorationLine', 'transform');
      assert.equal(hover.backgroundColor, rest.backgroundColor, 'no fill behind an unpadded label');
      assert.notEqual(hover.color, rest.color);
      assert.match(hover.textDecorationLine, /underline/);
      await page.mouse.down();
      await page.waitForTimeout(250);
      assert.notEqual((await style(button, 'transform')).transform, hover.transform, 'pressed state is distinct');
      await page.mouse.up();
      assert.equal(await button.getAttribute('aria-expanded'), 'true');
      assert.ok(await panel.isVisible());
      await button.press('Space');
      assert.equal(await button.getAttribute('aria-expanded'), 'false');
      assert.ok(await panel.isHidden());
      await button.press('Enter');
      assert.equal(await button.getAttribute('aria-expanded'), 'true');
      assert.notEqual((await style(button, 'outlineStyle')).outlineStyle, 'none', 'keyboard focus stays visible');
    }
    await close();
  }]);
  checks.push([`${language}: Met, Not met and Unknown stay three labelled states in both contexts`, async () => {
    const {page, close} = await open(language, 1280);
    const read = scope => page.locator(`${scope} .v0-status-pill`).evaluateAll(nodes => nodes.map(node => {
      const computed = getComputedStyle(node);
      return {text: node.textContent.trim(), color: computed.color, background: computed.backgroundColor};
    }));
    const hero = await read('.v0-status-row');
    const rows = await read('.v0-clarity-row');
    for (const group of [hero, rows]) {
      assert.equal(group.length, 3);
      assert.equal(new Set(group.map(item => item.text)).size, 3);
      assert.equal(new Set(group.map(item => item.color)).size, 3);
      for (const item of group) {
        assert.ok(item.text.length > 0);
        assert.ok(contrast(item.color, item.background) >= 4.5);
      }
    }
    for (const item of hero) assert.deepEqual(rows.find(row => row.text === item.text), item, 'one state, one meaning');
    await close();
  }]);
  checks.push([`${language}: errors, cautions and deletion use their semantic colours`, async () => {
    const {page, close} = await open(language, 1280, '#dashboard/documents', {signedIn: true});
    // Both panels load again when the signed-in identity arrives, which removes
    // their notices for a moment. Count and colours are therefore read together,
    // in one step, once both panels show their error.
    const errors = await (await page.waitForFunction(() => {
      const nodes = [...document.querySelectorAll('.academic-notice[data-state=error]')].filter(node => node.checkVisibility());
      return nodes.length >= 2 && nodes.map(node => {
        const {borderInlineStartColor, backgroundColor, color} = getComputedStyle(node);
        return {borderInlineStartColor, backgroundColor, color};
      });
    })).jsonValue();
    const [bad, badBg, warn, warnBg, accentBg] = await Promise.all(['--bad', '--bad-bg', '--warn', '--warn-bg', '--accent-bg'].map(name => token(page, name)));
    assert.equal(errors.length, 2);
    for (const s of errors) {
      assert.equal(s.borderInlineStartColor, bad);
      assert.equal(s.backgroundColor, badBg);
      assert.notEqual(s.backgroundColor, accentBg);
      assert.ok(contrast(s.color, s.backgroundColor) >= 4.5);
    }
    // No synthetic record produces a conflict here, so the badge style is probed directly.
    const badge = await page.evaluate(() => {
      const node = document.createElement('span');
      node.className = 'academic-badge';
      node.dataset.state = 'conflicting';
      document.querySelector('.academic-notice').after(node);
      const s = getComputedStyle(node);
      const result = {color: s.color, background: s.backgroundColor};
      node.remove();
      return result;
    });
    assert.deepEqual(badge, {color: warn, background: warnBg});
    assert.ok(contrast(warn, warnBg) >= 4.5);
    const removes = await (await page.waitForFunction(() => {
      const nodes = [...document.querySelectorAll('.text-button.danger')].filter(node => node.checkVisibility());
      return nodes.length >= 2 && nodes.map(node => {
        const {borderTopColor, borderTopWidth, color} = getComputedStyle(node);
        return {borderTopColor, borderTopWidth, color};
      });
    })).jsonValue();
    assert.ok(removes.length >= 2);
    for (const s of removes) assert.deepEqual(s, {borderTopColor: bad, borderTopWidth: '1px', color: bad});
    await close();
  }]);
  checks.push([`${language}: the source URL field shows its icon beside the text`, async () => {
    const {page, close} = await open(language, 390, '#/check');
    const s = await style(page.locator('#source-url'), 'backgroundImage', 'backgroundPositionX', 'paddingLeft', 'direction');
    assert.match(s.backgroundImage, /svg/);
    assert.deepEqual([s.backgroundPositionX, s.paddingLeft, s.direction], ['12px', '40px', 'ltr']);
    await close();
  }]);
  checks.push([`${language}: phones have no blank band and the page never scrolls sideways`, async () => {
    for (const width of [320, 360, 390, 414, 640]) {
      const {page, close} = await open(language, width);
      const sizes = await page.locator('.bx-sample-demo').evaluate(node => ({box: node.offsetHeight, summary: node.querySelector('summary').offsetHeight, overflow: document.documentElement.scrollWidth - innerWidth}));
      assert.ok(sizes.box - sizes.summary <= 4, `${width}px: closed example is ${sizes.box}px for a ${sizes.summary}px summary`);
      assert.ok(sizes.overflow <= 0);
      await page.locator('.bx-sample-demo > summary').click();
      const opened = await page.locator('.bx-sample-demo').evaluate(node => ({clip: node.scrollHeight - node.clientHeight, overflow: document.documentElement.scrollWidth - innerWidth}));
      assert.ok(opened.clip <= 1 && opened.overflow <= 0, `${width}px: the opened example fits`);
      await close();
    }
  }]);
  checks.push([`${language}: essential text is at least 12px on wide screens`, async () => {
    for (const width of [1024, 1440]) {
      const {page, close} = await open(language, width);
      const floor = language === 'en' ? 12 : 13;
      for (const selector of ['.editorial-nav a', '.by-story-footnote', '.editorial-opportunity-meta']) {
        const sizes = await page.locator(selector).evaluateAll(nodes => nodes.filter(node => node.checkVisibility()).map(node => parseFloat(getComputedStyle(node).fontSize)));
        assert.ok(sizes.length > 0, `${selector} is rendered at ${width}px`);
        assert.ok(Math.min(...sizes) >= floor, `${selector} at ${width}px`);
      }
      const nav = await page.locator('.header').evaluate(node => ({height: node.offsetHeight, overflow: document.documentElement.scrollWidth - innerWidth}));
      assert.ok(nav.height <= 72 && nav.overflow <= 0, 'the header stays on one row');
      if (width === 1440) {
        const {violations} = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        assert.deepEqual(violations.map(violation => violation.id), []);
      }
      await close();
    }
  }]);
}

const failures = [];
let next = 0;
await Promise.all(Array.from({length: 4}, async () => {
  while (next < checks.length) {
    const [name, run] = checks[next++];
    try { await run(); console.log('ok   ' + name); } catch (error) { failures.push(name); console.error('FAIL ' + name + '\n     ' + String(error.message).split('\n').slice(0, 6).join('\n     ')); }
  }
}));
await browser.close();
await server.close();
console.log(`${checks.length - failures.length}/${checks.length} Mission 54 browser checks passed`);
process.exitCode = failures.length ? 1 : 0;
