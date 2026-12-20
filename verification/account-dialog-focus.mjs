// Executable keyboard, initial-focus, late-rerender, Escape-restoration, and
// programmatic-route-focus regression checks for the Account dialog and workbench.
// Runs offline against the built SPA without live auth credentials or paid calls.
import {chromium, expect} from '@playwright/test';
import {preview} from 'vite';

const server = await preview({preview: {host: '127.0.0.1', port: 0, strictPort: true}});
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
let browser;

try {
 browser = await chromium.launch({headless: true});
 for (const language of ['en', 'fa', 'ps']) {
  for (const width of [390, 1440]) {
   const context = await browser.newContext({viewport: {width, height: 844}, reducedMotion: 'reduce'});
   try {
    await context.addInitScript(lang => localStorage.setItem('bursyar-language', lang), language);
    await context.route('**/*', route => {
     const url = new URL(route.request().url());
     if (url.origin !== origin) return route.abort();
     if (url.pathname === '/health' || url.pathname.startsWith('/api/')) return route.fulfill({status: 503, json: {}});
     return route.continue();
    });
    const page = await context.newPage();
    await page.goto(origin + '/');
    const trigger = page.locator('.site .account > summary');
    const dialog = page.locator('.site .account-dialog');
    await expect(trigger).toBeVisible();

    // 1. Open account dialog via keyboard Enter on summary
    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toHaveAttribute('open', '');

    // 2. Initial focus must land on a primary control inside #account-controls,
    // NEVER on the header .bx-dialog-close button.
    const initial = await page.evaluate(() => {
     const el = document.activeElement;
     return {
      tag: el?.tagName,
      cls: el?.className || '',
      isCloseBtn: !!el?.classList?.contains('bx-dialog-close'),
      inAccountControls: !!el?.closest('#account-controls'),
      inDialog: !!el?.closest('.account-dialog')
     };
    });
    expect(initial.inDialog, `${language}/${width} focus inside dialog`).toBe(true);
    expect(initial.isCloseBtn, `${language}/${width} must not default focus to header close button`).toBe(false);
    expect(initial.inAccountControls, `${language}/${width} initial focus inside #account-controls`).toBe(true);

    // 3. Wait briefly for any late auth state rerender and verify focus stays inside the dialog
    await page.waitForTimeout(250);
    const afterLateRender = await page.evaluate(() => {
     const el = document.activeElement;
     return {
      isCloseBtn: !!el?.classList?.contains('bx-dialog-close'),
      inDialog: !!el?.closest('.account-dialog')
     };
    });
    expect(afterLateRender.inDialog, `${language}/${width} focus stays in dialog after late rerender`).toBe(true);
    expect(afterLateRender.isCloseBtn, `${language}/${width} late rerender must not jump to close button`).toBe(false);

    // 4. Tab forward through dialog controls: focus remains trapped inside modal dialog
    for (let step = 0; step < 6; step++) {
     await page.keyboard.press('Tab');
     const inside = await page.evaluate(() => !!document.activeElement?.closest('.account-dialog'));
     expect(inside, `${language}/${width} Tab step ${step + 1} stays in modal`).toBe(true);
    }

    // 5. Escape closes the dialog and restores focus to .site .account > summary
    await page.keyboard.press('Escape');
    await expect(dialog).not.toHaveAttribute('open', '');
    await expect(trigger).toBeFocused();
    // The dialog close event is queued, and its handler closes the details and
    // restores focus to the summary. Wait for that state before changing the
    // route, otherwise a late close event can steal focus from the heading.
    await expect(page.locator('.site details.account')).not.toHaveAttribute('open', '');

    // 6. Verify programmatic route focus (.is-route-focus) never suppresses genuine
    // keyboard focus rings when the user navigates via Tab/Shift+Tab.
    // Change the hash in the current document so the real hashchange route
    // handler runs (a fresh page load intentionally skips route focus). Then
    // wait for the route-focus state before sending keyboard input: pressing
    // Tab before the route sets focus on the heading makes the next focus
    // target differ between a busy and an idle machine.
    await page.evaluate(() => { location.hash = '#/find'; });
    const workbenchTitle = page.locator('#bx-workbench-title');
    await expect(workbenchTitle).toBeVisible();
    await expect(workbenchTitle).toHaveClass(/is-route-focus/);
    await expect(workbenchTitle).toBeFocused();
    await page.keyboard.press('Tab');
    const stillSuppressed = await page.locator('#bx-workbench-title').evaluate(el => el.classList.contains('is-route-focus'));
    expect(stillSuppressed, `${language}/${width} .is-route-focus cleared on keyboard Tab`).toBe(false);
    const activeOutline = await page.evaluate(() => {
     const el = document.activeElement;
     if (!el) return {width: 0, style: 'none'};
     const s = getComputedStyle(el);
     return {tag: el.tagName, style: s.outlineStyle, width: parseFloat(s.outlineWidth) || 0};
    });
    expect(activeOutline.style, `${language}/${width} genuine keyboard focus outline visible`).not.toBe('none');
    expect(activeOutline.width, `${language}/${width} genuine keyboard focus outline >= 2px`).toBeGreaterThanOrEqual(2);
   } finally {
    await context.close();
   }
  }
 }
 console.log('Account dialog focus, late-rerender, Escape restoration, and keyboard focus-ring checks passed (en/fa/ps x 390/1440).');
} finally {
 await browser?.close();
 await server.close();
}
