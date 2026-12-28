import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';

// A signed-out #dashboard address must explain itself whatever happened to
// sign-in: a normal signed-out answer, sign-in not configured on this build,
// or Firebase failing to start (offline, blocked script, network error). In
// every case the account dialog opens with the reason instead of the private
// address silently showing the homepage.
const authModes = {
  signedOut: 'export async function onAuthChange(callback) { callback(null); return () => {}; }',
  notConfigured: "export async function onAuthChange() { throw Error('Firebase sign-in is not configured'); }",
  offline: "export async function onAuthChange() { throw Object.assign(Error('network'), {code:'auth/network-request-failed'}); }"
};
const reasons = {
  en: 'Sign in to open your dashboard.',
  fa: 'برای باز کردن پیشخوان وارد حساب شوید.',
  ps: 'د خپلې کاري پاڼې د پرانیستلو لپاره ننوځئ.'
};
const server = await createServer({server:{host:'127.0.0.1',port:0}});
let browser;
try {
  await server.listen();
  browser = await chromium.launch();
  const base = 'http://127.0.0.1:' + server.httpServer.address().port;
  for (const [mode, onAuthChange] of Object.entries(authModes)) {
    for (const [language, reason] of Object.entries(reasons)) {
      const context = await browser.newContext({viewport:{width:390,height:844}});
      await context.addInitScript(value => localStorage.setItem('bursyar-language', value), language);
      const page = await context.newPage();
      await page.route('**/src/auth.js', route => route.fulfill({
        contentType:'text/javascript',
        body:`
          ${onAuthChange}
          export async function signOut() {}
          export async function getInferenceToken() { throw Error('Unexpected protected request'); }
          export function keepSignedIn() { return false; }
          export function setKeepSignedIn() {}
          export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability() { return {authenticated:false, enrolled:false, enrollment:'closed_pilot'}; }
          export async function signIn() { throw Error('Firebase sign-in is not configured'); }`
      }));
      await page.goto(base + '/#dashboard/saved');
      const account = page.locator('details.account').filter({has:page.locator('#account-controls')});
      try {
        await expect(account, `${mode}/${language}: account dialog opens`).toHaveAttribute('open', '', {timeout:15000});
        await expect(account.locator('#account-controls [role=status]'), `${mode}/${language}: reason shown`).toHaveText(reason);
      } catch (error) {
        console.error(JSON.stringify({event:'signed_out_browser', passed:false, mode, language}));
        throw error;
      }
      await context.close();
    }
  }
  // Signed out, the private profile and score actions are disabled. Their
  // link-style buttons must stay links: no filled box behind the text.
  const context = await browser.newContext({viewport:{width:390,height:844}});
  const page = await context.newPage();
  await page.route('**/src/auth.js', route => route.fulfill({contentType:'text/javascript', body:`
    ${authModes.signedOut}
    export async function signOut() {}
    export async function getInferenceToken() { throw Error('signed out'); }
    export function keepSignedIn() { return false; }
    export function setKeepSignedIn() {}
    export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability() { return {authenticated:false, enrolled:false, enrollment:'closed_pilot'}; }
    export async function signIn() {}`}));
  await page.goto(base + '/#/prepare');
  // Visual audit M7: signed out, the save/load/delete rows are hidden (the
  // sign-in card is the one action), so first wait for that card. Any disabled
  // text button that is still drawn must look like a link, not a filled box.
  // The panels mount one by one and then settle to a single full card, so wait
  // for exactly one before the strict visibility check looks at it.
  const signInCard = page.locator('.workspace .sign-in-action:not(.sign-in-action--compact) [data-action="sign-in"]');
  await expect(page.locator('.workspace .sign-in-action--compact')).toHaveCount(2, {timeout:15000});
  await expect(signInCard).toHaveCount(1, {timeout:15000});
  await expect(signInCard).toBeVisible({timeout:15000});
  const links = page.locator('.workspace .text-button:disabled:visible');
  const filled = await links.evaluateAll(nodes => nodes
    .map(node => ({text:node.textContent.trim(), background:getComputedStyle(node).backgroundColor}))
    .filter(item => item.background !== 'rgba(0, 0, 0, 0)' && item.background !== 'transparent'));
  if (filled.length) throw Error('disabled text buttons drawn as filled boxes: ' + JSON.stringify(filled));
  const disabledCount = await links.count();
  // The same activation must not be treated as an outside click on the dialog.
  await page.locator('#documents [data-action="sign-in-email"]').press('Enter');
  const dialog = page.locator('dialog.account-dialog[open]');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await context.close();
  console.log(JSON.stringify({event:'signed_out_browser', passed:true, modes:Object.keys(authModes), languages:Object.keys(reasons), disabledTextButtons:disabledCount}));
} finally {
  await browser?.close();
  await server.close();
}
