// Visual inspection harness for the homepage reconstruction.
// Not a pass/fail gate: it renders the actual page so the result can be looked at.
//   node verification/visual-reconstruction.mjs [baseUrl] [prefix]
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';

const base = process.argv[2] ?? 'http://127.0.0.1:5173/';
const prefix = process.argv[3] ?? 'r2';
mkdirSync('verification/reconstruction', {recursive: true});

const sections = [
  ['hero', '.hero'],
  ['walkthrough', '.guided-entry'],
  ['selected', '.editorial-selected'],
  ['footer', '.site > footer'],
];

const browser = await chromium.launch({args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu']});
try {
  const errors = [];
  const shoot = async (page, name, locator) => {
    if (locator) {
      await locator.scrollIntoViewIfNeeded();
      await page.waitForTimeout(350);
      await locator.screenshot({path: `verification/reconstruction/${prefix}-${name}.png`});
    } else {
      await page.screenshot({path: `verification/reconstruction/${prefix}-${name}.png`});
    }
  };

  for (const language of ['en', 'fa', 'ps']) {
    const context = await browser.newContext({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(`${language}: ${error.message}`));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(`${language}: ${message.text()}`); });
    await page.addInitScript((lang) => localStorage.setItem('bursyar-language', lang), language);
    await page.goto(base, {waitUntil: 'networkidle'});
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    // Locator captures of a section would otherwise include the sticky header
    // painted over its top. The product keeps scroll-padding-top for real anchor
    // navigation; this only keeps the evidence crops honest.
    await page.addStyleTag({content: '.site > .header{position:static !important}'});
    await page.screenshot({path: `verification/reconstruction/${prefix}-hero-1440-${language}.png`});
    if (language === 'en') {
      for (const [name, selector] of sections.slice(1)) {
        await shoot(page, `${name}-1440`, page.locator(selector));
      }
      // The tools view replaces the homepage on a task route.
      await page.evaluate(() => { location.hash = '#tools'; });
      await shoot(page, 'workspace-1440', page.locator('#tools'));
      await page.evaluate(() => { location.hash = '#top'; });
      await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
      await page.waitForTimeout(300);
      await page.emulateMedia({reducedMotion: 'reduce'});
      await page.screenshot({path: `verification/reconstruction/${prefix}-full-1440.png`, fullPage: true});
      await page.emulateMedia({reducedMotion: 'no-preference'});
    } else {
      await shoot(page, `walkthrough-1440-${language}`, page.locator('.guided-entry'));
    }
    await context.close();
  }

  for (const language of ['en', 'fa', 'ps']) {
    const mobile = await browser.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: 1});
    const page = await mobile.newPage();
    page.on('pageerror', (error) => errors.push(`mobile ${language}: ${error.message}`));
    await page.addInitScript((lang) => localStorage.setItem('bursyar-language', lang), language);
    await page.goto(base, {waitUntil: 'networkidle'});
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    await page.addStyleTag({content: '.site > .header{position:static !important}'});
    const suffix = language === 'en' ? '' : `-${language}`;
    await page.screenshot({path: `verification/reconstruction/${prefix}-hero-390${suffix}.png`});
    if (language === 'en') for (const [name, selector] of sections.slice(1)) {
      await shoot(page, `${name}-390`, page.locator(selector));
    }
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.screenshot({path: `verification/reconstruction/${prefix}-full-390${suffix}.png`, fullPage: true});
    const overflow = await page.evaluate(() => ({doc: document.documentElement.scrollWidth, view: innerWidth}));
    console.log(`mobile overflow ${language}`, JSON.stringify(overflow));
    await mobile.close();
  }

  // Scroll stages: the evidence scenes reveal as the page moves, so the delivered
  // record needs the intermediate frames, not only the section crops.
  const stageContext = await browser.newContext({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
  const stagePage = await stageContext.newPage();
  await stagePage.goto(base, {waitUntil: 'networkidle'});
  await stagePage.evaluate(() => document.fonts.ready);
  await stagePage.waitForTimeout(400);
  const height = await stagePage.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let stage = 0; stage < 5; stage++) {
    await stagePage.evaluate((y) => window.scrollTo({top: y, behavior: 'instant'}), Math.round((height * stage) / 4));
    await stagePage.waitForTimeout(450);
    await stagePage.screenshot({path: `verification/reconstruction/${prefix}-scroll-${stage}.png`});
  }
  await stageContext.close();

  console.log('errors', JSON.stringify(errors.slice(0, 8)));
} finally {
  await browser.close();
}
