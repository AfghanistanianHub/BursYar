import test from 'node:test'
import assert from 'node:assert/strict'
import {
  evaluatePrivilegedWebAuthn,
  isPrivilegedRole,
  requiresWebAuthnForIdentity,
} from './webauthn-policy.js'

test('real privileged staging identities require WebAuthn and fail closed until a verifier exists', () => {
  assert.equal(isPrivilegedRole('super'), true)
  assert.equal(isPrivilegedRole('lead'), true)
  assert.equal(isPrivilegedRole('researcher'), false)
  assert.equal(isPrivilegedRole(undefined), false)

  for (const role of ['super', 'lead']) {
    assert.equal(
      requiresWebAuthnForIdentity({
        role,
        email: 'owner@borsiyeh.com',
        staging: true,
      }),
      true,
    )
    assert.deepEqual(
      evaluatePrivilegedWebAuthn({
        role,
        email: 'owner@borsiyeh.com',
        staging: true,
      }),
      { required: true, ok: false, reason: 'webauthn_verifier_not_implemented' },
    )
  }

  // Synthetic staging test identities keep the current TOTP path.
  assert.equal(
    requiresWebAuthnForIdentity({
      role: 'super',
      email: 'test-owner@example.invalid',
      staging: true,
    }),
    false,
  )
  assert.deepEqual(
    evaluatePrivilegedWebAuthn({
      role: 'super',
      email: 'test-owner@example.invalid',
      staging: true,
    }),
    { required: false, ok: true, reason: null },
  )

  // Non-privileged roles and local-demo (non-staging) sessions are unchanged.
  assert.equal(
    requiresWebAuthnForIdentity({
      role: 'researcher',
      email: 'researcher@borsiyeh.com',
      staging: true,
    }),
    false,
  )
  assert.equal(
    requiresWebAuthnForIdentity({
      role: 'super',
      email: 'owner@borsiyeh.com',
      staging: false,
    }),
    false,
  )

  // Missing or non-test emails never qualify for the synthetic exception.
  for (const email of [
    undefined,
    '',
    'owner@borsiyeh.com',
    'test-a@example.com',
    'test-a@@example.test',
    'test-a..b@example.test',
    ' test-a@example.test',
  ]) {
    assert.equal(
      requiresWebAuthnForIdentity({ role: 'super', email, staging: true }),
      true,
      String(email),
    )
  }
})
