import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture } from './fixture.js'
import { fields } from './schema.js'

async function client(t) {
  const f = await fixture()
  t.after(f.close)
  return async (user, body, status = 200, origin = f.origin) => {
    const response = await fetch(f.origin + '/api/studio', {
      method: 'POST',
      headers: {
        origin,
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
}
const data = {
  section: 'hero',
  order: '1',
  visible: 'yes',
  en: 'Hello',
  fa: 'سلام',
  ps: 'سلام',
}
const save = { action: 'save', kind: 'page', id: 'intro', version: 0, data }
test('verified role, origin, MFA, resource and freshness boundaries', async (t) => {
  const call = await client(t)
  for (const body of [
    { action: 'session' },
    save,
    { action: 'read', kind: 'page' },
    { action: 'history', kind: 'page', id: 'intro' },
    { action: 'lookup', kind: 'account', id: 'a' },
  ]) {
    for (const [user, status] of [
      ['', 401],
      ['invalid', 401],
      ['unverified', 403],
      ['student', 403],
    ])
      await call(user, body, status)
  }
  await call('super', save, 403, 'https://foreign.invalid')
  await call('stale', save, 403)
  await call('weak', { action: 'session' }, 403)
  const ownerSession = await call('super', { action: 'session' })
  assert.equal(ownerSession.kinds.length, 10)
  assert.ok(!ownerSession.kinds.includes('scholarship'))
  await call('translator', save, 403)
  await call('analyst', { action: 'history', kind: 'page', id: 'intro' }, 403)
  await call('content', { action: 'read', kind: 'audit' }, 403)
  await call('super', { ...save, role: 'super' }, 400)
  await call('content', { ...save, data: { ...data, en: '<script>' } }, 400)
  const lookup = { action: 'lookup', kind: 'account', id: 'a' }
  await call('weak', lookup, 403)
  await call('content', lookup, 403)
  assert.deepEqual(await call('support', lookup), {
    verified: true,
    disabled: false,
    created: '2026',
  })
  assert.ok(
    (await call('auditor', { kind: 'audit', action: 'read' })).some(
      (r) => r.action === 'lookup',
    ),
  )
})
test('independent review, atomic versions, active projection, rollback and archive', async (t) => {
  const call = await client(t)
  const transition = (action, version) => ({
    action,
    version,
    kind: 'page',
    id: 'intro',
  })
  const active = async () =>
    (await call('content', { kind: 'page', action: 'read' })).published
  await call('super', save)
  await call('content', save, 409)
  await call('super', transition('submit', 1))
  await call('super', transition('approve', 2), 403)
  await call('weak', transition('approve', 2), 403)
  await call('content', transition('approve', 2), 403)
  await call('second', transition('approve', 2))
  assert.equal((await active()).length, 0)
  await call('second', transition('publish', 3))
  assert.equal(
    (await call('super', { action: 'read', kind: 'edition' }))[0].data.en,
    'Hello',
  )
  await call('content', { ...save, version: 4, data: { ...data, en: 'later' } })
  assert.equal((await active())[0].data.en, 'Hello')
  await call('content', { ...transition('rollback', 5), from: 4 })
  const history = await call('content', {
    kind: 'page',
    action: 'history',
    id: 'intro',
  })
  assert.equal(history[0].data.en, 'Hello')
  assert.equal(history[0].state, 'draft')
  await call('super', transition('archive', 6))
  assert.deepEqual(await active(), [])
})
test('translation, image, contrast and closed legacy scholarship validation', async (t) => {
  const call = await client(t)
  const theme = Object.fromEntries(
    Object.entries(fields.theme).map(([k, v]) => [
      k,
      Array.isArray(v) ? String(v[0]) : v,
    ]),
  )
  await call(
    'content',
    {
      ...save,
      kind: 'theme',
      id: 'brand',
      data: { ...theme, text: theme.background },
    },
    400,
  )
  await call('content', { ...save, kind: 'theme', id: 'brand', data: theme })
  const text = { en: 'Hello', ps: '', fa: 'سلام' }
  await call(
    'translator',
    {
      ...save,
      kind: 'translation',
      id: 'brand',
      data: { ...text, en: '{new}' },
    },
    400,
  )
  await call('translator', {
    ...save,
    kind: 'translation',
    id: 'brand',
    data: text,
  })
  await call(
    'translator',
    { kind: 'translation', id: 'brand', action: 'submit', version: 1 },
    400,
  )
  await call(
    'content',
    {
      ...save,
      kind: 'image',
      data: { ...text, png: 'data:image/svg+xml,bad', usage: 'icon' },
    },
    400,
  )
  // Defense in depth: the legacy unstructured scholarship API is closed for
  // every role, including researcher, content, analyst and owner. Scholarship
  // publication belongs only to the research workflow in research.test.js.
  const row = Object.fromEntries(
    Object.keys(fields.scholarship).map((k) => [k, 'unknown']),
  )
  Object.assign(row, {
    decision: 'source checked',
    source: 'https://example.org/',
    checked: '2000-01-01',
    deadline: '2099-01-01',
  })
  for (const user of ['researcher', 'content', 'analyst', 'super']) {
    await call(user, { ...save, kind: 'scholarship', id: 'intro', data: row }, 403)
    await call(user, { kind: 'scholarship', action: 'read' }, 403)
  }
  for (const action of ['search', 'history']) {
    for (const user of ['researcher', 'super', 'analyst']) {
      const extra = action === 'search' ? { query: '', state: '', sort: 'deadline', page: 0 } : { id: 'intro' }
      await call(user, { kind: 'scholarship', action, ...extra }, 403)
    }
  }
  await call('super', { kind: 'scholarship', id: 'intro', action: 'submit', version: 1 }, 403)
})

test('published PNG is re-encoded, scheduled notices stay embargoed and writes are throttled', async (t) => {
  const call = await client(t)
  const { createCanvas } = await import('@napi-rs/canvas')
  const png =
    'data:image/png;base64,' +
    Buffer.concat([
      createCanvas(8, 8).toBuffer('image/png'),
      Buffer.from('discard me'),
    ]).toString('base64')
  const text = { en: 'BursYar', fa: 'بورس‌یار', ps: 'بورس‌یار' }
  for (const [kind, values] of Object.entries({
    image: { png, usage: 'icon' },
    notice: {
      start: '2099-01-01',
      end: '2099-02-01',
      category: 'maintenance',
      audience: 'everyone',
    },
  })) {
    await call('content', { ...save, kind, data: { ...values, ...text } })
    for (const [index, action] of ['submit', 'approve', 'publish'].entries()) {
      await call(index ? 'super' : 'content', {
        kind,
        id: 'intro',
        version: index + 1,
        action,
      })
    }
  }
  const edition = await call('super', { action: 'read', kind: 'edition' })
  assert.equal(edition.length, 1)
  assert.equal(edition[0].kind, 'image')
  assert.ok(
    !Buffer.from(edition[0].data.png.split(',')[1], 'base64').includes(
      'discard me',
    ),
  )
  for (let i = 0; i < 90; i++) await call('translator', { action: 'session' })
  await call('translator', { action: 'session' }, 429)
})

test('expired and revoked sessions never reach Studio data', async (t) => {
  const call = await client(t)
  for (const id of ['expired', 'revoked'])
    await call(id, { action: 'read', kind: 'edition' }, 401)
  const legacySearch = {
    action: 'search',
    kind: 'scholarship',
    state: '',
    query: '',
    sort: 'deadline',
    page: 0,
  }
  for (const user of ['researcher', 'content', 'super']) {
    await call(user, legacySearch, 403)
    await call(user, { ...legacySearch, sort: 'invalid' }, 403)
  }
  await call(
    'content',
    {
      action: 'save',
      kind: 'services',
      id: 'policy',
      version: 0,
      data: { model: 'disabled', ocr: 'disabled', extraction: 'disabled' },
    },
    403,
  )
})

test('hosting and Firebase emulator settings fail closed in normal runtime', async () => {
  const { checkRuntime } = await import('./runtime.js')
  for (const options of [
    { NODE_ENV: 'production' },
    { VERCEL: '1' },
    { RENDER: 'true' },
    { FIREBASE_AUTH_EMULATOR_HOST: 'localhost:9099' },
    { FIREBASE_PROJECT_ID: 'unapproved' },
  ])
    assert.throws(() =>
      checkRuntime({ FIREBASE_PROJECT_ID: 'demo-bursyar', ...options }),
    )
})

test('concurrent edits, daily allowlist, exclusive backup and restore preserve audit and emergency denial', async (t) => {
  const { mkdtempSync, statSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { copyVerified } = await import('./ops.mjs')
  const { openStudio } = await import('./store.js')
  const dir = mkdtempSync(join(tmpdir(), 'by-restore-')),
    source = join(dir, 'source'),
    backup = join(dir, 'copy'),
    restored = join(dir, 'restored')
  const a = openStudio(source),
    b = openStudio(source)
  t.after(() => {
    a.close()
    b.close()
  })
  const user = { uid: 'writer', role: 'content' }
  const results = await Promise.allSettled([
    a.change(user, save),
    b.change(user, save),
  ])
  assert.equal(results.filter((x) => x.status === 'fulfilled').length, 1)
  assert.equal(results.find((x) => x.status === 'rejected').reason.status, 409)
  a.deny('former', 'operator')
  assert.ok(b.blocked('former'))
  a.count('visit-en')
  assert.throws(() => a.count('arbitrary student input'))
  await copyVerified(source, backup)
  await assert.rejects(copyVerified(source, backup))
  assert.equal(statSync(backup).mode & 0o077, 0)
  await copyVerified(backup, restored)
  const recovered = openStudio(restored)
  t.after(() => recovered.close())
  assert.deepEqual(
    recovered.history('page', 'intro'),
    a.history('page', 'intro'),
  )
  assert.ok(recovered.blocked('former'))
  assert.equal(recovered.read(user, 'report').testActivity[0].n, 1)
  assert.ok(recovered.read(user, 'audit').some((e) => e.action === 'deny'))
})

test('public projection removes evidence, internal controls, student-only notices and authors', async () => {
  const { publicEdition } = await import('./projection.js')
  const records = publicEdition([
    { kind: 'services', data: {} },
    { kind: 'notice', data: { audience: 'students' } },
    {
      kind: 'scholarship',
      version: 7,
      author: 'internal',
      data: { en: 'Award', evidence: 'private' },
    },
  ])
  assert.equal(records.length, 1)
  assert.equal(records[0].version, 7)
  assert.equal(records[0].data.en, 'Award')
  assert.ok(
    !JSON.stringify(records).includes('private') &&
      !Object.hasOwn(records[0], 'author'),
  )
})

test('legacy unstructured scholarship mutation paths are closed for every role', async (t) => {
  const { researchScholarships } = await import('../src/research-catalog.js')
  const call = await client(t)
  const { provider, sourceUrl: source } = researchScholarships[0]
  const row = Object.fromEntries(
    Object.keys(fields.scholarship).map((k) => [k, 'unknown']),
  )
  Object.assign(row, {
    provider,
    source,
    decision: 'source checked',
    evidence: 'Synthetic test evidence for a reviewed listing.',
    checked: new Date().toISOString().slice(0, 10),
    deadline: '2099-01-01',
  })
  const base = { kind: 'scholarship', id: 'legacy-research' }
  for (const user of ['researcher', 'lead', 'super', 'analyst']) {
    await call(user, { ...base, data: row, action: 'save', version: 0 }, 403)
    await call(user, { ...base, action: 'submit', version: 1 }, 403)
    await call(user, { ...base, action: 'approve', version: 2, confirmSource: true }, 403)
    await call(user, { ...base, action: 'publish', version: 3 }, 403)
    await call(user, { ...base, action: 'archive', version: 4 }, 403)
    await call(user, { ...base, action: 'rollback', version: 5, from: 1 }, 403)
    await call(user, { kind: 'scholarship', action: 'search', query: provider, state: 'published', sort: 'deadline', page: 0 }, 403)
  }
  const edition = await call('super', { action: 'read', kind: 'edition' })
  assert.deepEqual(edition.filter((record) => record.kind === 'scholarship'), [])
})

test('backup compatibility accepts pre-research backups and rejects partial research schemas', async (t) => {
  const { DatabaseSync } = await import('node:sqlite')
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { copyVerified } = await import('./ops.mjs')
  const { openStudio } = await import('./store.js')
  const dir = mkdtempSync(join(tmpdir(), 'by-ops-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const core = `
    CREATE TABLE events(time TEXT, actor TEXT, action TEXT, resource TEXT);
    CREATE TABLE revisions(kind TEXT, id TEXT, version INTEGER, state TEXT, author TEXT, actor TEXT, time TEXT, data TEXT, PRIMARY KEY(kind,id,version));
    CREATE TABLE blocked(uid TEXT PRIMARY KEY);
    CREATE TABLE requests(id TEXT PRIMARY KEY, target TEXT, actor TEXT, operation TEXT, assignment TEXT, created INTEGER, state TEXT, snapshot TEXT);
    INSERT INTO events VALUES('2026-01-01T00:00:00.000Z','operator','backup','test');`
  const make = (name, extra = '') => {
    const file = join(dir, name)
    const db = new DatabaseSync(file)
    db.exec(core + extra)
    db.close()
    return file
  }
  // A backup made before the research tables existed remains restorable.
  await copyVerified(make('old.sqlite'), join(dir, 'restored-old.sqlite'))
  const oldStore = openStudio(join(dir, 'restored-old.sqlite'))
  try {
    assert.ok(oldStore.read({ uid: 'operator' }, 'audit').some((e) => e.action === 'backup'))
  } finally {
    oldStore.close()
  }
  // A partial set of research tables is rejected.
  await assert.rejects(
    copyVerified(make('partial.sqlite', ' CREATE TABLE research_drafts(id TEXT PRIMARY KEY);'), join(dir, 'restored-partial.sqlite')),
  )
  // A full current database with research tables and data restores.
  const full = join(dir, 'full.sqlite')
  const store = openStudio(full)
  store.log('writer', 'create', 'draft/sample')
  store.close()
  await copyVerified(full, join(dir, 'restored-full.sqlite'))
  const restored = openStudio(join(dir, 'restored-full.sqlite'))
  try {
    assert.ok(restored.read({ uid: 'writer' }, 'audit').some((e) => e.resource === 'draft/sample'))
  } finally {
    restored.close()
  }
})
test('active logo cannot be withdrawn, moved or replaced without approval', async (t) => {
  const call = await client(t)
  const { createCanvas } = await import('@napi-rs/canvas')
  const data = {
    usage: 'logo',
    png:
      'data:image/png;base64,' +
      createCanvas(3, 3).toBuffer('image/png').toString('base64'),
    en: 'Logo',
    fa: 'نشان',
    ps: 'نښان',
  }
  const kind = 'image'
  for (const id of ['first', 'second']) {
    await call('content', { kind, id, data, action: 'save', version: 0 })
    await call('content', { kind, id, action: 'submit', version: 1 })
    await call('super', { kind, id, action: 'approve', version: 2 })
    await call('super', { kind, id, action: 'publish', version: 3 })
    await call('super', { kind, id, action: 'archive', version: 4 }, 409)
    await call(
      'content',
      {
        kind,
        id,
        data: { ...data, usage: 'icon' },
        action: 'save',
        version: 4,
      },
      409,
    )
  }
  const result = await call('content', { kind, action: 'read' })
  assert.deepEqual(result.usage, [{ id: 'second', slot: 'logo' }])
  assert.equal(result.records[0].state, 'archived')
})
