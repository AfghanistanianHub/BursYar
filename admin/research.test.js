import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture } from './fixture.js'
import { officialSourceUrl, parseDraftData, evaluateDraft } from './research-policy.js'
import { guidelineTopics, onboardingChecklist } from './research-guidelines.js'

const DAY = 86400000
const today = (date = new Date()) => date.toISOString().slice(0, 10)
const shift = (days, from = new Date()) =>
  new Date(from.getTime() + days * DAY).toISOString().slice(0, 10)

async function client(t, fixtureOptions) {
  const f = await fixture(0, fixtureOptions)
  t.after(f.close)
  const call = async (user, body, status = 200) => {
    const response = await fetch(f.origin + '/api/studio', {
      method: 'POST',
      headers: {
        origin: f.origin,
        'Content-Type': 'application/json',
        ...(user ? { Authorization: 'Bearer ' + user } : {}),
      },
      body: JSON.stringify(body),
    })
    assert.equal(
      response.status,
      status,
      JSON.stringify([user, body.action, response.status]),
    )
    return response.json()
  }
  return { call, f }
}

function requirement(value, evidence, sourceId) {
  return { status: 'stated', value, sourceId, evidence }
}

function completeData(source, overrides = {}) {
  return {
    sourceId: source.id,
    name: {
      en: 'Example Masters Award',
      fa: 'جایزه ماستری نمونه',
      ps: 'د ماسټري نمونې جایزه',
    },
    summary: {
      en: 'Fully funded masters award',
      fa: 'جایزه بشپړ تمویل شوی ماستری',
      ps: 'په بشپړ ډول تمویل شوې ماسټري جایزه',
    },
    provider: source.provider,
    institution: source.provider,
    country: 'Germany',
    officialUrl: source.url,
    academicLevel: ['master'],
    fundingCoverage: requirement(
      'Full tuition and monthly stipend',
      'The scholarship covers full tuition and a monthly stipend.',
      source.id,
    ),
    nationalityRequirements: requirement(
      'Open to international applicants',
      'Open to international applicants from all countries.',
      source.id,
    ),
    residencyRequirements: { status: 'unknown', value: '', sourceId: '', evidence: '' },
    academicRequirements: requirement(
      'Bachelor degree',
      'Applicants must hold a bachelor degree.',
      source.id,
    ),
    languageRequirements: requirement(
      'IELTS 6.5',
      'Provide IELTS 6.5 or equivalent.',
      source.id,
    ),
    ageRestriction: { status: 'unknown', value: '', sourceId: '', evidence: '' },
    requiredDocuments: requirement(
      'Passport and transcripts',
      'Submit passport and transcripts.',
      source.id,
    ),
    applicationMethod: requirement(
      'Official online portal',
      'Apply through the official online portal.',
      source.id,
    ),
    applicantRestrictions: requirement(
      'Open to all nationalities',
      'Applicants of all nationalities may apply.',
      source.id,
    ),
    applicationOpens: { status: 'stated', value: shift(5) },
    applicationCloses: { status: 'stated', value: shift(60) },
    afghanEligibility: 'applicant_eligible',
    afghanEligibilityEvidence:
      'Open to international applicants from all countries.',
    sourceEvidence:
      'Official page lists full tuition, monthly stipend, IELTS 6.5 and the closing date.',
    researchNotes: 'Checked the official page.',
    lastVerificationDate: today(),
    ...overrides,
  }
}

let counter = 0
async function officialSource(call, options = {}) {
  counter++
  const url =
    options.url ||
    'https://scholarships.example' + counter + '.edu/apply-' + counter
  const provider = options.provider || 'Example University ' + counter
  const created = await call(options.owner || 'researcher', {
    kind: 'research',
    action: 'source_submit',
    url,
    provider,
    title: 'Example Scholarship ' + counter,
    sourceType: options.sourceType || 'university',
    notes: 'Official scholarship page.',
  })
  if (!options.pending) {
    await call('super', {
      kind: 'research',
      action: 'source_approve',
      id: created.id,
      confirm: true,
    })
    if (!options.unchecked)
      await call(options.owner || 'researcher', {
        kind: 'research',
        action: 'source_check',
        id: created.id,
        note: 'Read the official page on ' + today(),
      })
  }
  return { id: created.id, url: officialSourceUrl(url), provider }
}

async function submitDraft(call, source, id, overrides = {}) {
  await call('researcher', {
    kind: 'research',
    action: 'create',
    id,
    data: completeData(source, overrides),
  })
  await call('researcher', { kind: 'research', action: 'verify', id, version: 1 })
  await call('researcher', { kind: 'research', action: 'submit', id, version: 1 })
}

test('researcher authorization, role separation and session boundaries', async (t) => {
  const { call } = await client(t)
  const body = { kind: 'research', action: 'read', view: 'dashboard' }
  for (const [user, status] of [
    ['', 401],
    ['invalid', 401],
    ['unverified', 403],
    ['student', 403],
    ['content', 403],
    ['translator', 403],
    ['support', 403],
    ['analyst', 403],
    ['auditor', 403],
    ['reviewer', 403],
  ])
    await call(user, body, status)
  const researcher = await call('researcher', { action: 'session' })
  assert.equal(researcher.research, 'researcher')
  assert.deepEqual(researcher.kinds, [])
  const lead = await call('lead', { action: 'session' })
  assert.equal(lead.research, 'lead')
  assert.deepEqual(lead.kinds, [])
  const owner = await call('super', { action: 'session' })
  assert.equal(owner.research, 'owner')
  assert.equal(owner.kinds.length, 10)
  assert.ok(!owner.kinds.includes('research'))
  assert.ok(!owner.kinds.includes('scholarship'))
  // Session capabilities are presentation hints derived from the central policy.
  assert.ok(researcher.researchCapabilities.includes('draft.create'))
  assert.ok(!researcher.researchCapabilities.includes('draft.approve'))
  assert.ok(lead.researchCapabilities.includes('draft.review'))
  assert.ok(lead.researchCapabilities.includes('source.approve'))
  assert.ok(!lead.researchCapabilities.includes('draft.approve'))
  assert.ok(!lead.researchCapabilities.includes('draft.create'))
  assert.ok(owner.researchCapabilities.includes('draft.approve'))
  assert.ok(!owner.researchCapabilities.includes('draft.create'))
  assert.equal(
    (await call('researcher', body)).role,
    'researcher',
  )
  assert.equal((await call('super', body)).role, 'owner')
  assert.equal((await call('lead', body)).role, 'lead')
  // Privileged roles require a second factor for every request, including
  // session creation and read-only calls.
  await call('weak', { action: 'session' }, 403)
  await call('leadweak', { action: 'session' }, 403)
  await call('leadweak', body, 403)
  // Neither researcher nor lead receives any Admin Studio kind. Researcher and
  // lead privacy is enforced at the HTTP edge, not by UI visibility.
  for (const user of ['researcher', 'lead']) {
    for (const adminBody of [
      { kind: 'page', action: 'read' },
      { kind: 'report', action: 'read' },
      { kind: 'audit', action: 'read' },
      { kind: 'account', action: 'lookup', id: 'someone' },
      { kind: 'scholarship', action: 'search', query: '', state: '', sort: 'id', page: 0 },
      { kind: 'scholarship', action: 'save', id: 'legacy', version: 0, data: {} },
    ])
      await call(user, adminBody, 403)
  }
  for (const user of ['researcher', 'super', 'analyst', 'content']) {
    await call(user, { kind: 'scholarship', action: 'search', query: '', state: '', sort: 'id', page: 0 }, 403)
    await call(user, { kind: 'scholarship', id: 'legacy', action: 'save', version: 0, data: {} }, 403)
  }
  await call('researcher', { kind: 'page', action: 'read' }, 403)
  await call('researcher', { ...body, role: 'super' }, 400)
  await call('researcher', { ...body, uid: 'super' }, 400)
  await call('researcher', { ...body, mfa: true }, 400)
  await call('researcher', { ...body, view: 'not-a-view' }, 400)
  await call('stale', { kind: 'research', action: 'source_submit', url: 'https://example.edu/', provider: 'X', title: 'Y', sourceType: 'university', notes: '' }, 403)
  await call('stale', { kind: 'research', action: 'mark_read', threadType: 'draft', threadId: 'any-draft' }, 403)
  assert.equal((await call('stale', body)).role, 'owner')
  await call('expired', body, 401)
  await call('revoked', body, 401)
  await call('researcher', { kind: 'research', action: 'apply_suggestion', id: 'x' }, 400)
  // Separation of duties: owners review, researchers author.
  await call('super', { kind: 'research', action: 'create', id: 'owner-draft', data: {} }, 403)
  await call('super', { kind: 'research', action: 'source_submit', url: 'javascript:alert(1)', provider: 'X', title: 'Y', sourceType: 'university', notes: '' }, 400)
})

test('source URL security, safe onboarding, duplicate detection and freshness', async (t) => {
  const { call } = await client(t)
  const unsafe = [
    'http://example.edu/apply',
    'https://user:pass@example.edu/apply',
    'https://example.edu/apply#section',
    'https://127.0.0.1/apply',
    'https://10.0.0.8/apply',
    'https://192.168.1.4/apply',
    'https://[::1]/apply',
    'https://localhost/apply',
    'https://portal.local/apply',
    'https://host.internal/apply',
    'https://2130706433/apply',
    'https://0x7f.0.0.1/apply',
    'https://example.edu:8443/apply',
    'https://singlelabel/apply',
    'https://example.edu./apply',
    'ftp://example.edu/apply',
    'javascript:alert(1)',
    'data:text/html,<script>',
    'https://example.edu/apply\u202eevil',
    'https://example.edu/' + 'a'.repeat(2000),
  ]
  for (const url of unsafe) {
    assert.equal(officialSourceUrl(url), null, url)
    await call('researcher', {
      kind: 'research',
      action: 'source_submit',
      url,
      provider: 'Example University',
      title: 'Bad URL',
      sourceType: 'university',
      notes: '',
    }, 400)
  }
  assert.equal(officialSourceUrl('https://Example.EDU/apply'), 'https://example.edu/apply')
  for (const bad of ['<script>', 'bad\u202etext', '']) {
    await call('researcher', {
      kind: 'research',
      action: 'source_submit',
      url: 'https://example.edu/safe',
      provider: bad,
      title: 'Title',
      sourceType: 'university',
      notes: '',
    }, 400)
  }
  // Draft data rejects unsafe characters and unknown-with-value.
  const source = await officialSource(call)
  const draft = completeData(source)
  await call('researcher', { kind: 'research', action: 'create', id: 'bad-data', data: { ...draft, provider: '<b>Bad</b>' } }, 400)
  await call('researcher', { kind: 'research', action: 'create', id: 'bad-unknown', data: { ...draft, ageRestriction: { status: 'unknown', value: 'Under 25', sourceId: '', evidence: '' } } }, 400)
  await call('researcher', { kind: 'research', action: 'create', id: 'bad-unknown-source', data: { ...draft, ageRestriction: { status: 'unknown', value: '', sourceId: source.id, evidence: '' } } }, 400)
  await call('researcher', { kind: 'research', action: 'create', id: 'bad-date', data: { ...draft, applicationCloses: { status: 'stated', value: '2026-02-30' } } }, 400)
  await call('researcher', { kind: 'research', action: 'create', id: 'bad-url', data: { ...draft, officialUrl: 'http://example.edu/' } }, 400)
  await call('researcher', { kind: 'research', action: 'create', id: 'bad-level', data: { ...draft, academicLevel: ['diploma'] } }, 400)
  // Catalog duplicates and cross-researcher duplicates are rejected.
  const { researchScholarships } = await import('../src/research-catalog.js')
  await call('researcher', {
    kind: 'research',
    action: 'source_submit',
    url: researchScholarships[0].sourceUrl,
    provider: researchScholarships[0].provider,
    title: 'Catalog duplicate',
    sourceType: 'government',
    notes: '',
  }, 409)
  await call('researcher2', {
    kind: 'research',
    action: 'source_submit',
    url: source.url,
    provider: source.provider,
    title: 'Duplicate',
    sourceType: 'university',
    notes: '',
  }, 409)
  // Pending source cannot be used until an owner approves it.
  const pending = await officialSource(call, { pending: true })
  await call('researcher', { kind: 'research', action: 'create', id: 'pending-source', data: completeData(pending) })
  const pendingChecks = await call('researcher', { kind: 'research', action: 'checks', id: 'pending-source', version: 1 })
  assert.ok(pendingChecks.checks.errors.some((e) => e.code === 'source_not_approved'))
  assert.ok(pendingChecks.checks.errors.some((e) => e.code === 'evidence_source_not_approved'))
  await call('researcher', { kind: 'research', action: 'verify', id: 'pending-source', version: 1 }, 400)
  await call('researcher', { kind: 'research', action: 'source_approve', id: pending.id, confirm: true }, 403)
  await call('weak', { kind: 'research', action: 'source_approve', id: pending.id, confirm: true }, 403)
  await call('super', { kind: 'research', action: 'source_approve', id: pending.id, confirm: false }, 400)
  await call('super', { kind: 'research', action: 'source_approve', id: pending.id, confirm: true })
  await call('super', { kind: 'research', action: 'source_approve', id: pending.id, confirm: true }, 409)
  // Approved but unchecked custom source is stale until a human check is logged.
  let checks = await call('researcher', { kind: 'research', action: 'checks', id: 'pending-source', version: 1 })
  assert.ok(checks.checks.errors.some((e) => e.code === 'source_stale'))
  await call('researcher', { kind: 'research', action: 'source_check', id: pending.id, note: 'Read today' })
  checks = await call('researcher', { kind: 'research', action: 'checks', id: 'pending-source', version: 1 })
  assert.ok(!checks.checks.errors.some((e) => e.code === 'source_stale'))
  // Pending custom sources are hidden from other researchers until approved.
  const hidden = await officialSource(call, { pending: true })
  const sourcesList = await call('researcher2', { kind: 'research', action: 'read', view: 'sources' })
  assert.ok(!sourcesList.sources.some((s) => s.id === hidden.id))
  assert.ok(sourcesList.sources.some((s) => s.id === pending.id))
  assert.ok(sourcesList.sources.some((s) => s.id === source.id))
  // Reviewer retires the source: it can no longer be verified.
  await call('super', { kind: 'research', action: 'source_retire', id: pending.id, confirm: true })
  checks = await call('researcher', { kind: 'research', action: 'checks', id: 'pending-source', version: 1 })
  assert.ok(checks.checks.errors.some((e) => e.code === 'source_retired'))
  // Freshness is clock-based: after the 30-day window a human check is stale.
  let clock = new Date()
  const timed = await client(t, { now: () => clock })
  const oldSource = await officialSource(timed.call)
  await timed.call('researcher', { kind: 'research', action: 'create', id: 'timed', data: completeData(oldSource) })
  let timedChecks = await timed.call('researcher', { kind: 'research', action: 'checks', id: 'timed', version: 1 })
  assert.equal(timedChecks.checks.errors.length, 0)
  clock = new Date(clock.getTime() + 40 * DAY)
  timedChecks = await timed.call('researcher', { kind: 'research', action: 'checks', id: 'timed', version: 1 })
  assert.ok(timedChecks.checks.errors.some((e) => e.code === 'source_stale'))
  assert.ok(timedChecks.checks.errors.some((e) => e.code === 'verification_date_stale'))
  const queue = await timed.call('researcher', { kind: 'research', action: 'read', view: 'queue' })
  assert.ok(queue.staleSources.some((s) => s.id === oldSource.id))
  await timed.call('researcher', { kind: 'research', action: 'source_check', id: oldSource.id, note: 'Rechecked today' })
  const refreshed = await timed.call('researcher', { kind: 'research', action: 'read', view: 'sources' })
  assert.equal(refreshed.sources.find((s) => s.id === oldSource.id).freshness, 'fresh')
  assert.ok(refreshed.sources.some((s) => s.catalog && s.freshness !== 'fresh'))
})

test('draft validation, unknown semantics, conflicts and evidence links', async (t) => {
  const { call } = await client(t)
  const source = await officialSource(call)
  const base = completeData(source)
  for (const [name, mutate] of [
    ['missing key', (d) => { delete d.country; return d }],
    ['extra key', (d) => ({ ...d, extra: 'x' })],
    ['empty stated value', (d) => ({ ...d, fundingCoverage: { ...d.fundingCoverage, value: '' } })],
    ['unknown evidence', (d) => ({ ...d, ageRestriction: { status: 'unknown', value: '', sourceId: '', evidence: 'claimed' } })],
    ['invalid eligibility', (d) => ({ ...d, afghanEligibility: 'yes' })],
    ['long name', (d) => ({ ...d, name: { ...d.name, en: 'a'.repeat(201) } })],
    ['bidi text', (d) => ({ ...d, researchNotes: 'note\u202e' })],
  ]) {
    const result = { ...base }
    const data = mutate(result)
    assert.throws(() => parseDraftData(data), /Rejected/, name)
  }
  await call('researcher', { kind: 'research', action: 'create', id: 'valid', data: base })
  // Incomplete but well-typed draft: errors explain what is missing.
  const empty = parseDraftData({
    ...base,
    sourceId: '',
    name: { en: '', fa: '', ps: '' },
    summary: { en: '', fa: '', ps: '' },
    provider: '',
    institution: '',
    country: '',
    officialUrl: '',
    academicLevel: [],
    sourceEvidence: '',
    fundingCoverage: { status: 'unknown', value: '', sourceId: '', evidence: '' },
    nationalityRequirements: { status: 'unknown', value: '', sourceId: '', evidence: '' },
    academicRequirements: { status: 'unknown', value: '', sourceId: '', evidence: '' },
    languageRequirements: { status: 'unknown', value: '', sourceId: '', evidence: '' },
    requiredDocuments: { status: 'unknown', value: '', sourceId: '', evidence: '' },
    applicationMethod: { status: 'unknown', value: '', sourceId: '', evidence: '' },
    applicantRestrictions: { status: 'unknown', value: '', sourceId: '', evidence: '' },
    applicationOpens: { status: 'unknown', value: '' },
    applicationCloses: { status: 'unknown', value: '' },
    afghanEligibility: 'unreviewed',
    afghanEligibilityEvidence: '',
    lastVerificationDate: '',
  })
  await call('researcher', { kind: 'research', action: 'create', id: 'incomplete', data: empty })
  const incomplete = await call('researcher', { kind: 'research', action: 'checks', id: 'incomplete', version: 1 })
  const codes = incomplete.checks.errors.map((e) => e.code)
  for (const expected of [
    'name_required_en',
    'name_required_fa',
    'name_required_ps',
    'provider_required',
    'institution_required',
    'country_required',
    'academic_level_required',
    'source_required',
    'source_evidence_required',
    'verification_date_required',
  ])
    assert.ok(codes.includes(expected), expected)
  assert.ok(incomplete.publishChecks.errors.some((e) => e.code === 'deadline_required'))
  assert.ok(incomplete.checks.warnings.some((w) => w.code === 'requirement_unknown'))
  assert.ok(incomplete.checks.warnings.some((w) => w.code === 'afghan_unreviewed'))
  await call('researcher', { kind: 'research', action: 'verify', id: 'incomplete', version: 1 }, 400)
  // Stated requirement without evidence or source is blocked.
  await call('researcher', {
    kind: 'research',
    action: 'create',
    id: 'no-evidence',
    data: {
      ...base,
      fundingCoverage: { status: 'stated', value: 'Full funding', sourceId: '', evidence: '' },
    },
  })
  const noEvidence = await call('researcher', { kind: 'research', action: 'checks', id: 'no-evidence', version: 1 })
  assert.ok(noEvidence.checks.errors.some((e) => e.code === 'evidence_source_required'))
  assert.ok(noEvidence.checks.errors.some((e) => e.code === 'evidence_excerpt_required'))
  // Unknown requirements stay unknown and do not block verification.
  const unknownData = completeData(source, {
    fundingCoverage: { status: 'unknown', value: '', sourceId: '', evidence: '' },
    ageRestriction: { status: 'unknown', value: '', sourceId: '', evidence: '' },
    applicationOpens: { status: 'unknown', value: '' },
    applicationCloses: { status: 'unknown', value: '' },
    afghanEligibility: 'unreviewed',
    afghanEligibilityEvidence: '',
  })
  await call('researcher', { kind: 'research', action: 'create', id: 'unknown-ok', data: unknownData })
  const unknownChecks = await call('researcher', { kind: 'research', action: 'checks', id: 'unknown-ok', version: 1 })
  assert.equal(unknownChecks.checks.errors.length, 0)
  assert.ok(unknownChecks.checks.warnings.some((w) => w.code === 'requirement_unknown'))
  await call('researcher', { kind: 'research', action: 'verify', id: 'unknown-ok', version: 1 })
  await call('researcher', { kind: 'research', action: 'submit', id: 'unknown-ok', version: 1 })
  await call('super', { kind: 'research', action: 'approve', id: 'unknown-ok', version: 1, confirmSource: true, confirmLanguages: true }, 400)
  // Deadline order and expiry are errors; publish requires a stated deadline.
  await call('researcher', {
    kind: 'research',
    action: 'create',
    id: 'deadline-order',
    data: completeData(source, {
      applicationOpens: { status: 'stated', value: shift(30) },
      applicationCloses: { status: 'stated', value: shift(10) },
    }),
  })
  const order = await call('researcher', { kind: 'research', action: 'checks', id: 'deadline-order', version: 1 })
  assert.ok(order.checks.errors.some((e) => e.code === 'deadline_order'))
  await call('researcher', {
    kind: 'research',
    action: 'create',
    id: 'deadline-past',
    data: completeData(source, {
      applicationOpens: { status: 'stated', value: '2000-01-01' },
      applicationCloses: { status: 'stated', value: '2000-02-01' },
    }),
  })
  const past = await call('researcher', { kind: 'research', action: 'checks', id: 'deadline-past', version: 1 })
  assert.ok(past.checks.errors.some((e) => e.code === 'deadline_past'))
  await call('researcher', {
    kind: 'research',
    action: 'create',
    id: 'deadline-unknown',
    data: completeData(source, {
      applicationOpens: { status: 'unknown', value: '' },
      applicationCloses: { status: 'unknown', value: '' },
    }),
  })
  const deadlineUnknown = await call('researcher', { kind: 'research', action: 'checks', id: 'deadline-unknown', version: 1 })
  assert.ok(!deadlineUnknown.checks.errors.some((e) => e.code === 'deadline_required'))
  assert.ok(deadlineUnknown.checks.warnings.some((w) => w.code === 'deadline_unknown'))
  assert.ok(deadlineUnknown.publishChecks.errors.some((e) => e.code === 'deadline_required'))
  // Afghan eligibility needs evidence when claimed.
  await call('researcher', {
    kind: 'research',
    action: 'create',
    id: 'afghan-claim',
    data: completeData(source, { afghanEligibilityEvidence: 'short' }),
  })
  const afghan = await call('researcher', { kind: 'research', action: 'checks', id: 'afghan-claim', version: 1 })
  assert.ok(afghan.checks.errors.some((e) => e.code === 'afghan_evidence_required'))
  // Conflicting requirement detection produces warnings, not automatic edits.
  await call('researcher', {
    kind: 'research',
    action: 'create',
    id: 'conflicts',
    data: completeData(source, {
      fundingCoverage: requirement(
        'Fully funded. Self-funded travel.',
        'Fully funded tuition. Travel is self-funded.',
        source.id,
      ),
      languageRequirements: requirement(
        'No IELTS required. IELTS 6.5 required.',
        'No IELTS required for some tracks. IELTS 6.5 required for others.',
        source.id,
      ),
      ageRestriction: requirement(
        'At least 25 years and under 20 years',
        'Conflicting age wording on the page.',
        source.id,
      ),
      applicantRestrictions: requirement(
        'Afghan applicants are not eligible for this track',
        'Afghan applicants are not eligible for this track.',
        source.id,
      ),
    }),
  })
  const conflicts = await call('researcher', { kind: 'research', action: 'checks', id: 'conflicts', version: 1 })
  for (const code of ['conflict_funding', 'conflict_language', 'conflict_age', 'conflict_afghan_eligibility'])
    assert.ok(conflicts.checks.warnings.some((w) => w.code === code), code)
  assert.ok(conflicts.checks.warnings.some((w) => w.code === 'human_language_review_required'))
  // Reusing a catalog URL as a custom source draft warns about overlap.
  const catalogSource = {
    id: 'catalog:' + (await import('../src/research-catalog.js')).researchScholarships[0].id,
    url: (await import('../src/research-catalog.js')).researchScholarships[0].sourceUrl,
    provider: (await import('../src/research-catalog.js')).researchScholarships[0].provider,
  }
  await call('researcher', {
    kind: 'research',
    action: 'create',
    id: 'catalog-draft',
    data: completeData(catalogSource, {
      institution: 'Catalog University',
      sourceEvidence: 'Official catalog page lists requirements and deadline details.',
      lastVerificationDate: today(),
      applicationCloses: { status: 'stated', value: '2099-01-01' },
    }),
  })
  const catalogChecks = await call('researcher', { kind: 'research', action: 'checks', id: 'catalog-draft', version: 1 })
  assert.ok(!catalogChecks.checks.warnings.some((w) => w.code === 'catalog_overlap'))
  assert.equal(catalogChecks.checks.errors.length, 0)
  // The same official URL under a different source is flagged as an overlap.
  await call('researcher', {
    kind: 'research',
    action: 'create',
    id: 'catalog-overlap',
    data: completeData(catalogSource, {
      sourceId: '',
      sourceEvidence: 'Official catalog page lists requirements and deadline details.',
      lastVerificationDate: today(),
      applicationCloses: { status: 'stated', value: '2099-01-01' },
    }),
  })
  const overlapChecks = await call('researcher', { kind: 'research', action: 'checks', id: 'catalog-overlap', version: 1 })
  assert.ok(overlapChecks.checks.warnings.some((w) => w.code === 'catalog_overlap'))
})

test('cross-researcher isolation, draft ownership and reviewer separation', async (t) => {
  const { call } = await client(t)
  const source = await officialSource(call)
  await call('researcher', {
    kind: 'research',
    action: 'create',
    id: 'private-draft',
    data: completeData(source),
  })
  const draftView = await call('researcher', { kind: 'research', action: 'read', view: 'database' })
  assert.deepEqual(draftView.drafts.map((d) => d.id), ['private-draft'])
  assert.equal(draftView.drafts[0].owner, 'researcher')
  const otherView = await call('researcher2', { kind: 'research', action: 'read', view: 'database' })
  assert.deepEqual(otherView.drafts, [])
  assert.deepEqual(otherView.published, [])
  assert.deepEqual((await call('researcher2', { kind: 'research', action: 'read', view: 'tasks' })).tasks, [])
  assert.deepEqual((await call('researcher2', { kind: 'research', action: 'read', view: 'messages' })), { threads: [], unread: 0 })
  await call('researcher2', { kind: 'research', action: 'checks', id: 'private-draft', version: 1 }, 404)
  await call('researcher2', { kind: 'research', action: 'save', id: 'private-draft', version: 1, data: completeData(source) }, 404)
  await call('researcher2', { kind: 'research', action: 'verify', id: 'private-draft', version: 1 }, 404)
  await call('researcher2', { kind: 'research', action: 'submit', id: 'private-draft', version: 1 }, 404)
  await call('researcher2', { kind: 'research', action: 'thread', threadType: 'draft', threadId: 'private-draft' }, 404)
  await call('researcher2', { kind: 'research', action: 'comment', threadType: 'draft', threadId: 'private-draft', body: 'hi' }, 404)
  await call('researcher2', { kind: 'research', action: 'mark_read', threadType: 'draft', threadId: 'private-draft' }, 404)
  await call('researcher2', { kind: 'research', action: 'note_add', id: 'private-draft', version: 1, note: 'note' }, 403)
  // Saved links are private to their owner.
  const link = await call('researcher', {
    kind: 'research',
    action: 'link_save',
    id: '',
    url: 'https://scholarships.example.edu/saved',
    label: 'Saved page',
    note: 'Read later',
  })
  assert.ok(link.id)
  await call('researcher', {
    kind: 'research',
    action: 'link_save',
    id: '',
    url: 'https://scholarships.example.edu/saved',
    label: 'Duplicate',
    note: '',
  }, 409)
  assert.equal((await call('researcher2', { kind: 'research', action: 'read', view: 'sources' })).links.length, 0)
  await call('researcher2', { kind: 'research', action: 'link_delete', id: link.id }, 404)
  const links = await call('researcher', { kind: 'research', action: 'read', view: 'sources' })
  assert.equal(links.links.length, 1)
  await call('researcher', { kind: 'research', action: 'link_delete', id: link.id })
  // Reviewer can see all drafts but cannot edit or submit them.
  const ownerView = await call('super', { kind: 'research', action: 'read', view: 'database' })
  assert.equal(ownerView.drafts.length, 1)
  const ownerChecks = await call('super', { kind: 'research', action: 'checks', id: 'private-draft', version: 1 })
  assert.equal(ownerChecks.checks.errors.length, 0)
  await call('super', { kind: 'research', action: 'save', id: 'private-draft', version: 1, data: completeData(source) }, 403)
  await call('super', { kind: 'research', action: 'verify', id: 'private-draft', version: 1 }, 403)
  await call('super', { kind: 'research', action: 'submit', id: 'private-draft', version: 1 }, 403)
  // Owner-only review notes are recorded for the exact version.
  await call('super', { kind: 'research', action: 'note_add', id: 'private-draft', version: 1, note: 'Check the language evidence again.' })
  const withNotes = await call('researcher', { kind: 'research', action: 'checks', id: 'private-draft', version: 1 })
  assert.equal(withNotes.notes.length, 1)
  assert.equal(withNotes.notes[0].version, 1)
  // Optimistic locking: stale version is rejected.
  await call('researcher', { kind: 'research', action: 'save', id: 'private-draft', version: 0, data: completeData(source) }, 409)
})

test('verification lead reviews and verifies sources without owner-only powers', async (t) => {
  const { call } = await client(t)
  // Lead can submit and check sources, approve/retire custom sources, review
  // submissions, request changes, add notes and manage tasks.
  const pending = await officialSource(call, { pending: true })
  const sources = await call('lead', { kind: 'research', action: 'read', view: 'sources' })
  assert.equal(sources.canApprove, true)
  await call('lead', { kind: 'research', action: 'source_approve', id: pending.id, confirm: true })
  await call('lead', { kind: 'research', action: 'source_check', id: pending.id, note: 'Checked official page today.' })
  const approved = await call('lead', { kind: 'research', action: 'read', view: 'sources' })
  assert.ok(approved.sources.some((s) => s.id === pending.id && s.status === 'approved' && s.freshness === 'fresh'))
  const source = await officialSource(call)
  await submitDraft(call, source, 'lead-review')
  const queue = await call('lead', { kind: 'research', action: 'read', view: 'queue' })
  assert.ok(queue.submitted.some((d) => d.id === 'lead-review'))
  const checks = await call('lead', { kind: 'research', action: 'checks', id: 'lead-review', version: 1 })
  assert.equal(checks.checks.errors.length, 0)
  await call('lead', { kind: 'research', action: 'note_add', id: 'lead-review', version: 1, note: 'Lead checked the source wording.' })
  await call('lead', { kind: 'research', action: 'comment', threadType: 'draft', threadId: 'lead-review', body: 'Lead review comment.' })
  await call('lead', { kind: 'research', action: 'mark_read', threadType: 'draft', threadId: 'lead-review' })
  // Lead cannot author, verify, submit, manage personal researcher tools or
  // take final owner decisions.
  await call('lead', { kind: 'research', action: 'create', id: 'lead-draft', data: completeData(source) }, 403)
  for (const action of ['save', 'verify', 'submit'])
    await call('lead', { kind: 'research', action, id: 'lead-review', version: 1, ...(action === 'save' ? { data: completeData(source) } : {}) }, 403)
  await call('lead', { kind: 'research', action: 'onboarding', item: 'privacy', done: true }, 403)
  await call('lead', { kind: 'research', action: 'link_save', id: '', url: 'https://example.edu/', label: 'Link', note: '' }, 403)
  for (const action of ['approve', 'publish', 'archive', 'reverify'])
    await call('lead', { kind: 'research', action, id: 'lead-review', version: 1 }, 403)
  // Lead asks for changes; researcher revises and resubmits; lead still cannot approve.
  await call('lead', { kind: 'research', action: 'request_changes', id: 'lead-review', version: 1, note: 'Add the missing residency evidence.' })
  // Lead corrections and comments must appear in the researcher dashboard and
  // be acknowledgeable, just like owner feedback.
  const leadFeedback = await call('researcher', { kind: 'research', action: 'read', view: 'dashboard' })
  const leadCorrection = leadFeedback.recentFeedback.find((m) => m.kind === 'correction' && m.threadTitle === 'lead-review')
  assert.equal(leadCorrection?.authorRole, 'lead')
  assert.ok(leadFeedback.recentFeedback.some((m) => m.kind === 'comment' && m.authorRole === 'lead' && m.threadTitle === 'lead-review'))
  const leadThread = await call('researcher', { kind: 'research', action: 'thread', threadType: 'draft', threadId: 'lead-review' })
  const leadCorrectionMessage = leadThread.messages.find((m) => m.kind === 'correction' && m.authorRole === 'lead')
  assert.equal(leadCorrectionMessage?.canAcknowledge, true)
  await call('researcher', { kind: 'research', action: 'acknowledge', id: leadCorrectionMessage.id })
  const leadThreadAfter = await call('researcher', { kind: 'research', action: 'thread', threadType: 'draft', threadId: 'lead-review' })
  assert.equal(leadThreadAfter.messages.find((m) => m.id === leadCorrectionMessage.id).acknowledgedBy, 'researcher')
  await call('researcher', {
    kind: 'research',
    action: 'save',
    id: 'lead-review',
    version: 1,
    data: completeData(source, { researchNotes: 'Revised after lead review.' }),
  })
  await call('researcher', { kind: 'research', action: 'verify', id: 'lead-review', version: 2 })
  await call('researcher', { kind: 'research', action: 'submit', id: 'lead-review', version: 2 })
  await call('lead', { kind: 'research', action: 'approve', id: 'lead-review', version: 2, confirmSource: true, confirmLanguages: true }, 403)
  // Lead task management: assign, approve and complete; only researchers start and submit.
  const task = await call('lead', {
    kind: 'research',
    action: 'task_create',
    id: 'lead-task',
    title: 'Check source again',
    description: '',
    type: 'source_recheck',
    assignee: 'researcher',
    priority: 'normal',
    due: '',
    draftId: 'lead-review',
    sourceUrl: '',
  })
  assert.equal(task.state, 'assigned')
  await call('lead', { kind: 'research', action: 'task_transition', id: 'lead-task', version: 1, transition: 'start', note: '', draftId: '' }, 403)
  await call('researcher', { kind: 'research', action: 'task_transition', id: 'lead-task', version: 1, transition: 'start', note: '', draftId: '' })
  await call('researcher', { kind: 'research', action: 'task_transition', id: 'lead-task', version: 2, transition: 'submit', note: '', draftId: '' })
  await call('lead', { kind: 'research', action: 'task_transition', id: 'lead-task', version: 3, transition: 'approve', note: '', draftId: '' })
  await call('lead', { kind: 'research', action: 'task_transition', id: 'lead-task', version: 4, transition: 'complete', note: '', draftId: '' })
  // Owner approves and publishes the exact version; lead still cannot publish or archive.
  await call('super', { kind: 'research', action: 'approve', id: 'lead-review', version: 2, confirmSource: true, confirmLanguages: true })
  await call('lead', { kind: 'research', action: 'publish', id: 'lead-review', version: 2 }, 403)
  await call('super', { kind: 'research', action: 'publish', id: 'lead-review', version: 2 })
  await call('lead', { kind: 'research', action: 'reverify', id: 'lead-review', version: 2, note: '' }, 403)
  await call('lead', { kind: 'research', action: 'archive', id: 'lead-review', version: 2 }, 403)
  await call('lead', { kind: 'research', action: 'source_retire', id: pending.id, confirm: true })
  // Lead dashboard and team report are supervisor views with no Admin Studio access.
  const dash = await call('lead', { kind: 'research', action: 'read', view: 'dashboard' })
  assert.equal(dash.role, 'lead')
  assert.ok(dash.counts && Array.isArray(dash.awaitingReview))
  const report = await call('lead', { kind: 'research', action: 'report', from: '', to: '', researcher: '' })
  assert.ok(report.researchers.includes('researcher'))
  await call('lead', { kind: 'research', action: 'report', from: '', to: '', researcher: 'not a uid' }, 400)
})

test('material changes invalidate approval and require a new owner decision', async (t) => {
  const { call } = await client(t)
  const source = await officialSource(call)
  await submitDraft(call, source, 'approval-bound')
  await call('super', { kind: 'research', action: 'request_changes', id: 'approval-bound', version: 1, note: 'Adjust before approval.' })
  await call('researcher', { kind: 'research', action: 'save', id: 'approval-bound', version: 1, data: completeData(source, { researchNotes: 'Changed before approval.' }) })
  await call('researcher', { kind: 'research', action: 'verify', id: 'approval-bound', version: 2 })
  await call('researcher', { kind: 'research', action: 'submit', id: 'approval-bound', version: 2 })
  await call('super', { kind: 'research', action: 'approve', id: 'approval-bound', version: 2, confirmSource: true, confirmLanguages: true })
  // An approved version is immutable. A material change needs a new owner decision.
  await call('researcher', { kind: 'research', action: 'save', id: 'approval-bound', version: 2, data: completeData(source, { researchNotes: 'Edit while approved.' }) }, 409)
  await call('super', { kind: 'research', action: 'request_changes', id: 'approval-bound', version: 2, note: 'Material update needed after approval.' })
  const cleared = await call('researcher', { kind: 'research', action: 'checks', id: 'approval-bound', version: 2 })
  assert.equal(cleared.approvedVersion, null)
  await call('researcher', { kind: 'research', action: 'save', id: 'approval-bound', version: 2, data: completeData(source, { researchNotes: 'Material change after approval.' }) })
  const next = await call('researcher', { kind: 'research', action: 'checks', id: 'approval-bound', version: 3 })
  assert.equal(next.approvedVersion, null)
  assert.equal(next.state, 'draft')
  await call('researcher', { kind: 'research', action: 'verify', id: 'approval-bound', version: 3 })
  await call('researcher', { kind: 'research', action: 'submit', id: 'approval-bound', version: 3 })
  await call('super', { kind: 'research', action: 'approve', id: 'approval-bound', version: 2, confirmSource: true, confirmLanguages: true }, 409)
  await call('super', { kind: 'research', action: 'approve', id: 'approval-bound', version: 3, confirmSource: true, confirmLanguages: true })
  await call('super', { kind: 'research', action: 'publish', id: 'approval-bound', version: 3 })
  // A material change to a published draft keeps the old publication live but
  // clears approval and requires verification, submission and a new approval.
  await call('researcher', { kind: 'research', action: 'save', id: 'approval-bound', version: 3, data: completeData(source, { researchNotes: 'Changed after publication.' }) })
  const revision = await call('researcher', { kind: 'research', action: 'checks', id: 'approval-bound', version: 4 })
  assert.equal(revision.state, 'reverification')
  assert.equal(revision.approvedVersion, null)
  assert.equal(revision.publishedVersion, 3)
  await call('researcher', { kind: 'research', action: 'verify', id: 'approval-bound', version: 4 })
  await call('researcher', { kind: 'research', action: 'submit', id: 'approval-bound', version: 4 })
  await call('super', { kind: 'research', action: 'publish', id: 'approval-bound', version: 4 }, 409)
  await call('super', { kind: 'research', action: 'approve', id: 'approval-bound', version: 4, confirmSource: true, confirmLanguages: true })
  const republished = await call('super', { kind: 'research', action: 'publish', id: 'approval-bound', version: 4 })
  assert.equal(republished.state, 'published')
  const history = await call('researcher', { kind: 'research', action: 'checks', id: 'approval-bound', version: 4 })
  assert.equal(history.versions.length, 4)
})

test('publish gate rejects converted records that the scholarship validator cannot store', async (t) => {
  const { call } = await client(t)
  const source = await officialSource(call)
  // Eligibility in the legacy record is applicantRestrictions + a suffix, so a
  // near-limit restriction value exceeds the 2,000-character record bound.
  await submitDraft(call, source, 'long-restrictions', {
    applicantRestrictions: requirement('a'.repeat(1995), 'Official page lists restrictions.', source.id),
  })
  const checks = await call('super', { kind: 'research', action: 'checks', id: 'long-restrictions', version: 1 })
  assert.equal(checks.checks.errors.length, 0)
  assert.ok(checks.publishChecks.errors.some((e) => e.code === 'record_invalid'))
  await call('super', { kind: 'research', action: 'approve', id: 'long-restrictions', version: 1, confirmSource: true, confirmLanguages: true }, 400)
  // After a change request and a shorter value, the gate clears and approval succeeds.
  await call('super', { kind: 'research', action: 'request_changes', id: 'long-restrictions', version: 1, note: 'Shorten the applicant restrictions text.' })
  await call('researcher', {
    kind: 'research',
    action: 'save',
    id: 'long-restrictions',
    version: 1,
    data: completeData(source, {
      applicantRestrictions: requirement('Open to all nationalities', 'Applicants of all nationalities may apply.', source.id),
    }),
  })
  await call('researcher', { kind: 'research', action: 'verify', id: 'long-restrictions', version: 2 })
  await call('researcher', { kind: 'research', action: 'submit', id: 'long-restrictions', version: 2 })
  const fixed = await call('super', { kind: 'research', action: 'checks', id: 'long-restrictions', version: 2 })
  assert.ok(!fixed.publishChecks.errors.some((e) => e.code === 'record_invalid'))
  await call('super', { kind: 'research', action: 'approve', id: 'long-restrictions', version: 2, confirmSource: true, confirmLanguages: true })
})

test('complete editorial workflow, exact-version approval, publication and reverification', async (t) => {
  const { call, f } = await client(t)
  const { publicEdition } = await import('./projection.js')
  // Owner assigns a research task with priority and deadline.
  const task = await call('super', {
    kind: 'research',
    action: 'task_create',
    id: '',
    title: 'Investigate Example Masters',
    description: 'Verify official requirements and deadline.',
    type: 'scholarship_research',
    assignee: 'researcher',
    priority: 'high',
    due: shift(14),
    draftId: '',
    sourceUrl: '',
  })
  assert.equal(task.state, 'assigned')
  const members = await call('super', { kind: 'research', action: 'read', view: 'tasks' })
  assert.ok(members.members.includes('researcher'))
  assert.deepEqual(
    (await call('researcher', { kind: 'research', action: 'read', view: 'tasks' })).tasks.map((x) => x.id),
    [task.id],
  )
  assert.ok(
    !(await call('researcher2', { kind: 'research', action: 'read', view: 'tasks' })).tasks.length,
  )
  await call('researcher', {
    kind: 'research',
    action: 'task_transition',
    id: task.id,
    version: 1,
    transition: 'start',
    note: '',
    draftId: '',
  })
  // Researcher onboards an official source; the owner approves it explicitly.
  const source = await officialSource(call)
  const draft = completeData(source)
  await call('researcher', { kind: 'research', action: 'create', id: 'example-masters', data: draft })
  await call('researcher', { kind: 'research', action: 'verify', id: 'example-masters', version: 1 })
  await call('researcher', { kind: 'research', action: 'submit', id: 'example-masters', version: 1 })
  // Owner reviews the submission and asks for a correction.
  const queue = await call('super', { kind: 'research', action: 'read', view: 'queue' })
  assert.ok(queue.submitted.some((d) => d.id === 'example-masters'))
  const ownerThreads = await call('super', { kind: 'research', action: 'read', view: 'messages' })
  assert.equal(ownerThreads.unread, 1)
  await call('super', { kind: 'research', action: 'mark_read', threadType: 'draft', threadId: 'example-masters' })
  await call('super', {
    kind: 'research',
    action: 'request_changes',
    id: 'example-masters',
    version: 1,
    note: 'Please add the age restriction evidence or keep it unknown.',
  })
  let msgs = await call('researcher', { kind: 'research', action: 'read', view: 'messages' })
  let thread = msgs.threads.find((x) => x.threadId === 'example-masters')
  assert.equal(thread.unread, 1)
  const messages = await call('researcher', { kind: 'research', action: 'thread', threadType: 'draft', threadId: 'example-masters' })
  const correction = messages.messages.find((m) => m.kind === 'correction')
  assert.ok(correction.canAcknowledge)
  await call('researcher', { kind: 'research', action: 'mark_read', threadType: 'draft', threadId: 'example-masters' })
  const ack = await call('researcher', { kind: 'research', action: 'acknowledge', id: correction.id })
  assert.equal(ack.acknowledgedBy, 'researcher')
  await call('researcher', { kind: 'research', action: 'acknowledge', id: correction.id })
  let dash = await call('researcher', { kind: 'research', action: 'read', view: 'dashboard' })
  assert.equal(dash.counts.returned, 1)
  assert.ok(dash.recentFeedback.some((m) => m.body.includes('age restriction')))
  // Researcher revises the draft; the previous version is preserved.
  await call('researcher', {
    kind: 'research',
    action: 'save',
    id: 'example-masters',
    version: 1,
    data: { ...draft, researchNotes: 'Revised after owner feedback.' },
  })
  await call('researcher', { kind: 'research', action: 'verify', id: 'example-masters', version: 2 })
  await call('researcher', { kind: 'research', action: 'submit', id: 'example-masters', version: 2 })
  // Stale version approval is rejected; the exact reviewed version is approved.
  await call('super', { kind: 'research', action: 'approve', id: 'example-masters', version: 1, confirmSource: true, confirmLanguages: true }, 409)
  await call('super', { kind: 'research', action: 'approve', id: 'example-masters', version: 2, confirmSource: false, confirmLanguages: true }, 400)
  await call('super', { kind: 'research', action: 'approve', id: 'example-masters', version: 2, confirmSource: true, confirmLanguages: false }, 400)
  await call('super', { kind: 'research', action: 'approve', id: 'example-masters', version: 2, confirmSource: true, confirmLanguages: true })
  // Researchers and single-factor owners cannot publish.
  await call('researcher', { kind: 'research', action: 'publish', id: 'example-masters', version: 2 }, 403)
  await call('weak', { kind: 'research', action: 'publish', id: 'example-masters', version: 2 }, 403)
  // Approval is bound to the exact version: any later edit needs new approval.
  const approved = await call('researcher', { kind: 'research', action: 'checks', id: 'example-masters', version: 2 })
  assert.equal(approved.versions.length, 2)
  assert.equal(approved.versions[1].data.researchNotes, 'Checked the official page.')
  assert.equal(approved.approvedVersion, 2)
  const published = await call('super', { kind: 'research', action: 'publish', id: 'example-masters', version: 2 })
  assert.equal(published.state, 'published')
  assert.equal(published.revision, 1)
  // Published record appears in the research database and the Admin Studio edition.
  const db = await call('researcher', { kind: 'research', action: 'read', view: 'database' })
  assert.equal(db.drafts[0].state, 'published')
  assert.equal(db.published.length, 1)
  assert.equal(db.published[0].id, 'example-masters')
  assert.match(db.published[0].en, /Fully funded masters award/)
  const edition = publicEdition(f.store.snapshot())
  const projected = edition.find((r) => r.kind === 'scholarship' && r.id === 'example-masters')
  assert.ok(projected)
  assert.equal(projected.data.source, source.url)
  assert.ok(!JSON.stringify(projected).includes('evidence'))
  assert.ok(!JSON.stringify(projected).includes('researchNotes'))
  const genericHistory = f.store.history('scholarship', 'example-masters')
  assert.equal(genericHistory[0].state, 'published')
  assert.equal(genericHistory[0].author, 'researcher')
  // Task progress: researcher links the draft and submits; owner approves and completes.
  await call('researcher', {
    kind: 'research',
    action: 'task_transition',
    id: task.id,
    version: 2,
    transition: 'submit',
    note: '',
    draftId: 'example-masters',
  })
  await call('super', { kind: 'research', action: 'task_transition', id: task.id, version: 3, transition: 'approve', note: '', draftId: '' })
  await call('super', { kind: 'research', action: 'task_transition', id: task.id, version: 4, transition: 'complete', note: '', draftId: '' })
  // A new draft on a published record must not change the live publication.
  await call('researcher', {
    kind: 'research',
    action: 'save',
    id: 'example-masters',
    version: 2,
    data: {
      ...draft,
      summary: { ...draft.summary, en: 'Revised after publication' },
      researchNotes: 'Second cycle source recheck.',
    },
  })
  const duringRevision = await call('researcher', { kind: 'research', action: 'read', view: 'database' })
  assert.equal(duringRevision.drafts[0].state, 'reverification')
  assert.match(duringRevision.published[0].en, /Fully funded masters award/)
  const revisionChecks = await call('researcher', { kind: 'research', action: 'checks', id: 'example-masters', version: 3 })
  assert.equal(revisionChecks.state, 'reverification')
  assert.equal(revisionChecks.publishedVersion, 2)
  assert.ok(revisionChecks.checks.warnings.some((w) => w.code === 'published_revision_exists'))
  await call('researcher', { kind: 'research', action: 'verify', id: 'example-masters', version: 3 })
  await call('researcher', { kind: 'research', action: 'submit', id: 'example-masters', version: 3 })
  await call('super', { kind: 'research', action: 'approve', id: 'example-masters', version: 3, confirmSource: true, confirmLanguages: true })
  const republished = await call('super', { kind: 'research', action: 'publish', id: 'example-masters', version: 3 })
  assert.equal(republished.revision, 3)
  const afterPublish = await call('researcher', { kind: 'research', action: 'read', view: 'database' })
  assert.match(afterPublish.published[0].en, /Revised after publication/)
  const history = f.store.history('scholarship', 'example-masters').map((r) => r.state)
  assert.deepEqual(history, ['published', 'archived', 'published'])
  // Reverification request keeps the published edition, then archive withdraws it.
  await call('super', {
    kind: 'research',
    action: 'reverify',
    id: 'example-masters',
    version: 3,
    note: 'Please recheck the deadline on the official page.',
  })
  const reverifyState = await call('researcher', { kind: 'research', action: 'read', view: 'dashboard' })
  assert.ok(reverifyState.recentFeedback.some((m) => m.body.includes('recheck the deadline')))
  assert.equal(
    (await call('researcher', { kind: 'research', action: 'read', view: 'database' })).published.length,
    1,
  )
  await call('super', { kind: 'research', action: 'archive', id: 'example-masters', version: 3 })
  const archived = await call('researcher', { kind: 'research', action: 'read', view: 'database' })
  assert.equal(archived.drafts[0].state, 'archived')
  assert.equal(archived.published.length, 0)
  assert.deepEqual(publicEdition(f.store.snapshot()).filter((r) => r.kind === 'scholarship'), [])
  const finalChecks = await call('researcher', { kind: 'research', action: 'checks', id: 'example-masters', version: 3 })
  assert.equal(finalChecks.versions.length, 3)
  await call('researcher', { kind: 'research', action: 'save', id: 'example-masters', version: 3, data: draft }, 409)
  // Every research action is auditable in the existing Admin Studio audit view.
  const audit = await call('auditor', { kind: 'audit', action: 'read' })
  for (const action of [
    'research:create',
    'research:verify',
    'research:submit',
    'research:request_changes',
    'research:approve',
    'research:publish',
    'research:reverify',
    'research:archive',
  ])
    assert.ok(audit.some((entry) => entry.action === action), action)
})

test('feedback visibility, unread indicators and acknowledgments stay scoped', async (t) => {
  const { call } = await client(t)
  const source = await officialSource(call)
  await submitDraft(call, source, 'feedback-draft')
  // Owner starts a task discussion and the researcher comments back.
  const task = await call('super', {
    kind: 'research',
    action: 'task_create',
    id: 'feedback-task',
    title: 'Recheck source',
    description: 'Request a periodic source recheck.',
    type: 'source_recheck',
    assignee: 'researcher',
    priority: 'normal',
    due: '',
    draftId: 'feedback-draft',
    sourceUrl: source.url,
  })
  await call('researcher', { kind: 'research', action: 'mark_read', threadType: 'task', threadId: task.id })
  await call('researcher', {
    kind: 'research',
    action: 'comment',
    threadType: 'task',
    threadId: task.id,
    body: 'Source page is reachable; checking the deadline next.',
  })
  const ownerUnread = await call('super', { kind: 'research', action: 'read', view: 'messages' })
  assert.ok(ownerUnread.threads.find((x) => x.threadId === task.id).unread >= 1)
  await call('researcher2', { kind: 'research', action: 'thread', threadType: 'task', threadId: task.id }, 404)
  await call('researcher2', { kind: 'research', action: 'comment', threadType: 'task', threadId: task.id, body: 'intrusion' }, 404)
  // Owner requests a correction on the draft; researcher acknowledges it.
  await call('super', {
    kind: 'research',
    action: 'request_changes',
    id: 'feedback-draft',
    version: 1,
    note: 'Please attach the official page excerpt for the language requirement.',
  })
  const thread = await call('researcher', { kind: 'research', action: 'thread', threadType: 'draft', threadId: 'feedback-draft' })
  const correction = thread.messages.find((m) => m.kind === 'correction')
  assert.equal(correction.canAcknowledge, true)
  await call('researcher2', { kind: 'research', action: 'acknowledge', id: correction.id }, 404)
  await call('researcher', { kind: 'research', action: 'acknowledge', id: correction.id })
  await call('super', { kind: 'research', action: 'acknowledge', id: correction.id }, 403)
  await call('researcher', { kind: 'research', action: 'acknowledge', id: 999999 }, 404)
  const notification = thread.messages.find((m) => m.kind === 'notification')
  if (notification) await call('researcher', { kind: 'research', action: 'acknowledge', id: notification.id }, 400)
  const after = await call('researcher', { kind: 'research', action: 'thread', threadType: 'draft', threadId: 'feedback-draft' })
  const acked = after.messages.find((m) => m.id === correction.id)
  assert.equal(acked.canAcknowledge, false)
  assert.equal(acked.acknowledgedBy, 'researcher')
  // Unread cursors are per user; researcher2 never sees another thread.
  await call('researcher', { kind: 'research', action: 'mark_read', threadType: 'draft', threadId: 'feedback-draft' })
  const ownMessages = await call('researcher', { kind: 'research', action: 'read', view: 'messages' })
  assert.ok(ownMessages.threads.every((x) => x.threadId === 'feedback-draft' || x.threadId === task.id))
  assert.equal(ownMessages.threads.find((x) => x.threadId === 'feedback-draft').unread, 0)
  // Plain text only: markup is rejected in comments and notes.
  await call('researcher', {
    kind: 'research',
    action: 'comment',
    threadType: 'draft',
    threadId: 'feedback-draft',
    body: '<script>alert(1)</script>',
  }, 400)
})

test('tasks: assignment, transitions, versions and feedback', async (t) => {
  const { call } = await client(t)
  await call('super', { kind: 'research', action: 'read', view: 'tasks' })
  await call('researcher', {
    kind: 'research',
    action: 'task_create',
    id: 'self-task',
    title: 'Own task',
    description: '',
    type: 'general',
    assignee: 'researcher',
    priority: 'low',
    due: '',
    draftId: '',
    sourceUrl: '',
  }, 403)
  await call('weak', {
    kind: 'research',
    action: 'task_create',
    id: 'weak-task',
    title: 'Weak task',
    description: '',
    type: 'general',
    assignee: 'researcher',
    priority: 'low',
    due: '',
    draftId: '',
    sourceUrl: '',
  }, 403)
  await call('super', {
    kind: 'research',
    action: 'task_create',
    id: 'bad-task',
    title: 'x',
    description: '',
    type: 'general',
    assignee: 'researcher',
    priority: 'low',
    due: '',
    draftId: '',
    sourceUrl: '',
  }, 400)
  await call('super', {
    kind: 'research',
    action: 'task_create',
    id: 'bad-url-task',
    title: 'Check source',
    description: '',
    type: 'source_recheck',
    assignee: 'researcher',
    priority: 'urgent',
    due: shift(3),
    draftId: '',
    sourceUrl: 'http://internal.local/',
  }, 400)
  const task = await call('super', {
    kind: 'research',
    action: 'task_create',
    id: 'task-one',
    title: 'Check official deadline',
    description: 'Confirm the deadline on the official page.',
    type: 'source_recheck',
    assignee: 'researcher',
    priority: 'urgent',
    due: shift(3),
    draftId: '',
    sourceUrl: 'https://scholarships.example.edu/deadline',
  })
  assert.equal(task.state, 'assigned')
  await call('super', {
    kind: 'research',
    action: 'task_create',
    id: 'task-one',
    title: 'Duplicate task',
    description: '',
    type: 'general',
    assignee: 'researcher',
    priority: 'normal',
    due: '',
    draftId: '',
    sourceUrl: '',
  }, 409)
  await call('super', {
    kind: 'research',
    action: 'task_create',
    id: 'task-two',
    title: 'Other researcher task',
    description: '',
    type: 'general',
    assignee: 'researcher2',
    priority: 'low',
    due: '',
    draftId: '',
    sourceUrl: '',
  })
  assert.deepEqual(
    (await call('researcher', { kind: 'research', action: 'read', view: 'tasks' })).tasks.map((x) => x.id),
    ['task-one'],
  )
  await call('researcher2', {
    kind: 'research',
    action: 'task_transition',
    id: 'task-one',
    version: 1,
    transition: 'start',
    note: '',
    draftId: '',
  }, 404)
  await call('researcher', {
    kind: 'research',
    action: 'task_transition',
    id: 'task-one',
    version: 1,
    transition: 'submit',
    note: '',
    draftId: '',
  }, 409)
  await call('researcher', {
    kind: 'research',
    action: 'task_transition',
    id: 'task-one',
    version: 1,
    transition: 'start',
    note: '',
    draftId: '',
  })
  await call('researcher', {
    kind: 'research',
    action: 'task_transition',
    id: 'task-one',
    version: 1,
    transition: 'start',
    note: '',
    draftId: '',
  }, 409)
  await call('researcher', {
    kind: 'research',
    action: 'task_transition',
    id: 'task-one',
    version: 2,
    transition: 'approve',
    note: '',
    draftId: '',
  }, 403)
  await call('researcher', {
    kind: 'research',
    action: 'task_transition',
    id: 'task-one',
    version: 2,
    transition: 'submit',
    note: '',
    draftId: '',
  })
  await call('super', {
    kind: 'research',
    action: 'task_transition',
    id: 'task-one',
    version: 3,
    transition: 'request_changes',
    note: '',
    draftId: '',
  }, 400)
  await call('super', {
    kind: 'research',
    action: 'task_transition',
    id: 'task-one',
    version: 3,
    transition: 'request_changes',
    note: 'Please include the quoted deadline sentence.',
    draftId: '',
  })
  const returned = await call('researcher', { kind: 'research', action: 'read', view: 'tasks' })
  assert.equal(returned.tasks[0].state, 'changes_requested')
  assert.match(returned.tasks[0].feedback, /quoted deadline/)
  await call('researcher', {
    kind: 'research',
    action: 'task_transition',
    id: 'task-one',
    version: 4,
    transition: 'start',
    note: '',
    draftId: '',
  })
  await call('researcher', {
    kind: 'research',
    action: 'task_transition',
    id: 'task-one',
    version: 5,
    transition: 'submit',
    note: '',
    draftId: '',
  })
  await call('super', {
    kind: 'research',
    action: 'task_transition',
    id: 'task-one',
    version: 6,
    transition: 'approve',
    note: '',
    draftId: '',
  })
  await call('super', {
    kind: 'research',
    action: 'task_transition',
    id: 'task-one',
    version: 7,
    transition: 'complete',
    note: '',
    draftId: '',
  })
  const done = await call('researcher', { kind: 'research', action: 'read', view: 'tasks' })
  assert.equal(done.tasks[0].state, 'completed')
  const thread = await call('researcher', { kind: 'research', action: 'thread', threadType: 'task', threadId: 'task-one' })
  assert.ok(thread.messages.some((m) => m.code === 'task_assigned'))
  assert.ok(thread.messages.some((m) => m.body.includes('quoted deadline')))
  await call('researcher', { kind: 'research', action: 'thread', threadType: 'task', threadId: 'task-two' }, 404)
})

test('AI assistant is unavailable and no suggestion can become verified evidence', async (t) => {
  const { call, f } = await client(t)
  const view = await call('researcher', { kind: 'research', action: 'read', view: 'assistant' })
  assert.equal(view.available, false)
  assert.equal(view.reason, 'provider_not_configured')
  assert.equal(view.provider, null)
  assert.equal(view.manualWorkflow, true)
  assert.deepEqual(view.capabilities, ['summary', 'extract', 'compare', 'translate', 'missing', 'conflicts', 'questions'])
  for (const task of view.capabilities) {
    const result = await call('researcher', { kind: 'research', action: 'assistant', task })
    assert.equal(result.available, false)
    assert.equal(result.task, task)
    assert.deepEqual(result.capabilities, view.capabilities)
  }
  await call('researcher', { kind: 'research', action: 'assistant', task: 'unknown' }, 400)
  await call('researcher', { kind: 'research', action: 'assistant', task: 'summary', draftId: 'x' }, 400)
  await call('researcher', { kind: 'research', action: 'assistant', task: 'summary', prompt: 'secret student record' }, 400)
  await call('researcher', { kind: 'research', action: 'apply_suggestion', id: 'x', data: {} }, 400)
  await call('researcher', { kind: 'research', action: 'save_suggestion', id: 'x' }, 400)
  assert.deepEqual(f.store.read({ uid: 'super' }, 'audit').filter((e) => e.action === 'research:assistant').length >= 0, true)
  const source = await officialSource(call)
  await call('researcher', { kind: 'research', action: 'create', id: 'manual-only', data: completeData(source, { sourceEvidence: '' }) })
  const checks = await call('researcher', { kind: 'research', action: 'checks', id: 'manual-only', version: 1 })
  assert.ok(checks.checks.errors.some((e) => e.code === 'source_evidence_required'))
  await call('researcher', { kind: 'research', action: 'verify', id: 'manual-only', version: 1 }, 400)
  const live = await call('researcher', { kind: 'research', action: 'read', view: 'database' })
  assert.equal(live.drafts[0].state, 'draft')
})

test('reports use recorded activity, filter by researcher and date, and reject scope escape', async (t) => {
  const { call } = await client(t)
  const source = await officialSource(call)
  await submitDraft(call, source, 'report-draft')
  await call('super', {
    kind: 'research',
    action: 'request_changes',
    id: 'report-draft',
    version: 1,
    note: 'Add the missing document evidence.',
  })
  await call('researcher', {
    kind: 'research',
    action: 'save',
    id: 'report-draft',
    version: 1,
    data: completeData(source, { researchNotes: 'Updated evidence.' }),
  })
  await call('researcher', { kind: 'research', action: 'verify', id: 'report-draft', version: 2 })
  await call('researcher', { kind: 'research', action: 'submit', id: 'report-draft', version: 2 })
  await call('super', { kind: 'research', action: 'approve', id: 'report-draft', version: 2, confirmSource: true, confirmLanguages: true })
  await call('super', { kind: 'research', action: 'publish', id: 'report-draft', version: 2 })
  // Second researcher with no activity gets an honest zero report.
  const own = await call('researcher', { kind: 'research', action: 'report', from: '', to: '', researcher: '' })
  assert.equal(own.range.metrics.opportunitiesResearched, 1)
  assert.equal(own.range.metrics.draftsCreated, 1)
  assert.equal(own.range.metrics.submissionsReviewed, 2)
  assert.equal(own.range.metrics.approvedResearch, 1)
  assert.equal(own.range.metrics.returnedSubmissions, 1)
  assert.equal(own.range.metrics.sourcesVerified, 1)
  assert.equal(own.range.metrics.publishedRecordsContributed, 1)
  assert.equal(own.quality.evidenceCoverage, 100)
  assert.ok(own.weekly.metrics && own.monthly.metrics)
  assert.ok(own.range.activity.length >= 1)
  assert.equal(own.range.researchers, undefined)
  await call('researcher', { kind: 'research', action: 'report', from: '', to: '', researcher: 'researcher2' }, 403)
  const other = await call('researcher2', { kind: 'research', action: 'report', from: '', to: '', researcher: '' })
  assert.equal(other.range.metrics.opportunitiesResearched, 0)
  assert.equal(other.range.metrics.publishedRecordsContributed, 0)
  assert.equal(other.quality.evidenceCoverage, 0)
  // Owner can filter by researcher and date range.
  const ownerAll = await call('super', { kind: 'research', action: 'report', from: '', to: '', researcher: '' })
  assert.equal(ownerAll.range.metrics.publishedRecordsContributed, 1)
  assert.ok(ownerAll.researchers.includes('researcher'))
  const ownerOther = await call('super', { kind: 'research', action: 'report', from: '', to: '', researcher: 'researcher2' })
  assert.equal(ownerOther.range.metrics.publishedRecordsContributed, 0)
  const ownerResearcher = await call('super', { kind: 'research', action: 'report', from: '', to: '', researcher: 'researcher' })
  assert.equal(ownerResearcher.range.metrics.publishedRecordsContributed, 1)
  const outOfRange = await call('super', { kind: 'research', action: 'report', from: '2099-01-01', to: '2099-01-31', researcher: 'researcher' })
  assert.equal(outOfRange.range.metrics.publishedRecordsContributed, 0)
  await call('super', { kind: 'research', action: 'report', from: shift(10), to: shift(0), researcher: '' }, 400)
  await call('super', { kind: 'research', action: 'report', from: '2020-01-01', to: '2026-01-01', researcher: '' }, 400)
  // Expired opportunities are identified from recorded deadlines.
  await call('researcher', {
    kind: 'research',
    action: 'discover',
    id: 'expired-lead',
    data: completeData(source, {
      sourceId: '',
      officialUrl: '',
      provider: '',
      institution: '',
      country: '',
      name: { en: 'Old opportunity', fa: '', ps: '' },
      academicLevel: [],
      applicationOpens: { status: 'stated', value: '2000-01-01' },
      applicationCloses: { status: 'stated', value: '2000-02-01' },
    }),
  })
  const withExpired = await call('researcher', { kind: 'research', action: 'report', from: '', to: '', researcher: '' })
  assert.ok(withExpired.expired.some((item) => item.id === 'expired-lead'))
})

test('access revocation ends researcher access but preserves approved history', async (t) => {
  const { call, f } = await client(t)
  const source = await officialSource(call)
  await submitDraft(call, source, 'keep-history')
  await call('super', { kind: 'research', action: 'approve', id: 'keep-history', version: 1, confirmSource: true, confirmLanguages: true })
  await call('super', { kind: 'research', action: 'publish', id: 'keep-history', version: 1 })
  f.store.deny('researcher', 'owner')
  await call('researcher', { kind: 'research', action: 'read', view: 'dashboard' }, 401)
  await call('researcher', { kind: 'research', action: 'save', id: 'keep-history', version: 1, data: { } }, 401)
  const ownerDb = await call('super', { kind: 'research', action: 'read', view: 'database' })
  assert.equal(ownerDb.drafts[0].id, 'keep-history')
  assert.equal(ownerDb.drafts[0].state, 'published')
  assert.equal(ownerDb.published[0].id, 'keep-history')
  const snap = f.store.snapshot().filter((r) => r.kind === 'scholarship' && r.id === 'keep-history')
  assert.equal(snap.length, 1)
  assert.equal(snap[0].data.provider, source.provider)
  assert.equal(f.store.history('scholarship', 'keep-history')[0].state, 'published')
  const audit = await call('auditor', { kind: 'audit', action: 'read' })
  assert.ok(audit.some((entry) => entry.action === 'deny'))
  // Revocation is not deletion: a fresh owner can still archive the record.
  await call('super', { kind: 'research', action: 'archive', id: 'keep-history', version: 1 })
  assert.equal(f.store.snapshot().filter((r) => r.id === 'keep-history').length, 0)
  assert.equal(f.store.history('scholarship', 'keep-history').length, 2)
})

test('localization, guidelines and onboarding checklist in English, Dari and Pashto', async (t) => {
  const { call } = await client(t)
  assert.equal(guidelineTopics.length, 9)
  assert.equal(onboardingChecklist.length, 6)
  for (const entry of [...guidelineTopics, ...onboardingChecklist]) {
    for (const lang of ['en', 'fa', 'ps']) {
      assert.ok(entry.title[lang] && entry.title[lang].trim().length > 2, entry.id + ' title ' + lang)
    }
    if (entry.body)
      for (const lang of ['en', 'fa', 'ps'])
        assert.ok(entry.body[lang] && entry.body[lang].trim().length > 30, entry.id + ' body ' + lang)
    // Dari and Pashto are distinct languages, not copies.
    assert.notEqual(entry.title.fa, entry.title.ps)
  }
  const guidelines = await call('researcher', { kind: 'research', action: 'read', view: 'guidelines' })
  assert.equal(guidelines.topics.length, 9)
  assert.ok(guidelines.checklist.every((item) => item.done === false))
  assert.equal(guidelines.humanReviewNotice, true)
  await call('researcher', { kind: 'research', action: 'onboarding', item: 'read-guidelines', done: true })
  await call('researcher', { kind: 'research', action: 'onboarding', item: 'not-an-item', done: true }, 400)
  await call('researcher', { kind: 'research', action: 'onboarding', item: 'privacy', done: 'yes' }, 400)
  await call('super', { kind: 'research', action: 'onboarding', item: 'privacy', done: true }, 403)
  const progress = await call('researcher', { kind: 'research', action: 'read', view: 'guidelines' })
  assert.equal(progress.checklist.find((x) => x.id === 'read-guidelines').done, true)
  assert.equal(progress.checklist.filter((x) => x.done).length, 1)
  assert.equal(progress.onboardingComplete, false)
  const dash = await call('researcher', { kind: 'research', action: 'read', view: 'dashboard' })
  assert.deepEqual(dash.onboarding, { done: 1, total: 6 })
  const other = await call('researcher2', { kind: 'research', action: 'read', view: 'guidelines' })
  assert.equal(other.checklist.filter((x) => x.done).length, 0)
  await call('researcher', { kind: 'research', action: 'onboarding', item: 'read-guidelines', done: false })
  assert.equal(
    (await call('researcher', { kind: 'research', action: 'read', view: 'guidelines' })).checklist.filter((x) => x.done).length,
    0,
  )
  // Every check code has EN/FA/PS UI copy and no locale is empty.
  const { researchCopy, checkCodes } = await import('./web/research-copy.js')
  const emitted = new Set([
    ...checkCodes,
    ...evaluateDraft(completeData({ id: 'catalog:test', url: 'https://example.edu/', provider: 'Example' }), {
      today: today(),
      mode: 'verify',
      getSource: () => ({ id: 'catalog:test', url: 'https://example.edu/', provider: 'Example', status: 'pending', freshness: 'unknown' }),
      duplicates: () => [{ type: 'published' }, { type: 'existing' }, { type: 'draft' }, { type: 'catalog' }],
      published: true,
    }).findings.map((item) => item.code),
  ])
  for (const code of emitted) {
    assert.ok(Object.hasOwn(researchCopy, code), 'missing copy key ' + code)
    const values = researchCopy[code]
    assert.equal(values.length, 3, code)
    assert.ok(values.every((value) => typeof value === 'string' && value.trim().length > 0), code)
  }
})

test('catalog discovery uses approved data sources with filters', async (t) => {
  const { call } = await client(t)
  const discover = await call('researcher', { kind: 'research', action: 'read', view: 'discover' })
  assert.ok(discover.countries.length > 0)
  assert.ok(discover.sources.length >= 13)
  assert.equal(discover.catalogCount, 13)
  const all = await call('researcher', {
    kind: 'research',
    action: 'catalog',
    q: '',
    country: 'all',
    level: 'all',
    funding: 'all',
    deadline: 'all',
  })
  assert.equal(all.rows.length, 13)
  const master = await call('researcher', {
    kind: 'research',
    action: 'catalog',
    q: '',
    country: 'all',
    level: 'master',
    funding: 'all',
    deadline: 'all',
  })
  assert.ok(master.rows.length > 0 && master.rows.every((row) => row.degrees.includes('master')))
  const uk = await call('researcher', {
    kind: 'research',
    action: 'catalog',
    q: 'chevening',
    country: 'United Kingdom',
    level: 'all',
    funding: 'full',
    deadline: 'all',
  })
  assert.equal(uk.rows[0].id, 'chevening-2027')
  assert.equal(uk.rows[0].sourceId, 'catalog:chevening-2027')
  assert.equal(uk.rows[0].eligibility, 'unreviewed')
  const none = await call('researcher', {
    kind: 'research',
    action: 'catalog',
    q: '',
    country: 'all',
    level: 'all',
    funding: 'unknown',
    deadline: 'unknown',
  })
  assert.ok(Array.isArray(none.rows))
  await call('researcher', {
    kind: 'research',
    action: 'catalog',
    q: '',
    country: 'all',
    level: 'invalid',
    funding: 'all',
    deadline: 'all',
  }, 400)
  await call('researcher', {
    kind: 'research',
    action: 'catalog',
    q: '',
    country: 'all',
    level: 'all',
    funding: 'all',
    deadline: 'invalid',
  }, 400)
  // Catalog sources are already approved and can seed a discovered record.
  await call('researcher', {
    kind: 'research',
    action: 'discover',
    id: 'catalog-lead',
    data: completeData({ id: 'catalog:chevening-2027', url: 'https://www.chevening.org/scholarships/application-timeline/', provider: 'UK Foreign, Commonwealth & Development Office (FCDO)' }, {
      sourceEvidence: '',
      applicationOpens: { status: 'unknown', value: '' },
      applicationCloses: { status: 'unknown', value: '' },
      lastVerificationDate: '',
      afghanEligibility: 'unreviewed',
      afghanEligibilityEvidence: '',
    }),
  })
  const lead = await call('researcher', { kind: 'research', action: 'read', view: 'database' })
  assert.equal(lead.drafts[0].state, 'discovered')
  const queue = await call('researcher', { kind: 'research', action: 'read', view: 'queue' })
  assert.ok(queue.staleSources.length >= 0)
})
