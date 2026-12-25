// Central Studio session policy.
//
// One place decides the session lifetime, recent-authentication window,
// role/MFA requirement and staging invitation gate. The HTTP handler,
// research capability policy and staging gate consume this result instead of
// each re-deriving the same checks.

import { groups, kindsForRole } from './schema.js'
import { researchRoleForTokenRole } from './research-access.js'
import { checkStagingToken } from './staging.js'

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
  const stagingOk =
    !staging || (!!researchRole && checkStagingToken(token, allowedEmails))
  if (
    !(
      token?.email_verified === true &&
      roleAllowed &&
      mfaOk &&
      stagingOk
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
    authTime,
  }
}

// Re-check after reading the request body: the session must still be live and
// the account must not have been blocked while the request was in flight.
export function isStudioSessionCurrent(session, { now = Date.now(), blocked = false } = {}) {
  return !!session?.ok && !blocked && now < session.expires
}
