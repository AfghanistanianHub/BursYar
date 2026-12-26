import { checkRuntime } from './runtime.js'
import { getAuth } from 'firebase-admin/auth'
import { getApp } from 'firebase-admin/app'
import { createFirebaseVerifier } from '../engine/auth.js'
import { studioServer } from './http.js'
import { openStudio } from './store.js'
import { mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

process.umask(0o077)
const projectId = process.env.FIREBASE_PROJECT_ID
const repoRoot = fileURLToPath(new URL('..', import.meta.url))
// Demo mode returns null; approved staging returns its validated config.
const stagingConfig = checkRuntime(process.env, { repoRoot })
const verify = createFirebaseVerifier({ projectId })
const dir = join(
  process.env.STUDIO_HOME || homedir(),
  '.bursyar-studio',
  projectId,
)
mkdirSync(dir, { recursive: true })
const store = openStudio(join(dir, 'editorial.sqlite'))
studioServer({
  store,
  projectId,
  verify,
  origin: stagingConfig
    ? stagingConfig.origin
    : 'http://127.0.0.1:4190',
  lookup: (id) => getAuth(getApp('bursyar-inference')).getUser(id),
  staging: !!stagingConfig,
  allowedEmails: stagingConfig ? stagingConfig.allowedEmails : [],
}).listen(4190, '127.0.0.1')
