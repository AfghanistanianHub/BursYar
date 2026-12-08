// Responsive probe: 11 viewport sizes x 3 locales against the production build.
// Serves dist/ locally, opens each locale, expands workspace/resources panels,
// and reports horizontal overflow + console errors. No network inference.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = join(ROOT, 'dist');
const OUT = join(ROOT, 'verification', 'artifacts', 'responsive');
mkdirSync(OUT, {recursive:true});

const MIME = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff':'font/woff','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png'};

function serve(){
  return new Promise(resolve => {
    const server = createServer(async (req,res) => {
      try {
        const path = new URL(req.url, 'http://x').pathname;
        const file = join(DIST, path === '/' ? 'index.html' : path.slice(1));
        const data = await readFile(file);
        res.writeHead(200, {'content-type': MIME[extname(file)] ?? 'application/octet-stream'});
        res.end(data);
      } catch { res.writeHead(404); res.end('no'); }
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const VIEWPORTS = [
  [320, 568], [360, 800], [375, 812], [390, 844], [430, 932], [768, 1024],
  [1024, 768], [1280, 800], [1440, 900], [1728, 1117], [1920, 1080],
];
const LOCALES = ['en', 'fa', 'ps'];

const {chromium} = await import('@playwright/test');
const server = await serve();
const port = server.address().port;
const base = `http://127.0.0.1:${port}/`;
const report = [];
let failures = 0;

const browser = await chromium.launch({args: ['--no-sandbox'], executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});
try {
  for (const locale of LOCALES) {
    for (const [width, height] of VIEWPORTS) {
      const page = await browser.newPage({viewport: {width, height}, reducedMotion: 'reduce'});
      const errors = [];
      page.on('pageerror', e => errors.push('pageerror: ' + String(e).slice(0, 200)));
      page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
      await page.addInitScript(l => localStorage.setItem('bursyar-language', l), locale);
      await page.goto(base, {waitUntil: 'networkidle'});
      await page.waitForSelector('#top');
      // Expand panels so explorer + documents layouts are measured too.
      await page.evaluate(() => {
        document.querySelector('.workspace')?.setAttribute('open', '');
        document.querySelector('.resources')?.setAttribute('open', '');
        document.querySelector('.bx-sample-demo')?.setAttribute('open', '');
      });
      await page.waitForTimeout(250);
      await page.evaluate(() => document.fonts.ready);
      const m = await page.evaluate(() => {
        const de = document.documentElement;
        const over = [];
        for (const el of document.querySelectorAll('header, main, footer, .listing, .filters, #research-explorer')) {
          if (el.scrollWidth > el.clientWidth + 1) over.push(el.tagName.toLowerCase() + '.' + (el.className?.baseVal ?? el.className ?? '').toString().split(' ')[0] + ':' + el.scrollWidth + '>' + el.clientWidth);
        }
        const transcript = document.querySelector('.bx-sample-demo .bx-paper svg');
        const transcriptText = transcript?.querySelectorAll('text');
        const clippedTranscript = transcript?.getBoundingClientRect().width && transcriptText?.length
          ? Array.from(transcriptText).filter(text => {
            const {x, y, width, height} = text.getBBox();
            const view = transcript.viewBox.baseVal;
            return x < view.x - 1 || y < view.y - 1 ||
              x + width > view.x + view.width + 1 || y + height > view.y + view.height + 1;
          }).map(text => text.textContent) : ['Missing or hidden sample transcript'];
        const navText = [...document.querySelectorAll('.editorial-nav a')].map(a => {
          const range = document.createRange();
          range.selectNodeContents(a);
          return range.getBoundingClientRect();
        }).filter(rect => rect.width > 0).sort((a, b) => a.left - b.left);
        const mobileNav = document.querySelector('.bx-menu > summary');
        const missingNavigation = !navText.length && !mobileNav?.getBoundingClientRect().width;
        const navGaps = navText.slice(1).map((item, i) => +(item.left - navText[i].right).toFixed(1));
        const navCollisions = navGaps.filter(gap => gap < 2);
        return {clippedTranscript, missingNavigation, lang: de.lang, dir: de.dir, docOver: de.scrollWidth - de.clientWidth,
          bodyOver: document.body.scrollWidth - document.body.clientWidth, over, navGaps, navCollisions};
      });
      const shot = `${OUT}/${locale}-${width}x${height}.png`;
      await page.screenshot({path: shot});
      const bad = m.missingNavigation || m.docOver > 1 || m.bodyOver > 1 || m.over.length > 0 || m.clippedTranscript.length > 0 || m.navCollisions.length > 0 || errors.length > 0;
      if (bad) failures++;
      report.push({locale, width, height, ...m, errors, shot, ok: !bad});
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}

writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 1));
for (const r of report) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.locale} ${r.width}×${r.height} lang=${r.lang} dir=${r.dir} docOver=${r.docOver} bodyOver=${r.bodyOver} navGaps=${r.navGaps.join(',')} extras=${r.over.join(';') || 'none'} errors=${r.errors.length ? r.errors.join(' | ') : 'none'} transcript=${r.clippedTranscript.join(' | ') || 'fits'} navigation=${r.missingNavigation ? 'missing' : 'present'}`);
console.log(failures ? `\n${failures} failing combos — see ${OUT}/report.json` : '\nAll viewport and locale combinations passed.');
process.exit(failures ? 1 : 0);
