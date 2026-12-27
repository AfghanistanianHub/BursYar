import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';

const outcomes = [
  ['auth/popup-closed-by-user', ['cancelled', 'لغو شد', 'لغوه شول']],
  ['auth/cancelled-popup-request', ['cancelled', 'لغو شد', 'لغوه شول']],
  ['auth/popup-blocked', ['Allow pop-ups', 'پنجرهٔ جدید', 'نوې کړکۍ']],
  ['auth/operation-not-supported-in-this-environment', ['full browser', 'مرورگر دستگاه', 'براوزر']],
  ['auth/operation-not-allowed', ['this version', 'این نسخه', 'دې نسخه']],
  ['missing-config', ['this version', 'این نسخه', 'دې نسخه']],
  ['auth/unexpected', ['try again', 'دوباره تلاش', 'بیا هڅه']],
  ['auth/unauthorized-domain', ['site address', 'این نشانی', 'دې پته']],
];
const server = await createServer({server:{host:'127.0.0.1',port:0}});
let browser;
try {
  await server.listen();
  browser = await chromium.launch();
  const page = await browser.newPage({viewport:{width:390,height:844}});
  await page.route('**/src/auth.js', route => route.fulfill({
    contentType:'text/javascript',
    body:`
      export async function onAuthChange(callback) { callback(null); return () => {}; }
      export async function signOut() {}
      export async function getInferenceToken() { throw Error('Unexpected protected request'); }
      // The whole public surface has to exist: the lazy workspace/dashboard chunks
      // import these, and a missing export aborts their module graph.
      export function keepSignedIn() { return false; }
      export function setKeepSignedIn() {}
      export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function getAccountCapability() { return {authenticated:false, enrolled:false, enrollment:'closed_pilot'}; }
      export async function signIn() {
        if (window.testAuthCode === 'missing-config') throw Error('Firebase sign-in is not configured');
        throw Object.assign(Error('sensitive-diagnostic-marker'), {code:window.testAuthCode});
      }`
  }));
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port);
  const account = page.locator('details.account').filter({has:page.locator('#account-controls')});
  for (const [index, language] of ['en','fa','ps'].entries()) {
    await page.selectOption('#language', language);
    await account.locator('summary').click();
    await expect(account.getByRole('dialog')).toBeVisible();
    const login = account.locator('button.bx-auth-primary');
    const status = account.getByRole('status');
    for (const [code, messages] of outcomes) {
      await page.evaluate(value => { window.testAuthCode = value; }, code);
      await login.click();
      await expect(status).toContainText(messages[index]);
      await expect(status).not.toContainText(/sensitive-diagnostic-marker|auth\/|Firebase/);
      if(code==='auth/unauthorized-domain') {
        await expect(login).toBeHidden();
        // A loopback/dev origin never redirects to production for sign-in; the
        // host note explains the state in place.
        await expect(account.locator('.bx-auth-main-site')).toHaveCount(0);
        await expect(account.locator('.bx-auth-host-note')).toBeVisible();
        await expect(account.locator('.bx-auth-browse')).toBeFocused();
      }else await expect(login).toBeEnabled();
    }
    await page.keyboard.press('Escape');
    await expect(account.locator('summary')).toBeFocused();
  }
  console.log('24 localized sign-in feedback cases passed with simulated Firebase outcomes.');
} finally {
  await browser?.close();
  await server.close();
}
