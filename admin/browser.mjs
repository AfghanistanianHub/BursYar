import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { fixture } from './fixture.js'
import { build } from 'esbuild'
import assert from 'node:assert/strict'

const { origin, close } = await fixture()
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
try {
  const context = await browser.newContext()
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  page.on('pageerror', (e) => console.error(e.message))
  await page.goto(origin)
  await page.getByText('Sign in', { exact: true }).first().waitFor()
  // Replace only the browser authentication adapter for the isolated test.
  const bundle = await build({
    stdin: {
      contents: `import {mount} from './admin/web/ui.js'
 mount(async()=>{},async()=>'super',async()=>{})`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
  })
  await page.route('**/assets/*.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: bundle.outputFiles[0].text,
    }),
  )
  await page.reload()
  await page.getByRole('button', { name: 'Sign in' }).click()
  for (const lang of ['en', 'fa', 'ps']) {
    await page.locator('select#language').selectOption(lang)
    await page.getByText('chevening-2027', { exact: false }).waitFor()
    assert.equal(
      await page.locator('html').getAttribute('dir'),
      lang === 'en' ? 'ltr' : 'rtl',
    )
    for (const width of [1440, 768, 375]) {
      await page.setViewportSize({ width, height: 900 })
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      )
      await page.screenshot({
        path: '.work/screens/' + lang + '-' + width + '.png',
        fullPage: true,
      })
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      assert.deepEqual(
        violations.map((v) => v.id),
        [],
      )
      console.log(lang, width, 'passed')
    }
  }
  await page.locator('#language').selectOption('en')
  await page.getByRole('button', { name: 'Pages' }).click()
  await page.getByText('New entry').click()
  await page.getByLabel('ID', { exact: true }).fill('intro')
  for (const [label, value] of [
    ['English', 'Hello'],
    ['Dari', 'سلام'],
    ['Pashto', 'سلام'],
  ])
    await page.getByLabel(label, { exact: true }).fill(value)
  await page.getByText('Save draft').click()
  await page.getByText('intro', { exact: true }).click()
  await page.getByText('Request review').click()
  await page.getByText(/· review/).waitFor()
  console.log('mobile draft and review passed')
} finally {
  await browser.close()
  close()
}
