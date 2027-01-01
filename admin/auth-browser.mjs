// Exercise the normal browser sign-in code against disposable identities. No
// credentials or tokens are recorded. Only the in-memory test bundle knows
// the emulator address. The built application never selects this adapter.
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
export async function signInBrowser(email, password) {
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099')
  const code = await readFile(new URL('web/app.js', import.meta.url), 'utf8')
  const bundle = await build({
    stdin: {
      contents: code
        .replace(
          "import './style.css'",
          "import {connectAuthEmulator} from 'firebase/auth'",
        )
        .replace(
          'async function login',
          "connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});async function login",
        ),
      resolveDir: process.cwd() + '/admin/web',
    },
    bundle: true,
    write: false,
    define: {
      'import.meta.env.VITE_FIREBASE_PROJECT_ID': '"demo-bursyar"',
      'import.meta.env.VITE_FIREBASE_API_KEY': '"demo"',
    },
  })
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
  })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(10000)
    await page.route('**/*', async (route) => {
      const u = new URL(route.request().url())
      if (
        !['http://127.0.0.1:4198', 'http://127.0.0.1:9099'].includes(u.origin)
      )
        return route.abort()
      if (u.pathname.endsWith('.js'))
        return route.fulfill({
          contentType: 'text/javascript',
          body: bundle.outputFiles[0].text,
        })
      return route.continue()
    })
    await page.goto('http://127.0.0.1:4198')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(password)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.locator('main[data-loaded="report"]').waitFor()
    await page.getByRole('button', { name: 'Sign out' }).click()
    await page.getByLabel('Password').waitFor()
    console.log('PASS browser Firebase SDK sign-in and sign-out')
  } finally {
    await browser.close()
  }
}
