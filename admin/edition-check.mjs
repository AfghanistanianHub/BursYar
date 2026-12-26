import { fields } from './schema.js'
import { chromium } from 'playwright'
import { openStudio } from './store.js'
import { join } from 'node:path'
import assert from 'node:assert/strict'

assert.ok(process.env.STUDIO_HOME?.endsWith('/.studio-tools'))
const store = openStudio(
  join(
    process.env.STUDIO_HOME,
    '.bursyar-studio/demo-bursyar/editorial.sqlite',
  ),
)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(6000)
  page.on('pageerror', (e) => console.error(e.message))
  const url = 'http://127.0.0.1:4191/'
  await page.goto(url)
  const title = page.locator('#bx-hero-title')
  await title.waitFor()
  const original = await title.innerText()
  const key = 'check-' + Date.now()
  let version = 0
  const change = async (action, extra = {}) => {
    const result = await store.change(
      { role: 'super', uid: action === 'approve' ? 'reviewer' : 'editor' },
      { kind: 'page', id: key, action, version, ...extra },
    )
    version = result.version
  }
  const save = (en) =>
    change('save', {
      data: {
        section: 'hero',
        en,
        fa: 'بررسی',
        ps: 'کتنه',
        visible: 'yes',
        order: '1',
      },
    })
  const publish = async () => {
    for (const action of ['submit', 'approve', 'publish']) await change(action)
  }
  const theme = Object.fromEntries(
    Object.entries(fields.theme).map(([k, v]) => [
      k,
      Array.isArray(v) ? String(v[0]) : v,
    ]),
  )
  theme.primary = '#663300'
  const history = store.history('theme', 'brand')
  assert.ok(!history.length || history[0].state === 'archived')
  let revision = history[0]?.version ?? 0
  const style = async (action) =>
    store.change(
      { role: 'super', uid: action === 'approve' ? 'reviewer' : 'editor' },
      {
        kind: 'theme',
        id: 'brand',
        action,
        version: revision++,
        ...(action === 'save' ? { data: theme } : {}),
      },
    )
  await save('Isolated review')
  await page.reload()
  assert.equal(await title.innerText(), original)
  await publish()
  await page.reload()
  assert.equal(await title.innerText(), 'Isolated review')
  for (const action of ['save', 'submit', 'approve', 'publish'])
    await style(action)
  await page.reload()
  assert.equal(
    await title.evaluate((e) => getComputedStyle(e).color),
    'rgb(102, 51, 0)',
  )
  await style('archive')
  await save('Revised')
  await publish()
  await page.reload()
  assert.equal(await title.innerText(), 'Revised')
  await change('rollback', { from: 4 })
  await publish()
  await page.reload()
  assert.equal(await title.innerText(), 'Isolated review')
  await page.goto(url + '?lang=ps')
  assert.equal(await title.innerText(), 'کتنه')
  await change('archive')
  await page.route('**/edition.json', (r) => r.abort())
  await page.goto(url + '?lang=en')
  assert.equal(await title.innerText(), original)
  console.log(
    'PASS integrated BursYar shell, draft isolation, publication, rollback, PS and offline fallback',
  )
} finally {
  store.close()
  await browser.close()
}
