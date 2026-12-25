import { randomUUID } from 'node:crypto'
import {
  researchScholarships,
  researchSourceUrl,
  researchFreshness,
  researchCheckedOn,
  researchCheckedBy,
  researchDeadlineState,
  researchApplicantEligibility,
  filterResearch,
} from '../src/research-catalog.js'
import {
  guidelineProgress,
  onboardingChecklist,
} from './research-guidelines.js'
import {
  TASK_PRIORITIES,
  TASK_TYPES,
  SOURCE_TYPES,
  ACADEMIC_LEVELS,
  cleanText,
  isoDay,
  officialSourceUrl,
  normalizeId,
  uidPattern,
} from './research-policy.js'
import {
  ACTION_POLICY,
  authorizeAction,
  hasCapability,
  requireCapability,
  requireTaskTransition,
} from './research-access.js'
import {
  taskNextState,
  TASK_TRANSITIONS,
} from './research-workflow.js'
import { createResearchAudit } from './research-audit.js'
import { createResearchRepository } from './research-repository.js'
import { createDraftValidation } from './research-validation.js'
import { createResearchReadModels } from './research-read.js'
import { createDraftHandlers } from './research-drafts.js'
import { ASSISTANT_TASKS, NOTIFY_CODES } from './research-constants.js'

export function createResearch({
  db,
  log,
  requireThat,
  now = () => new Date(),
  validateScholarship,
  publishScholarship,
  archiveScholarship,
}) {
  const repository = createResearchRepository({ db })
  repository.init()

  const stamp = () => now().toISOString()
  const today = () => stamp().slice(0, 10)
  const exactKeys = (body, keys) =>
    Object.keys(body).length === keys.length &&
    keys.every((key) => Object.hasOwn(body, key))
  const requireExact = (body, keys) => requireThat(exactKeys(body, keys), 400)
  // Authorization is centralized in research-access.js. Handlers keep only
  // resource-level checks (draft owner, thread visibility, task assignee).
  const isSupervisor = (ctx) => hasCapability(ctx.role, 'research.supervise')

  // Audit writes are centralized in research-audit.js.
  const { event, recordDraftEvent } = createResearchAudit({ db, log, now })

  // ---------- sources ----------

  function lastCheck(sourceId) {
    return repository.lastSourceCheck(sourceId)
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

  function customSourceView(row, date, viewerUid) {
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
      mine: !!row.owner && row.owner === viewerUid,
      owner: row.owner,
      createdAt: row.created_at,
      approvedAt: row.approved_at ?? null,
      retiredAt: row.retired_at ?? null,
    }
  }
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
    const row = repository.getSource(id)
    if (!row || !customSourceVisible(ctx, row)) return null
    return customSourceView(row, date, ctx.uid)
  }

  function visibleSources(ctx, date = now()) {
    const output = researchScholarships.map((row) => {
      const view = catalogSourceView(row, date)
      return view
    })
    for (const row of repository.listSources()) {
      if (!customSourceVisible(ctx, row)) continue
      output.push(customSourceView(row, date, ctx.uid))
    }
    return output
  }

  // ---------- drafts ----------

  function draftRow(id) {
    return repository.getDraft(id)
  }

  function draftVersion(draftId, version) {
    const row = repository.getDraftVersion(draftId, version)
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
    return isSupervisor(ctx)
      ? repository.listDrafts()
      : repository.listDraftsByOwner(ctx.uid)
  }

  const validation = createDraftValidation({
    repository,
    visibleSource,
    draftData,
    now,
    today,
    validateScholarship,
  })

  // ---------- messages and unread ----------

  function message(
    ctx,
    threadType,
    threadId,
    kind,
    body,
    { author = ctx.uid, authorRole = ctx.role } = {},
  ) {
    return repository.insertMessage({
      threadType,
      threadId,
      author,
      authorRole,
      kind,
      body,
      createdAt: stamp(),
    })
  }

  function notify(ctx, threadType, threadId, code, { author = ctx.uid, authorRole = ctx.role } = {}) {
    if (!NOTIFY_CODES.includes(code)) throw Error('Unknown notification')
    return message(ctx, threadType, threadId, 'notification', 'notify:' + code, {
      author,
      authorRole,
    })
  }

  function unreadCount(uid, threadType, threadId) {
    const cursor = repository.getReadCursor(uid, threadType, threadId)
    return repository.countUnread({
      uid,
      threadType,
      threadId,
      after: cursor?.last_read ?? 0,
    })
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
        hasCapability(ctx.role, 'feedback.acknowledge') &&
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
    const task = repository.getTask(threadId)
    requireThat(
      task && (isSupervisor(ctx) || task.assignee === ctx.uid),
      404,
    )
    return { ok: true, title: task.title, state: task.state, owner: task.assignee }
  }

  function threadMessages(ctx, threadType, threadId) {
    return repository
      .listThreadMessages(threadType, threadId)
      .map((row) => messageView(ctx, row))
  }

  function lastMessage(threadType, threadId) {
    return repository.getLastMessage(threadType, threadId)
  }

  function accessibleThreads(ctx) {
    const threads = []
    const drafts = isSupervisor(ctx)
      ? repository.listAllDraftRows()
      : repository.listDraftsByOwner(ctx.uid)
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
      ? repository.listTasks()
      : repository.listTasksByAssignee(ctx.uid)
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
      const d = repository.getDraft(row.draft_id)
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
        ? repository.listTasks()
        : repository.listTasksByAssignee(ctx.uid)
    ).map((row) => taskView(ctx, row))
  }

  function researcherMembers() {
    return repository.researcherMembers()
  }

  // ---------- read models and reports ----------

  const readModels = createResearchReadModels({
    repository,
    now,
    today,
    requireExact,
    requireThat,
    isSupervisor,
    draftData,
    draftSummary,
    visibleDrafts,
    visibleSource,
    visibleSources,
    visibleTasks,
    researcherMembers,
    accessibleThreads,
    threadMessages,
  })

  // ---------- action handlers ----------

  const {
    createDraft,
    saveDraft,
    draftChecks,
    verifyDraft,
    submitDraft,
    requestChanges,
    approveDraft,
    publishDraft,
    archiveDraft,
    reverifyDraft,
    noteAdd,
  } = createDraftHandlers({
    repository,
    validation,
    requireThat,
    requireExact,
    stamp,
    now,
    draftRow,
    draftData,
    draftVersion,
    requireDraft,
    visibleSource,
    recordDraftEvent,
    event,
    notify,
    message,
    publishScholarship,
    archiveScholarship,
  })

  function sourceSubmit(ctx, body) {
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
    requireThat(!repository.sourceUrlExists(url), 409)
    const id = 'src-' + randomUUID().slice(0, 8)
    repository.insertSource({
      id,
      url,
      provider,
      title,
      kind: body.sourceType,
      notes,
      status: 'pending',
      owner: ctx.uid,
      createdAt: stamp(),
    })
    event(ctx, 'source_submit', 'source', id, ctx.uid)
    return { id, status: 'pending' }
  }

  function customSourceForOwner(ctx, id) {
    requireThat(typeof id === 'string' && normalizeId(id) && !id.startsWith('catalog:'), 400)
    const row = repository.getSource(id)
    requireThat(row, 404)
    return row
  }

  function sourceApprove(ctx, body) {
    requireExact(body, ['kind', 'action', 'id', 'confirm'])
    requireThat(body.confirm === true, 400)
    const row = customSourceForOwner(ctx, body.id)
    requireThat(row.status === 'pending', 409)
    const time = stamp()
    repository.approveSource(row.id, ctx.uid, time)
    event(ctx, 'source_approve', 'source', row.id, row.owner)
    return { source: customSourceView({ ...row, status: 'approved', approved_by: ctx.uid, approved_at: time }, now(), ctx.uid) }
  }

  function sourceRetire(ctx, body) {
    requireExact(body, ['kind', 'action', 'id', 'confirm'])
    requireThat(body.confirm === true, 400)
    const row = customSourceForOwner(ctx, body.id)
    requireThat(row.status === 'approved', 409)
    const time = stamp()
    repository.retireSource(row.id, ctx.uid, time)
    event(ctx, 'source_retire', 'source', row.id, row.owner)
    return {
      source: customSourceView({ ...row, status: 'retired', retired_by: ctx.uid, retired_at: time }, now(), ctx.uid),
    }
  }

  function sourceCheck(ctx, body) {
    requireExact(body, ['kind', 'action', 'id', 'note'])
    requireThat(typeof body.id === 'string' && normalizeId(body.id), 400)
    const note = cleanText(body.note, 500)
    requireThat(note !== null, 400)
    const source = visibleSource(ctx, body.id, now())
    requireThat(source, 404)
    requireThat(source.status === 'approved', 409)
    const time = stamp()
    repository.insertSourceCheck({
      sourceId: source.id,
      checkedBy: ctx.uid,
      checkedOn: time.slice(0, 10),
      note,
      time,
    })
    event(ctx, 'source_check', 'source', source.id, ctx.uid)
    return {
      id: source.id,
      checkedOn: time.slice(0, 10),
      freshness: 'fresh',
    }
  }

  function linkSave(ctx, body) {
    requireExact(body, ['kind', 'action', 'id', 'url', 'label', 'note'])
    requireThat(typeof body.id === 'string', 400)
    const id = body.id === '' ? 'link-' + randomUUID().slice(0, 8) : normalizeId(body.id)
    requireThat(id && id.length >= 3, 400)
    const url = officialSourceUrl(body.url)
    const label = cleanText(body.label, 200, { required: true, multiline: false })
    const note = cleanText(body.note, 1000)
    requireThat(url && label && note !== null, 400)
    requireThat(!repository.linkIdExists(id), 409)
    requireThat(!repository.linkOwnerUrlExists(ctx.uid, url), 409)
    repository.insertLink({
      id,
      owner: ctx.uid,
      url,
      label,
      note,
      createdAt: stamp(),
    })
    event(ctx, 'link_save', 'link', id, ctx.uid)
    return { id, url, label, note }
  }

  function linkDelete(ctx, body) {
    requireExact(body, ['kind', 'action', 'id'])
    requireThat(typeof body.id === 'string' && normalizeId(body.id), 400)
    const row = repository.getLink(body.id)
    requireThat(row && row.owner === ctx.uid, 404)
    repository.deleteLink(body.id, ctx.uid)
    event(ctx, 'link_delete', 'link', body.id, ctx.uid)
    return { ok: true }
  }

  function comment(ctx, body) {
    requireExact(body, ['kind', 'action', 'threadType', 'threadId', 'body'])
    const access = threadAccess(ctx, body.threadType, body.threadId)
    const text = cleanText(body.body, 4000, { required: true })
    requireThat(text, 400)
    const id = message(ctx, body.threadType, body.threadId, 'comment', text)
    event(ctx, 'comment', body.threadType, body.threadId, access.owner)
    return { id }
  }

  function acknowledge(ctx, body) {
    requireExact(body, ['kind', 'action', 'id'])
    requireThat(Number.isSafeInteger(body.id) && body.id > 0, 400)
    const row = repository.getMessage(body.id)
    requireThat(row, 404)
    requireThat(['feedback', 'correction'].includes(row.kind), 400)
    const access = threadAccess(ctx, row.thread_type, row.thread_id)
    requireThat(
      hasCapability(ctx.role, 'feedback.acknowledge') && row.author !== ctx.uid,
      403,
    )
    if (row.acknowledged_by === ctx.uid)
      return { id: row.id, acknowledgedBy: ctx.uid, acknowledgedAt: row.acknowledged_at }
    requireThat(!row.acknowledged_by, 409)
    const time = stamp()
    repository.acknowledgeMessage(row.id, ctx.uid, time)
    event(ctx, 'acknowledge', row.thread_type, row.thread_id, access.owner)
    return { id: row.id, acknowledgedBy: ctx.uid, acknowledgedAt: time }
  }

  function markRead(ctx, body) {
    requireExact(body, ['kind', 'action', 'threadType', 'threadId'])
    const access = threadAccess(ctx, body.threadType, body.threadId)
    const last = repository.latestMessageId(body.threadType, body.threadId)
    repository.markThreadRead(
      ctx.uid,
      body.threadType,
      body.threadId,
      last,
    )
    event(ctx, 'mark_read', body.threadType, body.threadId, access.owner)
    return { lastRead: last }
  }

  function taskCreate(ctx, body) {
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
    requireThat(!repository.taskIdExists(id), 409)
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
    repository.insertTask({
      id,
      title,
      description,
      type: body.type,
      assignee: body.assignee,
      priority: body.priority,
      due,
      state: 'assigned',
      createdBy: ctx.uid,
      createdAt: time,
      updatedAt: time,
      draftId,
      sourceUrl,
    })
    event(ctx, 'task_create', 'task', id, body.assignee, body.type)
    notify(ctx, 'task', id, 'task_assigned')
    return { id, version: 1, state: 'assigned' }
  }

  function taskTransition(ctx, body) {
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
    requireThat(TASK_TRANSITIONS.includes(body.transition), 400)
    const task = repository.getTask(body.id)
    requireThat(
      task && (isSupervisor(ctx) || task.assignee === ctx.uid),
      404,
    )
    const note = cleanText(body.note, 2000)
    requireThat(note !== null, 400)
    const ownerAction = ['approve', 'request_changes', 'complete'].includes(
      body.transition,
    )
    requireTaskTransition(ctx, body.transition)
    if (!ownerAction) requireThat(task.assignee === ctx.uid, 403)
    requireThat(task.version === body.version, 409)
    const nextState = taskNextState(task.state, body.transition)
    requireThat(nextState, 409)
    let draftId = task.draft_id || ''
    if (body.transition === 'submit') {
      if (body.draftId !== '') {
        draftId = normalizeId(body.draftId)
        requireThat(draftId, 400)
        const draft = draftRow(draftId)
        requireThat(draft, 404)
        requireThat(draft.owner === ctx.uid, 403)
        requireThat(draft.state !== 'archived', 409)
      }
    } else if (body.transition === 'request_changes') {
      requireThat(note && note.length >= 5, 400)
    }
    const time = stamp()
    const feedback =
      body.transition === 'request_changes' ? note : task.feedback || ''
    repository.updateTask({
      id: task.id,
      expectedVersion: body.version,
      state: nextState,
      version: task.version + 1,
      updatedAt: time,
      draftId,
      feedback,
    })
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
    requireExact(body, ['kind', 'action', 'item', 'done'])
    requireThat(typeof body.item === 'string', 400)
    requireThat(onboardingChecklist.some((entry) => entry.id === body.item), 400)
    requireThat(typeof body.done === 'boolean', 400)
    if (body.done) repository.setProgress(ctx.uid, body.item, stamp())
    else repository.deleteProgress(ctx.uid, body.item)
    event(ctx, 'onboarding', 'progress', ctx.uid, ctx.uid)
    const done = repository.listProgress(ctx.uid)
    return {
      checklist: guidelineProgress(done),
      onboardingComplete: done.length === onboardingChecklist.length,
    }
  }

  function assistant(ctx, body) {
    requireExact(body, ['kind', 'action', 'task'])
    requireThat(ASSISTANT_TASKS.includes(body.task), 400)
    event(ctx, 'assistant', 'assistant', 'unavailable', ctx.uid)
    return { ...readModels.assistantStatus(), task: body.task }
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
    requireThat(body && typeof body === 'object' && !Array.isArray(body), 400)
    requireThat(body.kind === 'research', 400)
    requireThat(typeof body.action === 'string', 400)
    requireCapability(ctx, 'research.access')
    repository.touchMember(ctx.uid, ctx.role, stamp())
    const action = body.action
    if (!Object.hasOwn(ACTION_POLICY, action)) requireThat(false, 400)
    authorizeAction(ctx, action)
    if (action === 'read') {
      requireExact(body, ['kind', 'action', 'view'])
      requireThat(typeof body.view === 'string', 400)
      return readModels.readView(ctx, body.view)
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
    if (action === 'report') return readModels.buildReport(ctx, body)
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
