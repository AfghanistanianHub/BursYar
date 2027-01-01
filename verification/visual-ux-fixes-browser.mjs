// Visual & UX audit regression check (26 Dec 2026 audit, H1–H6, M1–M14, L1–L14).
// Serves dist/ locally, then for English, Dari and Pashto at 320, 390, 768 and
// 1440 px checks the fixes that can be measured and saves screenshots of every
// screen the audit annotated. Signed out only; no network inference.
// Run after `npm run build`: node verification/visual-ux-fixes-browser.mjs
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join, extname} from 'node:path';
import {mkdirSync, writeFileSync} from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = join(ROOT, 'dist');
const OUT = join(ROOT, 'verification', 'artifacts', 'visual-fixes');
mkdirSync(OUT, {recursive: true});
const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.wasm': 'application/wasm'};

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

const WIDTHS = [[320, 700], [390, 844], [768, 1024], [1440, 900]];
const LANGS = ['en', 'fa', 'ps'];
const {chromium} = await import('@playwright/test');
const server = await serve();
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({args: ['--no-sandbox'], executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});
const results = [];
const check = (lang, width, item, ok, detail = '') => { results.push({lang, width, item, ok: !!ok, detail: String(detail)}); };

async function open(lang, width, height, hash = '') {
 const page = await browser.newPage({viewport: {width, height}, reducedMotion: 'reduce'});
 page.on('pageerror', e => check(lang, width, 'no page errors', false, String(e).slice(0, 200)));
 await page.addInitScript(l => localStorage.setItem('bursyar-language', l), lang);
 await page.goto(base + hash, {waitUntil: 'networkidle'});
 await page.waitForSelector('#top');
 await page.evaluate(() => document.fonts.ready);
 await page.waitForTimeout(300);
 return page;
}
const shot = async (page, name, options = {}) => {
 await page.screenshot({path: join(OUT, `${name}.png`), ...options});
 // Reviewers without artifact access can rebuild each picture from the log:
 // a small JPEG, base64, split into numbered lines.
 if (process.env.VISUAL_SHOTS_TO_LOG === '1') {
  const data = (await page.screenshot({type: 'jpeg', quality: 55, ...options})).toString('base64');
  const size = 6000, parts = Math.ceil(data.length / size);
  for (let i = 0; i < parts; i++) console.log(`SHOT ${name} ${i + 1}/${parts} ${data.slice(i * size, (i + 1) * size)}`);
 }
};

try {
 for (const lang of LANGS) {
  for (const [width, height] of WIDTHS) {
   const tag = `${lang}-${width}`;
   // ---------- Home ----------
   let page = await open(lang, width, height);
   await shot(page, `${tag}-01-home-top`);
   const header = await page.evaluate(() => {
    const h = document.querySelector('.site .header').getBoundingClientRect();
    return {height: Math.round(h.height), overflow: document.documentElement.scrollWidth - innerWidth};
   });
   check(lang, width, 'H6 header on one row, no sideways scroll', header.height <= 72 && header.overflow <= 1, JSON.stringify(header));
   const text = await page.evaluate(() => document.body.innerText);
   check(lang, width, 'H3 no demo wording on the home page', !/demo account|دمو|ډیمو/i.test(text));
   const count = await page.locator('.v0-story-count').textContent();
   check(lang, width, 'M4 counter in words, no slash', !count.includes('/'), count);
   const index = await page.locator('.v0-index').textContent().catch(() => '');
   check(lang, width, 'M4 hero index in words, no slash', !index.includes('/'), index);
   const chips = await page.evaluate(() => [...document.querySelectorAll('.v0-float-icon')].map(node => node.querySelector('svg') ? 'svg' : node.textContent.trim()));
   check(lang, width, 'L2 hero chips use pictures', chips.slice(0, 2).every(value => value === 'svg'), chips.join(','));
   const pills = await page.evaluate(() => [...document.querySelectorAll('.v0-status-row')].map(row => [row.querySelector('small')?.textContent, row.querySelector('.v0-status-pill')?.textContent]));
   check(lang, width, 'L1 no doubled hero status text', pills.every(([note, pill]) => note !== pill), JSON.stringify(pills));
   // Story bar and reasoning diagram.
   await page.locator('#requirements-story').scrollIntoViewIfNeeded();
   await page.waitForTimeout(200);
   await shot(page, `${tag}-02-reasoning`);
   const bar = await page.evaluate(() => {
    const chapters = document.querySelector('.v0-story-chapters');
    const thread = document.querySelector('.v0-story-thread');
    return {scrollbar: getComputedStyle(chapters).scrollbarWidth, background: getComputedStyle(thread).backgroundColor};
   });
   check(lang, width, 'M8 chapter bar has no visible scrollbar and a solid background', bar.scrollbar === 'none' && !/rgba\(.*, 0\.\d+\)/.test(bar.background), JSON.stringify(bar));
   // A chapter jump lands the section just below the bar, not under it (M8).
   await page.locator('[data-story-target=clarity]').click();
   await page.waitForTimeout(400);
   const landing = await page.evaluate(() => Math.round(document.querySelector('#clarity').getBoundingClientRect().top - document.querySelector('.v0-story-thread').getBoundingClientRect().bottom));
   check(lang, width, 'M8 chapter jump lands below the bar', landing >= -2 && landing <= 55, landing);
   // The gap after "See a guided example" (M9).
   const gap = await page.evaluate(() => {
    const foot = document.querySelector('.v0-documents-scene .bx-walk-foot');
    const scene = document.querySelector('.v0-documents-scene');
    const next = document.querySelector('.v0-requirements-scene');
    return {afterFoot: Math.round(scene.getBoundingClientRect().bottom - foot.getBoundingClientRect().bottom), toNext: Math.round(next.getBoundingClientRect().top - foot.getBoundingClientRect().bottom)};
   });
   check(lang, width, 'M9 no large empty gap after the guided example link', gap.toNext <= 80, JSON.stringify(gap));
   if (width <= 390) {
    const moving = await browser.newPage({viewport: {width: 500, height: 900}, reducedMotion: 'no-preference'});
    await moving.addInitScript(l => localStorage.setItem('bursyar-language', l), lang);
    await moving.goto(base, {waitUntil: 'networkidle'});
    await moving.locator('.v0-documents-scene .bx-walk-foot').scrollIntoViewIfNeeded();
    await moving.waitForTimeout(1200);
    const movingGap = await moving.evaluate(() => {
     const foot = document.querySelector('.v0-documents-scene .bx-walk-foot');
     const next = document.querySelector('.v0-requirements-scene');
     return Math.round(next.getBoundingClientRect().top - foot.getBoundingClientRect().bottom);
    });
    check(lang, 500, 'M9 no large gap with animations on', movingGap <= 80, movingGap);
    if (width === 320) await shot(moving, `${lang}-500-03b-guided-example-gap-motion`);
    await moving.close();
   }
   await page.locator('.v0-documents-scene .bx-walk-foot').scrollIntoViewIfNeeded();
   await shot(page, `${tag}-03-guided-example-gap`);
   // Header height while scrolling (L11).
   const before = await page.evaluate(() => { scrollTo(0, 0); return document.querySelector('.site .header').getBoundingClientRect().height; });
   await page.waitForTimeout(150);
   const after = await page.evaluate(() => { scrollTo(0, 2400); return document.querySelector('.site .header').getBoundingClientRect().height; });
   await page.waitForTimeout(150);
   const afterSettled = await page.evaluate(() => document.querySelector('.site .header').getBoundingClientRect().height);
   check(lang, width, 'L11 header keeps one height on scroll', Math.abs(before - after) < 1 && Math.abs(before - afterSettled) < 1, `${before} -> ${after} -> ${afterSettled}`);
   // One container edge for the hero and the opportunity cards (M10).
   const edges = await page.evaluate(() => {
    const rtl = document.documentElement.dir === 'rtl';
    const edge = selector => { const r = document.querySelector(selector)?.getBoundingClientRect(); return r ? Math.round(rtl ? innerWidth - r.right : r.left) : null; };
    return {hero: edge('.bx-hero-copy'), cards: edge('.editorial-opportunities'), heading: edge('.editorial-selected-heading')};
   });
   check(lang, width, 'M10 opportunity cards share the hero container edge', edges.cards !== null && edges.cards >= 8 && Math.abs(edges.cards - edges.hero) <= 2, JSON.stringify(edges));
   // Footer (H3 / L8).
   await page.locator('.bx-footer').scrollIntoViewIfNeeded();
   await shot(page, `${tag}-04-footer`);
   const footerLinks = await page.locator('.bx-footer a').allTextContents();
   // The "(draft)" suffix stays until the owner approves the final legal text.
   check(lang, width, 'L8 no duplicate privacy link', new Set(footerLinks).size === footerLinks.length && footerLinks.filter(link => /privacy|حریم خصوصی|محرمیت/i.test(link)).length === 1, footerLinks.join(' | '));
   // Account dialog (H4 / L13 / H5 mark).
   await page.evaluate(() => scrollTo(0, 0));
   await page.locator('.site .account > summary').click();
   await page.waitForSelector('.account-dialog[open] .bx-auth-body', {timeout: 10000}).catch(() => {});
   await page.waitForTimeout(200);
   await shot(page, `${tag}-05-sign-in-dialog`);
   const dialog = await page.evaluate(() => {
    const google = document.querySelector('.account-dialog .bx-auth-primary');
    const divider = document.querySelector('.account-dialog .bx-auth-or');
    const visible = node => !!node && !node.hidden && node.getClientRects().length > 0;
    return {google: visible(google), divider: visible(divider), mark: !!google?.querySelector('.google-mark svg')};
   });
   check(lang, width, 'H4 "or with your email" only under a visible Google button', dialog.divider === dialog.google, JSON.stringify(dialog));
   check(lang, width, 'H5 Google button carries the Google mark', !dialog.google || dialog.mark, JSON.stringify(dialog));
   const create = page.locator('.account-dialog .bx-auth-tabs button[data-mode=create]');
   if (await create.count()) {
    await create.click();
    await page.waitForTimeout(200);
    await shot(page, `${tag}-06-create-account`);
   }
   await page.close();

   // ---------- Mobile menu (H1) ----------
   if (width <= 768) {
    page = await open(lang, width, height);
    await page.locator('.bx-menu > summary').click();
    await shot(page, `${tag}-07-menu-open`);
    await page.locator('.bx-menu-panel a[data-task-route=find]').click();
    await page.waitForTimeout(400);
    const menuOpen = await page.evaluate(() => document.querySelector('.site .bx-menu').open);
    check(lang, width, 'H1 menu closes after choosing a page', !menuOpen);
    await shot(page, `${tag}-08-after-menu-choice`);
    await page.locator('.bx-menu > summary').click();
    await page.keyboard.press('Escape');
    check(lang, width, 'H1 Escape closes the menu', !(await page.evaluate(() => document.querySelector('.site .bx-menu').open)));
    await page.locator('.bx-menu > summary').click();
    await page.mouse.click(5, height - 5);
    await page.waitForTimeout(100);
    check(lang, width, 'H1 a tap outside closes the menu', !(await page.evaluate(() => document.querySelector('.site .bx-menu').open)));
    await page.close();
   }

   // ---------- Scholarships (M2, M3, M5, M14) ----------
   page = await open(lang, width, height, '#/find');
   await page.waitForSelector('.research-card', {timeout: 15000});
   await page.waitForTimeout(300);
   await shot(page, `${tag}-09-scholarships`);
   const find = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.research-card')];
    const dates = cards.slice(0, 3).map(card => card.querySelector('.research-card-dates')?.textContent ?? '');
    const title = cards[0]?.querySelector('h3');
    return {
     shared: !!document.querySelector('.research-shared-cautions'),
     perCard: document.querySelectorAll('.research-card .research-eligibility').length,
     dates,
     titleAlign: title ? getComputedStyle(title).textAlign : '',
     lead: document.querySelector('#bx-workbench-lead')?.textContent ?? '',
     eyebrowHidden: document.querySelector('#bx-workbench-eyebrow')?.hidden
    };
   });
   check(lang, width, 'M5 shared cautions said once above the list', find.shared && find.perCard === 0, `${find.shared} ${find.perCard}`);
   check(lang, width, 'M3 card dates in the page language', lang === 'en' ? find.dates.every(d => !/\d{4}-\d{2}-\d{2}/.test(d)) : find.dates.every(d => !/[0-9]/.test(d)), find.dates.join(' | '));
   check(lang, width, 'M2 English titles align with the card in RTL', lang === 'en' || find.titleAlign === 'right', find.titleAlign);
   check(lang, width, 'M14 Scholarships has its own description', !/profile|پروفایل/i.test(find.lead) && find.eyebrowHidden === true, find.lead);
   await page.close();

   // ---------- Your profile (H3, H5, M6, M7, M11) ----------
   // Mission 52B M52-09: a signed-out visitor sees the sign-in action and the
   // private document form stays hidden, so wait for the form to be attached
   // (not visible) and keep checking its labels and CSS while locked.
   page = await open(lang, width, height, '#/prepare');
   await page.waitForSelector('#documents form', {state: 'attached', timeout: 20000});
   await page.waitForFunction(() => document.querySelector('.site .sign-in-action'), null, {timeout: 20000}).catch(() => {});
   await page.waitForTimeout(800);
   await shot(page, `${tag}-10-prepare-top`);
   const prepare = await page.evaluate(() => {
    const visible = node => node.getClientRects().length > 0 && !node.closest('[hidden]');
    return {
     signInButtons: [...document.querySelectorAll('.site [data-action=sign-in]')].filter(visible).length,
     googleMark: !!document.querySelector('.site [data-action=sign-in] .google-mark svg'),
     advancedOpen: document.querySelector('.document-advanced')?.open,
     library: [...document.querySelectorAll('#documents fieldset')].filter(visible).map(node => node.querySelector('legend')?.textContent),
     uploadDescribed: !!document.querySelector('#documents form button[type=submit]')?.getAttribute('aria-describedby'),
     text: document.querySelector('#tools')?.innerText ?? '',
     select: (() => { const s = document.querySelector('#documents select'); return s ? getComputedStyle(s).appearance : ''; })()
    };
   });
   check(lang, width, 'H5 one sign-in button on the profile page', prepare.signInButtons === 1, prepare.signInButtons);
   check(lang, width, 'H5 the sign-in button shows the Google mark', prepare.googleMark);
   check(lang, width, 'M6 technical reading settings start closed', prepare.advancedOpen === false);
   check(lang, width, 'M7 locked upload says why', prepare.uploadDescribed);
   check(lang, width, 'H3 no demo wording on the profile page', !/demo|دمو|ډیمو/i.test(prepare.text));
   check(lang, width, 'M11 selects use the shared style', prepare.select === 'none', prepare.select);
   await page.locator('#documents').scrollIntoViewIfNeeded();
   await shot(page, `${tag}-11-prepare-documents`);
   await page.close();

   // ---------- Privacy (H3, L10) ----------
   page = await open(lang, width, height, '#/privacy');
   await page.waitForSelector('#legal-title', {timeout: 15000});
   await page.waitForTimeout(300);
   await shot(page, `${tag}-12-privacy`);
   const privacy = await page.evaluate(() => ({title: document.title, heading: document.querySelector('#legal-title')?.textContent, text: document.querySelector('#legal')?.innerText ?? ''}));
   check(lang, width, 'L10 tab title names the privacy page', privacy.heading && privacy.title.startsWith(privacy.heading), privacy.title);
   check(lang, width, 'H3 no internal review id on the privacy page', !/review-draft-/.test(privacy.text));
   await page.close();
  }
 }
} finally {
 await browser.close();
 server.close();
}

writeFileSync(join(OUT, 'report.json'), JSON.stringify(results, null, 1));
const failed = results.filter(result => !result.ok);
for (const result of results) console.log(`${result.ok ? 'PASS' : 'FAIL'} ${result.lang} ${result.width} ${result.item}${result.detail ? ' — ' + result.detail : ''}`);
console.log(failed.length ? `\n${failed.length} failing checks — see ${OUT}/report.json` : `\nAll ${results.length} visual checks passed.`);
process.exit(failed.length ? 1 : 0);
