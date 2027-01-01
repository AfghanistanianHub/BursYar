// Mission 52B public UI, responsive, RTL, typography, select and navigation
// regression suite. Serves the production build locally; no network services,
// real account or personal document is used. Run after `npm run build`.
// M52_BROWSER=chromium|firefox|webkit selects the browser (default chromium).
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
const checks = [];
const check = (lang, width, item, ok, detail = '') => {
 checks.push({lang, width, item, ok: !!ok, detail: String(detail).slice(0, 400)});
 if (!ok) console.log(`FAIL ${lang}/${width} ${item}: ${String(detail).slice(0, 240)}`);
};
const WIDTHS = [320, 360, 390, 430, 768, 1024, 1440, 1920];
const LANGS = ['en', 'fa', 'ps'];
const SHOT_WIDTHS = new Set([320, 390, 1440]);

async function open(lang, width) {
 const context = await browser.newContext({viewport: {width, height: width >= 1024 ? 900 : 800}, reducedMotion: 'reduce'});
 await context.addInitScript(l => localStorage.setItem('bursyar-language', l), lang);
 const page = await context.newPage();
 page.on('pageerror', error => check(lang, width, 'no page errors', false, error.message));
 return {context, page};
}
async function goto(page, hash = '') {
 await page.goto(`${base}${hash}`, {waitUntil: 'networkidle'});
 await page.waitForSelector(hash ? '.site' : '#top');
 await page.evaluate(() => document.fonts?.ready).catch(() => {});
 await page.waitForTimeout(180);
}
const shot = async (page, name, options = {}) => {
 if (!SHOT_WIDTHS.has(page.viewportSize()?.width)) return;
 await page.screenshot({path: join(OUT, `${name}.png`), ...options});
};
const rectsOverlap = (a, b) => !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5);

try {
 const results = [];
 for (const lang of LANGS) {
  for (const width of WIDTHS) {
   const tag = `${lang}-${width}`;
   const {context, page} = await open(lang, width);
   const rtl = lang !== 'en';
   // ---------- Home ----------
   await goto(page, '');
   await shot(page, `${tag}-home`);
   const home = await page.evaluate(({lang, width}) => {
    const rect = el => { if (!el) return null; const b = el.getBoundingClientRect(); return {x: b.x, y: b.y, w: b.width, h: b.height, right: b.right, bottom: b.bottom, left: b.left, top: b.top}; };
    const visible = el => { if (!el) return false; const s = getComputedStyle(el), b = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 1 && b.height > 1; };
    const brand = document.querySelector('.site .logo > span:last-child');
    const header = document.querySelector('.site .header');
    const logo = document.querySelector('.site .logo');
    const menu = document.querySelector('.site .bx-menu > summary');
    const account = document.querySelector('.site .account > summary');
    const language = document.querySelector('.site .language select');
    const caption = document.querySelector('.v0-caption');
    const index = document.querySelector('.v0-index');
    const visual = document.querySelector('.v0-story-visual');
    const storyCount = document.querySelector('.v0-story-count');
    const small = [];
    for (const el of document.querySelectorAll('.site *')) {
     if (!visible(el)) continue;
     const own = [...el.childNodes].filter(n => n.nodeType === 3 && n.nodeValue.trim()).map(n => n.nodeValue.trim()).join(' ');
     if (!own || el.closest('svg') || el.closest('.sr-only') || el.closest('[aria-hidden="true"]')) continue;
     const s = getComputedStyle(el);
     const fs = parseFloat(s.fontSize);
     if (fs < 11.99) small.push({tag: el.tagName, cls: String(el.className).slice(0, 60), fs: Math.round(fs * 10) / 10, text: own.slice(0, 28)});
    }
    const smallSentences = [];
    if (lang !== 'en') {
     for (const el of document.querySelectorAll('.site p, .site li, .site figcaption')) {
      if (!visible(el) || el.closest('svg') || el.closest('.sr-only') || el.closest('[aria-hidden="true"]')) continue;
      const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue.trim()).join(' ').trim();
      if (own.length < 24) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < 12.99) smallSentences.push({tag: el.tagName, cls: String(el.className).slice(0, 50), fs: Math.round(fs * 10) / 10, text: own.slice(0, 36)});
     }
    }
    return {
     overflow: document.documentElement.scrollWidth - innerWidth,
     header: rect(header), brand: rect(brand), brandVisible: visible(brand), brandText: brand?.textContent.trim(),
     brandDisplay: brand ? getComputedStyle(brand).display : '', logo: rect(logo), menu: rect(menu), account: rect(account), language: rect(language),
     menuVisible: visible(menu), navVisible: visible(document.querySelector('.editorial-nav')),
     caption: rect(caption), index: rect(index), visual: rect(visual),
     captionText: caption?.textContent.trim(), indexText: index?.textContent.trim(), indexDir: index ? getComputedStyle(index).direction : '',
     storyCount: rect(storyCount), storyCountDir: storyCount ? getComputedStyle(storyCount).direction : '',
     small, smallSentences
    };
   }, {lang, width});
   check(lang, width, 'home has no horizontal overflow', home.overflow <= 1, `overflow=${home.overflow}`);
   check(lang, width, 'M52-20 brand text is visible and not hidden', home.brandVisible, JSON.stringify({display: home.brandDisplay, text: home.brandText}));
   check(lang, width, 'M52-20 brand stays inside the header and viewport', !!home.brand && home.brand.x >= -1 && home.brand.right <= width + 1 && home.brand.right <= home.header.right + 1, JSON.stringify({brand: home.brand, header: home.header}));
   check(lang, width, 'M52-20 header controls do not overlap', !!home.brand && !!home.menu && !!home.account && !!home.language
    && !rectsOverlap(home.brand, home.menu) && !rectsOverlap(home.menu, home.account) && !rectsOverlap(home.account, home.language)
    && home.language.right <= width + 1, JSON.stringify({brand: home.brand, menu: home.menu, account: home.account, language: home.language}));
   check(lang, width, 'M52-20 header stays single-row height', home.header.h <= 72, `height=${home.header.h}`);
   check(lang, width, 'M52-02 caption and counter do not overlap', !!home.caption && !!home.index && !rectsOverlap(home.caption, home.index), JSON.stringify({caption: home.caption, index: home.index}));
   check(lang, width, 'M52-02 caption and counter stay inside illustration', !!home.visual && home.caption.left >= home.visual.left - 1 && home.caption.right <= home.visual.right + 1 && home.index.left >= home.visual.left - 1 && home.index.right <= home.visual.right + 1 && home.caption.bottom <= home.visual.bottom + 1 && home.index.bottom <= home.visual.bottom + 1, JSON.stringify({caption: home.caption, index: home.index, visual: home.visual}));
   check(lang, width, 'M52-02 RTL illustration counters read right-to-left', !rtl || (home.indexDir === 'rtl' && home.storyCountDir === 'rtl'), JSON.stringify({indexDir: home.indexDir, storyDir: home.storyCountDir}));
   if (width <= 768) {
    check(lang, width, 'M52-15 no visible mobile interface text below 12px', home.small.length === 0, JSON.stringify(home.small.slice(0, 8)));
    if (rtl) check(lang, width, 'M52-15 Dari/Pashto mobile sentences are at least 13px', home.smallSentences.length === 0, JSON.stringify(home.smallSentences.slice(0, 8)));
   }
   // Compact mobile navigation keeps all six destinations.
   if (width <= 900) {
    await page.locator('.site .bx-menu > summary').click();
    const menu = await page.evaluate(() => {
     const links = [...document.querySelectorAll('.site .bx-menu-panel a')].filter(a => {const b = a.getBoundingClientRect(); const s = getComputedStyle(a); return s.display !== 'none' && b.width > 1 && b.height > 1;});
     const panel = document.querySelector('.site .bx-menu-panel').getBoundingClientRect();
     return {items: links.map(a => ({href: a.getAttribute('href'), text: a.textContent.trim(), ...a.getBoundingClientRect().toJSON()})), panel: panel.toJSON(), overflow: document.documentElement.scrollWidth - innerWidth};
    });
    await shot(page, `${tag}-home-menu`);
    const hrefs = new Set(menu.items.map(item => item.href));
    check(lang, width, 'M52-24 compact menu keeps all six destinations', menu.items.length === 6 && ['#top', '#about', '#documents-mount'].every(href => hrefs.has(href)) && [...hrefs].some(href => /#\/?find$/.test(href)) && [...hrefs].some(href => /#\/?check$/.test(href)) && [...hrefs].some(href => /#\/?prepare$/.test(href)), JSON.stringify(menu.items.map(item => item.href)));
    check(lang, width, 'M52-17 compact menu links are at least 44px high', menu.items.every(item => item.height >= 43.5), JSON.stringify(menu.items.map(item => [item.href, Math.round(item.height)])));
    check(lang, width, 'M52-24 compact menu stays inside viewport without overflow', menu.overflow <= 1 && menu.panel.left >= -1 && menu.panel.right <= width + 1, JSON.stringify({panel: menu.panel, overflow: menu.overflow}));
    await page.keyboard.press('Escape');
   }
   const touch = await page.evaluate(() => {
    const selectors = '.site button, .site .primary-link, .site .header-start, .site summary, .site select, .site .editorial-opportunity-source, .site .editorial-browse-all, .site .v0-inline-link, .site .v0-journey-path a, .site .v0-support-card > button, .site .v0-uncertainty-options button';
    const bad = [];
    for (const el of document.querySelectorAll(selectors)) {
     const b = el.getBoundingClientRect(), s = getComputedStyle(el);
     if (s.display === 'none' || s.visibility === 'hidden' || b.width < 1 || b.height < 1 || el.closest('[hidden]')) continue;
     if (b.height < 43.5 || (el.matches('button, summary, select') && b.width < 43.5)) bad.push({tag: el.tagName, cls: String(el.className).slice(0, 50), text: el.textContent.trim().slice(0, 22), w: Math.round(b.width), h: Math.round(b.height)});
    }
    return bad;
   });
   if (width <= 768) check(lang, width, 'M52-17 standalone mobile controls reach 44px', touch.length === 0, JSON.stringify(touch.slice(0, 10)));

   // ---------- Scholarship library ----------
   await goto(page, '#/find');
   await shot(page, `${tag}-find`);
   const find = await page.evaluate(({lang}) => {
    const visible = el => {if (!el) return false; const s = getComputedStyle(el), b = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 1 && b.height > 1;};
    const cards = [...document.querySelectorAll('.research-card')];
    const emptyCautions = [...document.querySelectorAll('.research-cautions')].filter(ul => ul.childElementCount === 0 && visible(ul));
    const renderedCautions = [...document.querySelectorAll('.research-cautions')].filter(visible).every(ul => ul.childElementCount > 0 && ul.textContent.trim().length > 0);
    const titles = cards.map(card => card.querySelector('h3'));
    const titleStyle = titles[0] ? titles[0] : null;
    const titleRect = titleStyle?.getBoundingClientRect();
    const cardRect = cards[0]?.getBoundingClientRect();
    const dateTexts = cards.map(card => card.querySelector('.research-card-dates')?.innerText ?? '');
    const countText = document.querySelector('.research-count')?.innerText ?? '';
    const select = document.querySelector('#research-country');
    const selectStyle = select ? getComputedStyle(select) : null;
    const optionStyle = select?.querySelector('option') ? getComputedStyle(select.querySelector('option')) : null;
    const selects = [...document.querySelectorAll('#research-explorer select')].map(el => {const s = getComputedStyle(el), b = el.getBoundingClientRect(); return {h: Math.round(b.height), fs: parseFloat(s.fontSize), lh: parseFloat(s.lineHeight), w: Math.round(b.width)};});
    const drawer = document.querySelector('#research-filter-drawer');
    if (drawer && !drawer.open) drawer.open = true;
    const filterSelects = [...document.querySelectorAll('#research-explorer .research-filters select')].map(el => {const s = getComputedStyle(el), b = el.getBoundingClientRect(); return {h: Math.round(b.height), fs: parseFloat(s.fontSize), lh: parseFloat(s.lineHeight), w: Math.round(b.width)};});
    const labels = [...document.querySelectorAll('#research-explorer .research-filters option')].map(o => ({text: o.textContent.trim(), fs: parseFloat(getComputedStyle(o).fontSize), lh: parseFloat(getComputedStyle(o).lineHeight)}));
    const bodyText = document.body.innerText;
    return {
     cards: cards.length, emptyCautions: emptyCautions.length, renderedCautions, cardCautions: document.querySelectorAll('.research-cautions li').length, sharedCautions: document.querySelectorAll('.research-shared-cautions li').length,
     title: titles[0] ? {lang: titleStyle.lang, dir: titleStyle.dir, cssDir: getComputedStyle(titleStyle).direction, bidi: getComputedStyle(titleStyle).unicodeBidi, align: getComputedStyle(titleStyle).textAlign, text: titleStyle.textContent.slice(0, 40), fits: !titleRect || !cardRect || (titleRect.left >= cardRect.left - 1 && titleRect.right <= cardRect.right + 1)} : null,
     allTitlesConsistent: titles.every(t => t.lang === 'en' && t.dir === 'ltr' && t.classList.contains('scholarship-title')),
     dateTexts, countText, selectStyle: selectStyle ? {fs: selectStyle.fontSize, lh: selectStyle.lineHeight, h: Math.round(select.getBoundingClientRect().height)} : null,
     optionStyle: optionStyle ? {fs: optionStyle.fontSize, lh: optionStyle.lineHeight} : null,
     selects, filterSelects, labels,
     overflow: document.documentElement.scrollWidth - innerWidth,
     copyText: bodyText.slice(0, 12000), selectCount: document.querySelectorAll('#research-explorer select').length
    };
   }, {lang});
   check(lang, width, 'find page has no horizontal overflow', find.overflow <= 1, `overflow=${find.overflow}`);
   check(lang, width, 'M52-01 no empty caution bar is rendered', find.emptyCautions === 0 && find.renderedCautions, JSON.stringify({empty: find.emptyCautions, rendered: find.renderedCautions, cards: find.cards}));
   check(lang, width, 'M52-01 genuine warnings remain when present', find.sharedCautions > 0 || find.cardCautions > 0 || find.cards === 0, JSON.stringify({shared: find.sharedCautions, perCard: find.cardCautions}));
   check(lang, width, 'M52-12 English titles are isolated LTR and stay inside cards', find.title && find.title.lang === 'en' && find.title.dir === 'ltr' && find.title.bidi === 'isolate' && find.title.cssDir === 'ltr' && find.allTitlesConsistent && find.title.fits, JSON.stringify(find.title));
   check(lang, width, 'M52-12 title alignment is consistent on the reading side', rtl ? find.title?.align === 'right' : ['start', 'left'].includes(find.title?.align), JSON.stringify({align: find.title?.align, rtl}));
   check(lang, width, 'M52-13 dates and counts use the page language digits', lang === 'en' ? true : (!find.countText.match(/[0-9]/) && find.dateTexts.every(text => !text.match(/[0-9]/))), JSON.stringify({count: find.countText, dates: find.dateTexts.slice(0, 3)}));
   check(lang, width, 'M52-16 selects keep readable non-clipped line height', find.selectStyle && find.selectStyle.h >= 44 && parseFloat(find.selectStyle.lh) >= parseFloat(find.selectStyle.fs) * 1.3 && find.filterSelects.every(s => s.h >= 44 && s.lh >= s.fs * 1.3) && find.labels.every(o => o.fs >= 12 && o.lh >= o.fs * 1.4), JSON.stringify({select: find.selectStyle, option: find.optionStyle, filters: find.filterSelects, optionSamples: find.labels.slice(0, 3)}));
   check(lang, width, 'M52-18 public copy avoids unnecessary technical terms', !/Download saved references \(JSON\)|Automated source read|Browser storage is unavailable|public metadata/i.test(find.copyText) && (lang === 'en' || !/مؤسسه|اداره|ادارې/.test(find.copyText)), find.copyText.match(/JSON|Automated source read|Browser storage is unavailable|public metadata|مؤسسه|اداره/)?.[0] ?? '');
   check(lang, width, 'M52-06 terminology uses university words', lang === 'fa' ? /دانشگاه/.test(find.copyText) : lang === 'ps' ? /پوهنتون/.test(find.copyText) : true, lang === 'en' ? '' : 'university term check');

   // ---------- Prepare / profile public workspace ----------
   await goto(page, '#/prepare');
   await shot(page, `${tag}-prepare`);
   const prepare = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    smallText: (() => {
     const out = [];
     for (const el of document.querySelectorAll('.site *')) {
      const b = el.getBoundingClientRect(), s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || b.width < 2 || b.height < 2 || el.closest('svg') || el.closest('.sr-only') || el.closest('[aria-hidden="true"]')) continue;
      const own = [...el.childNodes].filter(n => n.nodeType === 3 && n.nodeValue.trim()).map(n => n.nodeValue.trim()).join(' ');
      if (own && parseFloat(s.fontSize) < 11.99) out.push({tag: el.tagName, cls: String(el.className).slice(0, 50), fs: parseFloat(s.fontSize), text: own.slice(0, 24)});
     }
     return out;
    })()
   }));
   check(lang, width, 'prepare page has no horizontal overflow', prepare.overflow <= 1, `overflow=${prepare.overflow}`);
   if (width <= 768) check(lang, width, 'M52-15 prepare page mobile text is at least 12px', prepare.smallText.length === 0, JSON.stringify(prepare.smallText.slice(0, 8)));
   results.push({lang, width, home, find, prepare});
   await context.close();
  }
 }

 // ---------- Reflow / zoom simulations (M52 responsive) ----------
 for (const lang of LANGS) {
  for (const zoom of [1.25, 1.5, 2]) {
   for (const baseWidth of [1440, 390]) {
    const simulated = Math.max(280, Math.round(baseWidth / zoom));
    const {context, page} = await open(lang, simulated);
    await goto(page, '');
    const reflow = await page.evaluate(() => {
     const logo = document.querySelector('.site .logo')?.getBoundingClientRect();
     const brand = document.querySelector('.site .logo > span:last-child');
     const brandVisible = brand && getComputedStyle(brand).display !== 'none' && brand.getBoundingClientRect().width > 1;
     const cta = document.querySelector('.hero-actions .primary-link')?.getBoundingClientRect();
     return {overflow: document.documentElement.scrollWidth - innerWidth, logoRight: logo?.right, brandVisible, cta: cta ? {w: cta.width, h: cta.height, left: cta.left, right: cta.right} : null};
    });
    check(lang, simulated, `reflow ${baseWidth}@${Math.round(zoom * 100)}% has no horizontal overflow`, reflow.overflow <= 1, JSON.stringify(reflow));
    if (baseWidth === 1440) check(lang, simulated, `reflow ${baseWidth}@${Math.round(zoom * 100)}% keeps brand and primary action visible`, reflow.brandVisible && reflow.cta && reflow.cta.w > 1 && reflow.cta.right <= simulated + 1, JSON.stringify(reflow));
    await context.close();
   }
  }
 }

 const failed = checks.filter(item => !item.ok);
 const summary = {browser: browserName, base, total: checks.length, passed: checks.length - failed.length, failed: failed.length, widths: WIDTHS, languages: LANGS, reflowSimulations: ['1440/125%=1152px', '1440/150%=960px', '1440/200%=720px', '390/125%=312px', '390/150%=260px', '390/200%=195px (clamped to 280px)'], checks};
 writeFileSync(join(OUT, `mission52b-responsive-${browserName}.json`), JSON.stringify(summary, null, 2));
 console.log(`MISSION52B_RESPONSIVE ${browserName}: ${summary.passed}/${summary.total} checks passed, ${failed.length} failed`);
 for (const item of failed.slice(0, 25)) console.log(`FAILED ${item.lang}/${item.width} ${item.item} ${item.detail}`);
 if (failed.length) process.exitCode = 1;
} finally {
 await browser.close();
 server.close();
}
