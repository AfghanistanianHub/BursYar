import { terms } from './terms.js'
import { researchCopy } from './research-copy.js'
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

const langIndex = { en: 0, fa: 1, ps: 2 }
const VIEWS = [
  'dashboard',
  'tasks',
  'discover',
  'database',
  'queue',
  'sources',
  'assistant',
  'messages',
  'reports',
  'guidelines',
]

export function createResearch({ api, session, main, nav, language, alert, logout }) {
  const isOwner = session.research === 'owner'
  const isLead = session.research === 'lead'
  const isSupervisor = isOwner || isLead
  const isResearcher = session.research === 'researcher'
  const copy = { ...terms, ...researchCopy }
  const t = (key) => {
    const values = copy[key]
    if (!values) return key
    return values[langIndex[language.value] ?? 0] || values[0] || key
  }
  const localized = (value) => value?.[language.value] || value?.en || ''
  const dirFor = (lang) => (lang === 'en' ? 'ltr' : 'rtl')
  const el = (tag, text = '', props = {}) => {
    const node = document.createElement(tag)
    if (text !== null && text !== undefined) node.textContent = String(text)
    return Object.assign(node, props)
  }
  const button = (label, fn, props = {}) => {
    const node = el('button', label, { type: 'button', ...props })
    node.addEventListener('click', async () => {
      alert.textContent = ''
      try {
        await fn()
      } catch (error) {
        if (error?.status === 409) alert.textContent = t('status_version_conflict')
        else if (error?.status === 400) alert.textContent = t('status_check_failed')
        else if (error?.status === 403) alert.textContent = t('status_request_failed')
        else alert.textContent = t('status_request_failed')
      }
    })
    return node
  }
  const select = (options, value = '') => {
    const node = el('select')
    for (const [optionValue, label] of options) node.add(new Option(label, optionValue))
    node.value = value
    return node
  }
  const field = (labelText, input) => {
    const wrapper = el('label')
    wrapper.append(el('span', labelText), input)
    return wrapper
  }
  const badge = (text, kind = '') => el('span', text, { className: 'badge' + (kind ? ' badge-' + kind : '') })
  const link = (href, text) =>
    el('a', text, { href, target: '_blank', rel: 'noopener noreferrer', dir: 'ltr' })
  const ltr = (text) => el('span', text, { dir: 'ltr' })
  const statusLabel = (state, prefix = 'state_') => {
    if (!state) return '—'
    if (copy[prefix + state]) return t(prefix + state)
    if (copy['task_' + state]) return t('task_' + state)
    return state
  }
  const messageText = (message) => (message.code ? t('notify_' + message.code) : message.body)
  const roleLabel = (role) =>
    role === 'super' ? t('role_owner') : role === 'lead' ? t('role_lead') : t('role_researcher')
  const today = () => new Date().toISOString().slice(0, 10)
  const freshLabel = (freshness) =>
    freshness === 'fresh'
      ? t('source_fresh')
      : freshness === 'stale'
        ? t('source_stale')
        : t('source_unknown_freshness')
  const freshKind = (freshness) =>
    freshness === 'fresh' ? 'ok' : freshness === 'stale' ? 'warn' : 'muted'

  let current = 'dashboard'
  let generation = 0
  let editorId = null
  let queueId = null
  let messageThread = null
  let filters = { q: '', country: 'all', level: 'all', funding: 'all', deadline: 'all' }
  let reportFilters = { from: '', to: '', researcher: '' }

  function renderNav() {
    nav.replaceChildren()
    for (const view of VIEWS) {
      const node = el('button', t('nav_' + view), { type: 'button' })
      node.dataset.research = view
      if (view === current) node.setAttribute('aria-current', 'page')
      node.addEventListener('click', () => {
        if (view === 'database') editorId = null
        if (view === 'queue') queueId = null
        if (view === 'messages') messageThread = null
        show(view)
      })
      nav.append(node)
    }
    const out = el('button', t('logout'), { type: 'button' })
    out.dataset.research = 'logout'
    out.addEventListener('click', async () => {
      alert.textContent = ''
      await logout()
    })
    nav.append(out)
  }

  async function show(view = 'dashboard') {
    const token = ++generation
    current = VIEWS.includes(view) ? view : 'dashboard'
    alert.textContent = ''
    renderNav()
    main.dataset.loaded = ''
    main.tabIndex = -1
    main.replaceChildren(el('h1', t('nav_' + current)))
    main.focus()
    try {
      if (current === 'dashboard') await dashboardView(token)
      else if (current === 'tasks') await tasksView(token)
      else if (current === 'discover') await discoverView(token)
      else if (current === 'database') await databaseView(token)
      else if (current === 'queue') await queueView(token)
      else if (current === 'sources') await sourcesView(token)
      else if (current === 'assistant') await assistantView(token)
      else if (current === 'messages') await messagesView(token)
      else if (current === 'reports') await reportsView(token)
      else if (current === 'guidelines') await guidelinesView(token)
    } catch (error) {
      if (token === generation) alert.textContent = t('status_request_failed')
    } finally {
      if (token === generation) main.dataset.loaded = 'research-' + current
    }
  }

  function addList(parent, items, renderItem, emptyKey) {
    if (!items.length) {
      parent.append(el('p', t(emptyKey), { className: 'empty' }))
      return
    }
    const list = el('div', '', { className: 'research-list' })
    for (const item of items) list.append(renderItem(item))
    parent.append(list)
  }

  // ---------- dashboard ----------

  async function dashboardView(token) {
    const data = await api({ kind: 'research', action: 'read', view: 'dashboard' })
    if (token !== generation) return
    const cards = el('div', '', { className: 'research-cards' })
    const card = (labelKey, value, target) => {
      const section = el('section', '', { className: 'research-card' })
      section.append(el('h2', value), el('p', t(labelKey)))
      if (target)
        section.append(button(t('btn_open'), () => go(target)))
      cards.append(section)
    }
    const go = (view) => {
      if (view === 'database') editorId = null
      if (view === 'queue') queueId = null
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
              queueId = draft.id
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
              queueId = draft.id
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
            editorId = draft.id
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
    if (token !== generation) return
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
          messageThread = { threadType: 'task', threadId: task.id }
          return show('messages')
        }),
      )
      if (actions.childNodes.length) row.append(actions)
      main.append(row)
    }
  }

  // ---------- shared forms ----------

  function sourceOptions(sources) {
    const options = [['', t('label_select_placeholder')]]
    for (const source of sources) {
      const status =
        source.catalog || source.status === 'approved'
          ? t('source_status_approved')
          : t('source_status_' + source.status)
      options.push([source.id, source.provider + ' — ' + source.url + ' (' + status + ')'])
    }
    return options
  }

  function sourceForm(returnView = 'discover') {
    const section = el('section')
    section.append(el('h2', t('label_manual_source')))
    const grid = el('div', '', { className: 'research-grid' })
    const url = el('input', '', { type: 'url', maxLength: 2000, placeholder: 'https://', lang: 'en', dir: 'ltr' })
    const provider = el('input', '', { type: 'text', maxLength: 200 })
    const title = el('input', '', { type: 'text', maxLength: 300 })
    const sourceType = select(
      SOURCE_TYPES.map((value) => [value, t('source_type_' + value)]),
      'university',
    )
    const notes = el('textarea', '', { maxLength: 2000, rows: 2 })
    grid.append(
      field(t('f_source_url'), url),
      field(t('f_source_provider'), provider),
      field(t('f_source_title'), title),
      field(t('f_source_type'), sourceType),
      field(t('f_source_notes'), notes),
    )
    section.append(
      grid,
      el('p', t('guidelines_source_types'), { className: 'meta' }),
      button(t('btn_add_source'), async () => {
        await api({
          kind: 'research',
          action: 'source_submit',
          url: url.value.trim(),
          provider: provider.value,
          title: title.value,
          sourceType: sourceType.value,
          notes: notes.value,
        })
        alert.textContent = t('status_saved')
        await show(returnView)
      }),
    )
    return section
  }

  function linkSection(links) {
    const section = el('section')
    section.append(el('h2', t('label_saved_links')))
    const grid = el('div', '', { className: 'research-grid' })
    const url = el('input', '', { type: 'url', maxLength: 2000, placeholder: 'https://', lang: 'en', dir: 'ltr' })
    const label = el('input', '', { type: 'text', maxLength: 200 })
    const note = el('input', '', { type: 'text', maxLength: 1000 })
    grid.append(field(t('f_link_url'), url), field(t('f_link_label'), label), field(t('f_link_note'), note))
    section.append(
      grid,
      button(t('btn_add_link'), async () => {
        await api({
          kind: 'research',
          action: 'link_save',
          id: '',
          url: url.value.trim(),
          label: label.value,
          note: note.value,
        })
        await show(current === 'sources' ? 'sources' : 'discover')
      }),
    )
    addList(
      section,
      links,
      (item) => {
        const row = el('article', '', { className: 'research-item' })
        row.append(el('strong', item.label), ' ', link(item.url, item.url))
        if (item.note) row.append(el('p', item.note))
        row.append(
          button(t('btn_delete'), async () => {
            await api({ kind: 'research', action: 'link_delete', id: item.id })
            await show(current === 'sources' ? 'sources' : 'discover')
          }),
        )
        return row
      },
      'label_no_links',
    )
    return section
  }

  async function startFromCatalog(row) {
    const data = emptyDraftData()
    data.sourceId = row.sourceId
    data.officialUrl = row.sourceUrl
    data.provider = row.provider
    data.institution = row.provider
    data.country = row.country
    data.academicLevel = row.degrees.filter((degree) => ACADEMIC_LEVELS.includes(degree))
    data.name.en = row.title
    if (row.deadline) data.applicationCloses = { status: 'stated', value: row.deadline }
    const created = await api({ kind: 'research', action: 'discover', id: '', data })
    editorId = created.id
    await show('database')
  }

  async function startFromSource(source) {
    const data = emptyDraftData()
    data.sourceId = source.id
    data.officialUrl = source.url
    data.provider = source.provider
    data.institution = source.provider
    const created = await api({ kind: 'research', action: 'discover', id: '', data })
    editorId = created.id
    await show('database')
  }

  // ---------- discover ----------

  async function discoverView(token) {
    const meta = await api({ kind: 'research', action: 'read', view: 'discover' })
    if (token !== generation) return
    const search = el('section')
    search.append(el('h2', t('label_catalog_source')), el('p', t('f_year_note'), { className: 'meta' }))
    const grid = el('div', '', { className: 'research-grid' })
    const q = el('input', '', { type: 'search', maxLength: 120, value: filters.q })
    const country = select(
      [['all', t('All')], ...meta.countries.map((item) => [item, researchLabel(item, language.value)])],
      filters.country,
    )
    const level = select(
      [['all', t('All')], ...ACADEMIC_LEVELS.map((item) => [item, t('level_' + item)])],
      filters.level,
    )
    const funding = select(
      [['all', t('All')], ...meta.funding.map((item) => [item, t('funding_' + item)])],
      filters.funding,
    )
    const deadline = select(
      [
        ['all', t('deadline_all')],
        ['upcoming', t('deadline_upcoming')],
        ['past', t('deadline_past')],
        ['unknown', t('deadline_unknown')],
      ],
      filters.deadline,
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
      filters = { q: q.value, country: country.value, level: level.value, funding: funding.value, deadline: deadline.value }
      const response = await api({
        kind: 'research',
        action: 'catalog',
        q: filters.q,
        country: filters.country,
        level: filters.level,
        funding: filters.funding,
        deadline: filters.deadline,
      })
      if (token !== generation) return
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

  // ---------- database and editor ----------

  async function databaseView(token) {
    if (editorId) return editorView(token)
    const { drafts, published } = await api({ kind: 'research', action: 'read', view: 'database' })
    if (token !== generation) return
    const draftsSection = el('section')
    const head = el('div', '', { className: 'research-row' })
    head.append(el('h2', t(isSupervisor ? 'label_all_drafts' : 'label_my_drafts')))
    if (isResearcher)
      head.append(
        button(t('btn_new_draft'), () => {
          editorId = 'new'
          return show('database')
        }),
      )
    draftsSection.append(head)
    addList(
      draftsSection,
      drafts,
      (draft) => {
        const row = el('article', '', { className: 'research-item' })
        const title = el('div', '', { className: 'research-row' })
        title.append(el('strong', localized(draft.name) || draft.name?.en || draft.id), badge(statusLabel(draft.state)))
        if (isSupervisor) title.append(badge(draft.owner, 'muted'))
        row.append(title)
        const meta = el('p', '', { className: 'meta' })
        meta.append(
          [draft.id, 'v' + draft.version, draft.provider].filter(Boolean).join(' · ') + ' · ',
          ltr(draft.deadline?.status === 'stated' ? draft.deadline.value : t('label_unknown')),
        )
        row.append(meta)
        row.append(
          button(t(isSupervisor ? 'label_workbench' : 'btn_open'), () => {
            if (isSupervisor) {
              queueId = draft.id
              return show('queue')
            }
            editorId = draft.id
            return show('database')
          }),
        )
        return row
      },
      'label_no_drafts',
    )
    main.append(draftsSection)
    const publishedSection = el('section')
    publishedSection.append(el('h2', t('label_published_records')))
    addList(
      publishedSection,
      published,
      (record) => {
        const row = el('article', '', { className: 'research-item' })
        row.append(el('strong', record[language.value] || record.en))
        const meta = el('p', '', { className: 'meta' })
        meta.append(record.provider + ' · ', ltr(record.deadline), ' · v' + record.version)
        row.append(meta)
        row.append(link(record.source, record.source))
        return row
      },
      'label_no_publications',
    )
    main.append(publishedSection)
  }

  function fieldLabel(field) {
    if (!field) return ''
    if (field.startsWith('name.')) return t('f_name')
    if (field === 'sourceId') return t('f_source')
    if (field === 'officialUrl') return t('f_officialUrl')
    if (field === 'provider' || field === 'institution' || field === 'country') return t('f_' + field)
    if (field === 'academicLevel') return t('f_academicLevel')
    if (field === 'sourceEvidence') return t('f_sourceEvidence')
    if (field === 'afghanEligibility') return t('f_afghanEligibility')
    if (field === 'afghanEligibilityEvidence') return t('f_afghanEligibilityEvidence')
    if (field === 'lastVerificationDate') return t('f_lastVerificationDate')
    if (field === 'applicationOpens') return t('f_applicationOpens')
    if (field === 'applicationCloses') return t('f_applicationCloses')
    if (REQUIREMENT_FIELDS.includes(field)) return t('f_' + field)
    return field
  }

  function renderFindings(parent, result, titleKey) {
    const section = el('section')
    section.append(el('h2', t(titleKey)))
    const rank = { error: 0, warning: 1, info: 2 }
    const findings = [...result.findings].sort((a, b) => rank[a.severity] - rank[b.severity])
    const summary = el('p', '', { className: 'meta' })
    summary.textContent =
      t('severity_error') + ': ' + result.errors.length + ' · ' + t('severity_warning') + ': ' + result.warnings.length
    section.append(summary)
    if (!findings.length) {
      section.append(el('p', t('status_saved'), { className: 'empty' }))
      parent.append(section)
      return
    }
    const list = el('ul', '', { className: 'findings' })
    for (const finding of findings) {
      const item = el('li')
      item.append(
        badge(t('severity_' + finding.severity), finding.severity === 'error' ? 'error' : finding.severity === 'warning' ? 'warn' : 'muted'),
        ' ',
        el('span', t(finding.code) === finding.code ? finding.code : t(finding.code)),
      )
      if (finding.field) item.append(el('span', ' · ' + fieldLabel(finding.field), { className: 'meta' }))
      list.append(item)
    }
    section.append(list)
    parent.append(section)
  }

  function renderDraftDetails(data, sources = []) {
    const section = el('section')
    const dl = el('dl', '', { className: 'research-details' })
    const add = (label, value) => {
      dl.append(el('dt', label), el('dd', value === '' || value === null || value === undefined ? t('label_unknown') : String(value)))
    }
    for (const lang of LANGUAGES) {
      const dt = el('dt', t('f_name') + ' — ' + t('lang_' + lang))
      const dd = el('dd', data.name[lang] || t('label_unknown'), { lang, dir: dirFor(lang) })
      dl.append(dt, dd)
    }
    for (const lang of LANGUAGES)
      if (data.summary[lang])
        dl.append(el('dt', t('f_summary') + ' — ' + t('lang_' + lang)), el('dd', data.summary[lang], { lang, dir: dirFor(lang) }))
    add(t('f_provider'), data.provider)
    add(t('f_institution'), data.institution)
    add(t('f_country'), data.country)
    const source = sources.find((item) => item.id === data.sourceId)
    add(t('f_source'), source ? source.provider + ' — ' + source.url : data.sourceId)
    add(t('f_officialUrl'), data.officialUrl)
    add(t('f_academicLevel'), data.academicLevel.map((item) => t('level_' + item)).join(', '))
    for (const name of REQUIREMENT_FIELDS) {
      const requirement = data[name]
      const sourceItem = sources.find((item) => item.id === requirement.sourceId)
      const value =
        requirement.status === 'unknown'
          ? t('label_unknown')
          : requirement.value +
            (requirement.evidence ? ' (' + requirement.evidence + ')' : '') +
            (requirement.sourceId ? ' · ' + (sourceItem ? sourceItem.url : requirement.sourceId) : '')
      add(t('f_' + name), value)
    }
    for (const name of ['applicationOpens', 'applicationCloses']) {
      const value = data[name]
      add(t('f_' + name), value.status === 'unknown' ? t('label_unknown') : value.value)
    }
    add(t('f_afghanEligibility'), t('afghan_' + data.afghanEligibility))
    add(t('f_afghanEligibilityEvidence'), data.afghanEligibilityEvidence)
    add(t('f_sourceEvidence'), data.sourceEvidence)
    add(t('f_researchNotes'), data.researchNotes)
    add(t('f_lastVerificationDate'), data.lastVerificationDate)
    section.append(dl)
    return section
  }

  async function editorView(token) {
    const sourcesRes = await api({ kind: 'research', action: 'read', view: 'sources' })
    const isNew = editorId === 'new'
    let data
    let version = 0
    let state = 'new'
    let checksData = null
    if (isNew) data = emptyDraftData()
    else {
      const { drafts } = await api({ kind: 'research', action: 'read', view: 'database' })
      const meta = drafts.find((item) => item.id === editorId)
      if (!meta) {
        editorId = null
        return databaseView(token)
      }
      checksData = await api({ kind: 'research', action: 'checks', id: editorId, version: meta.version })
      data = checksData.versions.find((item) => item.current).data
      version = checksData.version
      state = checksData.state
    }
    if (token !== generation) return
    const header = el('div', '', { className: 'research-row' })
    header.append(el('h2', isNew ? t('btn_new_draft') : localized(data.name) || editorId))
    if (!isNew) header.append(badge(statusLabel(state)), badge('v' + version, 'muted'))
    main.append(header)
    main.append(button(t('btn_back'), () => { editorId = null; return show('database') }))
    const editable = isResearcher && (isNew || ['discovered', 'draft', 'verification', 'changes_requested', 'published', 'reverification'].includes(state))
    if (!editable) {
      main.append(renderDraftDetails(data, sourcesRes.sources))
      if (!isNew)
        main.append(button(t('label_workbench'), () => { queueId = editorId; return show('queue') }))
      return
    }
    if (isNew && data.sourceId === '')
      main.append(el('p', t('label_save_discovered_hint'), { className: 'meta' }))
    const form = el('section')
    const grid = el('div', '', { className: 'research-grid' })
    const sourceMap = new Map(sourcesRes.sources.map((item) => [item.id, item]))
    const sourceSelect = select(sourceOptions(sourcesRes.sources), data.sourceId)
    const officialUrl = el('input', '', { type: 'url', maxLength: 2000, value: data.officialUrl, lang: 'en', dir: 'ltr' })
    const provider = el('input', '', { type: 'text', maxLength: 200, value: data.provider })
    const institution = el('input', '', { type: 'text', maxLength: 200, value: data.institution })
    const country = el('input', '', { type: 'text', maxLength: 120, value: data.country })
    sourceSelect.addEventListener('change', () => {
      const source = sourceMap.get(sourceSelect.value)
      if (!source) return
      officialUrl.value = source.url
      if (!provider.value.trim()) provider.value = source.provider
      if (!institution.value.trim()) institution.value = source.provider
    })
    grid.append(
      field(t('f_source'), sourceSelect),
      field(t('f_officialUrl'), officialUrl),
      field(t('f_provider'), provider),
      field(t('f_institution'), institution),
      field(t('f_country'), country),
    )
    form.append(grid)
    const localizedGrid = el('div', '', { className: 'research-grid' })
    const nameInputs = {}
    const summaryInputs = {}
    for (const lang of LANGUAGES) {
      nameInputs[lang] = el('input', '', { type: 'text', maxLength: 200, value: data.name[lang], lang, dir: dirFor(lang) })
      summaryInputs[lang] = el('textarea', '', { maxLength: 1000, rows: 2, value: data.summary[lang], lang, dir: dirFor(lang) })
      localizedGrid.append(
        field(t('f_name') + ' — ' + t('lang_' + lang), nameInputs[lang]),
        field(t('f_summary') + ' — ' + t('lang_' + lang), summaryInputs[lang]),
      )
    }
    form.append(localizedGrid)
    const levelSet = el('fieldset')
    levelSet.append(el('legend', t('f_academicLevel')))
    const levelBoxes = {}
    for (const level of ACADEMIC_LEVELS) {
      const box = el('input', '', { type: 'checkbox' })
      box.checked = data.academicLevel.includes(level)
      const wrapper = el('label')
      wrapper.append(box, ' ' + t('level_' + level))
      levelSet.append(wrapper)
      levelBoxes[level] = box
    }
    form.append(levelSet)
    form.append(el('h2', t('label_requirements')))
    const reqState = {}
    for (const name of REQUIREMENT_FIELDS) {
      const current = data[name]
      const wrap = el('section', '', { className: 'research-req' })
      wrap.append(el('h3', t('f_' + name)))
      const reqStatus = select([['stated', t('req_stated')], ['unknown', t('req_unknown')]], current.status)
      const value = el('textarea', '', { maxLength: 2000, rows: 2, value: current.value })
      const source = select(sourceOptions(sourcesRes.sources), current.sourceId)
      const evidence = el('textarea', '', { maxLength: 1000, rows: 2, value: current.evidence })
      const toggle = () => {
        const unknown = reqStatus.value === 'unknown'
        value.disabled = unknown
        evidence.disabled = unknown
        source.disabled = unknown
        if (unknown) {
          value.value = ''
          evidence.value = ''
          source.value = ''
        }
      }
      reqStatus.addEventListener('change', toggle)
      toggle()
      wrap.append(
        field(t('Status'), reqStatus),
        el('small', t('label_unknown_explain')),
        field(t('f_requirementValue'), value),
        field(t('f_source'), source),
        field(t('f_evidence'), evidence),
      )
      form.append(wrap)
      reqState[name] = { status: reqStatus, value, source, evidence }
    }
    const dateState = {}
    for (const name of ['applicationOpens', 'applicationCloses']) {
      const current = data[name]
      const wrap = el('div', '', { className: 'research-grid' })
      const dateStatus = select([['stated', t('req_stated')], ['unknown', t('req_unknown')]], current.status)
      const dateInput = el('input', '', { type: 'date', value: current.value })
      const toggle = () => {
        const unknown = dateStatus.value === 'unknown'
        dateInput.disabled = unknown
        if (unknown) dateInput.value = ''
      }
      dateStatus.addEventListener('change', toggle)
      toggle()
      wrap.append(field(t('f_' + name) + ' — ' + t('Status'), dateStatus), field(t('f_' + name), dateInput))
      form.append(wrap)
      dateState[name] = { status: dateStatus, date: dateInput }
    }
    const afghan = select(AFGHAN_ELIGIBILITY.map((value) => [value, t('afghan_' + value)]), data.afghanEligibility)
    const afghanEvidence = el('textarea', '', { rows: 2, maxLength: 1000, value: data.afghanEligibilityEvidence })
    const sourceEvidence = el('textarea', '', { rows: 3, maxLength: 2000, value: data.sourceEvidence })
    const notes = el('textarea', '', { rows: 3, maxLength: 4000, value: data.researchNotes })
    const verificationDate = el('input', '', { type: 'date', value: data.lastVerificationDate })
    const more = el('div', '', { className: 'research-grid' })
    more.append(
      field(t('f_afghanEligibility'), afghan),
      field(t('f_afghanEligibilityEvidence'), afghanEvidence),
      field(t('f_sourceEvidence'), sourceEvidence),
      field(t('f_researchNotes'), notes),
      field(t('f_lastVerificationDate'), verificationDate),
      el('small', t('label_verification_hint')),
      el('p', t('f_year_note'), { className: 'meta' }),
    )
    form.append(more)
    const collect = () => {
      const output = emptyDraftData()
      output.sourceId = sourceSelect.value
      output.officialUrl = officialUrl.value.trim()
      output.provider = provider.value
      output.institution = institution.value
      output.country = country.value
      for (const lang of LANGUAGES) {
        output.name[lang] = nameInputs[lang].value
        output.summary[lang] = summaryInputs[lang].value
      }
      output.academicLevel = ACADEMIC_LEVELS.filter((level) => levelBoxes[level].checked)
      for (const name of REQUIREMENT_FIELDS) {
        const entry = reqState[name]
        const unknown = entry.status.value === 'unknown'
        output[name] = {
          status: entry.status.value,
          value: unknown ? '' : entry.value.value,
          sourceId: unknown ? '' : entry.source.value,
          evidence: unknown ? '' : entry.evidence.value,
        }
      }
      for (const name of ['applicationOpens', 'applicationCloses']) {
        const entry = dateState[name]
        output[name] = {
          status: entry.status.value,
          value: entry.status.value === 'unknown' ? '' : entry.date.value,
        }
      }
      output.afghanEligibility = afghan.value
      output.afghanEligibilityEvidence = afghanEvidence.value
      output.sourceEvidence = sourceEvidence.value
      output.researchNotes = notes.value
      output.lastVerificationDate = verificationDate.value
      return output
    }
    const actions = el('div', '', { className: 'research-actions' })
    actions.append(
      button(t('btn_save_draft'), async () => {
        const payload = collect()
        if (isNew) {
          const created = await api({ kind: 'research', action: 'create', id: '', data: payload })
          editorId = created.id
        } else {
          await api({ kind: 'research', action: 'save', id: editorId, version, data: payload })
        }
        alert.textContent = t('status_saved')
        await show('database')
      }),
    )
    if (!isNew)
      actions.append(button(t('label_workbench'), () => { queueId = editorId; return show('queue') }))
    form.append(actions)
    main.append(form)
    if (checksData) renderFindings(main, checksData.checks, 'label_checks')
  }

  // ---------- verification queue and workbench ----------

  function sourceItem(source, after) {
    const row = el('article', '', { className: 'research-item' })
    const head = el('div', '', { className: 'research-row' })
    head.append(
      el('strong', source.title || source.provider),
      badge(source.catalog ? t('label_catalog_source') : t('label_custom_source'), 'muted'),
      badge(
        source.catalog || source.status === 'approved'
          ? t('source_status_approved')
          : t('source_status_' + source.status),
        source.status === 'approved' ? 'ok' : 'warn',
      ),
      badge(freshLabel(source.freshness), freshKind(source.freshness)),
    )
    row.append(head)
    row.append(el('p', source.provider + ' · ' + source.url, { className: 'meta' }))
    if (source.notes) row.append(el('p', source.notes))
    if (source.lastCheckedAt) {
      const checked = el('p', '', { className: 'meta' })
      checked.append(t('f_lastVerificationDate') + ': ', ltr(source.lastCheckedAt))
      row.append(checked)
    }
    const actions = el('div', '', { className: 'research-actions' })
    actions.append(link(source.url, t('f_source')))
    if (source.status === 'approved') {
      actions.append(
        button(t('btn_log_source_check'), async () => {
          await api({ kind: 'research', action: 'source_check', id: source.id, note: '' })
          await after()
        }),
      )
      if (isResearcher) actions.append(button(t('btn_start_research'), () => startFromSource(source)))
    }
    if (isSupervisor && !source.catalog && source.status === 'pending')
      actions.append(
        button(t('btn_approve_source'), async () => {
          if (!window.confirm(t('status_confirm_approve_source'))) return
          await api({ kind: 'research', action: 'source_approve', id: source.id, confirm: true })
          await after()
        }),
      )
    if (isSupervisor && !source.catalog && source.status === 'approved')
      actions.append(
        button(t('btn_retire_source'), async () => {
          if (!window.confirm(t('status_confirm_archive'))) return
          await api({ kind: 'research', action: 'source_retire', id: source.id, confirm: true })
          await after()
        }),
      )
    row.append(actions)
    return row
  }

  async function queueView(token) {
    if (queueId) return workbenchView(token)
    const data = await api({ kind: 'research', action: 'read', view: 'queue' })
    if (token !== generation) return
    let any = false
    const after = () => show('queue')
    for (const [key, labelKey] of [
      ['verification', 'state_verification'],
      ['submitted', 'state_submitted'],
      ['approved', 'state_approved'],
      ['changesRequested', 'state_changes_requested'],
      ['reverification', 'state_reverification'],
    ]) {
      if (!data[key].length) continue
      any = true
      const section = el('section')
      section.append(el('h2', t(labelKey)))
      addList(
        section,
        data[key],
        (draft) => {
          const row = el('article', '', { className: 'research-item' })
          const head = el('div', '', { className: 'research-row' })
          head.append(
            el('strong', localized(draft.name) || draft.id),
            badge(statusLabel(draft.state)),
            isSupervisor ? badge(draft.owner, 'muted') : '',
          )
          row.append(head)
          const meta = el('p', '', { className: 'meta' })
          meta.append(
            [draft.id, draft.provider].filter(Boolean).join(' · ') + ' · ',
            ltr(draft.deadline?.status === 'stated' ? draft.deadline.value : t('label_unknown')),
          )
          row.append(meta)
          row.append(
            button(t('label_workbench'), () => {
              queueId = draft.id
              return show('queue')
            }),
          )
          return row
        },
        'label_no_queue',
      )
      main.append(section)
    }
    if (data.pendingSources.length) {
      any = true
      const section = el('section')
      section.append(el('h2', t('source_status_pending')))
      addList(section, data.pendingSources, (source) => sourceItem(source, after), 'label_no_queue')
      main.append(section)
    }
    if (data.staleSources.length) {
      any = true
      const section = el('section')
      section.append(el('h2', t('dash_sourcesNeedReverification')))
      addList(section, data.staleSources, (source) => sourceItem(source, after), 'label_no_sources')
      main.append(section)
    }
    if (!any) main.append(el('p', t('label_no_queue'), { className: 'empty' }))
  }

  function renderMessage(message, after) {
    const row = el('article', '', { className: 'research-message' + (message.mine ? ' mine' : '') })
    const head = el('div', '', { className: 'research-row' })
    const kindKey =
      message.kind === 'comment'
        ? 'msg_comment'
        : message.kind === 'feedback'
          ? 'msg_feedback'
          : message.kind === 'correction'
            ? 'msg_correction'
            : 'msg_notification'
    head.append(
      el('strong', message.author),
      badge(t(kindKey), message.kind === 'correction' ? 'warn' : 'muted'),
      badge(roleLabel(message.authorRole), 'muted'),
    )
    row.append(head)
    row.append(el('p', messageText(message)))
    row.append(el('p', message.createdAt, { className: 'meta' }))
    if (message.acknowledgedBy) row.append(el('p', t('label_acknowledged'), { className: 'meta' }))
    if (message.canAcknowledge)
      row.append(
        button(t('btn_acknowledge'), async () => {
          await api({ kind: 'research', action: 'acknowledge', id: message.id })
          await after()
        }),
      )
    return row
  }

  async function workbenchView(token) {
    const { drafts } = await api({ kind: 'research', action: 'read', view: 'database' })
    const meta = drafts.find((item) => item.id === queueId)
    if (!meta) {
      queueId = null
      return queueView(token)
    }
    const bundle = await api({ kind: 'research', action: 'checks', id: queueId, version: meta.version })
    const thread = await api({ kind: 'research', action: 'thread', threadType: 'draft', threadId: queueId })
    if (token !== generation) return
    const data = bundle.versions.find((item) => item.current).data
    const after = () => show('queue')
    main.append(button(t('btn_back'), () => { queueId = null; return show('queue') }))
    const header = el('div', '', { className: 'research-row' })
    header.append(
      el('h2', localized(data.name) || queueId),
      badge(statusLabel(bundle.state)),
      badge('v' + bundle.version, 'muted'),
    )
    if (isSupervisor) header.append(badge(bundle.owner, 'muted'))
    main.append(header)
    const summary = el('p', '', { className: 'meta' })
    summary.append(
      t('f_provider') + ': ' + data.provider + ' · ' + t('f_applicationCloses') + ': ',
      ltr(data.applicationCloses.status === 'stated' ? data.applicationCloses.value : t('label_unknown')),
    )
    main.append(summary)
    if (bundle.source) {
      const row = el('p', '', { className: 'meta' })
      row.append(
        t('f_source') + ': ',
        link(bundle.source.url, bundle.source.url),
        ' ',
        badge(freshLabel(bundle.source.freshness), freshKind(bundle.source.freshness)),
        ' ',
        badge(bundle.source.catalog || bundle.source.status === 'approved' ? t('source_status_approved') : t('source_status_' + bundle.source.status)),
      )
      main.append(row)
    }
    renderFindings(main, bundle.checks, 'label_checks')
    const verifyCodes = new Set(bundle.checks.errors.map((error) => error.code + ':' + (error.field || '')))
    const extraPublishErrors = bundle.publishChecks.errors.filter((error) => !verifyCodes.has(error.code + ':' + (error.field || '')))
    if (extraPublishErrors.length) {
      const section = el('section')
      section.append(el('h2', t('label_publish_checks')))
      const list = el('ul', '', { className: 'findings' })
      for (const finding of extraPublishErrors) {
        const item = el('li')
        item.append(badge(t('severity_error'), 'error'), ' ', t(finding.code))
        if (finding.field) item.append(' · ' + fieldLabel(finding.field))
        list.append(item)
      }
      section.append(list)
      main.append(section)
    }

    const actionsSection = el('section')
    actionsSection.append(el('h2', t('label_workbench')))
    const actions = el('div', '', { className: 'research-actions' })
    if (isResearcher) {
      if (['discovered', 'draft', 'verification', 'changes_requested', 'published', 'reverification'].includes(bundle.state))
        actions.append(button(t('label_edit_draft'), () => { editorId = queueId; return show('database') }))
      if (['draft', 'verification', 'reverification'].includes(bundle.state))
        actions.append(
          button(t('btn_verify'), async () => {
            await api({ kind: 'research', action: 'verify', id: queueId, version: bundle.version })
            await after()
          }),
        )
      if (bundle.state === 'verification')
        actions.append(
          button(t('btn_submit_review'), async () => {
            await api({ kind: 'research', action: 'submit', id: queueId, version: bundle.version })
            await after()
          }),
        )
    }
    if (isSupervisor && bundle.state === 'submitted') {
      const note = el('textarea', '', { rows: 2, maxLength: 2000, placeholder: t('f_note'), 'aria-label': t('f_note') })
      actions.append(
        note,
        button(t('btn_request_changes'), async () => {
          await api({ kind: 'research', action: 'request_changes', id: queueId, version: bundle.version, note: note.value })
          await after()
        }),
      )
      if (isOwner) {
        const confirmSource = el('input', '', { type: 'checkbox' })
        const confirmLanguages = el('input', '', { type: 'checkbox' })
        const sourceLabel = el('label'); sourceLabel.append(confirmSource, ' ' + t('status_confirm_approve'))
        const languageLabel = el('label'); languageLabel.append(confirmLanguages, ' ' + t('status_confirm_languages'))
        actions.append(
          sourceLabel,
          languageLabel,
          button(t('btn_approve'), async () => {
            await api({
              kind: 'research',
              action: 'approve',
              id: queueId,
              version: bundle.version,
              confirmSource: confirmSource.checked,
              confirmLanguages: confirmLanguages.checked,
            })
            await after()
          }),
        )
      }
    }
    if (isOwner && bundle.state === 'approved') {
      const confirmPublish = el('input', '', { type: 'checkbox' })
      const publishLabel = el('label'); publishLabel.append(confirmPublish, ' ' + t('status_confirm_publish'))
      actions.append(
        publishLabel,
        button(t('btn_publish'), async () => {
          if (!confirmPublish.checked) {
            alert.textContent = t('status_confirm_publish')
            return
          }
          await api({ kind: 'research', action: 'publish', id: queueId, version: bundle.version })
          alert.textContent = t('status_saved')
          await after()
        }),
      )
    }
    if (isOwner && bundle.state === 'published') {
      const note = el('textarea', '', { rows: 2, maxLength: 2000, placeholder: t('f_note'), 'aria-label': t('f_note') })
      actions.append(
        note,
        button(t('btn_reverify'), async () => {
          await api({ kind: 'research', action: 'reverify', id: queueId, version: bundle.version, note: note.value })
          await after()
        }),
      )
    }
    if (isOwner && ['published', 'reverification'].includes(bundle.state))
      actions.append(
        button(t('btn_archive'), async () => {
          if (!window.confirm(t('status_confirm_archive'))) return
          await api({ kind: 'research', action: 'archive', id: queueId, version: bundle.version })
          await after()
        }),
      )
    actionsSection.append(actions)
    main.append(actionsSection)

    const notesSection = el('section')
    notesSection.append(el('h2', t('label_manual_notes')))
    if (!bundle.notes.length) notesSection.append(el('p', t('label_no_notes'), { className: 'empty' }))
    for (const noteItem of bundle.notes)
      notesSection.append(el('article', noteItem.note + ' · ' + noteItem.author + ' · v' + noteItem.version + ' · ' + noteItem.time))
    if (isSupervisor) {
      const noteInput = el('textarea', '', { rows: 2, maxLength: 2000, placeholder: t('f_note'), 'aria-label': t('f_note') })
      notesSection.append(
        noteInput,
        button(t('btn_add_note'), async () => {
          await api({ kind: 'research', action: 'note_add', id: queueId, version: bundle.version, note: noteInput.value })
          await after()
        }),
      )
    }
    main.append(notesSection)

    const threadSection = el('section')
    threadSection.append(el('h2', t('label_messages')))
    if (thread.unread)
      threadSection.append(
        button(t('btn_mark_read'), async () => {
          await api({ kind: 'research', action: 'mark_read', threadType: 'draft', threadId: queueId })
          await after()
        }),
      )
    if (!thread.messages.length) threadSection.append(el('p', t('label_no_messages'), { className: 'empty' }))
    for (const item of thread.messages) threadSection.append(renderMessage(item, after))
    const commentInput = el('textarea', '', { rows: 2, maxLength: 4000, placeholder: t('f_comment'), 'aria-label': t('f_comment') })
    threadSection.append(
      commentInput,
      button(t('btn_comment'), async () => {
        await api({ kind: 'research', action: 'comment', threadType: 'draft', threadId: queueId, body: commentInput.value })
        await after()
      }),
    )
    main.append(threadSection)

    const versionsSection = el('section')
    versionsSection.append(el('h2', t('label_version_history')))
    for (const item of bundle.versions) {
      const details = el('details')
      details.append(el('summary', 'v' + item.version + ' · ' + item.time + ' · ' + item.author), renderDraftDetails(item.data))
      versionsSection.append(details)
    }
    main.append(versionsSection)

    const eventsSection = el('section')
    eventsSection.append(el('h2', t('label_review_history')))
    if (!bundle.events.length) eventsSection.append(el('p', t('label_no_notes'), { className: 'empty' }))
    for (const item of bundle.events) {
      const actionLabel = copy['act_' + item.action] ? t('act_' + item.action) : item.action
      const stateLine = statusLabel(item.from_state) + ' → ' + statusLabel(item.to_state)
      eventsSection.append(
        el('article', [item.time, roleLabel(item.role), actionLabel, stateLine, item.note].filter(Boolean).join(' · ')),
      )
    }
    main.append(eventsSection)
  }

  // ---------- sources, assistant, messages, reports, guidelines ----------

  async function sourcesView(token) {
    const res = await api({ kind: 'research', action: 'read', view: 'sources' })
    if (token !== generation) return
    const after = () => show('sources')
    const registry = el('section')
    registry.append(el('h2', t('label_source_registry')))
    const ordered = [...res.sources.filter((s) => !s.catalog), ...res.sources.filter((s) => s.catalog)]
    addList(registry, ordered, (source) => sourceItem(source, after), 'label_no_sources')
    main.append(registry)
    main.append(sourceForm('sources'))
    if (isResearcher) main.append(linkSection(res.links))
  }

  async function assistantView(token) {
    const data = await api({ kind: 'research', action: 'read', view: 'assistant' })
    if (token !== generation) return
    const section = el('section')
    section.append(
      el('h2', t('label_ai_unavailable_title')),
      el('p', t('label_ai_unavailable_body')),
      el('p', t('label_ai_rule')),
      el('h3', t('label_ai_planned')),
    )
    const list = el('ul')
    for (const capability of data.capabilities) list.append(el('li', t('ai_' + capability)))
    const reasonLabel = copy['reason_' + data.reason] ? t('reason_' + data.reason) : data.reason
    section.append(list, el('p', t('disabled') + ' · ' + reasonLabel, { className: 'meta' }))
    main.append(section)
  }

  async function messagesView(token) {
    if (messageThread) return threadView(token)
    const data = await api({ kind: 'research', action: 'read', view: 'messages' })
    if (token !== generation) return
    main.append(el('p', t('label_unread') + ': ' + data.unread, { className: 'meta' }))
    addList(
      main,
      data.threads,
      (thread) => {
        const row = el('article', '', { className: 'research-item' })
        const head = el('div', '', { className: 'research-row' })
        head.append(el('strong', thread.title), badge(thread.threadType === 'draft' ? t('label_my_drafts') : t('label_threads'), 'muted'))
        if (thread.unread) head.append(badge(t('label_unread') + ' ' + thread.unread, 'warn'))
        row.append(head)
        row.append(
          el('p', thread.last.code ? t('notify_' + thread.last.code) : thread.last.body, { className: 'meta' }),
        )
        row.append(
          button(t('btn_open'), () => {
            messageThread = { threadType: thread.threadType, threadId: thread.threadId }
            return show('messages')
          }),
        )
        return row
      },
      'label_no_threads',
    )
  }

  async function threadView(token) {
    const data = await api({ kind: 'research', action: 'thread', threadType: messageThread.threadType, threadId: messageThread.threadId })
    if (token !== generation) return
    const after = () => show('messages')
    main.append(button(t('btn_back'), () => { messageThread = null; return show('messages') }))
    const head = el('div', '', { className: 'research-row' })
    head.append(
      el('h2', data.thread.title),
      badge(statusLabel(data.thread.state, data.thread.threadType === 'task' ? 'task_' : 'state_'), 'muted'),
    )
    if (data.unread) head.append(badge(t('label_unread') + ' ' + data.unread, 'warn'))
    main.append(head)
    if (data.unread)
      main.append(
        button(t('btn_mark_read'), async () => {
          await api({ kind: 'research', action: 'mark_read', threadType: messageThread.threadType, threadId: messageThread.threadId })
          await after()
        }),
      )
    if (!data.messages.length) main.append(el('p', t('label_no_messages'), { className: 'empty' }))
    for (const message of data.messages) main.append(renderMessage(message, after))
    const input = el('textarea', '', { rows: 2, maxLength: 4000, placeholder: t('f_comment'), 'aria-label': t('f_comment') })
    main.append(
      input,
      button(t('btn_comment'), async () => {
        await api({ kind: 'research', action: 'comment', threadType: messageThread.threadType, threadId: messageThread.threadId, body: input.value })
        await after()
      }),
    )
  }

  function downloadJson(data, filename) {
    const anchor = el('a', '', {
      href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })),
      download: filename,
    })
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(anchor.href), 1000)
  }

  async function reportsView(token) {
    let data = null
    let reportError = false
    let researchers = []
    if (isSupervisor) {
      const tasksData = await api({ kind: 'research', action: 'read', view: 'tasks' })
      if (token !== generation) return
      researchers = tasksData.members
    }
    try {
      data = await api({
        kind: 'research',
        action: 'report',
        from: reportFilters.from,
        to: reportFilters.to,
        researcher: isSupervisor ? reportFilters.researcher : '',
      })
    } catch {
      reportError = true
      alert.textContent = t('report_date_error')
    }
    if (token !== generation) return
    if (isSupervisor) {
      const controls = el('section')
      controls.append(el('h2', t('label_apply')))
      const grid = el('div', '', { className: 'research-grid' })
      const options = data ? data.researchers : researchers
      const researcher = select([['', t('label_all_researchers')], ...options.map((uid) => [uid, uid])], reportFilters.researcher)
      const from = el('input', '', { type: 'date', value: reportFilters.from })
      const to = el('input', '', { type: 'date', value: reportFilters.to })
      grid.append(field(t('f_researcher_filter'), researcher), field(t('f_from'), from), field(t('f_to'), to))
      controls.append(
        grid,
        button(t('label_apply'), async () => {
          reportFilters = { from: from.value, to: to.value, researcher: researcher.value }
          await show('reports')
        }),
      )
      main.append(controls)
    } else main.append(el('p', t('label_own_report_only'), { className: 'meta' }))
    if (reportError || !data) {
      main.append(el('p', t('report_date_error'), { className: 'empty' }))
      return
    }
    const metrics = [
      ['opportunitiesResearched', 'report_opportunities'],
      ['draftsCreated', 'report_drafts'],
      ['submissionsReviewed', 'report_reviewed'],
      ['approvedResearch', 'report_approved'],
      ['returnedSubmissions', 'report_returned'],
      ['sourcesVerified', 'report_sources'],
      ['publishedRecordsContributed', 'report_published'],
    ]
    const summaryBlock = (titleKey, block) => {
      const section = el('section')
      const heading = el('h2')
      heading.append(t(titleKey) + ' — ', ltr(block.from + ' → ' + block.to))
      section.append(heading)
      const grid = el('div', '', { className: 'research-cards' })
      for (const [key, labelKey] of metrics) {
        const card = el('div', '', { className: 'research-card' })
        card.append(el('strong', block.metrics[key]), el('span', t(labelKey)))
        grid.append(card)
      }
      section.append(grid)
      return section
    }
    main.append(summaryBlock('label_weekly', data.weekly))
    main.append(summaryBlock('label_monthly', data.monthly))
    main.append(summaryBlock('label_custom_range', data.range))
    if (Object.values(data.range.metrics).every((value) => value === 0) && !data.expired.length && data.outstandingTasks.total === 0)
      main.append(el('p', t('label_no_report_data'), { className: 'empty' }))
    const quality = el('section')
    quality.append(el('h2', t('label_quality')))
    const coverageLine = el('p')
    coverageLine.append(t('label_evidence_coverage') + ': ', ltr(data.quality.evidenceCoverage + '% (' + data.quality.linkedEvidence + ' / ' + data.quality.statedRequirements + ')'))
    const unknownLine = el('p', '', { className: 'meta' })
    unknownLine.append(t('label_unknown') + ': ' + data.quality.unknownRequirements + ' · ' + t('report_drafts') + ': ' + data.quality.drafts)
    quality.append(coverageLine, unknownLine)
    main.append(quality)
    const tasksSection = el('section')
    tasksSection.append(el('h2', t('report_tasks')))
    const taskLine = el('p')
    taskLine.append(ltr(data.outstandingTasks.total), ' · ' + t('report_overdue') + ': ', ltr(data.outstandingTasks.overdue))
    tasksSection.append(taskLine)
    for (const [state, count] of Object.entries(data.outstandingTasks.byState))
      if (count) tasksSection.append(el('p', t('task_' + state) + ': ' + count, { className: 'meta' }))
    main.append(tasksSection)
    if (data.expired.length) {
      const expired = el('section')
      expired.append(el('h2', t('report_expired')))
      addList(
        expired,
        data.expired,
        (item) => el('article', (item.title || item.id) + ' · ' + item.deadline + ' · ' + statusLabel(item.state) + (item.owner ? ' · ' + item.owner : '')),
        'label_no_report_data',
      )
      main.append(expired)
    }
    const activity = el('section')
    activity.append(el('h2', t('report_drafts') + ' · ' + t('label_custom_range')))
    if (!data.range.activity.length) activity.append(el('p', t('label_no_report_data'), { className: 'empty' }))
    else {
      const wrap = el('div', '', { className: 'table-wrap', tabIndex: 0 })
      const table = el('table')
      const head = el('thead')
      const headRow = el('tr')
      for (const key of ['f_from', 'report_drafts', 'report_reviewed', 'report_approved', 'report_returned', 'report_published', 'report_sources'])
        headRow.append(el('th', t(key)))
      head.append(headRow)
      const body = el('tbody')
      for (const day of data.range.activity) {
        const row = el('tr')
        for (const value of [day.day, day.draftsCreated, day.submissionsReviewed, day.approved, day.returned, day.published, day.sourcesVerified])
          row.append(el('td', value))
        body.append(row)
      }
      table.append(head, body)
      wrap.append(table)
      activity.append(wrap)
    }
    main.append(activity)
    main.append(button(t('report_export'), () => downloadJson(data, 'bursyar-research-report.json')))
  }

  async function guidelinesView(token) {
    const data = await api({ kind: 'research', action: 'read', view: 'guidelines' })
    if (token !== generation) return
    main.append(el('p', t('guidelines_intro')))
    main.append(el('p', t('guidelines_human_review'), { className: 'meta' }))
    main.append(el('p', t('guidelines_source_types'), { className: 'meta' }))
    const topics = el('section')
    topics.append(el('h2', t('nav_guidelines')))
    for (const topic of data.topics) {
      const details = el('details')
      const summary = el('summary', topic.title[language.value] || topic.title.en)
      const body = el('p', topic.body[language.value] || topic.body.en, { lang: language.value, dir: dirFor(language.value) })
      details.append(summary, body)
      topics.append(details)
    }
    main.append(topics)
    if (isResearcher) {
      const onboarding = el('section')
      onboarding.append(el('h2', t('guidelines_onboarding')))
      const done = data.checklist.filter((item) => item.done).length
      const progress = el('p', '', { className: 'meta' })
      progress.append(t('guidelines_progress') + ': ', ltr(done + ' / ' + data.checklist.length))
      onboarding.append(progress)
      for (const item of data.checklist) {
        const label = el('label', '', { className: 'research-check' })
        const box = el('input', '', { type: 'checkbox' })
        box.checked = item.done
        box.addEventListener('change', async () => {
          alert.textContent = ''
          try {
            await api({ kind: 'research', action: 'onboarding', item: item.id, done: box.checked })
            await show('guidelines')
          } catch {
            box.checked = !box.checked
            alert.textContent = t('status_request_failed')
          }
        })
        label.append(box, ' ' + (item.title[language.value] || item.title.en))
        onboarding.append(label)
      }
      main.append(onboarding)
    }
  }

  return {
    show,
    current: () => current,
    cancel: () => {
      generation++
    },
  }
}
