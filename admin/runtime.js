import stagingApproval from './staging.approval.json' with { type: 'json' }
import { validateStagingConfig } from './staging.js'

// The browser build reads the same approval manifest. It stays null until the
// owner approves staging in a reviewed commit, so the build cannot initialize
// Firebase against an unapproved project.
export const stagingProject =
  stagingApproval && stagingApproval.approved === true
    ? stagingApproval.projectId
    : null

// Fail-closed runtime gate. Local demo mode stays loopback-only. Staging mode
// requires a complete owner-approved manifest and rejects production hosts,
// emulator settings and any unapproved project.
export function checkRuntime(env, options = {}) {
  if (env.STUDIO_MODE === 'staging')
    return validateStagingConfig(stagingApproval, env, options)
  if (
    env.NODE_ENV === 'production' ||
    env.VERCEL ||
    env.RENDER ||
    env.FIREBASE_AUTH_EMULATOR_HOST
  )
    throw Error('Studio hosting disabled')
  if (env.FIREBASE_PROJECT_ID !== 'demo-bursyar')
    throw Error('Project not approved')
  return null
}
