import { randomUUID } from 'node:crypto'
import { groups } from './schema.js'

// Commands are available only to the separate loopback Auth emulator harness.
export function accounts(db, log, check) {
  db.exec(`CREATE TABLE IF NOT EXISTS blocked(uid TEXT PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS requests(id TEXT PRIMARY KEY, target TEXT, actor TEXT, operation TEXT, assignment TEXT, created INTEGER, state TEXT, snapshot TEXT)`)
  const blocked = (uid) =>
    !!db.prepare('SELECT 1 FROM blocked WHERE uid=?').get(uid)
  function deny(uid, actor) {
    db.exec('BEGIN IMMEDIATE')
    try {
      db.prepare('INSERT OR IGNORE INTO blocked VALUES(?)').run(uid)
      log(actor, 'deny', uid)
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  function summary(u) {
    return {
      uid: u.uid,
      verified: u.emailVerified,
      disabled: u.disabled,
      created: u.metadata.creationTime,
      role: u.customClaims?.studioRole ?? 'student',
      consent:
        typeof u.customClaims?.testConsent === 'boolean'
          ? u.customClaims.testConsent
          : null,
    }
  }
  async function operate({ uid, role }, body, auth) {
    const { action, id, operation, assignment } = body
    check(
      auth &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST === '127.0.0.1:9099' &&
        auth.app.options.projectId === 'demo-bursyar',
      503,
    )
    const count = Object.keys(body).length
    if (action === 'directory') {
      check(
        count === 4 &&
          typeof body.query === 'string' &&
          /^[\w-]{0,128}$/.test(body.query) &&
          typeof body.cursor === 'string' &&
          body.cursor.length <= 512,
      )
      log(uid, action, 'test-users')
      const page = await auth.listUsers(20, body.cursor || undefined)
      return {
        users: page.users
          .filter(
            (u) => u.uid.startsWith('test-') && u.uid.includes(body.query),
          )
          .map(summary),
        cursor: page.pageToken || '',
        pending: db
          .prepare(
            "SELECT id,target,operation,assignment FROM requests WHERE state='pending' AND created>? LIMIT 50",
          )
          .all(Date.now() - 900000),
      }
    }
    check(typeof id === 'string' && /^[\w-]{1,128}$/.test(id))
    const allowed = ['suspend', 'restore', 'role', 'delete']
    if (action === 'request') {
      check(
        count === 5 &&
          allowed.includes(operation) &&
          id.startsWith('test-') &&
          id !== uid,
        403,
      )
      check(typeof assignment === 'string', 400)
      check(
        operation === 'role'
          ? role === 'super' &&
              (assignment === 'student' || Object.hasOwn(groups, assignment))
          : assignment === '',
        403,
      )
      const target = summary(await auth.getUser(id))
      check(
        target.role !== 'super' &&
          (target.role === 'student' || role === 'super'),
        403,
      )
      check(
        !db
          .prepare(
            "SELECT 1 FROM requests WHERE target=? AND (state IN ('running','failed') OR (state='pending' AND created>?))",
          )
          .get(id, Date.now() - 900000),
        409,
      )
      const key = randomUUID()
      log(uid, 'request-' + operation, id)
      db.prepare("INSERT INTO requests VALUES(?,?,?,?,?,?,'pending',?)").run(
        key,
        id,
        uid,
        operation,
        assignment,
        Date.now(),
        JSON.stringify(target),
      )
      return { id: key }
    }
    check(role === 'super' && action === 'execute' && count === 3, 403)
    const r = db
      .prepare(
        "SELECT * FROM requests WHERE id=? AND state='pending' AND created>?",
      )
      .get(id, Date.now() - 900000)
    check(r && uid !== r.actor && uid !== r.target && !blocked(r.actor), 403)
    const [user, requester, reviewer] = await Promise.all(
      [r.target, r.actor, uid].map((id) => auth.getUser(id)),
    )
    const active = (u) => u.emailVerified && !u.disabled && !blocked(u.uid)
    check(
      active(reviewer) &&
        reviewer.customClaims?.studioRole === 'super' &&
        active(requester),
      403,
    )
    const sourceRole = requester.customClaims?.studioRole
    check(
      sourceRole === 'super' ||
        (sourceRole === 'support' &&
          r.operation !== 'role' &&
          !user.customClaims?.studioRole),
      403,
    )
    check(JSON.stringify(summary(user)) === r.snapshot, 409)
    check(
      db
        .prepare(
          "UPDATE requests SET state='running' WHERE id=? AND state='pending'",
        )
        .run(id).changes === 1,
      409,
    )
    try {
      log(uid, 'execute-' + r.operation, r.target)
      if (r.operation === 'delete') await auth.deleteUser(r.target)
      else {
        if (r.operation === 'role') {
          check(user.emailVerified && !user.disabled, 403)
          const claims = { ...user.customClaims }
          if (r.assignment === 'student') delete claims.studioRole
          else claims.studioRole = r.assignment
          await auth.setCustomUserClaims(r.target, claims)
        } else
          await auth.updateUser(r.target, {
            disabled: r.operation === 'suspend',
          })
        await auth.revokeRefreshTokens(r.target)
      }
      db.prepare("UPDATE requests SET state='done' WHERE id=?").run(id)
      log(uid, 'completed', id)
      return { ok: true }
    } catch (e) {
      db.prepare("UPDATE requests SET state='failed' WHERE id=?").run(id)
      log(uid, 'failed', id)
      throw e
    }
  }
  return { blocked, deny, operate }
}

// Bounded demo-only summary. Never export UIDs, contact details or sign-in logs.
export async function identityMetrics(auth) {
  if (
    !auth ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099' ||
    auth.app.options.projectId !== 'demo-bursyar'
  )
    return null
  const result = { registered: 0, verified: 0, recent: 0, days: [] }
  const days = new Map()
  let token
  for (let page = 0; page < 10; page++) {
    const batch = await auth.listUsers(100, token)
    for (const u of batch.users) {
      if (!u.uid.startsWith('test-')) continue
      result.registered++
      if (u.emailVerified) result.verified++
      if (Date.parse(u.metadata.lastSignInTime) >= Date.now() - 30 * 86400000)
        result.recent++
      const day = new Date(u.metadata.creationTime).toISOString().slice(0, 10)
      days.set(day, (days.get(day) || 0) + 1)
    }
    token = batch.pageToken
    if (!token) {
      result.days = Array.from(days, ([day, n]) => ({
        day,
        n,
        action: 'registered',
      }))
      return result
    }
  }
  return null
}
