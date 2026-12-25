import { createHash, randomUUID } from 'node:crypto'
import {
  researchScholarships,
  researchSourceUrl,
  researchFreshness,
  researchCheckedOn,
  researchCheckedBy,
  researchCountries,
  researchDeadlineState,
  researchApplicantEligibility,
  filterResearch,
} from '../src/research-catalog.js'
import {
  guidelineTopics,
  guidelineProgress,
  onboardingChecklist,
} from './research-guidelines.js'
import {
  LANGUAGES,
  TASK_PRIORITIES,
  TASK_TYPES,
  SOURCE_TYPES,
  ACADEMIC_LEVELS,
  REQUIREMENT_FIELDS,
  cleanText,
  isoDay,
  addDays,
  dayDifference,
  officialSourceUrl,
  normalizeId,
  uidPattern,
  parseDraftData,
  evaluateDraft,
  toScholarshipRecord,
} from './research-policy.js'

const DRAFT_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS research_sources(
 id TEXT PRIMARY KEY, url TEXT NOT NULL UNIQUE, provider TEXT NOT NULL, title TEXT NOT NULL,
 kind TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', status TEXT NOT NULL,
 owner TEXT NOT NULL, created_at TEXT NOT NULL, approved_by TEXT, approved_at TEXT,
 retired_by TEXT, retired_at TEXT
);
CREATE TABLE IF NOT EXISTS research_source_checks(
 id INTEGER PRIMARY KEY AUTOINCREMENT, source_id TEXT NOT NULL, checked_by TEXT NOT NULL,
 checked_on TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', time TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS research_links(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, url TEXT NOT NULL, label TEXT NOT NULL,
 note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL,
 UNIQUE(owner, url)
);
CREATE TABLE IF NOT EXISTS research_drafts(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, state TEXT NOT NULL,
 current_version INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 submitted_version INTEGER, submitted_at TEXT, approved_version INTEGER,
 approved_hash TEXT, approved_by TEXT, approved_at TEXT,
 published_version INTEGER, published_time TEXT, task_id TEXT
);
CREATE TABLE IF NOT EXISTS research_draft_versions(
 draft_id TEXT NOT NULL, version INTEGER NOT NULL, data TEXT NOT NULL,
 hash TEXT NOT NULL, author TEXT NOT NULL, time TEXT NOT NULL,
 source TEXT NOT NULL DEFAULT 'human', PRIMARY KEY(draft_id, version)
);
CREATE TABLE IF NOT EXISTS research_draft_events(
 id INTEGER PRIMARY KEY AUTOINCREMENT, draft_id TEXT NOT NULL, version INTEGER NOT NULL,
 action TEXT NOT NULL, actor TEXT NOT NULL, role TEXT NOT NULL,
 from_state TEXT, to_state TEXT, note TEXT NOT NULL DEFAULT '', time TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS research_notes(
 id INTEGER PRIMARY KEY AUTOINCREMENT, draft_id TEXT NOT NULL, version INTEGER NOT NULL,
 author TEXT NOT NULL, role TEXT NOT NULL, note TEXT NOT NULL, time TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS research_tasks(
 id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL,
 type TEXT NOT NULL, assignee TEXT NOT NULL, priority TEXT NOT NULL, due TEXT,
 state TEXT NOT NULL, created_by TEXT NOT NULL, created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL, draft_id TEXT, source_url TEXT,
 version INTEGER NOT NULL DEFAULT 1, feedback TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS research_messages(
 id INTEGER PRIMARY KEY AUTOINCREMENT, thread_type TEXT NOT NULL, thread_id TEXT NOT NULL,
 author TEXT NOT NULL, author_role TEXT NOT NULL, kind TEXT NOT NULL,
 body TEXT NOT NULL, created_at TEXT NOT NULL,
 acknowledged_by TEXT, acknowledged_at TEXT
);
CREATE TABLE IF NOT EXISTS research_reads(
 uid TEXT NOT NULL, thread_type TEXT NOT NULL, thread_id TEXT NOT NULL,
 last_read INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(uid, thread_type, thread_id)
);
CREATE TABLE IF NOT EXISTS research_events(
 id INTEGER PRIMARY KEY AUTOINCREMENT, time TEXT NOT NULL, day TEXT NOT NULL,
 actor TEXT NOT NULL, role TEXT NOT NULL, action TEXT NOT NULL,
 resource_type TEXT NOT NULL, resource_id TEXT NOT NULL,
 owner TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS research_members(
 uid TEXT PRIMARY KEY, role TEXT NOT NULL, first_seen TEXT NOT NULL, last_seen TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS research_progress(
 uid TEXT NOT NULL, item TEXT NOT NULL, done_at TEXT NOT NULL,
 PRIMARY KEY(uid, item)
);`

const ASSISTANT_TASKS = [
  'summary',
  'extract',
  'compare',
  'translate',
  'missing',
  'conflicts',
  'questions',
]
const NOTIFY_CODES = [
  'draft_submitted',
  'draft_approved',
  'draft_published',
  'draft_archived',
  'reverify_requested',
  'task_assigned',
  'task_submitted',
  'task_approved',
  'task_completed',
]

const digest = (data) =>
  createHash('sha256').update(JSON.stringify(data)).digest('hex')

export function createResearch({
  db,
  log,
  requireThat,
  now = () => new Date(),
  validateScholarship,
  publishScholarship,
  archiveScholarship,
}) {
  db.exec(DRAFT_TABLE_SQL)

  const stamp = () => now().toISOString()
  const today = () => stamp().slice(0, 10)
  const all = (sql, ...args) => db.prepare(sql).all(...args)
  const one = (sql, ...args) => db.prepare(sql).get(...args)
  const run = (sql, ...args) => db.prepare(sql).run(...args)
  const exactKeys = (body, keys) =>
    Object.keys(body).length === keys.length &&
    keys.every((key) => Object.hasOwn(body, key))
  const requireExact = (body, keys) => requireThat(exactKeys(body, keys), 400)
  const needRecent = (ctx) => requireThat(ctx.recent === true, 403)
  const needResearcher = (ctx) => requireThat(ctx.role === 'researcher', 403)
  const isSupervisor = (ctx) => ctx.role === 'super' || ctx.role === 'lead'
  const needSupervisor = (ctx, mfa = false) => {
    requireThat(isSupervisor(ctx), 403)
    if (mfa) requireThat(ctx.mfa === true, 403)
  }
  // Final decisions (approval, publication, archive, reverification, task
  // finalization) remain owner-only. The verification lead can verify sources,
  // review submissions, request changes, add notes and manage tasks.
  const needOwner = (ctx, mfa = false) => {
    requireThat(ctx.role === 'super', 403)
    if (mfa) requireThat(ctx.mfa === true, 403)
  }

  function event(ctx, action, resourceType, resourceId, owner, detail = '') {
    const time = stamp()
    run(
      'INSERT INTO research_events(time,day,actor,role,action,resource_type,resource_id,owner,detail) VALUES(?,?,?,?,?,?,?,?,?)',
      time,
      time.slice(0, 10),
      ctx.uid,
      ctx.role,
      action,
      resourceType,
      resourceId,
      owner || '',
      String(detail).slice(0, 2000),
    )
    log(
      ctx.uid,
      'research:' + action,
      resourceType + '/' + resourceId + (owner ? '/' + owner : ''),
    )
  }

  // ---------- sources ----------

  function lastCheck(sourceId) {
    return one(
      'SELECT * FROM research_source_checks WHERE source_id=? ORDER BY checked_on DESC, id DESC LIMIT 1',
      sourceId,
    )
  }

  function catalogSourceView(row, date) {
    const id = 'catalog:' + row.id
    const human = lastCheck(id)
    let lastCheckedAt = researchCheckedOn(row)
    let lastCheckedBy = researchCheckedBy(row)
    if (human && (!lastCheckedAt || human.checked_on >= lastCheckedAt)) {
      lastCheckedAt = human.checked_on
      lastCheckedBy = 'human_source_check'
    }
    const freshness = researchFreshness(
      { lastCheckedAt, lastCheckedBy },
      date,
    )
    return {
      id,
      catalog: true,
      catalogId: row.id,
      url: researchSourceUrl(row.sourceUrl),
      provider: row.provider,
      title: row.title,
      kind: 'institution',
      status: 'approved',
      freshness,
      lastCheckedAt: lastCheckedAt || null,
      lastCheckedBy: lastCheckedBy || null,
      notes: '',
      mine: false,
      deadline: row.deadline ?? null,
      funding: row.funding ?? 'unknown',
      degrees: [...row.degrees],
      country: row.country,
      eligibility: researchApplicantEligibility(row),
      reviewStatus: row.reviewStatus,
    }
  }

  function customSourceView(row, date) {
    const human = lastCheck(row.id)
    const freshness =
      row.status === 'approved'
        ? human
          ? researchFreshness(
              { lastCheckedAt: human.checked_on, lastCheckedBy: 'human_source_check' },
              date,
            )
          : 'unknown'
        : 'unknown'
    return {
      id: row.id,
      catalog: false,
      url: row.url,
      provider: row.provider,
      title: row.title,
      kind: row.kind,
      status: row.status,
      freshness,
      lastCheckedAt: human?.checked_on ?? null,
      lastCheckedBy: human ? 'human_source_check' : null,
      notes: row.notes,
      mine: !!row.owner && row.owner === currentUid,
      owner: row.owner,
      createdAt: row.created_at,
      approvedAt: row.approved_at ?? null,
      retiredAt: row.retired_at ?? null,
    }
  }
  // Set for the duration of one request so view helpers know the viewer.
  let currentUid = ''

  function customSourceVisible(ctx, row) {
    if (isSupervisor(ctx)) return true
    return row.owner === ctx.uid || ['approved', 'retired'].includes(row.status)
  }

  function findCatalogRow(id) {
    if (typeof id !== 'string' || !id.startsWith('catalog:')) return null
    const suffix = id.slice('catalog:'.length)
    return researchScholarships.find((row) => row.id === suffix) ?? null
  }

  function visibleSource(ctx, id, date = now()) {
    if (typeof id !== 'string') return null
    if (id.startsWith('catalog:')) {
      const row = findCatalogRow(id)
      return row ? catalogSourceView(row, date) : null
    }
    const row = one('SELECT * FROM research_sources WHERE id=?', id)
    if (!row || !customSourceVisible(ctx, row)) return null
    const view = customSourceView(row, date)
    view.mine = row.owner === ctx.uid
    return view
  }

  function visibleSources(ctx, date = now()) {
    const output = researchScholarships.map((row) => {
      const view = catalogSourceView(row, date)
      return view
    })
    for (const row of all('SELECT * FROM research_sources ORDER BY created_at, id')) {
      if (!customSourceVisible(ctx, row)) continue
      const view = customSourceView(row, date)
      view.mine = row.owner === ctx.uid
      output.push(view)
    }
    return output
  }

  // ---------- drafts ----------

  function draftRow(id) {
    return one('SELECT * FROM research_drafts WHERE id=?', id)
  }

  function draftVersion(draftId, version) {
    const row = one(
      'SELECT * FROM research_draft_versions WHERE draft_id=? AND version=?',
      draftId,
      version,
    )
    return row ? { ...row, data: JSON.parse(row.data) } : null
  }

  function draftData(row) {
    return draftVersion(row.id, row.current_version).data
  }

  function draftVisible(ctx, row) {
    return isSupervisor(ctx) || row.owner === ctx.uid
  }

  function requireDraft(ctx, id) {
    requireThat(typeof id === 'string' && normalizeId(id), 400)
    const row = draftRow(id)
    requireThat(row && draftVisible(ctx, row), 404)
    return row
  }

  function draftSummary(ctx, row) {
    const data = draftData(row)
    return {
      id: row.id,
      state: row.state,
      version: row.current_version,
      name: data.name,
      provider: data.provider,
      institution: data.institution,
      country: data.country,
      officialUrl: data.officialUrl,
      deadline: data.applicationCloses,
      updatedAt: row.updated_at,
      approvedVersion: row.approved_version,
      publishedVersion: row.published_version,
      submittedVersion: row.submitted_version,
      mine: row.owner === ctx.uid,
      ...(isSupervisor(ctx) || row.owner === ctx.uid
        ? { owner: row.owner }
        : {}),
    }
  }

  function visibleDrafts(ctx) {
    const rows = isSupervisor(ctx)
      ? all('SELECT * FROM research_drafts ORDER BY updated_at DESC, id')
      : all(
          'SELECT * FROM research_drafts WHERE owner=? ORDER BY updated_at DESC, id',
          ctx.uid,
        )
    return rows
  }

  function draftGate(ctx, draft, data, mode) {
    const date = now()
    const day = today()
    const sourceCache = new Map()
    const getSource = (id) => {
      if (!sourceCache.has(id)) sourceCache.set(id, visibleSource(ctx, id, date))
      return sourceCache.get(id)
    }
    const allDraftRows = all('SELECT * FROM research_drafts')
    const duplicates = (candidate) => {
      const found = new Map()
      const url =
        candidate.officialUrl ||
        (candidate.sourceId ? getSource(candidate.sourceId)?.url : null)
      if (!url) return []
      const catalogRow = researchScholarships.find(
        (row) => researchSourceUrl(row.sourceUrl) === url,
      )
      if (catalogRow && candidate.sourceId !== 'catalog:' + catalogRow.id)
        found.set('catalog', { type: 'catalog', id: catalogRow.id })
      for (const other of allDraftRows) {
        if (other.id === draft.id || other.state === 'archived') continue
        const otherData = draftData(other)
        let otherUrl = otherData.officialUrl
        if (!otherUrl && otherData.sourceId) {
          if (otherData.sourceId.startsWith('catalog:')) {
            const cat = findCatalogRow(otherData.sourceId)
            otherUrl = cat ? researchSourceUrl(cat.sourceUrl) : ''
          } else {
            const row = one(
              'SELECT url FROM research_sources WHERE id=?',
              otherData.sourceId,
            )
            otherUrl = row?.url || ''
          }
        }
        if (otherUrl === url || otherData.sourceId === candidate.sourceId)
          found.set('draft', { type: 'draft', id: other.id })
      }
      const liveRows = all(
        "SELECT id FROM live WHERE kind='scholarship' AND id<>? AND json_extract(data,'$.source')=?",
        draft.id,
        url,
      )
      for (const row of liveRows)
        found.set('published', { type: 'published', id: row.id })
      const existingRows = all(
        "SELECT DISTINCT id, state FROM latest WHERE kind='scholarship' AND id<>? AND state!='archived' AND json_extract(data,'$.source')=?",
        draft.id,
        url,
      )
      for (const row of existingRows) {
        if (row.state === 'published') continue
        found.set('existing', { type: 'existing', id: row.id })
      }
      return [...found.values()]
    }
    const result = evaluateDraft(data, {
      today: day,
      mode,
      getSource,
      duplicates,
      published:
        draft.published_version !== null &&
        draft.current_version > draft.published_version,
    })
    if (mode === 'publish' && result.errors.length === 0) {
      try {
        if (typeof validateScholarship === 'function')
          validateScholarship(toScholarshipRecord(data))
      } catch {
        const finding = {
          code: 'record_invalid',
          severity: 'error',
          field: 'applicantRestrictions',
        }
        result.findings.push(finding)
        result.errors.push(finding)
      }
    }
    return result
  }

  function recordDraftEvent(
    draftId,
    version,
    action,
    ctx,
    fromState,
    toState,
    note = '',
  ) {
    run(
      'INSERT INTO research_draft_events(draft_id,version,action,actor,role,from_state,to_state,note,time) VALUES(?,?,?,?,?,?,?,?,?)',
      draftId,
      version,
      action,
      ctx.uid,
      ctx.role,
      fromState ?? null,
      toState ?? null,
      note,
      stamp(),
    )
  }

  // ---------- messages and unread ----------

  function message(
    ctx,
    threadType,
    threadId,
    kind,
    body,
    { author = ctx.uid, authorRole = ctx.role } = {},
  ) {
    const time = stamp()
    const result = run(
      'INSERT INTO research_messages(thread_type,thread_id,author,author_role,kind,body,created_at) VALUES(?,?,?,?,?,?,?)',
      threadType,
      threadId,
      author,
      authorRole,
      kind,
      body,
      time,
    )
    return Number(result.lastInsertRowid)
  }

  function notify(ctx, threadType, threadId, code, { author = ctx.uid, authorRole = ctx.role } = {}) {
    if (!NOTIFY_CODES.includes(code)) throw Error('Unknown notification')
    return message(ctx, threadType, threadId, 'notification', 'notify:' + code, {
      author,
      authorRole,
    })
  }

  function unreadCount(uid, threadType, threadId) {
    const cursor = one(
      'SELECT last_read FROM research_reads WHERE uid=? AND thread_type=? AND thread_id=?',
      uid,
      threadType,
      threadId,
    )
    return one(
      'SELECT count(*) n FROM research_messages WHERE thread_type=? AND thread_id=? AND id>? AND author!=?',
      threadType,
      threadId,
      cursor?.last_read ?? 0,
      uid,
    ).n
  }

  function messageView(ctx, row) {
    const notify = row.body.startsWith('notify:')
      ? row.body.slice('notify:'.length)
      : null
    return {
      id: row.id,
      threadType: row.thread_type,
      threadId: row.thread_id,
      author: row.author,
      authorRole: row.author_role,
      kind: row.kind,
      code: notify,
      body: notify ? '' : row.body,
      createdAt: row.created_at,
      acknowledgedBy: row.acknowledged_by ?? null,
      acknowledgedAt: row.acknowledged_at ?? null,
      mine: row.author === ctx.uid,
      canAcknowledge:
        ctx.role === 'researcher' &&
        row.author !== ctx.uid &&
        ['feedback', 'correction'].includes(row.kind) &&
        !row.acknowledged_by,
    }
  }

  function threadAccess(ctx, threadType, threadId) {
    requireThat(['draft', 'task'].includes(threadType), 400)
    requireThat(typeof threadId === 'string' && normalizeId(threadId), 400)
    if (threadType === 'draft') {
      const row = draftRow(threadId)
      requireThat(row && draftVisible(ctx, row), 404)
      return {
        ok: true,
        title: draftData(row).name?.en || row.id,
        state: row.state,
        owner: row.owner,
      }
    }
    const task = one('SELECT * FROM research_tasks WHERE id=?', threadId)
    requireThat(
      task && (isSupervisor(ctx) || task.assignee === ctx.uid),
      404,
    )
    return { ok: true, title: task.title, state: task.state, owner: task.assignee }
  }

  function threadMessages(ctx, threadType, threadId) {
    return all(
      'SELECT * FROM research_messages WHERE thread_type=? AND thread_id=? ORDER BY id',
      threadType,
      threadId,
    ).map((row) => messageView(ctx, row))
  }

  function lastMessage(threadType, threadId) {
    return one(
      'SELECT * FROM research_messages WHERE thread_type=? AND thread_id=? ORDER BY id DESC LIMIT 1',
      threadType,
      threadId,
    )
  }

  function accessibleThreads(ctx) {
    const threads = []
    const drafts = isSupervisor(ctx)
      ? all('SELECT * FROM research_drafts')
      : all('SELECT * FROM research_drafts WHERE owner=?', ctx.uid)
    for (const draft of drafts) {
      const last = lastMessage('draft', draft.id)
      if (!last) continue
      threads.push({
        threadType: 'draft',
        threadId: draft.id,
        title: draftData(draft).name?.en || draft.id,
        state: draft.state,
        unread: unreadCount(ctx.uid, 'draft', draft.id),
        last: {
          kind: last.kind,
          code: last.body.startsWith('notify:')
            ? last.body.slice(7)
            : null,
          body: last.body.startsWith('notify:') ? '' : last.body,
          createdAt: last.created_at,
          mine: last.author === ctx.uid,
        },
      })
    }
    const tasks = isSupervisor(ctx)
      ? all('SELECT * FROM research_tasks')
      : all('SELECT * FROM research_tasks WHERE assignee=?', ctx.uid)
    for (const task of tasks) {
      const last = lastMessage('task', task.id)
      if (!last) continue
      threads.push({
        threadType: 'task',
        threadId: task.id,
        title: task.title,
        state: task.state,
        unread: unreadCount(ctx.uid, 'task', task.id),
        last: {
          kind: last.kind,
          code: last.body.startsWith('notify:')
            ? last.body.slice(7)
            : null,
          body: last.body.startsWith('notify:') ? '' : last.body,
          createdAt: last.created_at,
          mine: last.author === ctx.uid,
        },
      })
    }
    threads.sort((a, b) =>
      String(b.last.createdAt).localeCompare(String(a.last.createdAt)),
    )
    return threads
  }

  // ---------- tasks ----------

  function taskView(ctx, row) {
    let draft = null
    if (row.draft_id) {
      const d = draftRow(row.draft_id)
      if (d && draftVisible(ctx, d))
        draft = {
          id: d.id,
          state: d.state,
          name: draftData(d).name,
        }
    }
    const thread = lastMessage('task', row.id)
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      type: row.type,
      assignee: row.assignee,
      priority: row.priority,
      due: row.due || '',
      state: row.state,
      createdBy: row.created_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      draftId: row.draft_id || '',
      sourceUrl: row.source_url || '',
      version: row.version,
      feedback: row.feedback || '',
      draft,
      unread: unreadCount(ctx.uid, 'task', row.id),
      hasThread: !!thread,
    }
  }

  function visibleTasks(ctx) {
    return (
      isSupervisor(ctx)
        ? all('SELECT * FROM research_tasks ORDER BY updated_at DESC, id')
        : all(
            'SELECT * FROM research_tasks WHERE assignee=? ORDER BY updated_at DESC, id',
            ctx.uid,
          )
    ).map((row) => taskView(ctx, row))
  }

  function researcherMembers() {
    const set = new Set()
    for (const row of all("SELECT uid FROM research_members WHERE role='researcher'"))
      set.add(row.uid)
    for (const row of all('SELECT DISTINCT assignee FROM research_tasks'))
      set.add(row.assignee)
    for (const row of all('SELECT DISTINCT owner FROM research_drafts'))
      set.add(row.owner)
    return [...set].filter((uid) => uid !== 'system').sort()
  }

  // ---------- reports ----------

  function metricsFor(from, to, ownerFilter) {
    const events = all(
      "SELECT * FROM research_events WHERE day>=? AND day<=? AND (?='' OR owner=?)",
      from,
      to,
      ownerFilter,
      ownerFilter,
    )
    const opportunities = new Set()
    const days = new Map()
    const dayRow = (day) => {
      if (!days.has(day))
        days.set(day, {
          day,
          draftsCreated: 0,
          submissionsReviewed: 0,
          approved: 0,
          returned: 0,
          published: 0,
          sourcesVerified: 0,
        })
      return days.get(day)
    }
    const totals = {
      opportunitiesResearched: 0,
      draftsCreated: 0,
      submissionsReviewed: 0,
      approvedResearch: 0,
      returnedSubmissions: 0,
      sourcesVerified: 0,
      publishedRecordsContributed: 0,
    }
    for (const item of events) {
      if (item.resource_type === 'draft') {
        if (['create', 'discover', 'save', 'verify', 'submit'].includes(item.action))
          opportunities.add(item.resource_id)
        if (['create', 'discover'].includes(item.action)) {
          totals.draftsCreated++
          dayRow(item.day).draftsCreated++
        }
        if (['approve', 'request_changes'].includes(item.action)) {
          totals.submissionsReviewed++
          dayRow(item.day).submissionsReviewed++
        }
        if (item.action === 'approve') {
          totals.approvedResearch++
          dayRow(item.day).approved++
        }
        if (item.action === 'request_changes') {
          totals.returnedSubmissions++
          dayRow(item.day).returned++
        }
        if (item.action === 'publish') {
          totals.publishedRecordsContributed++
          dayRow(item.day).published++
        }
      }
      if (item.action === 'source_check' && item.actor === item.owner) {
        totals.sourcesVerified++
        dayRow(item.day).sourcesVerified++
      }
    }
    totals.opportunitiesResearched = opportunities.size
    return {
      metrics: totals,
      activity: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
    }
  }

  function buildReport(ctx, body) {
    requireExact(body, ['kind', 'action', 'from', 'to', 'researcher'])
    requireThat(typeof body.from === 'string' && typeof body.to === 'string', 400)
    requireThat(typeof body.researcher === 'string', 400)
    const day = today()
    const from = body.from === '' ? addDays(day, -29) : isoDay(body.from)
    const to = body.to === '' ? day : isoDay(body.to)
    requireThat(from && to && from <= to, 400)
    requireThat(dayDifference(from, to) <= 366, 400)
    const supervisor = isSupervisor(ctx)
    let target = ''
    if (!supervisor) {
      requireThat(!body.researcher || body.researcher === ctx.uid, 403)
      target = ctx.uid
    } else {
      requireThat(body.researcher === '' || uidPattern(body.researcher), 400)
      target = body.researcher
    }
    const range = metricsFor(from, to, target)
    const drafts = all('SELECT * FROM research_drafts').filter(
      (row) => !target || row.owner === target,
    )
    const expired = []
    let stated = 0
    let linked = 0
    let unknown = 0
    let evidenceDrafts = 0
    for (const row of drafts) {
      const data = draftData(row)
      if (
        row.state !== 'archived' &&
        data.applicationCloses.status === 'stated' &&
        data.applicationCloses.value < day
      )
        expired.push({
          id: row.id,
          title: data.name.en || row.id,
          deadline: data.applicationCloses.value,
          state: row.state,
          ...(supervisor ? { owner: row.owner } : {}),
        })
      if (row.updated_at.slice(0, 10) >= from && row.updated_at.slice(0, 10) <= to) {
        evidenceDrafts++
        for (const field of REQUIREMENT_FIELDS) {
          const requirement = data[field]
          if (requirement.status === 'unknown') unknown++
          else {
            stated++
            if (requirement.sourceId && requirement.evidence.trim().length >= 8)
              linked++
          }
        }
      }
    }
    const tasks = all('SELECT * FROM research_tasks').filter(
      (row) => row.state !== 'completed' && (!target || row.assignee === target),
    )
    const outstandingTasks = {
      total: tasks.length,
      overdue: tasks.filter((row) => row.due && row.due < day).length,
      byState: Object.fromEntries(
        ['assigned', 'in_progress', 'submitted', 'changes_requested', 'approved'].map(
          (state) => [state, tasks.filter((row) => row.state === state).length],
        ),
      ),
    }
    const weekDay = new Date(day + 'T00:00:00Z').getUTCDay()
    const weekStart = addDays(day, -((weekDay + 6) % 7))
    const monthStart = day.slice(0, 8) + '01'
    return {
      from,
      to,
      researcher: target,
      weekly: { from: weekStart, to: day, ...metricsFor(weekStart, day, target) },
      monthly: { from: monthStart, to: day, ...metricsFor(monthStart, day, target) },
      range: { from, to, ...range },
      expired,
      outstandingTasks,
      quality: {
        drafts: evidenceDrafts,
        statedRequirements: stated,
        linkedEvidence: linked,
        unknownRequirements: unknown,
        evidenceCoverage: stated ? Math.round((linked / stated) * 100) : 0,
      },
      ...(supervisor ? { researchers: researcherMembers() } : {}),
    }
  }

  // ---------- reads ----------

  function readView(ctx, view) {
    const date = now()
    const day = today()
    if (view === 'dashboard') return dashboard(ctx, date, day)
    if (view === 'tasks') {
      return {
        tasks: visibleTasks(ctx),
        members: isSupervisor(ctx) ? researcherMembers() : [],
      }
    }
    if (view === 'discover') {
      return {
        countries: researchCountries(),
        levels: ACADEMIC_LEVELS,
        funding: ['full', 'partial', 'unknown'],
        catalogCount: researchScholarships.length,
        sources: visibleSources(ctx, date).filter(
          (source) => source.status === 'approved',
        ),
        savedLinks: all(
          'SELECT id,url,label,note,created_at createdAt FROM research_links WHERE owner=? ORDER BY created_at DESC',
          ctx.uid,
        ),
        drafts: visibleDrafts(ctx)
          .filter((row) => draftVisible(ctx, row))
          .map((row) => draftSummary(ctx, row)),
      }
    }
    if (view === 'database') {
      const published = all(
        "SELECT id,version,time,data FROM live WHERE kind='scholarship' ORDER BY time DESC, id",
      ).map((row) => {
        const data = JSON.parse(row.data)
        return {
          id: row.id,
          version: row.version,
          time: row.time,
          en: data.en,
          fa: data.fa,
          ps: data.ps,
          provider: data.provider,
          source: data.source,
          deadline: data.deadline,
        }
      })
      return {
        drafts: visibleDrafts(ctx).map((row) => draftSummary(ctx, row)),
        published,
      }
    }
    if (view === 'queue') {
      const drafts = visibleDrafts(ctx)
      const byState = (state) =>
        drafts.filter((row) => row.state === state).map((row) => draftSummary(ctx, row))
      const sources = visibleSources(ctx, date)
      const pendingSources = sources.filter(
        (source) =>
          !source.catalog &&
          source.status === 'pending' &&
          (isSupervisor(ctx) || source.owner === ctx.uid),
      )
      const staleSources = sources.filter(
        (source) =>
          source.status === 'approved' && source.freshness !== 'fresh',
      )
      const reverification = drafts
        .filter((row) => {
          if (row.state === 'reverification') return true
          if (row.state !== 'published') return false
          const data = draftData(row)
          const verificationStale =
            !data.lastVerificationDate ||
            dayDifference(data.lastVerificationDate, day) > 30
          const source = visibleSource(ctx, data.sourceId, date)
          const sourceStale =
            !source || (source.status === 'approved' && source.freshness !== 'fresh')
          return verificationStale || sourceStale
        })
        .map((row) => draftSummary(ctx, row))
      return {
        verification: byState('verification'),
        submitted: byState('submitted'),
        approved: byState('approved'),
        changesRequested: byState('changes_requested'),
        reverification,
        pendingSources,
        staleSources,
      }
    }
    if (view === 'sources') {
      const sources = visibleSources(ctx, date)
      return {
        sources,
        links: all(
          'SELECT id,url,label,note,created_at createdAt FROM research_links WHERE owner=? ORDER BY created_at DESC',
          ctx.uid,
        ),
        sourceTypes: SOURCE_TYPES,
        canApprove: isSupervisor(ctx),
      }
    }
    if (view === 'messages') {
      const threads = accessibleThreads(ctx)
      return {
        threads,
        unread: threads.reduce((total, thread) => total + thread.unread, 0),
      }
    }
    if (view === 'guidelines') {
      const done = all(
        'SELECT item FROM research_progress WHERE uid=?',
        ctx.uid,
      ).map((row) => row.item)
      return {
        topics: guidelineTopics,
        checklist: guidelineProgress(done),
        humanReviewNotice: true,
        onboardingComplete: done.length === onboardingChecklist.length,
      }
    }
    if (view === 'assistant') return assistantStatus()
    requireThat(false, 400)
  }

  function assistantStatus() {
    return {
      available: false,
      reason: 'provider_not_configured',
      manualWorkflow: true,
      provider: null,
      capabilities: ASSISTANT_TASKS,
      dataPolicy:
        'No provider is configured. No draft, source text, student data or secret leaves the Studio.',
    }
  }

  function dashboard(ctx, date, day) {
    const sources = visibleSources(ctx, date)
    const staleSources = sources.filter(
      (source) => source.status === 'approved' && source.freshness !== 'fresh',
    )
    const threads = accessibleThreads(ctx)
    if (ctx.role === 'researcher') {
      const drafts = visibleDrafts(ctx)
      const data = drafts.map((row) => ({ row, data: draftData(row) }))
      const upcoming = data
        .filter(
          ({ row, data: d }) =>
            row.state !== 'archived' &&
            d.applicationCloses.status === 'stated' &&
            d.applicationCloses.value >= day,
        )
        .sort((a, b) =>
          a.data.applicationCloses.value.localeCompare(
            b.data.applicationCloses.value,
          ),
        )
      const tasks = visibleTasks(ctx)
      const feedback = []
      const draftThreads = data.map(({ row }) => row.id)
      for (const draftId of draftThreads) {
        for (const item of threadMessages(ctx, 'draft', draftId)) {
          if (!item.mine && item.authorRole === 'super')
            feedback.push({
              ...item,
              threadTitle: drafts.find((row) => row.id === draftId)?.id,
            })
        }
      }
      for (const task of tasks) {
        for (const item of threadMessages(ctx, 'task', task.id)) {
          if (!item.mine && item.authorRole === 'super')
            feedback.push({ ...item, threadTitle: task.title })
        }
      }
      feedback.sort((a, b) => b.id - a.id)
      const done = all(
        'SELECT item FROM research_progress WHERE uid=?',
        ctx.uid,
      ).length
      return {
        role: 'researcher',
        counts: {
          assignedTasks: tasks.filter((task) => task.state !== 'completed').length,
          completedResearch: data.filter(({ row }) =>
            ['approved', 'published'].includes(row.state),
          ).length,
          drafts: data.filter(({ row }) =>
            ['discovered', 'draft', 'verification', 'changes_requested', 'reverification'].includes(
              row.state,
            ),
          ).length,
          awaitingReview: data.filter(({ row }) => row.state === 'submitted').length,
          returned: data.filter(({ row }) => row.state === 'changes_requested').length,
          published: data.filter(({ row }) => row.state === 'published').length,
          upcomingDeadlines: upcoming.length,
          sourcesNeedReverification: staleSources.length,
          unreadFeedback: threads.reduce(
            (total, thread) => total + thread.unread,
            0,
          ),
        },
        tasks: tasks
          .filter((task) => task.state !== 'completed')
          .slice(0, 5),
        drafts: drafts.slice(0, 5).map((row) => draftSummary(ctx, row)),
        upcomingDeadlines: upcoming.slice(0, 5).map(({ row, data: d }) => ({
          id: row.id,
          title: d.name.en || row.id,
          deadline: d.applicationCloses.value,
        })),
        sourcesNeedReverification: staleSources.slice(0, 5),
        recentFeedback: feedback.slice(0, 5),
        onboarding: {
          done,
          total: onboardingChecklist.length,
        },
      }
    }
    const drafts = all('SELECT * FROM research_drafts')
    const custom = all('SELECT * FROM research_sources')
    const tasks = all('SELECT * FROM research_tasks')
    const recentActivity = all(
      'SELECT time,actor,role,action,resource_type,resource_id,owner FROM research_events ORDER BY id DESC LIMIT 10',
    )
    return {
      role: ctx.role === 'super' ? 'owner' : 'lead',
      counts: {
        openTasks: tasks.filter((task) => task.state !== 'completed').length,
        awaitingReview: drafts.filter((row) => row.state === 'submitted').length,
        readyToPublish: drafts.filter((row) => row.state === 'approved').length,
        drafts: drafts.filter((row) =>
          ['discovered', 'draft', 'verification', 'changes_requested', 'reverification'].includes(
            row.state,
          ),
        ).length,
        published: drafts.filter((row) => row.state === 'published').length,
        pendingSources: custom.filter((row) => row.status === 'pending').length,
        sourcesNeedReverification: staleSources.length,
        unreadFeedback: threads.reduce((total, thread) => total + thread.unread, 0),
      },
      awaitingReview: drafts
        .filter((row) => row.state === 'submitted')
        .map((row) => draftSummary(ctx, row)),
      readyToPublish: drafts
        .filter((row) => row.state === 'approved')
        .map((row) => draftSummary(ctx, row)),
      pendingSources: visibleSources(ctx, date)
        .filter((source) => !source.catalog && source.status === 'pending')
        .slice(0, 5),
      sourcesNeedReverification: staleSources.slice(0, 5),
      recentActivity,
      researchers: researcherMembers(),
    }
  }

  // ---------- action handlers ----------

  function createDraft(ctx, body, discovered) {
    needResearcher(ctx)
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'id', 'data'])
    requireThat(typeof body.id === 'string', 400)
    const id =
      body.id === '' ? 'res-' + randomUUID().slice(0, 8) : normalizeId(body.id)
    requireThat(id && id.length >= 3, 400)
    requireThat(!draftRow(id), 409)
    requireThat(
      !one("SELECT 1 FROM revisions WHERE kind='scholarship' AND id=?", id),
      409,
    )
    const data = parseDraftData(body.data)
    const state = discovered ? 'discovered' : 'draft'
    const time = stamp()
    run(
      'INSERT INTO research_drafts(id,owner,state,current_version,created_at,updated_at) VALUES(?,?,?,?,?,?)',
      id,
      ctx.uid,
      state,
      1,
      time,
      time,
    )
    run(
      'INSERT INTO research_draft_versions(draft_id,version,data,hash,author,time,source) VALUES(?,?,?,?,?,?,?)',
      id,
      1,
      JSON.stringify(data),
      digest(data),
      ctx.uid,
      time,
      'human',
    )
    recordDraftEvent(id, 1, discovered ? 'discover' : 'create', ctx, null, state)
    event(ctx, discovered ? 'discover' : 'create', 'draft', id, ctx.uid)
    return { id, version: 1, state }
  }

  function saveDraft(ctx, body) {
    needResearcher(ctx)
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'id', 'version', 'data'])
    requireThat(Number.isSafeInteger(body.version) && body.version >= 0, 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.owner === ctx.uid, 403)
    requireThat(draft.current_version === body.version, 409)
    requireThat(
      ['discovered', 'draft', 'verification', 'changes_requested', 'published', 'reverification'].includes(
        draft.state,
      ),
      409,
    )
    const data = parseDraftData(body.data)
    const nextVersion = draft.current_version + 1
    const nextState = draft.state === 'published' ? 'reverification' : 'draft'
    const time = stamp()
    db.exec('BEGIN IMMEDIATE')
    try {
      const fresh = draftRow(draft.id)
      requireThat(fresh.current_version === body.version, 409)
      requireThat(
        !['submitted', 'approved', 'archived'].includes(fresh.state),
        409,
      )
      run(
        'INSERT INTO research_draft_versions(draft_id,version,data,hash,author,time,source) VALUES(?,?,?,?,?,?,?)',
        draft.id,
        nextVersion,
        JSON.stringify(data),
        digest(data),
        ctx.uid,
        time,
        'human',
      )
      run(
        'UPDATE research_drafts SET state=?, current_version=?, updated_at=?, submitted_version=NULL, submitted_at=NULL, approved_version=NULL, approved_hash=NULL, approved_by=NULL, approved_at=NULL WHERE id=?',
        nextState,
        nextVersion,
        time,
        draft.id,
      )
      recordDraftEvent(
        draft.id,
        nextVersion,
        draft.state === 'changes_requested' ? 'revise' : 'save',
        ctx,
        draft.state,
        nextState,
      )
      event(
        ctx,
        draft.state === 'changes_requested' ? 'revise' : 'save',
        'draft',
        draft.id,
        draft.owner,
      )
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    return { id: draft.id, version: nextVersion, state: nextState }
  }

  function checksFor(ctx, draft) {
    const data = draftData(draft)
    const verify = draftGate(ctx, draft, data, 'verify')
    const publish = draftGate(ctx, draft, data, 'publish')
    return { verify, publish }
  }

  function draftChecks(ctx, body) {
    requireExact(body, ['kind', 'action', 'id', 'version'])
    requireThat(Number.isSafeInteger(body.version) && body.version >= 1, 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.current_version === body.version, 409)
    const { verify, publish } = checksFor(ctx, draft)
    const versions = all(
      'SELECT * FROM research_draft_versions WHERE draft_id=? ORDER BY version DESC LIMIT 50',
      draft.id,
    ).map((row) => ({
      version: row.version,
      hash: row.hash,
      author: row.author,
      time: row.time,
      source: row.source,
      data: JSON.parse(row.data),
      current: row.version === draft.current_version,
    }))
    return {
      id: draft.id,
      state: draft.state,
      version: draft.current_version,
      owner: draft.owner,
      approvedVersion: draft.approved_version,
      publishedVersion: draft.published_version,
      source: draftData(draft).sourceId
        ? visibleSource(ctx, draftData(draft).sourceId, now())
        : null,
      checks: verify,
      publishChecks: publish,
      notes: all(
        'SELECT * FROM research_notes WHERE draft_id=? ORDER BY id DESC LIMIT 50',
        draft.id,
      ),
      events: all(
        'SELECT * FROM research_draft_events WHERE draft_id=? ORDER BY id DESC LIMIT 100',
        draft.id,
      ),
      versions,
    }
  }

  function verifyDraft(ctx, body) {
    needResearcher(ctx)
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'id', 'version'])
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.owner === ctx.uid, 403)
    requireThat(Number.isSafeInteger(body.version), 400)
    requireThat(draft.current_version === body.version, 409)
    requireThat(['draft', 'verification', 'reverification'].includes(draft.state), 409)
    const data = draftData(draft)
    const gate = draftGate(ctx, draft, data, 'verify')
    requireThat(gate.errors.length === 0, 400)
    if (draft.state === 'verification') return { id: draft.id, version: body.version, state: 'verification' }
    run(
      'UPDATE research_drafts SET state=?, updated_at=? WHERE id=? AND current_version=?',
      'verification',
      stamp(),
      draft.id,
      body.version,
    )
    recordDraftEvent(draft.id, body.version, 'verify', ctx, draft.state, 'verification')
    event(ctx, 'verify', 'draft', draft.id, draft.owner)
    return { id: draft.id, version: body.version, state: 'verification' }
  }

  function submitDraft(ctx, body) {
    needResearcher(ctx)
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'id', 'version'])
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.owner === ctx.uid, 403)
    requireThat(Number.isSafeInteger(body.version), 400)
    requireThat(draft.current_version === body.version, 409)
    requireThat(draft.state === 'verification', 409)
    const data = draftData(draft)
    const gate = draftGate(ctx, draft, data, 'verify')
    requireThat(gate.errors.length === 0, 400)
    const time = stamp()
    run(
      'UPDATE research_drafts SET state=?, submitted_version=?, submitted_at=?, updated_at=? WHERE id=? AND current_version=?',
      'submitted',
      body.version,
      time,
      time,
      draft.id,
      body.version,
    )
    recordDraftEvent(draft.id, body.version, 'submit', ctx, 'verification', 'submitted')
    event(ctx, 'submit', 'draft', draft.id, draft.owner)
    notify(ctx, 'draft', draft.id, 'draft_submitted')
    return { id: draft.id, version: body.version, state: 'submitted' }
  }

  function requestChanges(ctx, body) {
    needSupervisor(ctx, true)
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'id', 'version', 'note'])
    requireThat(Number.isSafeInteger(body.version), 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.owner !== ctx.uid, 403)
    requireThat(draft.current_version === body.version, 409)
    requireThat(['submitted', 'approved'].includes(draft.state), 409)
    if (draft.state === 'submitted')
      requireThat(draft.submitted_version === body.version, 409)
    const note = cleanText(body.note, 2000, { required: true })
    requireThat(note && note.length >= 5, 400)
    const time = stamp()
    db.exec('BEGIN IMMEDIATE')
    try {
      run(
        "UPDATE research_drafts SET state='changes_requested', approved_version=NULL, approved_hash=NULL, approved_by=NULL, approved_at=NULL, updated_at=? WHERE id=? AND current_version=?",
        time,
        draft.id,
        body.version,
      )
      recordDraftEvent(
        draft.id,
        body.version,
        'request_changes',
        ctx,
        draft.state,
        'changes_requested',
        note,
      )
      event(ctx, 'request_changes', 'draft', draft.id, draft.owner, note)
      message(ctx, 'draft', draft.id, 'correction', note)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    return { id: draft.id, version: body.version, state: 'changes_requested' }
  }

  function approveDraft(ctx, body) {
    needOwner(ctx, true)
    needRecent(ctx)
    requireExact(body, [
      'kind',
      'action',
      'id',
      'version',
      'confirmSource',
      'confirmLanguages',
    ])
    requireThat(Number.isSafeInteger(body.version), 400)
    requireThat(body.confirmSource === true && body.confirmLanguages === true, 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.owner !== ctx.uid, 403)
    requireThat(draft.current_version === body.version, 409)
    requireThat(draft.state === 'submitted', 409)
    requireThat(draft.submitted_version === body.version, 409)
    const version = draftVersion(draft.id, body.version)
    const gate = draftGate(ctx, draft, version.data, 'publish')
    requireThat(gate.errors.length === 0, 400)
    const time = stamp()
    run(
      "UPDATE research_drafts SET state='approved', approved_version=?, approved_hash=?, approved_by=?, approved_at=?, updated_at=? WHERE id=? AND current_version=?",
      body.version,
      version.hash,
      ctx.uid,
      time,
      time,
      draft.id,
      body.version,
    )
    recordDraftEvent(draft.id, body.version, 'approve', ctx, 'submitted', 'approved')
    event(ctx, 'approve', 'draft', draft.id, draft.owner)
    notify(ctx, 'draft', draft.id, 'draft_approved')
    return { id: draft.id, version: body.version, state: 'approved' }
  }

  function publishDraft(ctx, body) {
    needOwner(ctx, true)
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'id', 'version'])
    requireThat(Number.isSafeInteger(body.version), 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.owner !== ctx.uid, 403)
    requireThat(draft.current_version === body.version, 409)
    requireThat(draft.state === 'approved', 409)
    requireThat(draft.approved_version === body.version, 409)
    requireThat(typeof draft.approved_by === 'string' && !!draft.approved_by, 409)
    const version = draftVersion(draft.id, body.version)
    requireThat(version && version.hash === draft.approved_hash, 409)
    const data = version.data
    const gate = draftGate(ctx, draft, data, 'publish')
    requireThat(gate.errors.length === 0, 400)
    const time = stamp()
    db.exec('BEGIN IMMEDIATE')
    try {
      const fresh = draftRow(draft.id)
      requireThat(
        fresh.state === 'approved' &&
          fresh.current_version === body.version &&
          fresh.approved_version === body.version &&
          fresh.approved_hash === version.hash,
        409,
      )
      const publication = publishScholarship({
        id: draft.id,
        data: toScholarshipRecord(data),
        author: draft.owner,
        actor: ctx.uid,
        time,
      })
      run(
        "UPDATE research_drafts SET state='published', published_version=?, published_time=?, updated_at=? WHERE id=? AND current_version=?",
        body.version,
        time,
        time,
        draft.id,
        body.version,
      )
      recordDraftEvent(
        draft.id,
        body.version,
        'publish',
        ctx,
        'approved',
        'published',
        'revision:' + publication.version,
      )
      event(ctx, 'publish', 'draft', draft.id, draft.owner, 'revision:' + publication.version)
      notify(ctx, 'draft', draft.id, 'draft_published')
      db.exec('COMMIT')
      return {
        id: draft.id,
        version: body.version,
        revision: publication.version,
        state: 'published',
      }
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  function archiveDraft(ctx, body) {
    needOwner(ctx, true)
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'id', 'version'])
    requireThat(Number.isSafeInteger(body.version), 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.owner !== ctx.uid, 403)
    requireThat(draft.current_version === body.version, 409)
    requireThat(['published', 'reverification'].includes(draft.state), 409)
    const time = stamp()
    db.exec('BEGIN IMMEDIATE')
    try {
      const fresh = draftRow(draft.id)
      requireThat(
        fresh.current_version === body.version &&
          ['published', 'reverification'].includes(fresh.state),
        409,
      )
      archiveScholarship(draft.id, ctx.uid, time)
      run(
        "UPDATE research_drafts SET state='archived', updated_at=? WHERE id=? AND current_version=?",
        time,
        draft.id,
        body.version,
      )
      recordDraftEvent(draft.id, body.version, 'archive', ctx, draft.state, 'archived')
      event(ctx, 'archive', 'draft', draft.id, draft.owner)
      notify(ctx, 'draft', draft.id, 'draft_archived')
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    return { id: draft.id, version: body.version, state: 'archived' }
  }

  function reverifyDraft(ctx, body) {
    needOwner(ctx, true)
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'id', 'version', 'note'])
    requireThat(Number.isSafeInteger(body.version), 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.current_version === body.version, 409)
    requireThat(draft.state === 'published', 409)
    const note = body.note === '' ? '' : cleanText(body.note, 2000, { required: true })
    requireThat(note !== null && (note === '' || note.length >= 5), 400)
    const time = stamp()
    run(
      "UPDATE research_drafts SET state='reverification', updated_at=? WHERE id=? AND current_version=?",
      time,
      draft.id,
      body.version,
    )
    recordDraftEvent(draft.id, body.version, 'reverify', ctx, 'published', 'reverification', note)
    event(ctx, 'reverify', 'draft', draft.id, draft.owner, note)
    if (note) message(ctx, 'draft', draft.id, 'feedback', note)
    else notify(ctx, 'draft', draft.id, 'reverify_requested')
    return { id: draft.id, version: body.version, state: 'reverification' }
  }

  function sourceSubmit(ctx, body) {
    needRecent(ctx)
    requireExact(body, [
      'kind',
      'action',
      'url',
      'provider',
      'title',
      'sourceType',
      'notes',
    ])
    const url = officialSourceUrl(body.url)
    requireThat(url, 400)
    const provider = cleanText(body.provider, 200, { required: true, multiline: false })
    const title = cleanText(body.title, 300, { required: true, multiline: false })
    const notes = cleanText(body.notes, 2000)
    requireThat(provider && title && notes !== null, 400)
    requireThat(SOURCE_TYPES.includes(body.sourceType), 400)
    requireThat(
      !researchScholarships.some((row) => researchSourceUrl(row.sourceUrl) === url),
      409,
    )
    requireThat(!one('SELECT 1 FROM research_sources WHERE url=?', url), 409)
    const id = 'src-' + randomUUID().slice(0, 8)
    const time = stamp()
    run(
      'INSERT INTO research_sources(id,url,provider,title,kind,notes,status,owner,created_at) VALUES(?,?,?,?,?,?,?,?,?)',
      id,
      url,
      provider,
      title,
      body.sourceType,
      notes,
      'pending',
      ctx.uid,
      time,
    )
    event(ctx, 'source_submit', 'source', id, ctx.uid)
    return { id, status: 'pending' }
  }

  function customSourceForOwner(ctx, id) {
    requireThat(typeof id === 'string' && normalizeId(id) && !id.startsWith('catalog:'), 400)
    const row = one('SELECT * FROM research_sources WHERE id=?', id)
    requireThat(row, 404)
    return row
  }

  function sourceApprove(ctx, body) {
    needSupervisor(ctx, true)
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'id', 'confirm'])
    requireThat(body.confirm === true, 400)
    const row = customSourceForOwner(ctx, body.id)
    requireThat(row.status === 'pending', 409)
    const time = stamp()
    run(
      "UPDATE research_sources SET status='approved', approved_by=?, approved_at=? WHERE id=? AND status='pending'",
      ctx.uid,
      time,
      row.id,
    )
    event(ctx, 'source_approve', 'source', row.id, row.owner)
    currentUid = ctx.uid
    return { source: customSourceView({ ...row, status: 'approved', approved_by: ctx.uid, approved_at: time }, now()) }
  }

  function sourceRetire(ctx, body) {
    needSupervisor(ctx, true)
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'id', 'confirm'])
    requireThat(body.confirm === true, 400)
    const row = customSourceForOwner(ctx, body.id)
    requireThat(row.status === 'approved', 409)
    const time = stamp()
    run(
      "UPDATE research_sources SET status='retired', retired_by=?, retired_at=? WHERE id=? AND status='approved'",
      ctx.uid,
      time,
      row.id,
    )
    event(ctx, 'source_retire', 'source', row.id, row.owner)
    currentUid = ctx.uid
    return {
      source: customSourceView({ ...row, status: 'retired', retired_by: ctx.uid, retired_at: time }, now()),
    }
  }

  function sourceCheck(ctx, body) {
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'id', 'note'])
    requireThat(typeof body.id === 'string' && normalizeId(body.id), 400)
    const note = cleanText(body.note, 500)
    requireThat(note !== null, 400)
    const source = visibleSource(ctx, body.id, now())
    requireThat(source, 404)
    requireThat(source.status === 'approved', 409)
    const time = stamp()
    run(
      'INSERT INTO research_source_checks(source_id,checked_by,checked_on,note,time) VALUES(?,?,?,?,?)',
      source.id,
      ctx.uid,
      time.slice(0, 10),
      note,
      time,
    )
    event(ctx, 'source_check', 'source', source.id, ctx.uid)
    return {
      id: source.id,
      checkedOn: time.slice(0, 10),
      freshness: 'fresh',
    }
  }

  function linkSave(ctx, body) {
    needResearcher(ctx)
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'id', 'url', 'label', 'note'])
    requireThat(typeof body.id === 'string', 400)
    const id = body.id === '' ? 'link-' + randomUUID().slice(0, 8) : normalizeId(body.id)
    requireThat(id && id.length >= 3, 400)
    const url = officialSourceUrl(body.url)
    const label = cleanText(body.label, 200, { required: true, multiline: false })
    const note = cleanText(body.note, 1000)
    requireThat(url && label && note !== null, 400)
    requireThat(!one('SELECT 1 FROM research_links WHERE id=?', id), 409)
    requireThat(
      !one('SELECT 1 FROM research_links WHERE owner=? AND url=?', ctx.uid, url),
      409,
    )
    run(
      'INSERT INTO research_links(id,owner,url,label,note,created_at) VALUES(?,?,?,?,?,?)',
      id,
      ctx.uid,
      url,
      label,
      note,
      stamp(),
    )
    event(ctx, 'link_save', 'link', id, ctx.uid)
    return { id, url, label, note }
  }

  function linkDelete(ctx, body) {
    needResearcher(ctx)
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'id'])
    requireThat(typeof body.id === 'string' && normalizeId(body.id), 400)
    const row = one('SELECT * FROM research_links WHERE id=?', body.id)
    requireThat(row && row.owner === ctx.uid, 404)
    run('DELETE FROM research_links WHERE id=? AND owner=?', body.id, ctx.uid)
    event(ctx, 'link_delete', 'link', body.id, ctx.uid)
    return { ok: true }
  }

  function comment(ctx, body) {
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'threadType', 'threadId', 'body'])
    const access = threadAccess(ctx, body.threadType, body.threadId)
    const text = cleanText(body.body, 4000, { required: true })
    requireThat(text, 400)
    const id = message(ctx, body.threadType, body.threadId, 'comment', text)
    event(ctx, 'comment', body.threadType, body.threadId, access.owner)
    return { id }
  }

  function acknowledge(ctx, body) {
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'id'])
    requireThat(Number.isSafeInteger(body.id) && body.id > 0, 400)
    const row = one('SELECT * FROM research_messages WHERE id=?', body.id)
    requireThat(row, 404)
    requireThat(['feedback', 'correction'].includes(row.kind), 400)
    const access = threadAccess(ctx, row.thread_type, row.thread_id)
    requireThat(ctx.role === 'researcher' && row.author !== ctx.uid, 403)
    if (row.acknowledged_by === ctx.uid)
      return { id: row.id, acknowledgedBy: ctx.uid, acknowledgedAt: row.acknowledged_at }
    requireThat(!row.acknowledged_by, 409)
    const time = stamp()
    run(
      'UPDATE research_messages SET acknowledged_by=?, acknowledged_at=? WHERE id=? AND acknowledged_by IS NULL',
      ctx.uid,
      time,
      row.id,
    )
    event(ctx, 'acknowledge', row.thread_type, row.thread_id, access.owner)
    return { id: row.id, acknowledgedBy: ctx.uid, acknowledgedAt: time }
  }

  function markRead(ctx, body) {
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'threadType', 'threadId'])
    const access = threadAccess(ctx, body.threadType, body.threadId)
    const last = one(
      'SELECT coalesce(max(id),0) id FROM research_messages WHERE thread_type=? AND thread_id=?',
      body.threadType,
      body.threadId,
    ).id
    run(
      'INSERT INTO research_reads(uid,thread_type,thread_id,last_read) VALUES(?,?,?,?) ON CONFLICT(uid,thread_type,thread_id) DO UPDATE SET last_read=excluded.last_read',
      ctx.uid,
      body.threadType,
      body.threadId,
      last,
    )
    event(ctx, 'mark_read', body.threadType, body.threadId, access.owner)
    return { lastRead: last }
  }

  function noteAdd(ctx, body) {
    needSupervisor(ctx)
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'id', 'version', 'note'])
    requireThat(Number.isSafeInteger(body.version) && body.version >= 1, 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.current_version === body.version, 409)
    const note = cleanText(body.note, 2000, { required: true })
    requireThat(note && note.length >= 5, 400)
    const time = stamp()
    const result = run(
      'INSERT INTO research_notes(draft_id,version,author,role,note,time) VALUES(?,?,?,?,?,?)',
      draft.id,
      body.version,
      ctx.uid,
      ctx.role,
      note,
      time,
    )
    recordDraftEvent(draft.id, body.version, 'note', ctx, draft.state, draft.state, note)
    event(ctx, 'note', 'draft', draft.id, draft.owner, note)
    return { id: Number(result.lastInsertRowid) }
  }

  function taskCreate(ctx, body) {
    needSupervisor(ctx, true)
    needRecent(ctx)
    requireExact(body, [
      'kind',
      'action',
      'id',
      'title',
      'description',
      'type',
      'assignee',
      'priority',
      'due',
      'draftId',
      'sourceUrl',
    ])
    requireThat(typeof body.id === 'string', 400)
    const id =
      body.id === '' ? 'task-' + randomUUID().slice(0, 8) : normalizeId(body.id)
    requireThat(id && id.length >= 3, 400)
    requireThat(!one('SELECT 1 FROM research_tasks WHERE id=?', id), 409)
    const title = cleanText(body.title, 200, { required: true, multiline: false })
    requireThat(title && title.length >= 3, 400)
    const description = cleanText(body.description, 2000)
    requireThat(description !== null, 400)
    requireThat(TASK_TYPES.includes(body.type), 400)
    requireThat(uidPattern(body.assignee), 400)
    requireThat(TASK_PRIORITIES.includes(body.priority), 400)
    const due = body.due === '' ? null : isoDay(body.due)
    requireThat(body.due === '' || due, 400)
    let draftId = ''
    if (body.draftId !== '') {
      draftId = normalizeId(body.draftId)
      requireThat(draftId, 400)
      const draft = draftRow(draftId)
      requireThat(draft && draftVisible(ctx, draft), 404)
      requireThat(draft.state !== 'archived', 409)
    }
    const sourceUrl =
      body.sourceUrl === '' ? '' : officialSourceUrl(body.sourceUrl)
    requireThat(body.sourceUrl === '' || sourceUrl, 400)
    const time = stamp()
    run(
      'INSERT INTO research_tasks(id,title,description,type,assignee,priority,due,state,created_by,created_at,updated_at,draft_id,source_url,version) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1)',
      id,
      title,
      description,
      body.type,
      body.assignee,
      body.priority,
      due,
      'assigned',
      ctx.uid,
      time,
      time,
      draftId || null,
      sourceUrl || null,
    )
    event(ctx, 'task_create', 'task', id, body.assignee, body.type)
    notify(ctx, 'task', id, 'task_assigned')
    return { id, version: 1, state: 'assigned' }
  }

  function taskTransition(ctx, body) {
    needRecent(ctx)
    requireExact(body, [
      'kind',
      'action',
      'id',
      'version',
      'transition',
      'note',
      'draftId',
    ])
    requireThat(typeof body.id === 'string' && normalizeId(body.id), 400)
    requireThat(Number.isSafeInteger(body.version) && body.version >= 1, 400)
    requireThat(
      ['start', 'submit', 'approve', 'request_changes', 'complete'].includes(
        body.transition,
      ),
      400,
    )
    const task = one('SELECT * FROM research_tasks WHERE id=?', body.id)
    requireThat(
      task && (isSupervisor(ctx) || task.assignee === ctx.uid),
      404,
    )
    const note = cleanText(body.note, 2000)
    requireThat(note !== null, 400)
    const ownerAction = ['approve', 'request_changes', 'complete'].includes(
      body.transition,
    )
    if (ownerAction) needSupervisor(ctx, true)
    else {
      needResearcher(ctx)
      requireThat(task.assignee === ctx.uid, 403)
    }
    requireThat(task.version === body.version, 409)
    let nextState
    let draftId = task.draft_id || ''
    if (body.transition === 'start') {
      requireThat(['assigned', 'changes_requested'].includes(task.state), 409)
      nextState = 'in_progress'
    } else if (body.transition === 'submit') {
      requireThat(task.state === 'in_progress', 409)
      if (body.draftId !== '') {
        draftId = normalizeId(body.draftId)
        requireThat(draftId, 400)
        const draft = draftRow(draftId)
        requireThat(draft, 404)
        requireThat(draft.owner === ctx.uid, 403)
        requireThat(draft.state !== 'archived', 409)
      }
      nextState = 'submitted'
    } else if (body.transition === 'request_changes') {
      requireThat(task.state === 'submitted', 409)
      requireThat(note && note.length >= 5, 400)
      nextState = 'changes_requested'
    } else if (body.transition === 'approve') {
      requireThat(task.state === 'submitted', 409)
      nextState = 'approved'
    } else {
      requireThat(task.state === 'approved', 409)
      nextState = 'completed'
    }
    const time = stamp()
    const feedback =
      body.transition === 'request_changes' ? note : task.feedback || ''
    run(
      'UPDATE research_tasks SET state=?, version=?, updated_at=?, draft_id=?, feedback=? WHERE id=? AND version=?',
      nextState,
      task.version + 1,
      time,
      draftId || null,
      feedback,
      task.id,
      body.version,
    )
    event(
      ctx,
      'task_' + body.transition,
      'task',
      task.id,
      task.assignee,
      note,
    )
    if (body.transition === 'submit') notify(ctx, 'task', task.id, 'task_submitted')
    if (body.transition === 'request_changes' && note)
      message(ctx, 'task', task.id, 'correction', note)
    if (body.transition === 'approve') notify(ctx, 'task', task.id, 'task_approved')
    if (body.transition === 'complete') notify(ctx, 'task', task.id, 'task_completed')
    return { id: task.id, version: task.version + 1, state: nextState }
  }

  function onboarding(ctx, body) {
    needResearcher(ctx)
    needRecent(ctx)
    requireExact(body, ['kind', 'action', 'item', 'done'])
    requireThat(typeof body.item === 'string', 400)
    requireThat(onboardingChecklist.some((entry) => entry.id === body.item), 400)
    requireThat(typeof body.done === 'boolean', 400)
    if (body.done)
      run(
        'INSERT INTO research_progress(uid,item,done_at) VALUES(?,?,?) ON CONFLICT(uid,item) DO UPDATE SET done_at=excluded.done_at',
        ctx.uid,
        body.item,
        stamp(),
      )
    else
      run(
        'DELETE FROM research_progress WHERE uid=? AND item=?',
        ctx.uid,
        body.item,
      )
    log(ctx.uid, 'research:onboarding', ctx.uid)
    const done = all('SELECT item FROM research_progress WHERE uid=?', ctx.uid).map(
      (row) => row.item,
    )
    return {
      checklist: guidelineProgress(done),
      onboardingComplete: done.length === onboardingChecklist.length,
    }
  }

  function assistant(ctx, body) {
    requireExact(body, ['kind', 'action', 'task'])
    requireThat(ASSISTANT_TASKS.includes(body.task), 400)
    log(ctx.uid, 'research:assistant', 'unavailable')
    return { ...assistantStatus(), task: body.task }
  }

  function catalog(ctx, body) {
    requireExact(body, [
      'kind',
      'action',
      'q',
      'country',
      'level',
      'funding',
      'deadline',
    ])
    requireThat(typeof body.q === 'string' && body.q.length <= 120, 400)
    requireThat(typeof body.country === 'string' && body.country.length <= 100, 400)
    const level = body.level === '' ? 'all' : body.level
    const funding = body.funding === '' ? 'all' : body.funding
    const deadline = body.deadline === '' ? 'all' : body.deadline
    requireThat(level === 'all' || ACADEMIC_LEVELS.includes(level), 400)
    requireThat(
      funding === 'all' || ['full', 'partial', 'unknown'].includes(funding),
      400,
    )
    requireThat(
      ['all', 'upcoming', 'past', 'unknown'].includes(deadline),
      400,
    )
    const date = now()
    let rows = filterResearch(
      researchScholarships,
      {
        q: body.q,
        country: body.country || 'all',
        degree: level === 'all' ? 'all' : level,
        funding,
      },
      date,
    )
    if (deadline !== 'all')
      rows = rows.filter((row) => {
        const state = researchDeadlineState(row, date)
        if (deadline === 'upcoming') return state === 'unconfirmed'
        if (deadline === 'past') return state === 'past'
        return state === 'unknown'
      })
    const total = rows.length
    rows = rows.slice(0, 60).map((row) => ({
      id: row.id,
      sourceId: 'catalog:' + row.id,
      title: row.title,
      provider: row.provider,
      country: row.country,
      degrees: [...row.degrees],
      funding: row.funding ?? 'unknown',
      deadline: row.deadline ?? null,
      sourceUrl: researchSourceUrl(row.sourceUrl),
      lastCheckedAt: researchCheckedOn(row),
      freshness: researchFreshness(row, date),
      reviewStatus: row.reviewStatus,
      eligibility: researchApplicantEligibility(row),
      feeVerified: row.feeVerified === true,
      englishVerified: row.englishVerified === true,
    }))
    return { rows, total }
  }

  async function handle(ctx, body) {
    currentUid = ctx.uid
    requireThat(body && typeof body === 'object' && !Array.isArray(body), 400)
    requireThat(body.kind === 'research', 400)
    requireThat(typeof body.action === 'string', 400)
    requireThat(
      ctx.role === 'super' || ctx.role === 'researcher' || ctx.role === 'lead',
      403,
    )
    const time = stamp()
    run(
      'INSERT INTO research_members(uid,role,first_seen,last_seen) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET role=excluded.role,last_seen=excluded.last_seen',
      ctx.uid,
      ctx.role,
      time,
      time,
    )
    const action = body.action
    if (action === 'read') {
      requireExact(body, ['kind', 'action', 'view'])
      requireThat(typeof body.view === 'string', 400)
      return readView(ctx, body.view)
    }
    if (action === 'catalog') return catalog(ctx, body)
    if (action === 'checks') return draftChecks(ctx, body)
    if (action === 'thread') {
      requireExact(body, ['kind', 'action', 'threadType', 'threadId'])
      const access = threadAccess(ctx, body.threadType, body.threadId)
      return {
        thread: {
          threadType: body.threadType,
          threadId: body.threadId,
          title: access.title,
          state: access.state,
        },
        messages: threadMessages(ctx, body.threadType, body.threadId),
        unread: unreadCount(ctx.uid, body.threadType, body.threadId),
      }
    }
    if (action === 'report') return buildReport(ctx, body)
    if (action === 'assistant') return assistant(ctx, body)
    if (action === 'create') return createDraft(ctx, body, false)
    if (action === 'discover') return createDraft(ctx, body, true)
    if (action === 'save') return saveDraft(ctx, body)
    if (action === 'verify') return verifyDraft(ctx, body)
    if (action === 'submit') return submitDraft(ctx, body)
    if (action === 'request_changes') return requestChanges(ctx, body)
    if (action === 'approve') return approveDraft(ctx, body)
    if (action === 'publish') return publishDraft(ctx, body)
    if (action === 'archive') return archiveDraft(ctx, body)
    if (action === 'reverify') return reverifyDraft(ctx, body)
    if (action === 'source_submit') return sourceSubmit(ctx, body)
    if (action === 'source_approve') return sourceApprove(ctx, body)
    if (action === 'source_retire') return sourceRetire(ctx, body)
    if (action === 'source_check') return sourceCheck(ctx, body)
    if (action === 'link_save') return linkSave(ctx, body)
    if (action === 'link_delete') return linkDelete(ctx, body)
    if (action === 'comment') return comment(ctx, body)
    if (action === 'acknowledge') return acknowledge(ctx, body)
    if (action === 'mark_read') return markRead(ctx, body)
    if (action === 'note_add') return noteAdd(ctx, body)
    if (action === 'task_create') return taskCreate(ctx, body)
    if (action === 'task_transition') return taskTransition(ctx, body)
    if (action === 'onboarding') return onboarding(ctx, body)
    requireThat(false, 400)
  }

  return { handle, _notifyCodes: NOTIFY_CODES }
}
