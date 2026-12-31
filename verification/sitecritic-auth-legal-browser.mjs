// Real-browser check for the SiteCritic report on BursYar V4:
//   1. Clarify Email Login Flow (mode-specific email guidance, no magic links)
//   2. Enhance Footer Link Accessibility (legal link contrast in all states)
// Runs the real app shell in Chromium with a mocked signed-out Firebase module,
// in English, Dari and Pashto at mobile, tablet and desktop widths.
//   node verification/sitecritic-auth-legal-browser.mjs --label=after
// Screenshots and the JSON summary go to verification/artifacts/sitecritic/.
import assert from 'node:assert/strict';
import {chromium, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createServer} from 'vite';
import {mkdirSync, writeFileSync} from 'node:fs';
import {authCopy} from '../src/auth-copy.js';
import {legalLinkCopy} from '../src/legal-routes.js';

const labelArg = process.argv.find(arg => arg.startsWith('--label='));
const label = labelArg ? labelArg.slice('--label='.length) : 'after';
assert.match(label, /^[a-z0-9-]+$/, 'label must be a simple name');
const outDir = `verification/artifacts/sitecritic/${label}`;
mkdirSync(outDir, {recursive: true});

const languages = ['en', 'fa', 'ps'];
const viewports = {
  mobile: {width: 390, height: 844},
  tablet: {width: 768, height: 1024},
  desktop: {width: 1280, height: 900}
};
const rtl = new Set(['fa', 'ps']);
const checks = [];
let fatal = null;

function check(name, pass, detail) {
  checks.push({name, pass: Boolean(pass), detail});
}

const server = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
let browser;
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch();

  async function newPage(language, viewport) {
    const context = await browser.newContext({viewport, deviceScaleFactor: 1, locale: language === 'fa' ? 'fa-IR' : language === 'ps' ? 'ps-AF' : 'en-US'});
    await context.addInitScript(lang => {
      try { localStorage.setItem('bursyar-language', lang); } catch {}
    }, language);
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/src/auth.js', route => route.fulfill({
      contentType: 'text/javascript',
      body: `
        export async function onAuthChange(callback) { callback(null); return () => {}; }
        export async function signOut() {}
        export async function getInferenceToken() { throw Error('Unexpected protected request'); }
        export function keepSignedIn() { return false; }
        export function setKeepSignedIn() {}
        export async function accountAction(action) { if (action === 'pendingLink') return null; throw Error('mock action'); }
        export async function currentAccount() { return null; }
        export async function getAccountCapability() { return {authenticated:false, enrolled:false, enrollment:'closed_pilot'}; }
        export async function signIn() { throw Object.assign(Error('mock sign-in'), {code:'auth/popup-closed-by-user'}); }
      `
    }));
    return {context, page, errors};
  }

  // Helpers evaluated inside the page so they read computed styles, not source tokens.
  const contrastHelpers = () => {
    window.__sitecritic = {
      parse(value) {
        const match = String(value).match(/rgba?\(([^)]+)\)/);
        if (!match) return [0, 0, 0, 0];
        const parts = match[1].split(/[ ,/]+/).filter(Boolean).map(Number);
        return [parts[0], parts[1], parts[2], parts[3] ?? 1];
      },
      blend(top, bottom) {
        const a = top[3];
        return [top[0] * a + bottom[0] * (1 - a), top[1] * a + bottom[1] * (1 - a), top[2] * a + bottom[2] * (1 - a), 1];
      },
      background(element) {
        const layers = [];
        for (let node = element; node; node = node.parentElement) {
          const color = this.parse(getComputedStyle(node).backgroundColor);
          if (color[3] > 0) layers.push(color);
        }
        let result = [255, 255, 255, 1];
        for (let i = layers.length - 1; i >= 0; i--) result = this.blend(layers[i], result);
        return result;
      },
      luminance([r, g, b]) {
        const channel = value => {
          const s = value / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
      },
      ratio(foreground, background) {
        const fg = this.blend(foreground, background);
        const a = this.luminance(fg), b = this.luminance(background);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      },
      measure(element) {
        const style = getComputedStyle(element);
        const bg = this.background(element);
        const fg = this.parse(style.color);
        return {
          color: style.color,
          background: `rgb(${bg.slice(0, 3).map(Math.round).join(', ')})`,
          ratio: Math.round(this.ratio(fg, bg) * 100) / 100,
          fontSize: style.fontSize,
          fontWeight: style.fontWeight,
          textDecoration: style.textDecorationLine,
          outlineStyle: style.outlineStyle,
          outlineWidth: style.outlineWidth,
          outlineColor: style.outlineColor,
          outlineRatio: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
            ? Math.round(this.ratio(this.parse(style.outlineColor), bg) * 100) / 100
            : 0,
          focusVisible: element.matches(':focus-visible')
        };
      }
    };
  };

  async function styleOf(page, selector) {
    return page.locator(selector).evaluate(el => window.__sitecritic.measure(el));
  }

  async function hoverStyle(page, locator) {
    await locator.hover();
    return locator.evaluate(el => window.__sitecritic.measure(el));
  }

  async function keyboardStyle(page, locator, previousLocator) {
    await page.mouse.move(1, 1);
    await previousLocator.focus();
    await page.keyboard.press('Tab');
    const focused = await locator.evaluate(el => document.activeElement === el);
    return {focused, ...(await locator.evaluate(el => window.__sitecritic.measure(el)))};
  }

  async function dialogOverflow(page) {
    return page.locator('.account-dialog').evaluate(dialog => {
      const box = dialog.getBoundingClientRect();
      const clipped = [];
      const margin = 1.5;
      for (const el of dialog.querySelectorAll('p,label,input,button,a,h2,h3,legend,li,fieldset')) {
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (rect.left < box.left - margin || rect.right > box.right + margin) {
          clipped.push({tag: el.tagName, text: (el.textContent || el.value || '').trim().slice(0, 40), left: Math.round(rect.left), right: Math.round(rect.right)});
        }
      }
      return {
        rect: {left: Math.round(box.left), top: Math.round(box.top), right: Math.round(box.right), bottom: Math.round(box.bottom)},
        viewport: {width: innerWidth, height: innerHeight},
        withinViewport: box.left >= -0.5 && box.top >= -0.5 && box.right <= innerWidth + 0.5 && box.bottom <= innerHeight + 0.5,
        horizontalScroll: dialog.scrollWidth > dialog.clientWidth + 1,
        verticalScrollable: dialog.scrollHeight > dialog.clientHeight + 1,
        scrollHeight: dialog.scrollHeight,
        clientHeight: dialog.clientHeight,
        clipped
      };
    });
  }

  async function axeDialog(page) {
    const results = await new AxeBuilder({page}).include('.account-dialog').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    return results.violations.map(v => ({id: v.id, impact: v.impact, nodes: v.nodes.map(n => ({target: n.target, summary: n.failureSummary}))}));
  }

  async function emailHintInfo(page) {
    return page.locator('.account-dialog').evaluate(dialog => {
      const email = dialog.querySelector('input[type="email"]');
      if (!email) return {exists: false};
      const describedBy = (email.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
      const hintId = describedBy.find(id => id.endsWith('-email-hint'));
      const hint = hintId ? document.getElementById(hintId) : null;
      const inputRect = email.getBoundingClientRect();
      const hintRect = hint?.getBoundingClientRect();
      return {
        exists: Boolean(hint),
        hintId: hintId ?? null,
        describedBy,
        text: hint?.textContent ?? null,
        className: hint?.className ?? null,
        belowInput: Boolean(hintRect && hintRect.top >= inputRect.bottom - 1),
        contrast: hint ? window.__sitecritic.measure(hint).ratio : 0,
        color: hint ? getComputedStyle(hint).color : null
      };
    });
  }

  async function runCombo(language, size, viewport) {
    const tag = `${language}-${size}`;
    const {context, page, errors} = await newPage(language, viewport);
    await page.addInitScript(contrastHelpers);
    await page.goto(base, {waitUntil: 'domcontentloaded'});
    await page.waitForSelector('footer.bx-footer');
    await page.waitForSelector('.header details.account > summary');
    await page.waitForFunction(() => document.querySelectorAll('.bx-footer a[href="#/privacy"]').length === 1);
    const copy = authCopy[language];

    // --- Language, direction and footer legal links ---
    const docState = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      bodyWidth: document.body.scrollWidth,
      viewportWidth: innerWidth
    }));
    check(`${tag} language is ${language}`, docState.lang === language, docState);
    check(`${tag} document direction`, docState.dir === (rtl.has(language) ? 'rtl' : 'ltr'), docState);

    const footerPrivacy = page.locator('.bx-footer a[href="#/privacy"]');
    const footerTerms = page.locator('.bx-footer a[href="#/terms"]');
    await expect(footerPrivacy).toHaveCount(1);
    await expect(footerTerms).toHaveCount(1);
    const legalLabels = legalLinkCopy[language] ?? legalLinkCopy.en;
    const footerLegal = {
      privacyText: (await footerPrivacy.textContent()).trim(),
      termsText: (await footerTerms.textContent()).trim(),
      privacyDefault: await styleOf(page, '.bx-footer a[href="#/privacy"]'),
      termsDefault: await styleOf(page, '.bx-footer a[href="#/terms"]')
    };
    check(`${tag} footer Privacy Policy link present`, footerLegal.privacyText.startsWith(legalLabels.privacy), footerLegal.privacyText);
    check(`${tag} footer Terms link present`, footerLegal.termsText.startsWith(legalLabels.terms), footerLegal.termsText);

    for (const [name, locator] of [['privacy', footerPrivacy], ['terms', footerTerms]]) {
      const normal = await locator.evaluate(el => window.__sitecritic.measure(el));
      check(`${tag} footer ${name} default contrast AA`, normal.ratio >= 4.5, normal);
      const hover = await hoverStyle(page, locator);
      check(`${tag} footer ${name} hover contrast AA`, hover.ratio >= 4.5, hover);
      const previous = name === 'privacy' ? page.locator('.bx-footer a[href="#editorial-selected"]') : footerPrivacy;
      const focus = await keyboardStyle(page, locator, previous);
      check(`${tag} footer ${name} keyboard focus reachable`, focus.focused && focus.focusVisible, focus);
      check(`${tag} footer ${name} keyboard focus text contrast AA`, focus.ratio >= 4.5, focus);
      check(`${tag} footer ${name} keyboard focus outline 3:1`, focus.outlineRatio >= 3 && parseFloat(focus.outlineWidth) >= 2, focus);
    }
    // The bottom footer bar also carries small text; report its ratio as evidence.
    const baseBar = await page.locator('.bx-footer-base span').first().evaluate(el => window.__sitecritic.measure(el));
    check(`${tag} footer bottom bar text contrast AA`, baseBar.ratio >= 4.5, baseBar);

    const footerOverflow = await page.locator('footer.bx-footer').evaluate(el => ({scrollWidth: el.scrollWidth, clientWidth: el.clientWidth}));
    check(`${tag} footer has no horizontal overflow`, footerOverflow.scrollWidth <= footerOverflow.clientWidth + 1, footerOverflow);
    await page.locator('footer.bx-footer').screenshot({path: `${outDir}/${tag}-footer.png`});

    // --- Keyboard opens the account dialog ---
    const summary = page.locator('.header details.account > summary');
    await summary.focus();
    await page.keyboard.press('Enter');
    const dialog = page.locator('.account-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('input[type="email"]')).toBeVisible();
    const openState = await dialog.evaluate(el => ({open: el.open, direction: getComputedStyle(el).direction, modal: el.matches(':modal')}));
    check(`${tag} dialog opens with keyboard as modal`, openState.open && openState.modal, openState);
    check(`${tag} dialog inherits direction`, openState.direction === (rtl.has(language) ? 'rtl' : 'ltr'), openState);
    const activeInside = await page.evaluate(() => Boolean(document.activeElement?.closest('.account-dialog')));
    check(`${tag} focus moves into dialog on open`, activeInside, null);

    // --- Sign-in mode: mode-specific email guidance ---
    const signInHint = await emailHintInfo(page);
    const expectedSignIn = copy.emailHintSignIn;
    check(`${tag} sign-in email hint exists`, signInHint.exists, signInHint);
    check(`${tag} sign-in email hint matches copy`, Boolean(expectedSignIn) && signInHint.text === expectedSignIn, {actual: signInHint.text, expected: expectedSignIn ?? null});
    check(`${tag} sign-in hint sits below email field`, signInHint.belowInput, signInHint);
    check(`${tag} sign-in email field describes hint`, Boolean(signInHint.hintId) && signInHint.describedBy.includes(signInHint.hintId), signInHint.describedBy);
    check(`${tag} sign-in hint contrast AA`, signInHint.contrast >= 4.5, {ratio: signInHint.contrast, color: signInHint.color});
    const hintWordsSignIn = {en: /password/i, fa: /رمز عبور/, ps: /پټنوم/}[language];
    check(`${tag} sign-in hint names password`, hintWordsSignIn.test(signInHint.text ?? ''), signInHint.text);
    const dialogText = (await dialog.innerText()).toLowerCase();
    check(`${tag} dialog never advertises magic links`, !/magic\s*link/.test(dialogText), null);
    // Existing sign-in paths stay present: Google, email + password, recovery.
    check(`${tag} Google sign-in still offered`, await dialog.getByRole('button', {name: copy.google}).isVisible(), null);
    check(`${tag} password field still present`, await dialog.locator('input[autocomplete="current-password"]').count() === 1, null);
    check(`${tag} password recovery entry still present`, await dialog.getByRole('button', {name: copy.forgot}).isVisible(), null);
    const signInOverflow = await dialogOverflow(page);
    check(`${tag} sign-in dialog stays within viewport`, signInOverflow.withinViewport, signInOverflow);
    check(`${tag} sign-in dialog has no horizontal scroll`, !signInOverflow.horizontalScroll, signInOverflow);
    check(`${tag} sign-in dialog has no clipped controls`, signInOverflow.clipped.length === 0, signInOverflow.clipped);
    const signInAxe = await axeDialog(page);
    check(`${tag} sign-in dialog axe violations`, signInAxe.length === 0, signInAxe);
    await dialog.screenshot({path: `${outDir}/${tag}-signin-dialog.png`});

    // --- Create-account mode: different, accurate email guidance ---
    await dialog.locator('button[data-mode="create"]').click();
    await expect(dialog.locator('h3')).toHaveText(copy.createTitle);
    const createHint = await emailHintInfo(page);
    const expectedCreate = copy.emailHintCreate;
    check(`${tag} create email hint exists`, createHint.exists, createHint);
    check(`${tag} create email hint matches copy`, Boolean(expectedCreate) && createHint.text === expectedCreate, {actual: createHint.text, expected: expectedCreate ?? null});
    check(`${tag} create hint differs from sign-in hint`, Boolean(createHint.text) && createHint.text !== signInHint.text, {create: createHint.text, signIn: signInHint.text});
    check(`${tag} create hint sits below email field`, createHint.belowInput, createHint);
    check(`${tag} create email field describes hint`, Boolean(createHint.hintId) && createHint.describedBy.includes(createHint.hintId), createHint.describedBy);
    check(`${tag} create hint contrast AA`, createHint.contrast >= 4.5, {ratio: createHint.contrast, color: createHint.color});
    const verificationWords = {en: /verification link/i, fa: /پیوند تأیید/, ps: /تایید لینک/}[language];
    check(`${tag} create hint explains verification email`, verificationWords.test(createHint.text ?? ''), createHint.text);
    check(`${tag} new-password field still present`, await dialog.locator('input[autocomplete="new-password"]').count() === 1, null);
    const createText = (await dialog.innerText()).toLowerCase();
    check(`${tag} create dialog never advertises magic links`, !/magic\s*link/.test(createText), null);
    const createOverflow = await dialogOverflow(page);
    check(`${tag} create dialog stays within viewport`, createOverflow.withinViewport, createOverflow);
    check(`${tag} create dialog has no horizontal scroll`, !createOverflow.horizontalScroll, createOverflow);
    check(`${tag} create dialog has no clipped controls`, createOverflow.clipped.length === 0, createOverflow.clipped);

    // --- Legal links inside the account dialog (create mode) ---
    const dialogPrivacy = dialog.locator('.bx-auth-legal a[href="#/privacy"]');
    const dialogTerms = dialog.locator('.bx-auth-legal a[href="#/terms"]');
    check(`${tag} dialog Privacy Policy link present`, await dialogPrivacy.count() === 1, null);
    check(`${tag} dialog Terms link present`, await dialogTerms.count() === 1, null);
    const dialogLegal = {};
    for (const [name, locator] of [['privacy', dialogPrivacy], ['terms', dialogTerms]]) {
      const normal = await locator.evaluate(el => window.__sitecritic.measure(el));
      dialogLegal[`${name}Default`] = normal;
      check(`${tag} dialog ${name} default contrast AA`, normal.ratio >= 4.5, normal);
      const hover = await hoverStyle(page, locator);
      dialogLegal[`${name}Hover`] = hover;
      check(`${tag} dialog ${name} hover contrast AA`, hover.ratio >= 4.5, hover);
      const previous = name === 'privacy' ? dialog.locator('button[type="submit"].bx-auth-submit') : dialogPrivacy;
      const focus = await keyboardStyle(page, locator, previous);
      dialogLegal[`${name}Focus`] = focus;
      check(`${tag} dialog ${name} keyboard focus reachable`, focus.focused && focus.focusVisible, focus);
      check(`${tag} dialog ${name} keyboard focus text contrast AA`, focus.ratio >= 4.5, focus);
      check(`${tag} dialog ${name} keyboard focus outline 3:1`, focus.outlineRatio >= 3 && parseFloat(focus.outlineWidth) >= 2, focus);
    }
    const createAxe = await axeDialog(page);
    check(`${tag} create dialog axe violations`, createAxe.length === 0, createAxe);
    await dialog.screenshot({path: `${outDir}/${tag}-create-dialog.png`});

    // --- Reset mode: recovery keeps its own intro, no duplicate email hint ---
    await dialog.locator('button[data-mode="signIn"]').click();
    await expect(dialog.locator('h3')).toHaveText(copy.signInTitle);
    await dialog.locator('button[data-action="forgot"]').click();
    await expect(dialog.locator('h3')).toHaveText(copy.resetTitle);
    const resetState = await dialog.evaluate(el => ({
      intro: el.textContent.includes(el.querySelector('form p')?.textContent ?? '\u0000'),
      hasHint: Boolean(el.querySelector('input[type="email"]')?.getAttribute('aria-describedby')?.includes('email-hint')),
      hasPassword: Boolean(el.querySelector('input[type="password"]')),
      hasBack: [...el.querySelectorAll('button')].some(button => button.textContent.trim().length > 0)
    }));
    const resetIntroText = copy.resetIntro;
    check(`${tag} reset mode keeps its own intro`, (await dialog.innerText()).includes(resetIntroText), resetState);
    check(`${tag} reset mode shows no duplicate email hint`, !resetState.hasHint, resetState);
    check(`${tag} reset mode has no password field`, !resetState.hasPassword, resetState);
    const resetAxe = await axeDialog(page);
    check(`${tag} reset dialog axe violations`, resetAxe.length === 0, resetAxe);

    // --- Keyboard: Escape closes and returns focus; Tab stays inside the dialog ---
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    // The close event runs as its own task after the dialog leaves [open]: it
    // clears details.open and returns focus before the next key press.
    await page.waitForFunction(() => {
      const account = document.querySelector('.header details.account');
      const box = document.querySelector('.account-dialog');
      return account && !account.open && !box?.open && document.activeElement === account.querySelector('summary');
    }).catch(() => {});
    const focusAfterClose = await page.evaluate(() => document.activeElement === document.querySelector('.header details.account > summary'));
    check(`${tag} Escape closes dialog and returns focus to trigger`, focusAfterClose, null);

    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('input[type="email"]')).toBeVisible();
    // A reopened dialog remembers the last mode; leave reset so the full sign-in
    // tab order (Google, tabs, email, password, recovery) can be walked.
    if (await dialog.locator('form.bx-auth-form').getAttribute('data-mode') === 'reset') {
      await dialog.getByRole('button', {name: copy.back}).click();
      await expect(dialog.locator('h3')).toHaveText(copy.signInTitle);
    }
    const cycle = await (async () => {
      const seen = [];
      let escaped = false;
      for (let i = 0; i < 45; i++) {
        await page.keyboard.press('Tab');
        const info = await page.evaluate(() => {
          const el = document.activeElement;
          // At the end of the modal tab cycle Chromium parks focus on BODY (or
          // the dialog itself) before wrapping to its first control.
          if (!el || el === document.body || el === document.documentElement || el.matches?.('dialog')) return {escaped: false, wrap: true, tag: el?.tagName ?? null};
          if (!el.closest('.account-dialog')) return {escaped: true, tag: el?.tagName ?? null, cls: el.className};
          return {
            escaped: false,
            tag: el.tagName,
            cls: el.className,
            type: el.getAttribute('type'),
            mode: el.dataset?.mode ?? null,
            action: el.dataset?.action ?? null,
            href: el.getAttribute('href'),
            text: (el.textContent || '').trim().slice(0, 30)
          };
        });
        seen.push(info);
        if (info.escaped) { escaped = true; break; }
      }
      return {seen, escaped, wraps: seen.filter(item => item.wrap).length};
    })();
    check(`${tag} Tab never leaves the modal dialog for page content`, !cycle.escaped, cycle.seen.find(item => item.escaped) ?? cycle.wraps);
    const reached = {
      email: cycle.seen.some(item => item.type === 'email'),
      password: cycle.seen.some(item => item.type === 'password'),
      submit: cycle.seen.some(item => (item.text ?? '').includes(copy.signInSubmit)),
      google: cycle.seen.some(item => (item.cls ?? '').includes('bx-auth-primary')),
      forgot: cycle.seen.some(item => item.action === 'forgot'),
      createTab: cycle.seen.some(item => item.mode === 'create')
    };
    check(`${tag} keyboard order reaches sign-in controls`, Object.values(reached).every(Boolean), reached);

    // Tab order in create mode reaches the dialog legal links; Enter opens the policy page.
    await dialog.locator('button[data-mode="create"]').focus();
    await page.keyboard.press('Enter');
    await expect(dialog.locator('h3')).toHaveText(copy.createTitle);
    await dialog.locator('button[data-mode="create"]').focus();
    let reachedPrivacy = false, reachedTerms = false;
    for (let i = 0; i < 40 && !reachedTerms; i++) {
      await page.keyboard.press('Tab');
      const href = await page.evaluate(() => document.activeElement?.getAttribute?.('href'));
      if (href === '#/privacy') reachedPrivacy = true;
      if (href === '#/terms') reachedTerms = true;
    }
    check(`${tag} keyboard reaches dialog Privacy Policy link`, reachedPrivacy, null);
    check(`${tag} keyboard reaches dialog Terms link`, reachedTerms, null);
    await dialogPrivacy.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => location.hash.startsWith('#/privacy') && document.documentElement.dataset.view === 'legal' && document.querySelector('#legal h1'));
    const legalState = await page.evaluate(() => ({
      hash: location.hash,
      dialogOpen: Boolean(document.querySelector('.account-dialog[open]')),
      legalVisible: getComputedStyle(document.querySelector('#legal')).display !== 'none' && document.querySelector('#legal h1')?.getBoundingClientRect().height > 0
    }));
    check(`${tag} legal link opens privacy page and closes dialog`, legalState.hash.startsWith('#/privacy') && !legalState.dialogOpen && legalState.legalVisible, legalState);

    check(`${tag} no page errors`, errors.length === 0, errors);
    await context.close();
    return {footerLegal, baseBar, signInHint, createHint, dialogLegal, signInOverflow, createOverflow, signInAxe, createAxe, resetAxe};
  }

  const summary = {label, baseCommit: '316c0d26e0db24c6a77eadb5c4dc17cc72eb650b', checkedAt: new Date().toISOString(), browser: browser.version(), results: {}};
  for (const language of languages) {
    for (const [size, viewport] of Object.entries(viewports)) {
      const tag = `${language}-${size}`;
      const started = Date.now();
      summary.results[tag] = await runCombo(language, size, viewport);
      console.log(`checked ${tag} in ${Date.now() - started} ms`);
    }
  }
  const failed = checks.filter(item => !item.pass);
  summary.totals = {checks: checks.length, passed: checks.length - failed.length, failed: failed.length};
  summary.failed = failed;
  summary.checks = checks;
  writeFileSync(`${outDir}/results.json`, JSON.stringify(summary, null, 1));
  console.log(JSON.stringify(summary.totals));
  for (const item of failed) console.log(`FAIL ${item.name}: ${JSON.stringify(item.detail)}`);
  if (failed.length) console.log(`Failures: ${failed.length}. See ${outDir}/results.json`);
} catch (error) {
  fatal = error;
  console.error('FATAL', error);
} finally {
  await browser?.close();
  await server.close();
}
if (fatal) process.exit(1);
const failed = checks.filter(item => !item.pass);
if (failed.length && label !== 'before') process.exit(1);
