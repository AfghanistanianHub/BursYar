// Fail-closed staging configuration check. Exit 0 only when the checked-in
// owner approval manifest validates against the current environment.
import { fileURLToPath } from 'node:url'
import stagingApproval from './staging.approval.json' with { type: 'json' }
import { validateStagingConfig } from './staging.js'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
try {
  const config = validateStagingConfig(stagingApproval, process.env, { repoRoot })
  console.log(
    'Staging configuration valid: project=' +
      config.projectId +
      ' origin=' +
      config.origin,
  )
} catch (error) {
  console.error('Staging configuration rejected: ' + error.message)
  process.exit(1)
}
