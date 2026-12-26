// Prepared WebAuthn enforcement for future real privileged administrators.
//
// No real accounts are enabled. Protected staging accepts only synthetic test
// identities (test-*@*.invalid|*.test) and uses TOTP as its second factor. A
// future real privileged identity (non-synthetic super or lead) must pass
// WebAuthn before any real-account path can open. Because no reviewed WebAuthn
// verifier or credential registry exists yet, this policy is fail-closed: it
// never grants a real privileged staging session. Enabling real accounts needs
// a reviewed identity design and verifier, not a configuration flag.
import { isStagingTestEmail } from './staging.js'

export const PRIVILEGED_ROLES = Object.freeze(['super', 'lead'])

export function isPrivilegedRole(role) {
  return PRIVILEGED_ROLES.includes(role)
}

export function requiresWebAuthnForIdentity({
  role,
  email,
  staging = false,
} = {}) {
  return (
    staging === true && isPrivilegedRole(role) && !isStagingTestEmail(email)
  )
}

export function evaluatePrivilegedWebAuthn({
  role,
  email,
  staging = false,
} = {}) {
  if (!requiresWebAuthnForIdentity({ role, email, staging }))
    return { required: false, ok: true, reason: null }
  return {
    required: true,
    ok: false,
    reason: 'webauthn_verifier_not_implemented',
  }
}
