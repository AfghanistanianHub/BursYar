// Research Studio read models.
//
// Read views, dashboards and reports are assembled here from visibility and
// repository services. No authorization decision is made here: handlers apply
// the central capability policy before calling these functions, and every
// query scopes rows by the caller or supervisor role.

import {
  researchScholarships,
  researchCountries,
} from '../src/research-catalog.js'
import {
  guidelineTopics,
  guidelineProgress,
  onboardingChecklist,
} from './research-guidelines.js'
import {
  ACADEMIC_LEVELS,
  SOURCE_TYPES,
  REQUIREMENT_FIELDS,
  addDays,
  dayDifference,
  isoDay,
  uidPattern,
} from './research-policy.js'
import { hasCapability } from './research-access.js'
import { ASSISTANT_TASKS } from './research-constants.js'

export function createResearchReadModels({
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
}) {
  function metricsFor(from, to, ownerFilter) {
    const events = repository.metricsEvents(from, to, ownerFilter)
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
        if (
          ['create', 'discover', 'save', 'verify', 'submit'].includes(
            item.action,
          )
        )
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
      activity: [...days.values()].sort((a, b) =>
        a.day.localeCompare(b.day),
      ),
    }
  }

  function buildReport(ctx, body) {
    requireExact(body, ['kind', 'action', 'from', 'to', 'researcher'])
    requireThat(
      typeof body.from === 'string' && typeof body.to === 'string',
      400,
    )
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
    const drafts = repository
      .listAllDraftRows()
      .filter((row) => !target || row.owner === target)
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
      if (
        row.updated_at.slice(0, 10) >= from &&
        row.updated_at.slice(0, 10) <= to
      ) {
        evidenceDrafts++
        for (const field of REQUIREMENT_FIELDS) {
          const requirement = data[field]
          if (requirement.status === 'unknown') unknown++
          else {
            stated++
            if (
              requirement.sourceId &&
              requirement.evidence.trim().length >= 8
            )
              linked++
          }
        }
      }
    }
    const tasks = repository
      .listTasks()
      .filter(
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
      monthly: {
        from: monthStart,
        to: day,
        ...metricsFor(monthStart, day, target),
      },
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
    if (hasCapability(ctx.role, 'research.own')) {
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
          if (!item.mine && ['super', 'lead'].includes(item.authorRole))
            feedback.push({
              ...item,
              threadTitle: drafts.find((row) => row.id === draftId)?.id,
            })
        }
      }
      for (const task of tasks) {
        for (const item of threadMessages(ctx, 'task', task.id)) {
          if (!item.mine && ['super', 'lead'].includes(item.authorRole))
            feedback.push({ ...item, threadTitle: task.title })
        }
      }
      feedback.sort((a, b) => b.id - a.id)
      const done = repository.listProgress(ctx.uid).length
      return {
        role: 'researcher',
        counts: {
          assignedTasks: tasks.filter((task) => task.state !== 'completed')
            .length,
          completedResearch: data.filter(({ row }) =>
            ['approved', 'published'].includes(row.state),
          ).length,
          drafts: data.filter(({ row }) =>
            [
              'discovered',
              'draft',
              'verification',
              'changes_requested',
              'reverification',
            ].includes(row.state),
          ).length,
          awaitingReview: data.filter(({ row }) => row.state === 'submitted')
            .length,
          returned: data.filter(({ row }) => row.state === 'changes_requested')
            .length,
          published: data.filter(({ row }) => row.state === 'published')
            .length,
          upcomingDeadlines: upcoming.length,
          sourcesNeedReverification: staleSources.length,
          unreadFeedback: threads.reduce(
            (total, thread) => total + thread.unread,
            0,
          ),
        },
        tasks: tasks.filter((task) => task.state !== 'completed').slice(0, 5),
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
    const drafts = repository.listAllDraftRows()
    const custom = repository.listSources()
    const tasks = repository.listTasks()
    const recentActivity = repository.recentActivity(10)
    return {
      role: ctx.role === 'super' ? 'owner' : 'lead',
      counts: {
        openTasks: tasks.filter((task) => task.state !== 'completed').length,
        awaitingReview: drafts.filter((row) => row.state === 'submitted').length,
        readyToPublish: drafts.filter((row) => row.state === 'approved').length,
        drafts: drafts.filter((row) =>
          [
            'discovered',
            'draft',
            'verification',
            'changes_requested',
            'reverification',
          ].includes(row.state),
        ).length,
        published: drafts.filter((row) => row.state === 'published').length,
        pendingSources: custom.filter((row) => row.status === 'pending').length,
        sourcesNeedReverification: staleSources.length,
        unreadFeedback: threads.reduce(
          (total, thread) => total + thread.unread,
          0,
        ),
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
        savedLinks: repository.listLinks(ctx.uid),
        drafts: visibleDrafts(ctx)
          .filter((row) => isSupervisor(ctx) || row.owner === ctx.uid)
          .map((row) => draftSummary(ctx, row)),
      }
    }
    if (view === 'database') {
      const published = repository.publishedScholarships().map((row) => {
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
        drafts
          .filter((row) => row.state === state)
          .map((row) => draftSummary(ctx, row))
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
            !source ||
            (source.status === 'approved' && source.freshness !== 'fresh')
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
        links: repository.listLinks(ctx.uid),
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
      const done = repository.listProgress(ctx.uid)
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

  return { readView, buildReport, assistantStatus }
}
