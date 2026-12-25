// Browser verification for BursYar Research Studio.
// Local isolated fixture only: builds a test bundle that injects a fixture
// identity, then drives the real UI for researcher and owner roles.
import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { fixture } from './fixture.js'
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { researchScholarships, researchSourceUrl } from '../src/research-catalog.js'
import { researchCopy } from './web/research-copy.js'

const SHOTS = '.work/research-shots'
mkdirSync(SHOTS, { recursive: true })
const L = (key) => researchCopy[key][0]
const VIEWS = [
  'dashboard',
  'tasks',
  'discover',
  'database',
  'queue',
  'sources',
  'assistant',
  'messages',
  'reports',
  'guidelines',
]
const today = new Date().toISOString().slice(0, 10)

const { origin, close } = await fixture(4192)
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
})
try {
  const bundle = await build({
    stdin: {
      contents: `import {mount} from './admin/web/ui.js'\nmount(async()=>{}, async()=>window.__studioUid, async()=>{ window.__studioUid='' })`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
  })
  async function openAs(uid) {
    const context = await browser.newContext()
    await context.addInitScript((id) => {
      window.__studioUid = id
    }, uid)
    const page = await context.newPage()
    page.setDefaultTimeout(20000)
    page.on('pageerror', (error) => {
      console.error('PAGEERROR', uid, error.message)
      process.exitCode = 1
    })
    await page.route(origin + '/assets/*.js', (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: bundle.outputFiles[0].text,
      }),
    )
    await page.goto(origin)
    await page.getByRole('button', { name: 'Sign in' }).click()
    return page
  }
  async function waitView(page, view) {
    await page.locator('main[data-loaded="research-' + view + '"]').waitFor()
  }
  async function noOverflow(page, label) {
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      'overflow ' + label,
    )
  }

  // ---------- researcher: all views, three languages, widths, axe ----------
  const researcher = await openAs('researcher')
  await waitView(researcher, 'dashboard')
  assert.equal(
    await researcher.locator('#workspace-name').textContent(),
    'Research Studio',
  )
  assert.equal(await researcher.locator('#workspace-switch').isVisible(), false)
  assert.equal(await researcher.locator('nav [data-kind]').count(), 0)
  const navLabels = await researcher
    .locator('nav [data-research]')
    .evaluateAll((nodes) => nodes.map((n) => n.dataset.research))
  assert.deepEqual(navLabels, [...VIEWS, 'logout'])

  let axeRuns = 0
  for (const lang of ['en', 'fa', 'ps']) {
    await researcher.locator('#language').selectOption(lang)
    assert.equal(
      await researcher.locator('html').getAttribute('dir'),
      lang === 'en' ? 'ltr' : 'rtl',
    )
    for (const view of VIEWS) {
      await researcher.locator('nav [data-research="' + view + '"]').click()
      await waitView(researcher, view)
      assert.equal(
        await researcher.evaluate(() => document.activeElement.tagName),
        'MAIN',
      )
      await researcher.keyboard.press('Tab')
      if (
        (await researcher
          .locator(
            'main button, main input, main select, main textarea, main a[href], main summary, main [tabindex="0"]',
          )
          .count()) > 0
      )
        assert.ok(
          await researcher.evaluate(() => document.activeElement !== document.body),
          'tab focus ' + lang + '-' + view,
        )
      for (const width of [320, 375, 390, 768, 1024, 1440]) {
        await researcher.setViewportSize({ width, height: 900 })
        await noOverflow(researcher, lang + '-' + view + '-' + width)
        if (width === 375 || width === 1440) {
          await researcher.screenshot({
            path: SHOTS + '/' + lang + '-' + view + '-' + width + '.png',
            fullPage: true,
          })
          const { violations } = await new AxeBuilder({ page: researcher })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            .analyze()
          axeRuns++
          assert.deepEqual(
            violations.map((v) => v.id + ':' + (v.nodes[0]?.target || '')),
            [],
            lang + '-' + view + '-' + width,
          )
        }
      }
      console.log('researcher', lang, view, '6 widths passed')
    }
  }
  await researcher.locator('#language').selectOption('en')
  await researcher.setViewportSize({ width: 1440, height: 900 })

  // ---------- seed one complete draft through the API, then use the UI ----------
  const row = researchScholarships.find((item) => item.id === 'radboud-2027')
  const sourceId = 'catalog:' + row.id
  const requirement = (value) => ({
    status: 'stated',
    value,
    sourceId,
    evidence: 'Official page states: ' + value,
  })
  const data = {
    sourceId,
    name: {
      en: row.title,
      fa: row.title,
      ps: row.title,
    },
    summary: { en: '', fa: '', ps: '' },
    provider: row.provider,
    institution: row.provider,
    country: row.country,
    officialUrl: researchSourceUrl(row.sourceUrl),
    academicLevel: row.degrees.filter((degree) =>
      ['bachelor', 'master', 'phd', 'other'].includes(degree),
    ),
    fundingCoverage: requirement('Full tuition and stipend'),
    nationalityRequirements: requirement('Open to international applicants'),
    residencyRequirements: requirement('No residency requirement stated'),
    academicRequirements: requirement('Bachelor degree required'),
    languageRequirements: requirement('English proficiency required'),
    ageRestriction: { status: 'unknown', value: '', sourceId: '', evidence: '' },
    requiredDocuments: requirement('Passport and transcripts'),
    applicationMethod: requirement('Online application portal'),
    applicantRestrictions: requirement('Open to all nationalities'),
    applicationOpens: { status: 'unknown', value: '' },
    applicationCloses: { status: 'stated', value: row.deadline },
    afghanEligibility: 'unreviewed',
    afghanEligibilityEvidence: '',
    sourceEvidence:
      'Official page lists eligibility, funding, documents and the closing date.',
    researchNotes: 'Seeded for browser verification.',
    lastVerificationDate: today,
  }
  const draft = await researcher.evaluate(async (payload) => {
    const response = await fetch('/api/studio', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer researcher',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ kind: 'research', action: 'create', id: '', data: payload }),
    })
    if (!response.ok) throw Error('create failed ' + response.status)
    return response.json()
  }, data)

  await researcher.locator('nav [data-research="database"]').click()
  await waitView(researcher, 'database')
  await researcher.locator('main').getByRole('button', { name: L('btn_open') }).first().click()
  await researcher.getByRole('button', { name: L('btn_save_draft') }).waitFor()
  await researcher.screenshot({
    path: SHOTS + '/flow-en-editor-1440.png',
    fullPage: true,
  })
  // Deep view in Dari: RTL, no overflow and axe on the populated editor.
  await researcher.locator('#language').selectOption('fa')
  await researcher.getByRole('button', { name: researchCopy.btn_save_draft[1] }).waitFor()
  assert.equal(await researcher.locator('html').getAttribute('dir'), 'rtl')
  await noOverflow(researcher, 'fa-editor-1440')
  await researcher.screenshot({
    path: SHOTS + '/flow-fa-editor-1440.png',
    fullPage: true,
  })
  {
    const { violations } = await new AxeBuilder({ page: researcher })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    axeRuns++
    assert.deepEqual(
      violations.map((v) => v.id + ':' + (v.nodes[0]?.target || '')),
      [],
      'fa-editor-1440',
    )
  }
  await researcher.locator('#language').selectOption('en')
  await researcher.getByRole('button', { name: L('btn_save_draft') }).waitFor()
  await researcher.getByRole('button', { name: L('label_workbench') }).click()
  await researcher
    .getByRole('heading', { name: L('label_checks') })
    .waitFor()
  await researcher.screenshot({
    path: SHOTS + '/flow-en-workbench-researcher-1440.png',
    fullPage: true,
  })
  await researcher.getByRole('button', { name: L('btn_verify') }).click()
  await researcher.getByRole('button', { name: L('btn_submit_review') }).waitFor()
  await researcher.getByRole('button', { name: L('btn_submit_review') }).click()
  await researcher
    .locator('main .research-row .badge', { hasText: L('state_submitted') })
    .first()
    .waitFor()
  console.log('researcher UI verify and submit passed')

  // ---------- verification lead: read/review only, no owner decision ----------
  const lead = await openAs('lead')
  await waitView(lead, 'dashboard')
  assert.equal(await lead.locator('#workspace-name').textContent(), 'Research Studio')
  assert.equal(await lead.locator('#workspace-switch').isVisible(), false)
  assert.equal(await lead.locator('nav [data-kind]').count(), 0)
  await lead.locator('nav [data-research="queue"]').click()
  await waitView(lead, 'queue')
  await lead.locator('main').getByRole('button', { name: L('label_workbench') }).first().click()
  await lead.getByRole('button', { name: L('btn_request_changes') }).waitFor()
  assert.equal(await lead.getByRole('button', { name: L('btn_approve') }).count(), 0)
  assert.equal(await lead.getByRole('button', { name: L('btn_publish') }).count(), 0)
  assert.equal(await lead.getByRole('button', { name: L('btn_archive') }).count(), 0)
  assert.equal(await lead.getByRole('button', { name: L('btn_reverify') }).count(), 0)
  await lead.context().close()
  console.log('verification lead read-only review boundary passed')

  // ---------- expired session and logout during an in-flight request ----------
  {
    const expiring = await openAs('researcher')
    await waitView(expiring, 'dashboard')
    await expiring.evaluate(() => {
      window.__studioUid = 'expired'
    })
    await expiring.locator('nav [data-research="tasks"]').click()
    await expiring.getByRole('button', { name: 'Sign in' }).waitFor()
    assert.equal(await expiring.locator('nav [data-research]').count(), 0)
    await expiring.context().close()
    const slow = await openAs('researcher')
    await waitView(slow, 'dashboard')
    let delayed = false
    await slow.route(origin + '/api/studio', async (route) => {
      const posted = route.request().postData() || ''
      if (!delayed && posted.includes('"view":"queue"')) {
        delayed = true
        await new Promise((resolve) => setTimeout(resolve, 1200))
      }
      await route.continue()
    })
    await slow.locator('nav [data-research="queue"]').click()
    await slow.locator('nav [data-research="logout"]').click()
    await slow.getByRole('button', { name: 'Sign in' }).waitFor()
    await slow.waitForTimeout(1500)
    assert.ok(await slow.getByRole('button', { name: 'Sign in' }).isVisible())
    assert.equal(await slow.locator('nav [data-research]').count(), 0)
    await slow.context().close()
  }
  console.log('expired session and in-flight logout passed')

  // ---------- owner: studio default, workspace switch, approve, publish ----------
  const owner = await openAs('super')
  await owner.locator('main[data-loaded="report"]').waitFor()
  assert.equal(await owner.locator('nav [data-kind]').count(), 10)
  assert.equal(await owner.locator('nav [data-kind="scholarship"]').count(), 0)
  assert.equal(await owner.locator('#workspace-name').textContent(), 'Admin Studio')
  await owner.getByRole('button', { name: 'Open Research Studio' }).click()
  await waitView(owner, 'dashboard')
  assert.equal(
    await owner.locator('#workspace-name').textContent(),
    'Research Studio',
  )
  assert.equal(await owner.locator('nav [data-kind]').count(), 0)
  await owner.screenshot({
    path: SHOTS + '/flow-en-owner-dashboard-1440.png',
    fullPage: true,
  })
  // Invalid report range keeps the filter controls usable for recovery.
  await owner.locator('nav [data-research="reports"]').click()
  await waitView(owner, 'reports')
  await owner.locator('main input[type="date"]').nth(0).fill('2026-12-31')
  await owner.locator('main input[type="date"]').nth(1).fill('2026-12-01')
  await owner.locator('main').getByRole('button', { name: L('label_apply') }).click()
  await owner.locator('main').getByText(L('report_date_error')).waitFor()
  assert.equal(await owner.locator('main input[type="date"]').count(), 2)
  await owner.locator('main input[type="date"]').nth(0).fill('2026-12-01')
  await owner.locator('main input[type="date"]').nth(1).fill('2026-12-25')
  await owner.locator('main').getByRole('button', { name: L('label_apply') }).click()
  await owner.getByRole('heading', { name: new RegExp(L('label_weekly')) }).waitFor()
  assert.equal(await owner.locator('main').getByText(L('report_date_error')).count(), 0)
  await owner.locator('nav [data-research="queue"]').click()
  await waitView(owner, 'queue')
  await owner
    .locator('main')
    .getByRole('button', { name: L('label_workbench') })
    .first()
    .click()
  await owner.getByRole('button', { name: L('btn_approve') }).waitFor()
  await owner
    .locator('main label', { hasText: 'Confirm that you checked the official source' })
    .locator('input')
    .check()
  await owner
    .locator('main label', { hasText: 'Confirm that a human reviewed the Dari' })
    .locator('input')
    .check()
  await owner.screenshot({
    path: SHOTS + '/flow-en-workbench-owner-1440.png',
    fullPage: true,
  })
  await owner.getByRole('button', { name: L('btn_approve') }).click()
  await owner.getByRole('button', { name: L('btn_publish') }).waitFor()
  await owner.locator('main label', { hasText: 'Publish this approved version' }).locator('input').check()
  await owner.getByRole('button', { name: L('btn_publish') }).click()
  await owner.getByRole('button', { name: L('btn_archive') }).waitFor()
  await owner.locator('main .research-row .badge', { hasText: L('state_published') }).first().waitFor()
  await owner.screenshot({
    path: SHOTS + '/flow-en-published-owner-1440.png',
    fullPage: true,
  })
  // ---------- owner: published record, reverification, archive ----------
  await owner.locator('nav [data-research="database"]').click()
  await waitView(owner, 'database')
  const publishedSection = owner.locator('main section', {
    has: owner.getByRole('heading', { name: L('label_published_records') }),
  })
  await publishedSection.getByText(row.title).first().waitFor()
  await publishedSection.screenshot({
    path: SHOTS + '/flow-en-published-database-1440.png',
  })
  console.log('owner UI approve and publish passed')
  await owner
    .locator('main section', {
      has: owner.getByRole('heading', { name: L('label_all_drafts') }),
    })
    .getByRole('button', { name: L('label_workbench') })
    .first()
    .click()
  await owner.getByRole('button', { name: L('btn_reverify') }).waitFor()
  await owner.getByRole('button', { name: L('btn_reverify') }).click()
  await owner
    .locator('main .research-row .badge', { hasText: L('state_reverification') })
    .first()
    .waitFor()
  await owner.screenshot({
    path: SHOTS + '/flow-en-reverification-owner-1440.png',
    fullPage: true,
  })
  await owner.getByRole('button', { name: L('btn_archive') }).waitFor()
  owner.once('dialog', (dialog) => dialog.accept())
  await owner.getByRole('button', { name: L('btn_archive') }).click()
  await owner
    .locator('main .research-row .badge', { hasText: L('state_archived') })
    .first()
    .waitFor()
  await owner.locator('nav [data-research="database"]').click()
  await waitView(owner, 'database')
  const afterArchive = owner.locator('main section', {
    has: owner.getByRole('heading', { name: L('label_published_records') }),
  })
  await afterArchive.getByText(row.title).waitFor({ state: 'detached' })
  assert.equal(await afterArchive.getByText(row.title).count(), 0)
  console.log('owner UI reverification and archive passed')

  // ---------- researcher: notification thread and unread handling ----------
  await researcher.locator('nav [data-research="messages"]').click()
  await waitView(researcher, 'messages')
  assert.ok(
    (await researcher.locator('main').innerText()).includes(L('notify_draft_archived')),
    'archived notification missing',
  )
  await researcher.locator('main').getByRole('button', { name: L('btn_open') }).first().click()
  await researcher.getByRole('button', { name: L('btn_mark_read') }).waitFor()
  const threadText = await researcher.locator('main').innerText()
  assert.ok(
    threadText.includes(L('notify_draft_published')),
    'published notification missing from thread',
  )
  await researcher.screenshot({
    path: SHOTS + '/flow-en-messages-researcher-1440.png',
    fullPage: true,
  })
  await researcher.getByRole('button', { name: L('btn_mark_read') }).click()
  await researcher.getByRole('button', { name: L('btn_mark_read') }).waitFor({ state: 'detached' })
  console.log('researcher UI notification and unread handling passed')
  console.log('owner UI archive passed; axe runs:', axeRuns, 'draft:', draft.id)
  console.log('RESEARCH_BROWSER_OK')
} finally {
  await browser.close()
  close()
}
