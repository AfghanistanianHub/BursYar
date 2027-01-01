import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { fixture } from './fixture.js'
import { build } from 'esbuild'
import assert from 'node:assert/strict'

const { origin, close } = await fixture(4192)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
try {
  const context = await browser.newContext()
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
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
  await page.route(origin + '/assets/*.js', (route) =>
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
    const modules = await page
      .locator('nav [data-kind]')
      .evaluateAll((nodes) => nodes.map((n) => n.dataset.kind))
    assert.equal(modules.length, 10)
    assert.ok(!modules.includes('scholarship'))
    for (const kind of modules) {
      await page.locator('[data-kind="' + kind + '"]').click()
      await page.locator('main[data-loaded="' + kind + '"]').waitFor()
      if (kind === 'edition') {
        const frame = page.frameLocator('iframe')
        await frame.locator('#bx-hero-title').waitFor()
        assert.equal(
          (await frame.locator('html').getAttribute('lang')).split('-')[0],
          lang,
        )
      }
      assert.equal(
        await page.evaluate(() => document.activeElement.tagName),
        'MAIN',
      )
      await page.keyboard.press('Tab')
      assert.ok(
        await page.evaluate(() => document.activeElement !== document.body),
      )
      for (const width of [320, 375, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 })
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          lang + kind + width,
        )
        await page.screenshot({
          path: '.work/matrix/' + lang + '-' + kind + '-' + width + '.png',
          fullPage: true,
        })
        if (width === 375 || width === 1440) {
          const { violations } = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            .analyze()
          assert.deepEqual(
            violations.map((v) => v.id),
            [],
            lang + kind + width,
          )
        }
      }
      console.log(lang, kind, '6 widths passed')
    }
    await page.locator('[data-kind="report"]').click()
    await page.getByText('chevening-2027', { exact: false }).waitFor()
  }
  await page.setViewportSize({ width: 375, height: 900 })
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
  await page.getByText(/· In review/).waitFor()
  console.log('mobile draft and review passed')
} finally {
  await browser.close()
  close()
}
