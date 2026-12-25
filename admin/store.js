import { DatabaseSync } from 'node:sqlite'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import {
  researchScholarships,
  researchFreshness,
  researchSourceUrl,
  researchDeadlineOn,
} from '../src/research-catalog.js'
import { translations } from '../src/i18n.js'
import { fields, languages, contrast } from './schema.js'

export function requireThat(ok, status = 400) {
  if (!ok) throw Object.assign(Error('Rejected'), { status })
}
const today = () => new Date().toISOString().slice(0, 10)
const placeholders = (s) =>
  JSON.stringify((s.match(/\{[\w.]+\}/g) || []).sort())
const exact = (value, keys) =>
  value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  Object.keys(value).length === keys.length &&
  keys.every((key) => Object.hasOwn(value, key))

async function sanitizeImage(value) {
  requireThat(/^data:image\/png;base64,[\w+/=]+$/.test(value))
  const bytes = Buffer.from(value.split(',')[1], 'base64')
  requireThat(
    bytes.length >= 33 &&
      bytes.length <= 500000 &&
      bytes.subarray(0, 16).toString('hex') ===
        '89504e470d0a1a0a0000000d49484452',
  )
  const w = bytes.readUInt32BE(16),
    h = bytes.readUInt32BE(20)
  requireThat(
    w > 0 && h > 0 && w <= 2048 && h <= 2048 && !bytes.includes('acTL'),
  )
  const image = await loadImage(bytes).catch(() => null)
  requireThat(image?.width === w && image.height === h)
  const canvas = createCanvas(w, h)
  canvas.getContext('2d').drawImage(image, 0, 0)
  const clean = canvas.toBuffer('image/png')
  requireThat(clean.length <= 500000)
  return 'data:image/png;base64,' + clean.toString('base64')
}

function validate(kind, key, data, complete) {
  const schema = fields[kind]
  requireThat(exact(data, Object.keys(schema)))
  for (const [name, type] of Object.entries(schema)) {
    const v = data[name]
    requireThat(typeof v === 'string')
    if (type === 'file') continue
    requireThat(
      v.length <= 2000 &&
        !/[<>\u0000-\u0008\u202a-\u202e\u2066-\u2069]/.test(v),
    )
    if (!complete && languages.includes(name) && !v.trim()) continue
    requireThat(v.trim())
    if (Array.isArray(type)) requireThat(type.map(String).includes(v))
    else if (type.startsWith('#')) requireThat(/^#[0-9a-f]{6}$/i.test(v))
    else if (type === 'date') requireThat(researchDeadlineOn({ deadline: v }))
    else if (type === 'url')
      requireThat(researchSourceUrl(v) === v && !new URL(v).hash)
  }
  if (kind === 'theme') {
    for (const k of [
      'primary',
      'secondary',
      'accent',
      'text',
      'success',
      'error',
    ])
      requireThat(contrast(data[k], data.background) >= 4.5)
    requireThat(
      contrast(data.border, data.background) >= 3 &&
        contrast(data.button, '#ffffff') >= 4.5,
    )
  }
  if (kind === 'notice')
    requireThat(data.start <= data.end && (!complete || data.end >= today()))
  if (kind === 'translation') {
    requireThat(
      Object.hasOwn(translations.en, key) &&
        typeof translations.en[key] === 'string',
    )
    for (const lang of languages)
      if (data[lang])
        requireThat(
          placeholders(data[lang]) === placeholders(translations.en[key]),
        )
  }
  if (kind === 'scholarship' && complete) {
    requireThat(
      data.decision === 'source checked' &&
        data.deadline >= today() &&
        researchFreshness({
          lastCheckedAt: data.checked,
          lastCheckedBy: 'human_source_check',
        }) === 'fresh',
    )
  }
}

export function openStudio(path) {
  const db = new DatabaseSync(path)
  db.exec(`CREATE TABLE IF NOT EXISTS revisions(
 kind TEXT, id TEXT, version INTEGER, state TEXT, author TEXT, actor TEXT,
 time TEXT, data TEXT, PRIMARY KEY(kind,id,version));
 CREATE TABLE IF NOT EXISTS events(time TEXT, actor TEXT, action TEXT, resource TEXT);
 CREATE VIEW IF NOT EXISTS latest AS SELECT * FROM revisions r WHERE version=(
 SELECT max(version) FROM revisions WHERE kind=r.kind AND id=r.id);
 CREATE VIEW IF NOT EXISTS live AS SELECT * FROM revisions r WHERE state='published' AND version=(
 SELECT max(version) FROM revisions WHERE kind=r.kind AND id=r.id AND state IN ('published','archived'));`)
  const log = (actor, action, resource) =>
    db
      .prepare('INSERT INTO events VALUES(?,?,?,?)')
      .run(new Date().toISOString(), actor, action, resource)
  const rows = (sql, ...args) =>
    db
      .prepare(sql)
      .all(...args)
      .map((r) => ({ ...r, data: JSON.parse(r.data) }))
  function projected(r) {
    try {
      validate(r.kind, r.id, r.data, true)
    } catch {
      return false
    }
    return r.kind !== 'notice' || r.data.start <= today()
  }
  function read(user, kind) {
    if (kind === 'edition') {
      log(user.uid, 'read', 'edition')
      return rows('SELECT * FROM live ORDER BY time DESC')
        .filter(projected)
        .map(({ kind, id, data }) => ({ kind, id, data }))
    }
    log(user.uid, 'read', kind)
    if (kind === 'audit')
      return db
        .prepare('SELECT * FROM events ORDER BY rowid DESC LIMIT 100')
        .all()
    if (kind === 'report') {
      const live = rows("SELECT * FROM live WHERE kind='scholarship'").filter(
        projected,
      )
      return {
        active: live.length,
        deadlines: live.map((r) => r.data.deadline).sort(),
        archived: db
          .prepare(
            "SELECT count(*) n FROM latest WHERE kind='scholarship' AND state='archived'",
          )
          .get().n,
        pending: db
          .prepare(
            "SELECT kind,count(*) n FROM latest WHERE state IN ('draft','review') GROUP BY kind",
          )
          .all(),
        sources: researchScholarships.map((r) => ({
          id: r.id,
          freshness: researchFreshness(r),
          status: r.reviewStatus,
          deadline: r.deadline,
        })),
        activity: db
          .prepare(
            'SELECT substr(time,1,10) day,action,count(*) n FROM events GROUP BY day,action ORDER BY day DESC LIMIT 1000',
          )
          .all(),
        database: 'ok',
      }
    }
    return {
      records: rows('SELECT * FROM latest WHERE kind=? ORDER BY id', kind),
      published: rows('SELECT * FROM live WHERE kind=?', kind).filter(
        projected,
      ),
      originals: kind === 'translation' ? translations : undefined,
    }
  }
  async function change({ uid, role }, body) {
    const { kind, id, version, action } = body
    requireThat(
      typeof action === 'string' &&
        typeof kind === 'string' &&
        Object.hasOwn(fields, kind) &&
        /^[a-zA-Z0-9][\w.-]{0,79}$/.test(id) &&
        typeof id === 'string' &&
        Number.isSafeInteger(version),
    )
    const extras = {
      save: ['data'],
      submit: [],
      approve:
        kind === 'scholarship'
          ? ['confirmSource']
          : kind === 'translation'
            ? ['confirmLanguages']
            : [],
      publish: [],
      archive: [],
      rollback: ['from'],
    }
    requireThat(
      Object.hasOwn(extras, action) &&
        exact(body, ['kind', 'id', 'version', 'action', ...extras[action]]),
    )
    if (action === 'save' && kind === 'image') {
      requireThat(typeof body.data?.png === 'string')
      body.data.png = await sanitizeImage(body.data.png)
    }
    db.exec('BEGIN IMMEDIATE')
    try {
      const [old] = rows('SELECT * FROM latest WHERE kind=? AND id=?', kind, id)
      requireThat((old?.version ?? 0) === version, 409)
      if (kind === 'theme') requireThat(id === 'brand')
      if (action === 'approve' && kind === 'scholarship')
        requireThat(body.confirmSource === true)
      if (action === 'approve' && kind === 'translation')
        requireThat(body.confirmLanguages === true)
      const states = {
        save: 'draft',
        submit: 'review',
        approve: 'approved',
        publish: 'published',
        rollback: 'draft',
        archive: 'archived',
      }
      let data = old?.data,
        author = old?.author
      if (action === 'save') {
        data = body.data
        author = uid
      }
      if (action === 'rollback') {
        requireThat(Number.isSafeInteger(body.from) && body.from <= version)
        data = rows(
          "SELECT * FROM revisions WHERE kind=? AND id=? AND version=? AND state='published'",
          kind,
          id,
          body.from,
        )[0]?.data
        author = uid
      }
      if (action === 'submit')
        requireThat(old?.state === 'draft' && author === uid, 409)
      if (action === 'approve')
        requireThat(old?.state === 'review' && uid !== author, 403)
      if (action === 'publish') requireThat(old?.state === 'approved', 409)
      if (['approve', 'publish', 'archive'].includes(action))
        requireThat(role === 'super', 403)
      if (action === 'archive')
        requireThat(old && old.state !== 'archived', 409)
      if (action !== 'archive')
        validate(kind, id, data, !['save', 'rollback'].includes(action))
      if (kind === 'scholarship' && action !== 'archive') {
        requireThat(
          !db
            .prepare(
              "SELECT 1 FROM (SELECT * FROM latest WHERE state!='archived' UNION ALL SELECT * FROM live) WHERE kind=? AND id!=? AND json_extract(data,'$.source')=?",
            )
            .get(kind, id, data.source),
          409,
        )
      }
      db.prepare('INSERT INTO revisions VALUES(?,?,?,?,?,?,?,?)').run(
        kind,
        id,
        version + 1,
        states[action],
        author,
        uid,
        new Date().toISOString(),
        JSON.stringify(data),
      )
      log(uid, action, kind + '/' + id + '/' + (version + 1))
      db.exec('COMMIT')
      return { version: version + 1 }
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  return {
    read,
    change,
    log,
    close: () => db.close(),
    history: (kind, id) =>
      rows(
        'SELECT * FROM revisions WHERE kind=? AND id=? ORDER BY version DESC',
        kind,
        id,
      ),
  }
}
