// Guarded synthetic seed for an owner-approved staging store.
// It refuses to run until the staging manifest is approved and STUDIO_MODE is
// staging. It creates one clearly synthetic draft owned by a staging test
// researcher UID. It never touches production data, Firebase Auth or hosting.
import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import stagingApproval from './staging.approval.json' with { type: 'json' }
import { validateStagingConfig } from './staging.js'
import { openStudio } from './store.js'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const uidIndex = process.argv.indexOf('--researcher-uid')
const researcherUid = uidIndex >= 0 ? process.argv[uidIndex + 1] : ''
try {
  const config = validateStagingConfig(stagingApproval, process.env, {
    repoRoot,
    requireCredentials: false,
  })
  if (!/^[\w-]{1,128}$/.test(researcherUid || '') || researcherUid === 'system')
    throw Error('Provide --researcher-uid with the staging test researcher UID')
  const dir = join(config.studioHome, '.bursyar-studio', config.projectId)
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const store = openStudio(join(dir, 'editorial.sqlite'))
  try {
    const label = 'Synthetic staging sample (not a real scholarship)'
    const data = {
      sourceId: '',
      name: { en: label, fa: label, ps: label },
      summary: {
        en: 'Synthetic staging record for workflow checks only. Not real scholarship data.',
        fa: 'Synthetic staging record for workflow checks only. Not real scholarship data.',
        ps: 'Synthetic staging record for workflow checks only. Not real scholarship data.',
      },
      provider: 'Synthetic Staging Provider',
      institution: 'Synthetic Staging University',
      country: 'Staging',
      officialUrl: '',
      academicLevel: ['master'],
      fundingCoverage: { status: 'unknown', value: '', sourceId: '', evidence: '' },
      nationalityRequirements: { status: 'unknown', value: '', sourceId: '', evidence: '' },
      residencyRequirements: { status: 'unknown', value: '', sourceId: '', evidence: '' },
      academicRequirements: { status: 'unknown', value: '', sourceId: '', evidence: '' },
      languageRequirements: { status: 'unknown', value: '', sourceId: '', evidence: '' },
      ageRestriction: { status: 'unknown', value: '', sourceId: '', evidence: '' },
      requiredDocuments: { status: 'unknown', value: '', sourceId: '', evidence: '' },
      applicationMethod: { status: 'unknown', value: '', sourceId: '', evidence: '' },
      applicantRestrictions: { status: 'unknown', value: '', sourceId: '', evidence: '' },
      applicationOpens: { status: 'unknown', value: '' },
      applicationCloses: { status: 'unknown', value: '' },
      afghanEligibility: 'unreviewed',
      afghanEligibilityEvidence: '',
      sourceEvidence: '',
      researchNotes: 'Synthetic staging seed. Not production data.',
      lastVerificationDate: '',
    }
    const result = await store.research(
      { uid: researcherUid, role: 'researcher', recent: true, mfa: false },
      {
        kind: 'research',
        action: 'discover',
        id: 'staging-synthetic-001',
        data,
      },
    )
    console.log('Seeded synthetic staging draft: ' + JSON.stringify(result))
  } finally {
    store.close()
  }
} catch (error) {
  console.error('Staging seed rejected: ' + error.message)
  process.exit(1)
}
