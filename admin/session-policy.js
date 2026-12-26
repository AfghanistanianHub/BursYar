// Central Studio session policy.
//
// One place decides the session lifetime, recent-authentication window,
// role/MFA requirement and staging invitation gate. The HTTP handler,
// research capability policy and staging gate consume this result instead of
// each re-deriving the same checks.

import { groups, kindsForRole } from './schema.js'
import { researchRoleForTokenRole } from './research-access.js'
import { checkStagingToken } from './staging.js'
import { evaluatePrivilegedWebAuthn } from './webauthn-policy.js'

export const STUDIO_SESSION_TTL_SECONDS = 1800
export const STUDIO_RECENT_AUTH_SECONDS = 300
export const STUDIO_CLOCK_SKEW_SECONDS = 30

export function evaluateStudioSession(
  { uid, token, staging = false, allowedEmails = [], blocked = false, now = Date.now() } = {},
) {
  const seconds = now / 1000
  const authTime = token?.auth_time
  const validAuthTime =
    Number.isInteger(authTime) &&
    seconds - authTime >= -STUDIO_CLOCK_SKEW_SECONDS &&
    seconds - authTime < STUDIO_SESSION_TTL_SECONDS
  if (typeof uid !== 'string' || !uid || !validAuthTime || blocked)
    return { ok: false, status: 401 }

  const role = token?.studioRole
  const secondFactor = !!token?.firebase?.sign_in_second_factor
  const researchRole = researchRoleForTokenRole(role)
  const roleAllowed =
    typeof role === 'string' && (role === 'super' || Object.hasOwn(groups, role))
  const mfaOk = (role !== 'super' && role !== 'lead') || secondFactor
  // Staging requires a second factor for every research role (including
  // researcher); staging.js only decides invitation allowlist membership.
  const stagingOk =
    !staging ||
    (!!researchRole && secondFactor && checkStagingToken(token, allowedEmails))
  // Future real privileged administrators need WebAuthn. No verifier exists
  // yet, so this is fail-closed; synthetic staging test identities keep TOTP.
  const privilegedWebAuthnOk =
    !staging ||
    evaluatePrivilegedWebAuthn({ role, email: token?.email, staging: true })
      .ok
  if (
    !(
      token?.email_verified === true &&
      roleAllowed &&
      mfaOk &&
      stagingOk &&
      privilegedWebAuthnOk
    )
  )
    return { ok: false, status: 403 }

  return {
    ok: true,
    status: 200,
    uid,
    role,
    kinds: kindsForRole(role),
    secondFactor,
    researchRole,
    recent: Math.abs(seconds - authTime) <= STUDIO_RECENT_AUTH_SECONDS,
    expires: (authTime + STUDIO_SESSION_TTL_SECONDS) * 1000,
  }
}

// Re-check after reading the request body: the session must still be live and
// the account must not have been blocked while the request was in flight.
export function isStudioSessionCurrent(session, { now = Date.now(), blocked = false } = {}) {
  return !!session?.ok && !blocked && now < session.expires
}

// One helper for action-level freshness/MFA requirements. Callers pass only
// the requirement they need; they do not re-read token claims themselves.
export function studioActionAllowed(
  session,
  { recent = false, mfa = false } = {},
) {
  return (
    !!session?.ok &&
    (!recent || session.recent === true) &&
    (!mfa || session.secondFactor === true)
  )
}
