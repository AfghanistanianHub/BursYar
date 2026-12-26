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

// Research Studio sources, assistant, messages, reports and guidelines views — view rendering split out of research-ui.js.
// Presentation only: authorization decisions remain on the server, and the
// browser only hides or shows controls from the server-issued capability list.
export function createMoreViews(ctx) {
  const { api, main, language, alert, state, isSupervisor, isResearcher, copy, t, dirFor, el, button, select, field, badge, ltr, statusLabel, addList, show, sourceForm, linkSection, sourceItem, renderMessage } = ctx

  async function sourcesView(token) {
    const res = await api({ kind: 'research', action: 'read', view: 'sources' })
    if (token !== state.generation) return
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
    if (token !== state.generation) return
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
    if (state.messageThread) return threadView(token)
    const data = await api({ kind: 'research', action: 'read', view: 'messages' })
    if (token !== state.generation) return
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
            state.messageThread = { threadType: thread.threadType, threadId: thread.threadId }
            return show('messages')
          }),
        )
        return row
      },
      'label_no_threads',
    )
  }

  async function threadView(token) {
    const data = await api({ kind: 'research', action: 'thread', threadType: state.messageThread.threadType, threadId: state.messageThread.threadId })
    if (token !== state.generation) return
    const after = () => show('messages')
    main.append(button(t('btn_back'), () => { state.messageThread = null; return show('messages') }))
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
          await api({ kind: 'research', action: 'mark_read', threadType: state.messageThread.threadType, threadId: state.messageThread.threadId })
          await after()
        }),
      )
    if (!data.messages.length) main.append(el('p', t('label_no_messages'), { className: 'empty' }))
    for (const message of data.messages) main.append(renderMessage(message, after))
    const input = el('textarea', '', { rows: 2, maxLength: 4000, placeholder: t('f_comment'), 'aria-label': t('f_comment') })
    main.append(
      input,
      button(t('btn_comment'), async () => {
        await api({ kind: 'research', action: 'comment', threadType: state.messageThread.threadType, threadId: state.messageThread.threadId, body: input.value })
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
      if (token !== state.generation) return
      researchers = tasksData.members
    }
    try {
      data = await api({
        kind: 'research',
        action: 'report',
        from: state.reportFilters.from,
        to: state.reportFilters.to,
        researcher: isSupervisor ? state.reportFilters.researcher : '',
      })
    } catch {
      reportError = true
      alert.textContent = t('report_date_error')
    }
    if (token !== state.generation) return
    if (isSupervisor) {
      const controls = el('section')
      controls.append(el('h2', t('label_apply')))
      const grid = el('div', '', { className: 'research-grid' })
      const options = data ? data.researchers : researchers
      const researcher = select([['', t('label_all_researchers')], ...options.map((uid) => [uid, uid])], state.reportFilters.researcher)
      const from = el('input', '', { type: 'date', value: state.reportFilters.from })
      const to = el('input', '', { type: 'date', value: state.reportFilters.to })
      grid.append(field(t('f_researcher_filter'), researcher), field(t('f_from'), from), field(t('f_to'), to))
      controls.append(
        grid,
        button(t('label_apply'), async () => {
          state.reportFilters = { from: from.value, to: to.value, researcher: researcher.value }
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
    if (token !== state.generation) return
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

  return { sourcesView, assistantView, messagesView, threadView, downloadJson, reportsView, guidelinesView }
}
