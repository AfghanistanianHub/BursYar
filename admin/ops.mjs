import { DatabaseSync, backup } from 'node:sqlite'
import { openStudio } from './store.js'
import { openSync, closeSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import stagingApproval from './staging.approval.json' with { type: 'json' }
import { validateStagingConfig } from './staging.js'

// Reserve the destination exclusively. Never restore over an active database.
export async function copyVerified(source, destination) {
  process.umask(0o077)
  const db = new DatabaseSync(source, { readOnly: true })
  try {
    closeSync(openSync(destination, 'wx', 0o600))
    await backup(db, destination)
    const check = new DatabaseSync(destination, { readOnly: true })
    try {
      if (
        check.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok'
      )
        throw Error('Backup integrity')
      for (const table of ['events', 'revisions', 'blocked', 'requests'])
        check.prepare('SELECT 1 FROM ' + table + ' LIMIT 1').get()
      // Research tables were added after the original Admin Studio schema.
      // Backups made before that addition must stay restorable; if any
      // research table is present, require the full research set.
      const researchTables = [
        'research_drafts',
        'research_draft_versions',
        'research_sources',
        'research_tasks',
        'research_messages',
        'research_events',
      ]
      const names = new Set(
        check
          .prepare("SELECT name FROM sqlite_master WHERE type='table'")
          .all()
          .map((row) => row.name),
      )
      if (researchTables.some((table) => names.has(table)))
        for (const table of researchTables)
          check.prepare('SELECT 1 FROM ' + table + ' LIMIT 1').get()
    } finally {
      check.close()
    }
  } finally {
    db.close()
  }
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const [, , command, target] = process.argv
  const repoRoot = fileURLToPath(new URL('..', import.meta.url))
  const staging =
    process.env.STUDIO_MODE === 'staging'
      ? validateStagingConfig(stagingApproval, process.env, {
          repoRoot,
          requireCredentials: false,
        })
      : null
  if (
    !staging &&
    (process.env.FIREBASE_PROJECT_ID ?? 'demo-bursyar') !== 'demo-bursyar'
  )
    throw Error('Project not approved')
  const dir = join(
    process.env.STUDIO_HOME || homedir(),
    '.bursyar-studio',
    staging ? staging.projectId : 'demo-bursyar',
  )
  const db = join(dir, 'editorial.sqlite')
  if (command === 'deny' && /^[\w-]{1,128}$/.test(target || '')) {
    const store = openStudio(db)
    store.deny(target, 'offline-operator')
    store.close()
  } else if (command === 'backup' && target) await copyVerified(db, target)
  else if (command === 'restore' && target)
    await copyVerified(target, db + '.restored')
  else throw Error('Expected deny UID, backup PATH or restore PATH')
}
