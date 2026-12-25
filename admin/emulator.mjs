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
  if (phoneNumber) {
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
  const post = (body) =>
    fetch('http://127.0.0.1:4198/api/studio', {
      method: 'POST',
      headers: {
        Origin: 'http://127.0.0.1:4198',
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + idToken,
      },
      body: JSON.stringify(body),
    })
  return {
    uid,
    post,
    session: async () => (await post({ action: 'session' })).status,
  }
}
try {
  const student = await identity(),
    admin = await identity('super', true, true, '+16505550110'),
    other = await identity('super', true, false, '+16505550111')
  for (const u of [
    student,
    await identity('content', false),
    await identity('unknown'),
  ])
    assert.equal(await u.session(), 403)
  assert.equal(await admin.session(), 200)
  const weak = await identity('super')
  const directory = {
    kind: 'account',
    action: 'directory',
    query: '',
    cursor: '',
  }
  assert.equal((await weak.post(directory)).status, 403)
  assert.equal((await admin.post(directory)).status, 200)
  const report = await (
    await admin.post({ action: 'read', kind: 'report' })
  ).json()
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
  for (const [operation, assignment] of [
    ['suspend', ''],
    ['restore', ''],
    ['role', 'translator'],
    ['role', 'student'],
    ['delete', ''],
  ]) {
    const { id } = await act(admin, {
      action: 'request',
      id: student.uid,
      operation,
      assignment,
    })
    await assert.rejects(act(admin, { action: 'execute', id }))
    await act(other, { action: 'execute', id })
    await assert.rejects(act(other, { action: 'execute', id }))
    if (operation === 'delete') await assert.rejects(auth.getUser(student.uid))
    else {
      const u = await auth.getUser(student.uid)
      assert.equal(u.disabled, operation === 'suspend')
      assert.equal(
        u.customClaims?.studioRole,
        assignment === 'translator' ? 'translator' : undefined,
      )
    }
  }
  store.deny(other.uid, 'operator')
  assert.equal(await other.session(), 401)
  await new Promise((resolve) => setTimeout(resolve, 1200))
  await auth.revokeRefreshTokens(admin.uid)
  assert.equal(await admin.session(), 401)
  console.log(
    'PASS Firebase Auth emulator identity, revocation and dual-control disposable user operations',
  )
} finally {
  server.close()
  store.close()
}
