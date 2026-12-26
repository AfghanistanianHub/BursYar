import test from 'node:test'
import assert from 'node:assert/strict'
import {
  STUDIO_RECENT_AUTH_SECONDS,
  STUDIO_SESSION_TTL_SECONDS,
  evaluateStudioSession,
  isStudioSessionCurrent,
  studioActionAllowed,
} from './session-policy.js'

const projectId = 'demo-bursyar'
const now = 1_800_000_000_000
const seconds = now / 1000
const baseToken = {
  uid: 'test-owner',
  aud: projectId,
  iss: 'https://securetoken.google.com/' + projectId,
  email: 'test-owner@example.invalid',
  email_verified: true,
  studioRole: 'super',
  auth_time: seconds,
  firebase: { sign_in_provider: 'password', sign_in_second_factor: 'totp' },
}
const sessionFor = (token = baseToken, options = {}) =>
  evaluateStudioSession({
    uid: token.uid,
    token,
    now,
    ...options,
  })

test('session policy allows a fresh verified owner with MFA and rejects stale or blocked sessions', () => {
  const ok = sessionFor()
  assert.equal(ok.ok, true)
  assert.equal(ok.role, 'super')
  assert.equal(ok.researchRole, 'owner')
  assert.equal(ok.recent, true)
  assert.equal(ok.expires, (seconds + STUDIO_SESSION_TTL_SECONDS) * 1000)
  assert.ok(ok.kinds.includes('edition'))

  // Recent-auth window is narrower than the session lifetime.
  const stale = sessionFor({ ...baseToken, auth_time: seconds - STUDIO_RECENT_AUTH_SECONDS - 1 })
  assert.equal(stale.ok, true)
  assert.equal(stale.recent, false)
  // The shared session policy recomputes recent-auth; handlers do not.
  const current = isStudioSessionCurrent(stale, { now })
  assert.equal(current, true)
  assert.equal(isStudioSessionCurrent(stale, { now, blocked: true }), false)
  assert.equal(isStudioSessionCurrent(stale, { now: stale.expires }), false)

  assert.equal(sessionFor({ ...baseToken, auth_time: seconds - STUDIO_SESSION_TTL_SECONDS }).status, 401)
  assert.equal(sessionFor(baseToken, { blocked: true }).status, 401)
  assert.equal(sessionFor({ ...baseToken, auth_time: seconds + 31 }).status, 401)
  assert.equal(sessionFor({ ...baseToken, uid: '' }, { uid: '' }).status, 401)
})

test('session policy enforces verified email, role and second factor for privileged roles', () => {
  assert.equal(sessionFor({ ...baseToken, email_verified: false }).status, 403)
  assert.equal(sessionFor({ ...baseToken, studioRole: 'reviewer' }).status, 403)
  assert.equal(sessionFor({ ...baseToken, studioRole: undefined }).status, 403)
  assert.equal(sessionFor({ ...baseToken, firebase: { sign_in_provider: 'password' } }).status, 403)
  assert.equal(
    sessionFor({ ...baseToken, studioRole: 'lead', firebase: { sign_in_second_factor: 'totp' } }).researchRole,
    'lead',
  )
  // A researcher session needs neither MFA in local demo nor a research role
  // field outside staging.
  const researcher = sessionFor({
    ...baseToken,
    uid: 'test-researcher',
    studioRole: 'researcher',
    firebase: { sign_in_provider: 'password' },
  })
  assert.equal(researcher.ok, true)
  assert.equal(researcher.researchRole, 'researcher')
})

test('staging session policy requires an invited verified email, MFA and a research role', () => {
  const staging = { staging: true, allowedEmails: ['test-owner@example.invalid'] }
  assert.equal(sessionFor(baseToken, staging).ok, true)
  assert.equal(sessionFor({ ...baseToken, email: 'test-other@example.invalid' }, staging).status, 403)
  assert.equal(sessionFor({ ...baseToken, email_verified: false }, staging).status, 403)
  assert.equal(sessionFor({ ...baseToken, firebase: {} }, staging).status, 403)
  assert.equal(sessionFor({ ...baseToken, studioRole: 'content' }, staging).status, 403)
  const stagingResearcher = sessionFor(
    {
      ...baseToken,
      uid: 'test-researcher',
      studioRole: 'researcher',
      firebase: { sign_in_provider: 'password' },
    },
    staging,
  )
  assert.equal(stagingResearcher.status, 403, 'staging researcher still needs a second factor')
  const stagingResearcherMfa = sessionFor(
    {
      ...baseToken,
      uid: 'test-researcher',
      studioRole: 'researcher',
      firebase: { sign_in_provider: 'password', sign_in_second_factor: 'totp' },
    },
    staging,
  )
  assert.equal(stagingResearcherMfa.ok, true)
})

test('staging refuses real privileged identities until WebAuthn is implemented; synthetic identities keep TOTP', () => {
  const staging = {
    staging: true,
    allowedEmails: ['owner@borsiyeh.com', 'test-owner@example.invalid'],
  }
  const realOwner = { ...baseToken, email: 'owner@borsiyeh.com' }
  assert.equal(sessionFor(realOwner, staging).status, 403)
  assert.equal(sessionFor(baseToken, staging).ok, true)
  // Local demo (non-staging) sessions are unchanged.
  assert.equal(sessionFor(realOwner).ok, true)
})

test('action policy centralizes recent-auth and MFA requirements', () => {
  const fresh = sessionFor()
  const stale = sessionFor({ ...baseToken, auth_time: seconds - STUDIO_RECENT_AUTH_SECONDS - 1 })
  const noMfa = sessionFor({
    ...baseToken,
    studioRole: 'researcher',
    firebase: { sign_in_provider: 'password' },
  })
  assert.equal(studioActionAllowed(fresh, { recent: true, mfa: true }), true)
  assert.equal(studioActionAllowed(stale, { recent: true }), false)
  assert.equal(studioActionAllowed(stale, { mfa: true }), true)
  assert.equal(studioActionAllowed(noMfa, { recent: true }), true)
  assert.equal(studioActionAllowed(noMfa, { recent: true, mfa: true }), false)
  assert.equal(studioActionAllowed({ ok: false, recent: true, secondFactor: true }), false)
})
