import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  ACTION_POLICY,
  CAPABILITY_ROLES,
  TASK_TRANSITION_CAPABILITIES,
  authorizeAction,
  capabilitiesForRole,
  capabilitiesForSessionRole,
  hasCapability,
  requireCapability,
  requireTaskTransition,
  researchRoleForTokenRole,
  requiresMfa,
} from './research-access.js'
import {
  TASK_TRANSITIONS,
  draftAllowsApprove,
  draftAllowsArchive,
  draftAllowsPublish,
  draftAllowsRequestChanges,
  draftAllowsReverify,
  draftAllowsSave,
  draftAllowsSubmit,
  draftAllowsVerify,
  savedDraftState,
  taskNextState,
} from './research-workflow.js'
import { RESEARCH_SCHEMA_SQL } from './research-schema.js'
import { openStudio } from './store.js'

const denials = (fn) =>
  assert.throws(fn, (error) => error && error.status === 403)

const EXPECTED_ACTIONS = [
  'read',
  'catalog',
  'checks',
  'thread',
  'report',
  'assistant',
  'create',
  'discover',
  'save',
  'verify',
  'submit',
  'request_changes',
  'approve',
  'publish',
  'archive',
  'reverify',
  'source_submit',
  'source_approve',
  'source_retire',
  'source_check',
  'link_save',
  'link_delete',
  'comment',
  'acknowledge',
  'mark_read',
  'note_add',
  'onboarding',
  'task_create',
  'task_transition',
]
const READ_ONLY_ACTIONS = [
  'read',
  'catalog',
  'checks',
  'thread',
  'report',
  'assistant',
]

test('capability policy maps every Research Studio action to explicit roles', () => {
  assert.deepEqual(Object.keys(ACTION_POLICY).sort(), [...EXPECTED_ACTIONS].sort())
  for (const [action, policy] of Object.entries(ACTION_POLICY)) {
    assert.ok(
      Object.hasOwn(CAPABILITY_ROLES, policy.capability),
      action + ' references an unknown capability',
    )
    assert.ok(CAPABILITY_ROLES[policy.capability].length > 0, action)
    assert.equal(
      policy.recent === true,
      !READ_ONLY_ACTIONS.includes(action),
      action + ' recent-auth policy',
    )
  }
  assert.deepEqual(
    Object.keys(TASK_TRANSITION_CAPABILITIES).sort(),
    [...TASK_TRANSITIONS].sort(),
  )
  for (const capability of Object.values(TASK_TRANSITION_CAPABILITIES))
    assert.ok(Object.hasOwn(CAPABILITY_ROLES, capability))
  assert.ok(requiresMfa('draft.approve'))
  assert.ok(requiresMfa('draft.review'))
  assert.ok(requiresMfa('source.approve'))
  assert.ok(requiresMfa('task.decide'))
  assert.equal(requiresMfa('draft.create'), false)
  assert.equal(requiresMfa('research.read'), false)

  // Deny-by-default for unknown roles, unknown capabilities and reviewer.
  assert.equal(hasCapability('reviewer', 'research.read'), false)
  assert.equal(hasCapability('content', 'research.read'), false)
  assert.equal(hasCapability(undefined, 'research.read'), false)
  assert.equal(hasCapability('super', 'unknown.capability'), false)
  assert.deepEqual(capabilitiesForRole('reviewer'), [])
  assert.deepEqual(capabilitiesForRole(undefined), [])
  assert.deepEqual(capabilitiesForSessionRole('unknown'), [])
  assert.equal(researchRoleForTokenRole('super'), 'owner')
  assert.equal(researchRoleForTokenRole('lead'), 'lead')
  assert.equal(researchRoleForTokenRole('researcher'), 'researcher')
  assert.equal(researchRoleForTokenRole('reviewer'), null)
  assert.equal(researchRoleForTokenRole('content'), null)

  // Role separation matrix.
  assert.equal(hasCapability('researcher', 'draft.create'), true)
  assert.equal(hasCapability('researcher', 'draft.approve'), false)
  assert.equal(hasCapability('researcher', 'draft.review'), false)
  assert.equal(hasCapability('researcher', 'source.approve'), false)
  assert.equal(hasCapability('researcher', 'task.decide'), false)
  assert.equal(hasCapability('researcher', 'task.work'), true)
  assert.equal(hasCapability('researcher', 'feedback.acknowledge'), true)
  assert.equal(hasCapability('researcher', 'link.manage'), true)
  assert.equal(hasCapability('lead', 'research.supervise'), true)
  assert.equal(hasCapability('lead', 'draft.review'), true)
  assert.equal(hasCapability('lead', 'draft.note'), true)
  assert.equal(hasCapability('lead', 'source.approve'), true)
  assert.equal(hasCapability('lead', 'task.create'), true)
  assert.equal(hasCapability('lead', 'task.decide'), true)
  assert.equal(hasCapability('lead', 'draft.create'), false)
  assert.equal(hasCapability('lead', 'draft.approve'), false)
  assert.equal(hasCapability('lead', 'draft.publish'), false)
  assert.equal(hasCapability('lead', 'draft.archive'), false)
  assert.equal(hasCapability('lead', 'draft.reverify'), false)
  assert.equal(hasCapability('lead', 'task.work'), false)
  assert.equal(hasCapability('super', 'draft.approve'), true)
  assert.equal(hasCapability('super', 'draft.publish'), true)
  assert.equal(hasCapability('super', 'research.supervise'), true)
  assert.equal(hasCapability('super', 'draft.create'), false)
  assert.equal(hasCapability('super', 'task.work'), false)

  assert.ok(capabilitiesForSessionRole('owner').includes('draft.approve'))
  assert.ok(!capabilitiesForSessionRole('lead').includes('draft.approve'))
  assert.ok(capabilitiesForSessionRole('researcher').includes('draft.create'))
})

test('authorization enforcement denies missing MFA and stale authentication', () => {
  denials(() =>
    requireCapability(
      { role: 'reviewer', recent: true, mfa: true },
      'research.read',
    ),
  )
  denials(() =>
    requireCapability(
      { role: 'researcher', recent: true, mfa: true },
      'unknown.capability',
    ),
  )
  assert.equal(
    requireCapability(
      { role: 'researcher', recent: true, mfa: false },
      'draft.create',
    ),
    true,
  )
  // Supervisor review requires a second factor even inside the handler.
  denials(() =>
    requireCapability(
      { role: 'lead', recent: true, mfa: false },
      'draft.review',
    ),
  )
  assert.equal(
    requireCapability(
      { role: 'lead', recent: true, mfa: true },
      'draft.review',
    ),
    true,
  )
  // Owner-only publication also requires a second factor.
  denials(() =>
    requireCapability(
      { role: 'super', recent: true, mfa: false },
      'draft.approve',
    ),
  )
  assert.equal(
    requireCapability(
      { role: 'super', recent: true, mfa: true },
      'draft.approve',
    ),
    true,
  )

  assert.equal(
    authorizeAction(
      { role: 'researcher', recent: true, mfa: false },
      'create',
    ),
    true,
  )
  denials(() =>
    authorizeAction(
      { role: 'researcher', recent: false, mfa: false },
      'create',
    ),
  )
  denials(() =>
    authorizeAction({ role: 'lead', recent: true, mfa: true }, 'create'),
  )
  denials(() =>
    authorizeAction({ role: 'super', recent: false, mfa: true }, 'approve'),
  )
  assert.equal(
    authorizeAction({ role: 'super', recent: true, mfa: true }, 'approve'),
    true,
  )
  assert.equal(
    authorizeAction(
      { role: 'researcher', recent: true, mfa: false },
      'unknown_action',
    ),
    false,
  )

  // Task transitions depend on the transition, not only the action name.
  assert.equal(
    authorizeAction(
      { role: 'researcher', recent: true, mfa: false },
      'task_transition',
    ),
    true,
  )
  assert.equal(
    requireTaskTransition(
      { role: 'researcher', recent: true, mfa: false },
      'start',
    ),
    true,
  )
  denials(() =>
    requireTaskTransition(
      { role: 'lead', recent: true, mfa: true },
      'start',
    ),
  )
  assert.equal(
    requireTaskTransition({ role: 'lead', recent: true, mfa: true }, 'approve'),
    true,
  )
  denials(() =>
    requireTaskTransition(
      { role: 'researcher', recent: true, mfa: false },
      'approve',
    ),
  )
  denials(() =>
    requireTaskTransition(
      { role: 'lead', recent: true, mfa: false },
      'approve',
    ),
  )
})

test('workflow rules define draft and task transitions', () => {
  for (const state of [
    'discovered',
    'draft',
    'verification',
    'changes_requested',
    'published',
    'reverification',
  ])
    assert.equal(draftAllowsSave(state), true, 'save ' + state)
  for (const state of ['submitted', 'approved', 'archived', 'unknown'])
    assert.equal(draftAllowsSave(state), false, 'save ' + state)
  assert.equal(savedDraftState('published'), 'reverification')
  assert.equal(savedDraftState('draft'), 'draft')
  assert.equal(savedDraftState('changes_requested'), 'draft')

  for (const state of ['draft', 'verification', 'reverification'])
    assert.equal(draftAllowsVerify(state), true, 'verify ' + state)
  for (const state of ['discovered', 'submitted', 'approved', 'published', 'archived'])
    assert.equal(draftAllowsVerify(state), false, 'verify ' + state)

  assert.equal(draftAllowsSubmit('verification'), true)
  for (const state of ['draft', 'submitted', 'approved', 'published', 'archived'])
    assert.equal(draftAllowsSubmit(state), false, 'submit ' + state)

  for (const state of ['submitted', 'approved'])
    assert.equal(draftAllowsRequestChanges(state), true, 'request_changes ' + state)
  for (const state of ['draft', 'verification', 'published', 'changes_requested'])
    assert.equal(draftAllowsRequestChanges(state), false, 'request_changes ' + state)

  assert.equal(draftAllowsApprove('submitted'), true)
  for (const state of ['draft', 'verification', 'approved', 'published', 'archived'])
    assert.equal(draftAllowsApprove(state), false, 'approve ' + state)

  assert.equal(draftAllowsPublish('approved'), true)
  for (const state of ['draft', 'submitted', 'published', 'archived'])
    assert.equal(draftAllowsPublish(state), false, 'publish ' + state)

  for (const state of ['published', 'reverification'])
    assert.equal(draftAllowsArchive(state), true, 'archive ' + state)
  for (const state of ['draft', 'submitted', 'approved', 'archived'])
    assert.equal(draftAllowsArchive(state), false, 'archive ' + state)

  assert.equal(draftAllowsReverify('published'), true)
  for (const state of ['draft', 'approved', 'reverification', 'archived'])
    assert.equal(draftAllowsReverify(state), false, 'reverify ' + state)

  assert.equal(taskNextState('assigned', 'start'), 'in_progress')
  assert.equal(taskNextState('changes_requested', 'start'), 'in_progress')
  assert.equal(taskNextState('submitted', 'start'), null)
  assert.equal(taskNextState('in_progress', 'submit'), 'submitted')
  assert.equal(taskNextState('assigned', 'submit'), null)
  assert.equal(taskNextState('submitted', 'request_changes'), 'changes_requested')
  assert.equal(taskNextState('approved', 'request_changes'), null)
  assert.equal(taskNextState('submitted', 'approve'), 'approved')
  assert.equal(taskNextState('in_progress', 'approve'), null)
  assert.equal(taskNextState('approved', 'complete'), 'completed')
  assert.equal(taskNextState('submitted', 'complete'), null)
  assert.equal(taskNextState('assigned', 'unknown'), null)
})

test('audit tables reject update and delete', () => {
  const db = new DatabaseSync(':memory:')
  db.exec(RESEARCH_SCHEMA_SQL)
  db.prepare(
    "INSERT INTO research_events(time,day,actor,role,action,resource_type,resource_id,owner,detail) VALUES('2026-12-25T00:00:00.000Z','2026-12-25','u','super','approve','draft','d1','owner','')",
  ).run()
  db.prepare(
    "INSERT INTO research_draft_events(draft_id,version,action,actor,role,from_state,to_state,note,time) VALUES('d1',1,'approve','u','super','submitted','approved','','2026-12-25T00:00:00.000Z')",
  ).run()
  assert.throws(
    () => db.prepare("UPDATE research_events SET detail='changed'").run(),
    /append-only/,
  )
  assert.throws(
    () => db.prepare('DELETE FROM research_events').run(),
    /append-only/,
  )
  assert.throws(
    () =>
      db
        .prepare("UPDATE research_draft_events SET note='changed'")
        .run(),
    /append-only/,
  )
  assert.throws(
    () => db.prepare('DELETE FROM research_draft_events').run(),
    /append-only/,
  )
  assert.equal(
    db.prepare('SELECT count(*) n FROM research_events').get().n,
    1,
  )
  assert.equal(
    db.prepare('SELECT count(*) n FROM research_draft_events').get().n,
    1,
  )
  db.close()

  const dir = mkdtempSync(join(tmpdir(), 'bursyar-audit-'))
  try {
    const path = join(dir, 'editorial.sqlite')
    const store = openStudio(path)
    store.log('u', 'denied', 'studio')
    store.close()
    const raw = new DatabaseSync(path)
    assert.throws(
      () => raw.prepare("DELETE FROM events WHERE action='denied'").run(),
      /append-only/,
    )
    assert.throws(
      () => raw.prepare("UPDATE events SET action='changed'").run(),
      /append-only/,
    )
    assert.equal(
      raw.prepare("SELECT count(*) n FROM events WHERE action='denied'").get().n,
      1,
    )
    raw.close()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('research modules keep persistence, validation, workflow and views separated', () => {
  const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')
  const sqlStatement =
    /\b(?:SELECT\s+(?:\*|DISTINCT|count|1)\b|INSERT\s+INTO\s+\w+|UPDATE\s+\w+\s+SET\b|DELETE\s+FROM\s+\w+|CREATE\s+(?:TABLE|TRIGGER|INDEX)\b|DROP\s+TABLE\b|ALTER\s+TABLE\b|PRAGMA\s+\w+|BEGIN\s+IMMEDIATE\b)/i
  const rawSqlite = /db\.(?:exec|prepare)/
  const controller = read('./research.js')
  const drafts = read('./research-drafts.js')
  const repository = read('./research-repository.js')
  const validation = read('./research-validation.js')
  const readModels = read('./research-read.js')
  const workflow = read('./research-workflow.js')
  const policy = read('./research-policy.js')
  const access = read('./research-access.js')
  const constants = read('./research-constants.js')
  const guidelines = read('./research-guidelines.js')
  const audit = read('./research-audit.js')
  const schema = read('./research-schema.js')
  const sessionPolicy = read('./session-policy.js')

  // Persistence boundary: the repository owns data SQL and schema init, the
  // schema module owns DDL/triggers, and the audit writer is confined to
  // append-only audit INSERTs. No other research server module contains SQL
  // statements or touches SQLite directly. The earlier regex-only check was
  // widened beyond a handful of SELECT/INSERT spellings and now covers every
  // server module, DDL ownership and audit SQL scope.
  assert.match(repository, sqlStatement, 'repository owns SQL')
  assert.match(repository, /RESEARCH_SCHEMA_SQL/, 'repository owns schema init')
  assert.doesNotMatch(
    repository,
    /CREATE\s+(?:TABLE|TRIGGER|INDEX)\b/i,
    'schema module owns DDL, repository must not create schema objects',
  )
  assert.match(schema, /CREATE TABLE IF NOT EXISTS research_drafts/i)
  assert.match(schema, /append-only/i)
  assert.doesNotMatch(
    schema,
    /\b(?:INSERT\s+INTO|UPDATE\s+research_|DELETE\s+FROM)\b/i,
    'schema module must not contain data DML',
  )
  const auditSql =
    audit.match(
      /'[^']*(?:SELECT|INSERT|UPDATE|DELETE|CREATE|DROP|ALTER|PRAGMA|BEGIN)[^']*'/gi,
    ) ?? []
  assert.ok(auditSql.length >= 2, 'audit writer owns audit INSERT statements')
  for (const statement of auditSql) {
    assert.match(
      statement,
      /^'INSERT INTO research_(?:events|draft_events)\b/,
      'audit SQL only appends audit rows',
    )
    assert.doesNotMatch(statement, /\b(?:UPDATE|DELETE|DROP|ALTER|CREATE)\b/i)
  }
  for (const [name, source] of [
    ['controller', controller],
    ['draft workflow', drafts],
    ['validation', validation],
    ['read models', readModels],
    ['workflow', workflow],
    ['policy', policy],
    ['access policy', access],
    ['constants', constants],
    ['guidelines', guidelines],
  ]) {
    assert.doesNotMatch(source, sqlStatement, `${name} must not contain SQL`)
    assert.doesNotMatch(source, rawSqlite, `${name} must not touch SQLite`)
  }

  // Workflow predicates and validation gates stay in their own modules.
  assert.match(drafts, /from '\.\/research-workflow\.js'/, 'drafts use workflow predicates')
  assert.match(drafts, /validation\.gate\(/, 'drafts use the validation gate')
  assert.match(validation, /evaluateDraft\(/, 'validation owns the publication gate')
  assert.match(readModels, /createResearchReadModels/, 'read models are a separate unit')
  assert.ok(
    controller.split('\n').length < 1000,
    'composition root stays below 1000 lines',
  )
  assert.ok(repository.split('\n').length < 700, 'repository stays bounded')

  // One session policy decides lifetime, recent auth, role/MFA and staging
  // invitation checks instead of duplicating them in the HTTP handler.
  assert.match(sessionPolicy, /evaluateStudioSession/)
  assert.match(sessionPolicy, /isStudioSessionCurrent/)
  const http = read('./http.js')
  const stagingModule = read('./staging.js')
  assert.match(sessionPolicy, /studioActionAllowed/)
  assert.match(http, /evaluateStudioSession\(/, 'HTTP uses the central session policy')
  assert.match(http, /studioActionAllowed\(/, 'HTTP uses the shared action gate')
  for (const [name, source] of [
    ['HTTP', http],
    ['staging module', stagingModule],
  ]) {
    assert.doesNotMatch(source, /auth_time/, `${name} does not re-derive auth_time rules`)
    assert.doesNotMatch(
      source,
      /sign_in_second_factor/,
      `${name} does not re-derive MFA rules`,
    )
  }
  assert.doesNotMatch(
    stagingModule,
    /email_verified/,
    'staging module owns invitation matching only; session policy owns verified email',
  )

  // The Research UI is split into view modules; capability checks come only
  // from the server-issued list, never a local role-to-capability fallback.
  const ui = read('./web/research-ui.js')
  const views = [
    './web/research-views-main.js',
    './web/research-views-drafts.js',
    './web/research-views-queue.js',
    './web/research-views-more.js',
  ].map(read)
  assert.ok(ui.split('\n').length < 300, 'UI shell stays small')
  for (const view of views)
    assert.ok(view.split('\n').length < 600, 'each view module stays bounded')
  assert.doesNotMatch(ui, /capabilitiesForSessionRole/, 'no client capability fallback')
  assert.match(ui, /session\.researchCapabilities/, 'UI uses server-issued capabilities')
})
