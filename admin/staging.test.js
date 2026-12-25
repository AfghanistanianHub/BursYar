import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { spawnSync } from 'node:child_process'
import { once } from 'node:events'
import stagingApproval from './staging.approval.json' with { type: 'json' }
import {
  APPROVED_STAGING_PROJECT_PATTERN,
  checkStagingToken,
  contentSecurityPolicy,
  validateStagingConfig,
  validateStagingEmails,
} from './staging.js'
import { checkRuntime, stagingProject } from './runtime.js'
import { openStudio } from './store.js'
import { studioServer } from './http.js'

const APPROVED = {
  approved: true,
  projectId: 'bursyar-studio-staging-m04',
  origin: 'https://studio-staging.borsiyeh.com',
  allowedEmails: [
    'test-owner@example.invalid',
    'test-lead@example.invalid',
    'test-researcher@example.invalid',
  ],
  studioHome: '/var/lib/bursyar-studio-staging',
  ownerApprovalRef: 'owner-approval-m04',
}

function stagingEnv(overrides = {}) {
  return {
    STUDIO_MODE: 'staging',
    NODE_ENV: 'staging',
    FIREBASE_PROJECT_ID: APPROVED.projectId,
    STUDIO_HOME: APPROVED.studioHome,
    GOOGLE_APPLICATION_CREDENTIALS: '/run/secrets/bursyar-studio-staging.json',
    ...overrides,
  }
}

function rejects(approval, env, pattern, options) {
  assert.throws(() => validateStagingConfig(approval, env, options), pattern)
}

test('staging is fail-closed until the owner approves the manifest', () => {
  assert.equal(stagingApproval.approved, false)
  assert.equal(stagingProject, null)
  assert.equal(stagingApproval.allowedEmails.length, 0)
  assert.equal(stagingApproval.projectId, 'bursyar-studio-staging-m04')
  assert.equal(stagingApproval.origin, 'https://studio-staging.borsiyeh.com')
  assert.equal(stagingApproval.ownerApprovalRef, '')
  assert.match(stagingApproval.projectId, APPROVED_STAGING_PROJECT_PATTERN)
  rejects(stagingApproval, stagingEnv(), /Staging not approved/)
  assert.throws(
    () => checkRuntime(stagingEnv(), { repoRoot: '/workspace/repo' }),
    /Staging not approved/,
  )

  // Local demo mode is unchanged and still rejects hosted/emulator settings.
  assert.equal(checkRuntime({ FIREBASE_PROJECT_ID: 'demo-bursyar' }), null)
  assert.throws(
    () => checkRuntime({ FIREBASE_PROJECT_ID: 'demo-bursyar', NODE_ENV: 'production' }),
    /Studio hosting disabled/,
  )
  assert.throws(
    () => checkRuntime({ FIREBASE_PROJECT_ID: 'demo-bursyar', VERCEL: '1' }),
    /Studio hosting disabled/,
  )
  assert.throws(
    () => checkRuntime({ FIREBASE_PROJECT_ID: 'demo-bursyar', RENDER: '1' }),
    /Studio hosting disabled/,
  )
  assert.throws(
    () =>
      checkRuntime({
        FIREBASE_PROJECT_ID: 'demo-bursyar',
        FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
      }),
    /Studio hosting disabled/,
  )
  assert.throws(
    () => checkRuntime({ FIREBASE_PROJECT_ID: 'some-other-project' }),
    /Project not approved/,
  )

  // The executable check script must fail closed too.
  const check = spawnSync(process.execPath, ['admin/staging-check.mjs'], {
    env: {
      PATH: process.env.PATH,
      STUDIO_MODE: 'staging',
      FIREBASE_PROJECT_ID: APPROVED.projectId,
      STUDIO_HOME: APPROVED.studioHome,
      GOOGLE_APPLICATION_CREDENTIALS: '/run/secrets/bursyar-studio-staging.json',
    },
    encoding: 'utf8',
  })
  assert.notEqual(check.status, 0)
  assert.match(check.stderr, /Staging not approved/)

  // The synthetic seed and ops tools also refuse an unapproved staging store.
  const seed = spawnSync(
    process.execPath,
    ['admin/staging-seed.mjs', '--researcher-uid', 'test-researcher'],
    {
      env: {
        PATH: process.env.PATH,
        STUDIO_MODE: 'staging',
        FIREBASE_PROJECT_ID: APPROVED.projectId,
        STUDIO_HOME: APPROVED.studioHome,
      },
      encoding: 'utf8',
    },
  )
  assert.notEqual(seed.status, 0)
  assert.match(seed.stderr, /Staging not approved/)
  const ops = spawnSync(
    process.execPath,
    ['admin/ops.mjs', 'backup', '/tmp/bursyar-staging-not-created.sqlite'],
    {
      env: {
        PATH: process.env.PATH,
        STUDIO_MODE: 'staging',
        FIREBASE_PROJECT_ID: APPROVED.projectId,
        STUDIO_HOME: APPROVED.studioHome,
      },
      encoding: 'utf8',
    },
  )
  assert.notEqual(ops.status, 0)
  assert.match(ops.stderr, /Staging not approved/)
})

test('approved staging configuration validates exact values', () => {
  const config = validateStagingConfig(APPROVED, stagingEnv())
  assert.equal(config.projectId, APPROVED.projectId)
  assert.equal(config.origin, APPROVED.origin)
  assert.deepEqual(config.allowedEmails, APPROVED.allowedEmails)
  assert.equal(config.studioHome, APPROVED.studioHome)
  assert.equal(config.ownerApprovalRef, 'owner-approval-m04')
  assert.equal(
    config.credentialsFile,
    '/run/secrets/bursyar-studio-staging.json',
  )
  // Ops backup/restore does not need service credentials.
  const configWithoutCredentials = validateStagingConfig(
    APPROVED,
    stagingEnv({ GOOGLE_APPLICATION_CREDENTIALS: '' }),
    { requireCredentials: false },
  )
  assert.equal(configWithoutCredentials.credentialsFile, null)
  // Both owner domains are accepted when the manifest names them exactly.
  const orgOrigin = validateStagingConfig(
    { ...APPROVED, origin: 'https://studio-staging.borsiyeh.org' },
    stagingEnv(),
  )
  assert.equal(orgOrigin.origin, 'https://studio-staging.borsiyeh.org')

  const testEmails = validateStagingEmails(['test-a@example.test', 'test-b@example.invalid'])
  assert.deepEqual(testEmails, ['test-a@example.test', 'test-b@example.invalid'])
})

test('staging configuration rejects unsafe or mismatched values', () => {
  rejects({ ...APPROVED, approved: false }, stagingEnv(), /Staging not approved/)
  rejects({ ...APPROVED, ownerApprovalRef: '' }, stagingEnv(), /approval reference/)
  rejects(
    { ...APPROVED, projectId: 'demo-bursyar' },
    stagingEnv({ FIREBASE_PROJECT_ID: 'demo-bursyar' }),
    /project ID/,
  )
  rejects(
    { ...APPROVED, projectId: 'bursyar-prod' },
    stagingEnv({ FIREBASE_PROJECT_ID: 'bursyar-prod' }),
    /project ID/,
  )
  rejects(
    { ...APPROVED, projectId: 'bursyar-studio-staging-PROD' },
    stagingEnv({ FIREBASE_PROJECT_ID: 'bursyar-studio-staging-PROD' }),
    /project ID/,
  )
  rejects(
    APPROVED,
    stagingEnv({ FIREBASE_PROJECT_ID: 'bursyar-studio-staging-other' }),
    /project ID mismatch/,
  )
  for (const origin of [
    'http://studio-staging.borsiyeh.com',
    'https://studio-staging.borsiyeh.com/',
    'https://studio-staging.borsiyeh.com/path',
    'https://studio-staging.borsiyeh.com?x=1',
    'https://studio-staging.borsiyeh.com#x',
    'https://studio-staging.borsiyeh.com:8443',
    'https://127.0.0.1',
    'https://localhost',
    'https://studio-staging.local',
  ])
    rejects({ ...APPROVED, origin }, stagingEnv(), /origin/)
  // Only the owner's purchased domains are allowed for staging origins.
  rejects(
    { ...APPROVED, origin: 'https://studio-staging.bursyar.app' },
    stagingEnv(),
    /owner domain/,
  )
  rejects(
    { ...APPROVED, origin: 'https://borsiyeh.com.evil.org' },
    stagingEnv(),
    /owner domain/,
  )
  rejects({ ...APPROVED, allowedEmails: [] }, stagingEnv(), /identities/)
  rejects(
    { ...APPROVED, allowedEmails: ['real.person@example.com'] },
    stagingEnv(),
    /identities/,
  )
  rejects(
    { ...APPROVED, allowedEmails: ['test-owner@example.com'] },
    stagingEnv(),
    /identities/,
  )
  rejects(
    {
      ...APPROVED,
      allowedEmails: ['test-owner@example.invalid', 'test-owner@example.invalid'],
    },
    stagingEnv(),
    /identities/,
  )
  rejects({ ...APPROVED, studioHome: '/tmp/staging' }, stagingEnv({ STUDIO_HOME: '/tmp/staging' }), /studio home/)
  rejects(
    { ...APPROVED, studioHome: 'bursyar-studio-staging' },
    stagingEnv({ STUDIO_HOME: 'bursyar-studio-staging' }),
    /studio home/,
  )
  rejects(APPROVED, stagingEnv({ STUDIO_HOME: '/var/lib/other' }), /studio home mismatch/)
  rejects(
    { ...APPROVED, studioHome: '/workspace/repo/bursyar-studio-staging' },
    stagingEnv({ STUDIO_HOME: '/workspace/repo/bursyar-studio-staging' }),
    /outside the repository/,
    { repoRoot: '/workspace/repo' },
  )
  rejects(APPROVED, stagingEnv({ STUDIO_MODE: 'demo' }), /Staging mode required/)
  rejects(APPROVED, stagingEnv({ NODE_ENV: 'production' }), /hosting policy/)
  rejects(APPROVED, stagingEnv({ VERCEL: '1' }), /hosting policy/)
  rejects(APPROVED, stagingEnv({ RENDER: '1' }), /hosting policy/)
  rejects(
    APPROVED,
    stagingEnv({ FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099' }),
    /hosting policy/,
  )
  rejects(APPROVED, stagingEnv({ GOOGLE_APPLICATION_CREDENTIALS: '' }), /credentials path/)
  rejects(
    APPROVED,
    stagingEnv({ GOOGLE_APPLICATION_CREDENTIALS: 'secrets/key.json' }),
    /credentials path/,
  )
  rejects(
    APPROVED,
    stagingEnv({ GOOGLE_APPLICATION_CREDENTIALS: '/workspace/repo/key.json' }),
    /outside the repository/,
    { repoRoot: '/workspace/repo' },
  )
})

test('staging session gate requires an invited verified email and a second factor', () => {
  const allowed = APPROVED.allowedEmails
  const token = {
    email: 'Test-Owner@Example.Invalid',
    email_verified: true,
    firebase: { sign_in_second_factor: 'totp' },
  }
  assert.equal(checkStagingToken(token, allowed), true)
  assert.equal(checkStagingToken({ ...token, email: 'test-other@example.invalid' }, allowed), false)
  assert.equal(checkStagingToken({ ...token, email_verified: false }, allowed), false)
  assert.equal(checkStagingToken({ ...token, firebase: {} }, allowed), false)
  assert.equal(checkStagingToken({ ...token, firebase: undefined }, allowed), false)
  assert.equal(checkStagingToken({ ...token, email: undefined }, allowed), false)
  assert.equal(checkStagingToken(null, allowed), false)
})

test('staging CSP is strict and demo CSP stays loopback-only', () => {
  const csp = contentSecurityPolicy({
    demo: false,
    origin: APPROVED.origin,
  })
  for (const directive of [
    "default-src 'none'",
    "script-src 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'",
    "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com",
  ])
    assert.ok(csp.includes(directive), directive)
  assert.ok(!csp.includes('127.0.0.1'))
  assert.ok(!csp.includes('http://'))
  assert.ok(!csp.includes('unsafe-eval'))
  assert.throws(
    () =>
      contentSecurityPolicy({
        demo: false,
        origin: 'http://studio-staging.borsiyeh.com',
      }),
    /https origin/,
  )

  const demo = contentSecurityPolicy({
    demo: true,
    origin: 'http://127.0.0.1:4190',
    projectId: 'demo-bursyar',
    directory: true,
  })
  assert.ok(demo.includes('frame-src http://127.0.0.1:4191'))
  assert.ok(demo.includes('http://127.0.0.1:9099'))
  const demoWithoutDirectory = contentSecurityPolicy({
    demo: true,
    origin: 'http://127.0.0.1:4190',
    projectId: 'demo-bursyar',
    directory: false,
  })
  assert.ok(!demoWithoutDirectory.includes('127.0.0.1:9099'))
})

test('staging HTTP gate enforces invitation, MFA, role and strict headers', async () => {
  const store = openStudio(':memory:')
  let origin
  const projectId = APPROVED.projectId
  const tokens = {
    owner: {
      uid: 'test-owner',
      aud: projectId,
      iss: 'https://securetoken.google.com/' + projectId,
      email_verified: true,
      email: 'test-owner@example.invalid',
      studioRole: 'super',
      auth_time: Math.floor(Date.now() / 1000),
      firebase: { sign_in_provider: 'password', sign_in_second_factor: 'totp' },
    },
    researcher: {
      uid: 'test-researcher',
      aud: projectId,
      iss: 'https://securetoken.google.com/' + projectId,
      email_verified: true,
      email: 'test-researcher@example.invalid',
      studioRole: 'researcher',
      auth_time: Math.floor(Date.now() / 1000),
      firebase: { sign_in_provider: 'password', sign_in_second_factor: 'totp' },
    },
    guest: {
      uid: 'test-guest',
      aud: projectId,
      iss: 'https://securetoken.google.com/' + projectId,
      email_verified: true,
      email: 'test-guest@example.invalid',
      studioRole: 'researcher',
      auth_time: Math.floor(Date.now() / 1000),
      firebase: { sign_in_provider: 'password', sign_in_second_factor: 'totp' },
    },
    noMfa: {
      uid: 'test-owner',
      aud: projectId,
      iss: 'https://securetoken.google.com/' + projectId,
      email_verified: true,
      email: 'test-owner@example.invalid',
      studioRole: 'researcher',
      auth_time: Math.floor(Date.now() / 1000),
      firebase: { sign_in_provider: 'password' },
    },
    content: {
      uid: 'test-content',
      aud: projectId,
      iss: 'https://securetoken.google.com/' + projectId,
      email_verified: true,
      email: 'test-owner@example.invalid',
      studioRole: 'content',
      auth_time: Math.floor(Date.now() / 1000),
      firebase: { sign_in_provider: 'password', sign_in_second_factor: 'totp' },
    },
  }
  const verify = async (uid) => {
    if (!tokens[uid]) throw Error('invalid')
    return tokens[uid]
  }
  const listener = http.createServer().listen(0, '127.0.0.1')
  await once(listener, 'listening')
  origin = 'http://127.0.0.1:' + listener.address().port
  const handler = studioServer({
    store,
    projectId,
    verify,
    origin: APPROVED.origin,
    lookup: null,
    directory: false,
    staging: true,
    allowedEmails: APPROVED.allowedEmails,
  })
  listener.on('request', handler.listeners('request')[0])
  const call = (user, { host = new URL(APPROVED.origin).host, originHeader = APPROVED.origin } = {}) =>
    new Promise((resolve, reject) => {
      const body = JSON.stringify({ action: 'session' })
      const headers = {
        host,
        origin: originHeader,
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(body),
      }
      if (user) headers.authorization = 'Bearer ' + user
      const req = http.request(
        {
          host: '127.0.0.1',
          port: listener.address().port,
          path: '/api/studio',
          method: 'POST',
          headers,
        },
        (res) => {
          const chunks = []
          res.on('data', (chunk) => chunks.push(chunk))
          res.on('end', () =>
            resolve({
              status: res.statusCode,
              headers: res.headers,
              body: JSON.parse(Buffer.concat(chunks).toString() || '{}'),
            }),
          )
        },
      )
      req.on('error', reject)
      req.end(body)
    })
  const get = (path, host) =>
    new Promise((resolve, reject) => {
      const req = http.request(
        {
          host: '127.0.0.1',
          port: listener.address().port,
          path,
          method: 'GET',
          headers: { host },
        },
        (res) => {
          const chunks = []
          res.on('data', (chunk) => chunks.push(chunk))
          res.on('end', () =>
            resolve({
              status: res.statusCode,
              headers: res.headers,
              body: Buffer.concat(chunks).toString(),
            }),
          )
        },
      )
      req.on('error', reject)
      req.end()
    })
  try {
    const owner = await call('owner')
    assert.equal(owner.status, 200)
    assert.equal(owner.body.research, 'owner')
    assert.ok(owner.body.researchCapabilities.includes('draft.approve'))
    assert.ok(owner.headers['content-security-policy'].includes("default-src 'none'"))
    assert.ok(owner.headers['content-security-policy'].includes("frame-ancestors 'none'"))
    assert.equal(owner.headers['strict-transport-security'], 'max-age=31536000; includeSubDomains')
    assert.equal(owner.headers['x-frame-options'], 'DENY')
    assert.equal(owner.headers['cache-control'], 'no-store')

    const researcher = await call('researcher')
    assert.equal(researcher.status, 200)
    assert.equal(researcher.body.research, 'researcher')
    assert.ok(researcher.body.researchCapabilities.includes('draft.create'))

    // Not invited, no token, no second factor, or no research role: denied.
    assert.equal((await call(null)).status, 401)
    assert.equal((await call('guest')).status, 403)
    assert.equal((await call('noMfa')).status, 403)
    assert.equal((await call('content')).status, 403)
    // Wrong host or wrong origin: denied.
    assert.equal((await call('owner', { host: 'evil.example' })).status, 403)
    assert.equal(
      (await call('owner', { originHeader: 'http://studio-staging.borsiyeh.com' })).status,
      403,
    )
    // Static GET is also behind the exact-Host and security-header gate. Real
    // staging serves only the SPA shell/assets here; private network access is
    // enforced by the provisioning-time proxy, not this unit test.
    const deniedGet = await get('/', 'evil.example')
    assert.equal(deniedGet.status, 403)
    assert.ok(deniedGet.headers['content-security-policy'].includes("default-src 'none'"))
  } finally {
    listener.close()
    store.close()
  }
})
