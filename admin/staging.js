// Fail-closed protected staging configuration.
// This module is pure so the browser build can read stagingProject from the
// same approval manifest. Nothing here provisions infrastructure. The checked
// in manifest has `approved: false`; staging stays closed until the project
// owner approves the exact project, HTTPS origin, invited test identities and
// storage path in a reviewed commit.

export const APPROVED_STAGING_PROJECT_PATTERN =
  /^bursyar-studio-staging-[a-z0-9][a-z0-9-]{1,20}$/
export const STAGING_TEST_EMAIL_PATTERN =
  /^test-[a-z0-9][a-z0-9._+-]{0,62}@[a-z0-9][a-z0-9.-]*\.(?:invalid|test)$/i

// Only synthetic test identities may use the TOTP-only staging path. Future
// real privileged identities are refused until WebAuthn is implemented; see
// admin/webauthn-policy.js.
export function isStagingTestEmail(value) {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 254 &&
    !value.includes('..') &&
    STAGING_TEST_EMAIL_PATTERN.test(value)
  )
}

const LOCAL_HOST_SUFFIXES = ['.localhost', '.local', '.internal', '.invalid', '.test', '.example', '.home.arpa', '.lan']
// Mission 04: staging uses only the Project Owner's purchased domains
// (borsiyeh.com and borsiyeh.org). A different domain needs a reviewed code
// change, not just a manifest edit.
export const OWNER_DOMAINS = Object.freeze(['borsiyeh.com', 'borsiyeh.org'])

function isAbsolutePath(value) {
  return typeof value === 'string' && /^(?:\/|[A-Za-z]:[\\/])/.test(value)
}

function isInsideRepo(value, repoRoot) {
  if (!repoRoot) return false
  const root = repoRoot.replace(/[\\/]+$/, '')
  return value === root || value.startsWith(root + '/') || value.startsWith(root + '\\')
}

function validateOrigin(origin) {
  if (typeof origin !== 'string' || origin.length > 200) throw Error('Staging origin invalid')
  let parsed
  try {
    parsed = new URL(origin)
  } catch {
    throw Error('Staging origin invalid')
  }
  // Exact origin only: no trailing slash, path, query, fragment, port or userinfo.
  if (
    parsed.protocol !== 'https:' ||
    parsed.origin !== origin ||
    parsed.username ||
    parsed.password ||
    parsed.pathname !== '/' ||
    parsed.search ||
    parsed.hash ||
    parsed.port
  )
    throw Error('Staging origin must be an exact https origin')
  const hostname = parsed.hostname.toLowerCase()
  if (
    !hostname ||
    hostname.length > 253 ||
    hostname.startsWith('[') ||
    hostname.includes(':') ||
    /^[0-9.]+$/.test(hostname) ||
    LOCAL_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  )
    throw Error('Staging origin hostname is not a public domain')
  if (
    !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(
      hostname,
    )
  )
    throw Error('Staging origin hostname is invalid')
  if (
    !OWNER_DOMAINS.some(
      (domain) => hostname === domain || hostname.endsWith('.' + domain),
    )
  )
    throw Error('Staging origin is not on an owner domain')
  return origin
}

export function validateStagingEmails(emails) {
  if (!Array.isArray(emails) || emails.length < 1 || emails.length > 20)
    throw Error('Staging invited test identities are missing')
  const normalized = emails.map((value) =>
    typeof value === 'string' ? value.trim().toLowerCase() : '',
  )
  if (
    normalized.some((email) => !email || !isStagingTestEmail(email)) ||
    new Set(normalized).size !== normalized.length
  )
    throw Error('Staging invited test identities must be unique test-*@*.invalid or test-*@*.test addresses')
  return normalized
}

// Validate the owner-approved manifest against the runtime environment.
// Throws on any mismatch. Returns the normalized staging configuration.
export function validateStagingConfig(
  approval,
  env = {},
  { repoRoot = null, requireCredentials = true } = {},
) {
  if (!approval || typeof approval !== 'object' || approval.approved !== true)
    throw Error('Staging not approved')
  if (
    typeof approval.ownerApprovalRef !== 'string' ||
    !approval.ownerApprovalRef.trim() ||
    approval.ownerApprovalRef.length > 200
  )
    throw Error('Staging owner approval reference is missing')
  if (env.STUDIO_MODE !== 'staging') throw Error('Staging mode required')
  if (
    env.NODE_ENV === 'production' ||
    env.VERCEL ||
    env.RENDER ||
    env.FIREBASE_AUTH_EMULATOR_HOST
  )
    throw Error('Staging hosting policy rejected')

  const projectId = approval.projectId
  if (
    typeof projectId !== 'string' ||
    projectId === 'demo-bursyar' ||
    projectId.includes('prod') ||
    !APPROVED_STAGING_PROJECT_PATTERN.test(projectId)
  )
    throw Error('Staging project ID is not approved')
  if (env.FIREBASE_PROJECT_ID !== projectId)
    throw Error('Staging project ID mismatch')

  const origin = validateOrigin(approval.origin)
  const allowedEmails = validateStagingEmails(approval.allowedEmails)

  const studioHome = approval.studioHome
  if (
    typeof studioHome !== 'string' ||
    !isAbsolutePath(studioHome) ||
    studioHome.length > 200 ||
    studioHome.includes('\0') ||
    /(?:^|[\\/])\.\.(?:[\\/]|$)/.test(studioHome) ||
    !/(?:^|[\\/])bursyar-studio-staging(?:[\\/]|$)/.test(studioHome)
  )
    throw Error('Staging studio home is invalid')
  if (isInsideRepo(studioHome, repoRoot))
    throw Error('Staging studio home must be outside the repository')
  if (env.STUDIO_HOME !== studioHome)
    throw Error('Staging studio home mismatch')

  let credentialsFile = null
  if (requireCredentials) {
    credentialsFile = env.GOOGLE_APPLICATION_CREDENTIALS
    if (
      typeof credentialsFile !== 'string' ||
      !isAbsolutePath(credentialsFile) ||
      credentialsFile.length > 500 ||
      credentialsFile.includes('\0')
    )
      throw Error('Staging service credentials path is required')
    if (isInsideRepo(credentialsFile, repoRoot))
      throw Error('Staging service credentials must be outside the repository')
    if (credentialsFile === studioHome)
      throw Error('Staging service credentials path is invalid')
  }

  return {
    projectId,
    origin,
    allowedEmails: Object.freeze(allowedEmails),
    studioHome,
    credentialsFile,
    ownerApprovalRef: approval.ownerApprovalRef.trim(),
  }
}

// Invitation-only identity predicate: the token email must be on the staging
// allowlist. Session policy (session-policy.js) owns verified-email and MFA
// decisions so staging requests have one authoritative gate. Public sign-up
// must also be disabled in the staging Firebase project.
export function checkStagingToken(token, allowedEmails) {
  if (!token || typeof token !== 'object') return false
  if (typeof token.email !== 'string') return false
  const allowed = new Set(
    (allowedEmails || []).map((email) => String(email).toLowerCase()),
  )
  return allowed.has(token.email.toLowerCase())
}

// Demo CSP is unchanged from the local loopback Studio. Staging CSP is
// stricter: default deny, self-only scripts, no frames, no loopback or
// emulator origins. The style exception is required by the existing UI and is
// documented in STAGING.md.
export function contentSecurityPolicy({ demo = false, origin, projectId, directory }) {
  if (demo) {
    return (
      "default-src 'self'; frame-ancestors 'none'; frame-src http://127.0.0.1:4191; base-uri 'none'; object-src 'none'; img-src 'self' data:; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com" +
      (directory && projectId === 'demo-bursyar'
        ? ' http://127.0.0.1:9099'
        : '') +
      "; style-src 'self' 'unsafe-inline'; form-action 'none'"
    )
  }
  validateOrigin(origin)
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'",
    "manifest-src 'self'",
    "worker-src 'self'",
  ].join('; ')
}
