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
test('translation, image, contrast, stale scholarship and duplicate validation', async (t) => {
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
  const row = Object.fromEntries(
    Object.keys(fields.scholarship).map((k) => [k, 'unknown']),
  )
  Object.assign(row, {
    decision: 'source checked',
    source: 'https://example.org/',
    checked: '2000-01-01',
    deadline: '2099-01-01',
  })
  await call('researcher', { ...save, kind: 'scholarship', data: row })
  await call(
    'researcher',
    { ...save, kind: 'scholarship', id: 'other', data: row },
    409,
  )
  await call(
    'researcher',
    { kind: 'scholarship', id: 'intro', action: 'submit', version: 1 },
    400,
  )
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
