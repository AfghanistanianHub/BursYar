import { DatabaseSync, backup } from 'node:sqlite'
import { openStudio } from './store.js'
import { openSync, closeSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { pathToFileURL } from 'node:url'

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
      for (const table of [
        'events',
        'revisions',
        'blocked',
        'requests',
        'research_drafts',
        'research_draft_versions',
        'research_sources',
        'research_tasks',
        'research_messages',
        'research_events',
      ])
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
  const dir = join(
    process.env.STUDIO_HOME || homedir(),
    '.bursyar-studio',
    'demo-bursyar',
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
