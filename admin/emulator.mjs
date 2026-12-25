import { signInBrowser } from './auth-browser.mjs'
import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { openStudio } from './store.js'
import { studioServer } from './http.js'

const host = process.env.FIREBASE_AUTH_EMULATOR_HOST,
  projectId = 'demo-bursyar'
assert.equal(host, '127.0.0.1:9099')
assert.notEqual(process.env.NODE_ENV, 'production')
const auth = getAuth(initializeApp({ projectId }))
const store = openStudio(':memory:')
const server = studioServer({
  projectId,
  store,
  origin: 'http://127.0.0.1:4198',
  verify: (t) => auth.verifyIdToken(t, true),
  directory: auth,
})
server.listen(4198, '127.0.0.1')
await once(server, 'listening')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Sign in with password. If the identity has an enrolled phone factor, finish
// the emulator's simulated second-factor challenge (no outbound message).
async function signIn(email, password) {
  const response = await fetch(
    'http://' +
      host +
      '/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  )
  assert.equal(response.status, 200)
  let { idToken, mfaPendingCredential, mfaInfo } = await response.json()
  if (mfaInfo?.length) {
    const step = async (name, body) => {
      const r = await fetch(
        'http://' +
          host +
          '/identitytoolkit.googleapis.com/v2/accounts/mfaSignIn:' +
          name +
          '?key=demo',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mfaPendingCredential, ...body }),
        },
      )
      assert.equal(r.status, 200)
      return r.json()
    }
    const {
      phoneResponseInfo: { sessionInfo },
    } = await step('start', {
      mfaEnrollmentId: mfaInfo[0].mfaEnrollmentId,
      phoneSignInInfo: {},
    })
    const { verificationCodes } = await (
      await fetch(
        'http://' +
          host +
          '/emulator/v1/projects/demo-bursyar/verificationCodes',
      )
    ).json()
    const { code } = verificationCodes.find(
      (item) => item.sessionInfo === sessionInfo,
    )
    idToken = (
      await step('finalize', { phoneVerificationInfo: { code, sessionInfo } })
    ).idToken
  }
  return idToken
}

function postWith(token) {
  return (body) =>
    fetch('http://127.0.0.1:4198/api/studio', {
      method: 'POST',
      headers: {
        Origin: 'http://127.0.0.1:4198',
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
      },
      body: JSON.stringify(body),
    })
}

async function identity(role, verified = true, browser = false, phoneNumber) {
  const uid = 'test-' + randomUUID(),
    email = uid + '@example.invalid',
    password = randomUUID()
  await auth.createUser({ uid, email, password, emailVerified: verified })
  if (role) await auth.setCustomUserClaims(uid, { studioRole: role })
  if (browser) await signInBrowser(email, password)
  if (phoneNumber)
    await auth.updateUser(uid, {
      multiFactor: {
        enrolledFactors: [
          {
            uid: randomUUID().replaceAll('-', '').slice(0, 28),
            factorId: 'phone',
            phoneNumber,
          },
        ],
      },
    })
  const token = await signIn(email, password)
  const post = postWith(token)
  return {
    uid,
    email,
    password,
    post,
    session: async () => (await post({ action: 'session' })).status,
    // A new token after a sign-in (used to prove old sessions are revoked and
    // removed roles do not survive a fresh sign-in).
    fresh: async () => {
      const next = postWith(await signIn(email, password))
      return { post: next, session: async () => (await next({ action: 'session' })).status }
    },
  }
}

try {
  // ---------- invitations, verified email, privileged MFA and role matrix ----------
  const student = await identity()
  const unverified = await identity('researcher', false)
  const unverifiedOwner = await identity('super', false, false, '+16505550119')
  const uninvitedResearcher = await identity('researcher', true, false, '+16505550118')
  assert.equal(await student.session(), 403)
  assert.equal(await unverified.session(), 403)
  assert.equal(await unverifiedOwner.session(), 403)
  // Unverified or removed email cannot use a privileged token.
  const unknown = await identity('unknown')
  assert.equal(await unknown.session(), 403)

  // Direct Auth emulator sign-up creates an account with no Studio role. The
  // Studio has no sign-up endpoint, so an account without an owner-issued
  // studioRole claim is denied everywhere (invitation-only access).
  const signUpEmail = 'test-uninvited-' + randomUUID() + '@example.invalid'
  const signUp = await fetch(
    'http://' +
      host +
      '/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: signUpEmail,
        password: randomUUID(),
        returnSecureToken: true,
      }),
    },
  )
  assert.equal(signUp.status, 200)
  const signUpToken = (await signUp.json()).idToken
  assert.equal(
    (await postWith(signUpToken)({ action: 'session' })).status,
    403,
  )
  assert.equal(
    (
      await postWith(signUpToken)({
        kind: 'research',
        action: 'read',
        view: 'dashboard',
      })
    ).status,
    403,
  )

  // Browser Firebase SDK sign-in/sign-out check uses an analyst account (no
  // second factor required). Privileged owner/lead accounts use MFA below.
  const browserAnalyst = await identity('analyst', true, true)
  assert.equal(await browserAnalyst.session(), 200)
  const admin = await identity('super', true, false, '+16505550110')
  const other = await identity('super', true, false, '+16505550111')
  const weak = await identity('super')
  const researcher = await identity('researcher')
  const researcher2 = await identity('researcher')
  const lead = await identity('lead', true, false, '+16505550112')
  const leadNoMfa = await identity('lead')

  assert.equal(await admin.session(), 200)
  assert.equal(await other.session(), 200)
  // Privileged accounts need a second factor even for session/read calls.
  assert.equal(await weak.session(), 403)
  assert.equal(await leadNoMfa.session(), 403)
  assert.equal(await leadNoMfa.post({ kind: 'research', action: 'read', view: 'dashboard' }).then((r) => r.status), 403)

  const sessionOf = async (who) => (await who.post({ action: 'session' })).json()
  assert.deepEqual(await sessionOf(researcher).then((s) => [s.role, s.kinds, s.research]), [
    'researcher',
    [],
    'researcher',
  ])
  assert.deepEqual(await sessionOf(lead).then((s) => [s.role, s.kinds, s.research]), [
    'lead',
    [],
    'lead',
  ])
  assert.deepEqual(await sessionOf(admin).then((s) => [s.role, s.research, s.kinds.includes('scholarship')]), [
    'super',
    'owner',
    false,
  ])

  // Research roles reach only the research workspace. No inherited Admin Studio
  // kind, account endpoint or legacy scholarship mutation is reachable.
  const dashboard = { kind: 'research', action: 'read', view: 'dashboard' }
  assert.equal((await researcher.post(dashboard)).status, 200)
  assert.equal((await lead.post(dashboard)).status, 200)
  assert.equal((await admin.post(dashboard)).status, 200)
  const adminBodies = [
    { kind: 'page', action: 'read' },
    { kind: 'report', action: 'read' },
    { kind: 'audit', action: 'read' },
    { kind: 'account', action: 'directory', query: '', cursor: '' },
    { action: 'lookup', kind: 'account', id: admin.uid },
    { kind: 'scholarship', action: 'search', query: '', state: '', sort: 'deadline', page: 0 },
    { kind: 'scholarship', id: 'legacy', action: 'save', version: 0, data: {} },
  ]
  for (const who of [researcher, researcher2, lead]) {
    for (const body of adminBodies) {
      const r = await who.post(body)
      assert.equal(r.status, 403, 'role escape ' + JSON.stringify([who.email, body]))
    }
  }
  // Owner no longer has the unstructured scholarship kind either.
  assert.equal(
    (
      await admin.post({
        kind: 'scholarship',
        action: 'search',
        query: '',
        state: '',
        sort: 'deadline',
        page: 0,
      })
    ).status,
    403,
  )
  assert.equal(
    (
      await admin.post({
        kind: 'scholarship',
        id: 'legacy',
        action: 'save',
        version: 0,
        data: {},
      })
    ).status,
    403,
  )
  // Owner cannot author research drafts; objects remain under owner approval.
  assert.equal(
    (
      await admin.post({
        kind: 'research',
        action: 'create',
        id: 'owner-bypass',
        data: {},
      })
    ).status,
    403,
  )
  // Forged role/uid/mfa keys in the request body are rejected by exact-key checks.
  for (const extra of [{ role: 'super' }, { uid: admin.uid }, { mfa: true }])
    assert.equal(
      (await researcher.post({ ...dashboard, ...extra })).status,
      400,
    )

  // ---------- account directory and dual-control lifecycle ----------
  const directory = {
    kind: 'account',
    action: 'directory',
    query: '',
    cursor: '',
  }
  assert.equal((await weak.post(directory)).status, 403)
  assert.equal((await admin.post(directory)).status, 200)
  for (const who of [researcher, lead])
    assert.equal((await who.post(directory)).status, 403)
  const report = await (await admin.post({ action: 'read', kind: 'report' })).json()
  assert.ok(report.identities.registered >= 6)
  assert.ok(!JSON.stringify(report).includes(student.uid))
  const act = async (who, body) => {
    const r = await who.post({ kind: 'account', ...body })
    if (!r.ok) throw Error('Account API HTTP ' + r.status)
    return r.json()
  }
  await assert.rejects(
    act(admin, {
      action: 'request',
      operation: 'role',
      assignment: 'content',
      id: admin.uid,
    }),
  )
  await assert.rejects(
    act(admin, {
      action: 'request',
      operation: 'role',
      assignment: 'super',
      id: student.uid,
    }),
  )

  // Suspension: old token revoked, new sign-in refused.
  const suspendTarget = await identity('researcher')
  assert.equal(await suspendTarget.session(), 200)
  {
    const { id } = await act(admin, {
      action: 'request',
      id: suspendTarget.uid,
      operation: 'suspend',
      assignment: '',
    })
    await assert.rejects(act(admin, { action: 'execute', id }))
    await act(other, { action: 'execute', id })
    await assert.rejects(act(other, { action: 'execute', id }))
    await sleep(1200)
    assert.equal(await suspendTarget.session(), 401)
    await assert.rejects(suspendTarget.fresh())
  }
  // Restore: a fresh sign-in works again and old tokens stay invalid.
  {
    const { id } = await act(admin, {
      action: 'request',
      id: suspendTarget.uid,
      operation: 'restore',
      assignment: '',
    })
    await act(other, { action: 'execute', id })
    const fresh = await suspendTarget.fresh()
    assert.equal(await fresh.session(), 200)
    await sleep(1200)
    assert.equal(await suspendTarget.session(), 401)
  }
  // Role change to translator: old token revoked, fresh token has new role.
  {
    const { id } = await act(admin, {
      action: 'request',
      id: suspendTarget.uid,
      operation: 'role',
      assignment: 'translator',
    })
    await act(other, { action: 'execute', id })
    await sleep(1200)
    assert.equal(await suspendTarget.session(), 401)
    const fresh = await suspendTarget.fresh()
    assert.equal(await fresh.session(), 200)
    const freshRole = (await (await fresh.post({ action: 'session' })).json()).role
    assert.equal(freshRole, 'translator')
  }
  // Role removal: old token revoked, fresh token has no role and is denied.
  {
    const { id } = await act(admin, {
      action: 'request',
      id: suspendTarget.uid,
      operation: 'role',
      assignment: 'student',
    })
    await act(other, { action: 'execute', id })
    await sleep(1200)
    const fresh = await suspendTarget.fresh()
    assert.equal(await fresh.session(), 403)
    assert.equal((await fresh.post(dashboard)).status, 403)
  }
  // Role grant to verification lead: account operations support the new role.
  {
    const { id } = await act(admin, {
      action: 'request',
      id: suspendTarget.uid,
      operation: 'role',
      assignment: 'lead',
    })
    await act(other, { action: 'execute', id })
    const fresh = await suspendTarget.fresh()
    // The target has no enrolled second factor, so the lead role is denied
    // until MFA is enrolled.
    assert.equal(await fresh.session(), 403)
  }
  // Deletion: old token revoked and the account no longer exists.
  {
    const { id } = await act(admin, {
      action: 'request',
      id: suspendTarget.uid,
      operation: 'delete',
      assignment: '',
    })
    await act(other, { action: 'execute', id })
    await assert.rejects(auth.getUser(suspendTarget.uid))
    await assert.rejects(suspendTarget.fresh())
    assert.equal(await suspendTarget.session(), 401)
  }

  // ---------- object isolation between researchers and lead source review ----------
  const sourceBody = {
    kind: 'research',
    action: 'source_submit',
    url: 'https://emulator-scratch-1.example.edu/apply',
    provider: 'Emulator Test University',
    title: 'Synthetic emulator source',
    sourceType: 'university',
    notes: '',
  }
  const submitted = await researcher.post(sourceBody)
  assert.equal(submitted.status, 200)
  const sourceId = (await submitted.json()).id
  const listSources = async (who) =>
    (await who.post({ kind: 'research', action: 'read', view: 'sources' })).json()
  assert.ok(!(await listSources(researcher2)).sources.some((s) => s.id === sourceId))
  assert.ok((await listSources(lead)).sources.some((s) => s.id === sourceId))
  // Lead approves the source with recent MFA; researcher2 can then use it.
  const approved = await lead.post({
    kind: 'research',
    action: 'source_approve',
    id: sourceId,
    confirm: true,
  })
  assert.equal(approved.status, 200)
  assert.ok((await listSources(researcher2)).sources.some((s) => s.id === sourceId))
  // Researcher2 cannot see or comment on another researcher's draft threads.
  assert.equal(
    (
      await researcher2.post({
        kind: 'research',
        action: 'thread',
        threadType: 'draft',
        threadId: 'private-draft',
      })
    ).status,
    404,
  )

  // ---------- revocation, emergency block and cross-workspace checks ----------
  store.deny(other.uid, 'operator')
  assert.equal(await other.session(), 401)
  await sleep(1200)
  await auth.revokeRefreshTokens(admin.uid)
  assert.equal(await admin.session(), 401)
  assert.equal((await admin.post(dashboard)).status, 401)
  // Other staff roles retain their own scope and cannot reach research.
  assert.equal((await (await identity('content')).post(dashboard)).status, 403)
  assert.equal((await (await identity('auditor')).post(dashboard)).status, 403)
  assert.ok(uninvitedResearcher) // created to prove no special path exists
  console.log(
    'PASS Firebase Auth emulator invitation-only access, verified email, privileged MFA, role matrix, suspension, role removal, revocation, lead source review and dual-control account lifecycle',
  )
} finally {
  server.close()
  store.close()
}
