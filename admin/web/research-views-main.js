import {
  REQUIREMENT_FIELDS,
  ACADEMIC_LEVELS,
  AFGHAN_ELIGIBILITY,
  TASK_PRIORITIES,
  TASK_TYPES,
  SOURCE_TYPES,
  LANGUAGES,
  emptyDraftData,
} from '../research-policy.js'
import { researchLabel } from '../../src/research-catalog.js'

// Research Studio dashboard, tasks and discovery views — view rendering split out of research-ui.js.
// Presentation only: authorization decisions remain on the server, and the
// browser only hides or shows controls from the server-issued capability list.
export function createMainViews(ctx) {
  const { api, main, language, state, isSupervisor, isResearcher, copy, t, localized, el, button, select, field, badge, link, ltr, statusLabel, messageText, freshLabel, freshKind, addList, show, sourceForm, linkSection, startFromCatalog } = ctx

  // ---------- dashboard ----------

  async function dashboardView(token) {
    const data = await api({ kind: 'research', action: 'read', view: 'dashboard' })
    if (token !== state.generation) return
    const cards = el('div', '', { className: 'research-cards' })
    const card = (labelKey, value, target) => {
      const section = el('section', '', { className: 'research-card' })
      section.append(el('h2', value), el('p', t(labelKey)))
      if (target)
        section.append(button(t('btn_open'), () => go(target)))
      cards.append(section)
    }
    const go = (view) => {
      if (view === 'database') state.editorId = null
      if (view === 'queue') state.queueId = null
      return show(view)
    }
    if (isSupervisor) {
      card('dash_awaitingReview', data.counts.awaitingReview, 'queue')
      card('dash_readyToPublish', data.counts.readyToPublish, 'queue')
      card('dash_openTasks', data.counts.openTasks, 'tasks')
      card('dash_pendingSources', data.counts.pendingSources, 'sources')
      card('dash_sourcesNeedReverification', data.counts.sourcesNeedReverification, 'sources')
      card('dash_published', data.counts.published, 'database')
      card('dash_drafts', data.counts.drafts, 'queue')
      card('dash_recentFeedback', data.counts.unreadFeedback, 'messages')
    } else {
      card('dash_assignedTasks', data.counts.assignedTasks, 'tasks')
      card('dash_completedResearch', data.counts.completedResearch, 'database')
      card('dash_drafts', data.counts.drafts, 'database')
      card('dash_awaitingReview', data.counts.awaitingReview, 'queue')
      card('dash_returned', data.counts.returned, 'queue')
      card('dash_published', data.counts.published, 'database')
      card('dash_upcomingDeadlines', data.counts.upcomingDeadlines, 'database')
      card('dash_sourcesNeedReverification', data.counts.sourcesNeedReverification, 'sources')
      card('dash_recentFeedback', data.counts.unreadFeedback, 'messages')
    }
    main.append(cards)

    if (isSupervisor) {
      const review = el('section')
      review.append(el('h2', t('dash_awaitingReview')))
      addList(
        review,
        data.awaitingReview,
        (draft) => {
          const row = el('article', '', { className: 'research-item' })
          row.append(
            el('strong', localized(draft.name) || draft.id),
            ' ',
            badge(statusLabel(draft.state)),
            button(t('label_workbench'), () => {
              state.queueId = draft.id
              return show('queue')
            }),
          )
          return row
        },
        'label_no_queue',
      )
      main.append(review)
      const publish = el('section')
      publish.append(el('h2', t('dash_readyToPublish')))
      addList(
        publish,
        data.readyToPublish,
        (draft) => {
          const row = el('article', '', { className: 'research-item' })
          row.append(
            el('strong', localized(draft.name) || draft.id),
            ' ',
            badge(statusLabel(draft.state)),
            button(t('label_workbench'), () => {
              state.queueId = draft.id
              return show('queue')
            }),
          )
          return row
        },
        'label_no_queue',
      )
      main.append(publish)
      const sources = el('section')
      sources.append(el('h2', t('dash_sourcesNeedReverification')))
      addList(
        sources,
        data.sourcesNeedReverification,
        (source) =>
          el('article', source.provider + ' — ' + source.title),
        'label_no_sources',
      )
      main.append(sources)
      const activity = el('section')
      activity.append(el('h2', t('dash_recentActivity')))
      addList(
        activity,
        data.recentActivity,
        (entry) =>
          el('article', [
            entry.time,
            entry.actor,
            copy['act_' + entry.action] ? t('act_' + entry.action) : entry.action,
            entry.resource_type + '/' + entry.resource_id,
          ].join(' · ')),
        'label_no_report_data',
      )
      main.append(activity)
      return
    }

    const tasks = el('section')
    tasks.append(el('h2', t('label_my_tasks')))
    addList(
      tasks,
      data.tasks,
      (task) => {
        const row = el('article', '', { className: 'research-item' })
        row.append(
          el('strong', task.title),
          ' ',
          badge(statusLabel(task.state, 'task_')),
          ' ',
          task.due ? el('span', t('f_task_due') + ': ' + task.due) : '',
          ' ',
          button(t('btn_open'), () => show('tasks')),
        )
        return row
      },
      'label_no_tasks',
    )
    main.append(tasks)
    const drafts = el('section')
    drafts.append(el('h2', t('dash_drafts')))
    addList(
      drafts,
      data.drafts,
      (draft) => {
        const row = el('article', '', { className: 'research-item' })
        row.append(
          el('strong', localized(draft.name) || draft.id),
          ' ',
          badge(statusLabel(draft.state)),
          ' ',
          button(t('btn_open'), () => {
            state.editorId = draft.id
            return show('database')
          }),
        )
        return row
      },
      'label_no_drafts',
    )
    main.append(drafts)
    const deadlines = el('section')
    deadlines.append(el('h2', t('dash_upcomingDeadlines')))
    addList(
      deadlines,
      data.upcomingDeadlines,
      (item) => {
        const line = el('article')
        line.append(item.title + ' — ', ltr(item.deadline))
        return line
      },
      'label_no_deadlines',
    )
    main.append(deadlines)
    const sources = el('section')
    sources.append(el('h2', t('dash_sourcesNeedReverification')))
    addList(
      sources,
      data.sourcesNeedReverification,
      (source) => el('article', source.provider + ' — ' + source.title + ' · ' + freshLabel(source.freshness)),
      'label_no_sources',
    )
    main.append(sources)
    const feedback = el('section')
    feedback.append(el('h2', t('dash_recentFeedback')))
    addList(
      feedback,
      data.recentFeedback,
      (message) => el('article', messageText(message) + ' · ' + message.createdAt),
      'label_no_feedback',
    )
    main.append(feedback)
    const onboarding = el('section')
    onboarding.append(el('h2', t('dash_onboarding')))
    const progressLine = el('p')
    progressLine.append(ltr(data.onboarding.done + ' / ' + data.onboarding.total))
    onboarding.append(
      progressLine,
      button(t('btn_open'), () => show('guidelines')),
    )
    main.append(onboarding)
  }

  // ---------- tasks ----------

  async function tasksView(token) {
    const { tasks, members } = await api({ kind: 'research', action: 'read', view: 'tasks' })
    if (token !== state.generation) return
    if (isSupervisor) {
      const form = el('section')
      form.append(el('h2', t('btn_new_task')))
      const grid = el('div', '', { className: 'research-grid' })
      const title = el('input', '', { type: 'text', maxLength: 200 })
      const description = el('textarea', '', { maxLength: 2000, rows: 2 })
      const type = select(
        TASK_TYPES.map((value) => [value, t('task_type_' + value)]),
        'scholarship_research',
      )
      const assignee = el('input', '', { type: 'text', maxLength: 128, list: 'research-members' })
      const memberList = el('datalist', '', { id: 'research-members' })
      for (const member of members) memberList.append(el('option', '', { value: member }))
      const priority = select(
        TASK_PRIORITIES.map((value) => [value, t('priority_' + value)]),
        'normal',
      )
      const due = el('input', '', { type: 'date' })
      const draftId = el('input', '', { type: 'text', maxLength: 80 })
      const sourceUrl = el('input', '', { type: 'url', maxLength: 2000 })
      grid.append(
        field(t('f_task_title'), title),
        field(t('f_task_description'), description),
        field(t('f_task_type'), type),
        field(t('f_task_assignee'), assignee),
        memberList,
        field(t('f_task_priority'), priority),
        field(t('f_task_due'), due),
        field(t('f_task_draft'), draftId),
        field(t('f_task_source'), sourceUrl),
      )
      form.append(
        grid,
        button(t('btn_save_task'), async () => {
          await api({
            kind: 'research',
            action: 'task_create',
            id: '',
            title: title.value,
            description: description.value,
            type: type.value,
            assignee: assignee.value.trim(),
            priority: priority.value,
            due: due.value,
            draftId: draftId.value.trim(),
            sourceUrl: sourceUrl.value.trim(),
          })
          await show('tasks')
        }),
      )
      main.append(form)
    }
    if (!tasks.length) {
      main.append(el('p', t('label_no_tasks'), { className: 'empty' }))
      return
    }
    for (const task of tasks) {
      const row = el('article', '', { className: 'research-item' })
      const head = el('div', '', { className: 'research-row' })
      head.append(
        el('strong', task.title),
        badge(statusLabel(task.state, 'task_')),
        badge(t('priority_' + task.priority), task.priority === 'urgent' || task.priority === 'high' ? 'warn' : 'muted'),
        badge(t('task_type_' + task.type), 'muted'),
      )
      row.append(head)
      if (task.description) row.append(el('p', task.description))
      const meta = []
      if (isSupervisor) meta.push(t('f_task_assignee') + ': ' + task.assignee)
      meta.push(t('f_task_due') + ': ' + (task.due || t('label_unknown')))
      if (task.draft) meta.push(task.draft.id)
      row.append(el('p', meta.join(' · '), { className: 'meta' }))
      if (task.feedback) row.append(el('p', t('msg_feedback') + ': ' + task.feedback))
      const actions = el('div', '', { className: 'research-actions' })
      if (isResearcher && ['assigned', 'changes_requested'].includes(task.state)) {
        actions.append(
          button(t('btn_start_task'), async () => {
            await api({
              kind: 'research',
              action: 'task_transition',
              id: task.id,
              version: task.version,
              transition: 'start',
              note: '',
              draftId: '',
            })
            await show('tasks')
          }),
        )
      }
      if (isResearcher && task.state === 'in_progress') {
        const draftInput = el('input', '', {
          type: 'text',
          placeholder: t('f_draft_id'),
          maxLength: 80,
          'aria-label': t('f_draft_id'),
        })
        actions.append(
          draftInput,
          button(t('btn_submit_task'), async () => {
            await api({
              kind: 'research',
              action: 'task_transition',
              id: task.id,
              version: task.version,
              transition: 'submit',
              note: '',
              draftId: draftInput.value.trim(),
            })
            await show('tasks')
          }),
        )
      }
      if (isSupervisor && task.state === 'submitted') {
        const note = el('textarea', '', { rows: 2, placeholder: t('f_note'), 'aria-label': t('f_note'), maxLength: 2000 })
        actions.append(
          note,
          button(t('btn_approve_task'), async () => {
            await api({
              kind: 'research',
              action: 'task_transition',
              id: task.id,
              version: task.version,
              transition: 'approve',
              note: '',
              draftId: '',
            })
            await show('tasks')
          }),
          button(t('btn_return_task'), async () => {
            await api({
              kind: 'research',
              action: 'task_transition',
              id: task.id,
              version: task.version,
              transition: 'request_changes',
              note: note.value,
              draftId: '',
            })
            await show('tasks')
          }),
        )
      }
      if (isSupervisor && task.state === 'approved') {
        actions.append(
          button(t('btn_complete_task'), async () => {
            await api({
              kind: 'research',
              action: 'task_transition',
              id: task.id,
              version: task.version,
              transition: 'complete',
              note: '',
              draftId: '',
            })
            await show('tasks')
          }),
        )
      }
      actions.append(
        button(t('label_threads'), () => {
          state.messageThread = { threadType: 'task', threadId: task.id }
          return show('messages')
        }),
      )
      if (actions.childNodes.length) row.append(actions)
      main.append(row)
    }
  }

  // ---------- discover ----------

  async function discoverView(token) {
    const meta = await api({ kind: 'research', action: 'read', view: 'discover' })
    if (token !== state.generation) return
    const search = el('section')
    search.append(el('h2', t('label_catalog_source')), el('p', t('f_year_note'), { className: 'meta' }))
    const grid = el('div', '', { className: 'research-grid' })
    const q = el('input', '', { type: 'search', maxLength: 120, value: state.filters.q })
    const country = select(
      [['all', t('All')], ...meta.countries.map((item) => [item, researchLabel(item, language.value)])],
      state.filters.country,
    )
    const level = select(
      [['all', t('All')], ...ACADEMIC_LEVELS.map((item) => [item, t('level_' + item)])],
      state.filters.level,
    )
    const funding = select(
      [['all', t('All')], ...meta.funding.map((item) => [item, t('funding_' + item)])],
      state.filters.funding,
    )
    const deadline = select(
      [
        ['all', t('deadline_all')],
        ['upcoming', t('deadline_upcoming')],
        ['past', t('deadline_past')],
        ['unknown', t('deadline_unknown')],
      ],
      state.filters.deadline,
    )
    grid.append(
      field(t('search'), q),
      field(t('f_country'), country),
      field(t('f_academicLevel'), level),
      field(t('f_fundingCoverage'), funding),
      field(t('f_applicationCloses'), deadline),
    )
    const results = el('div')
    const runSearch = async () => {
      state.filters = { q: q.value, country: country.value, level: level.value, funding: funding.value, deadline: deadline.value }
      const response = await api({
        kind: 'research',
        action: 'catalog',
        q: state.filters.q,
        country: state.filters.country,
        level: state.filters.level,
        funding: state.filters.funding,
        deadline: state.filters.deadline,
      })
      if (token !== state.generation) return
      results.replaceChildren(el('h3', t('label_search_results') + ' (' + response.total + ')'))
      addList(
        results,
        response.rows,
        (row) => {
          const item = el('article', '', { className: 'research-item' })
          const head = el('div', '', { className: 'research-row' })
          head.append(
            el('strong', row.title),
            badge(t('funding_' + row.funding)),
            badge(t('afghan_' + row.eligibility), row.eligibility === 'applicant_eligible' ? 'ok' : 'muted'),
            badge(freshLabel(row.freshness), freshKind(row.freshness)),
          )
          item.append(head)
          const meta = el('p', '', { className: 'meta' })
          meta.append(
            [row.provider, researchLabel(row.country, language.value), row.degrees.map((d) => t('level_' + d)).join(', ')]
              .filter(Boolean)
              .join(' · ') + ' · ',
            ltr(row.deadline || t('label_unknown')),
          )
          item.append(meta)
          const actions = el('div', '', { className: 'research-actions' })
          actions.append(link(row.sourceUrl, row.sourceUrl))
          if (isResearcher)
            actions.append(button(t('btn_start_research'), () => startFromCatalog(row)))
          item.append(actions)
          return item
        },
        'label_no_catalog',
      )
    }
    const searchButton = button(t('btn_search'), runSearch)
    search.append(grid, searchButton, results)
    main.append(search)
    await runSearch()
    main.append(sourceForm())
    if (isResearcher) main.append(linkSection(meta.savedLinks))
  }

  return { dashboardView, tasksView, discoverView }
}
