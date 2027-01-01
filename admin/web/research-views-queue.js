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

// Research Studio verification queue and workbench views — view rendering split out of research-ui.js.
// Presentation only: authorization decisions remain on the server, and the
// browser only hides or shows controls from the server-issued capability list.
export function createQueueViews(ctx) {
  const { api, main, alert, state, isOwner, isSupervisor, isResearcher, copy, t, localized, el, button, select, field, badge, link, ltr, statusLabel, messageText, roleLabel, freshLabel, freshKind, addList, show, fieldLabel, renderFindings, renderDraftDetails } = ctx

  // ---------- shared forms ----------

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
        await show(state.view === 'sources' ? 'sources' : 'discover')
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
            await show(state.view === 'sources' ? 'sources' : 'discover')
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
    state.editorId = created.id
    await show('database')
  }

  async function startFromSource(source) {
    const data = emptyDraftData()
    data.sourceId = source.id
    data.officialUrl = source.url
    data.provider = source.provider
    data.institution = source.provider
    const created = await api({ kind: 'research', action: 'discover', id: '', data })
    state.editorId = created.id
    await show('database')
  }

  // ---------- queue and workbench ----------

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
    if (state.queueId) return workbenchView(token)
    const data = await api({ kind: 'research', action: 'read', view: 'queue' })
    if (token !== state.generation) return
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
              state.queueId = draft.id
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
    const meta = drafts.find((item) => item.id === state.queueId)
    if (!meta) {
      state.queueId = null
      return queueView(token)
    }
    const bundle = await api({ kind: 'research', action: 'checks', id: state.queueId, version: meta.version })
    const thread = await api({ kind: 'research', action: 'thread', threadType: 'draft', threadId: state.queueId })
    if (token !== state.generation) return
    const data = bundle.versions.find((item) => item.current).data
    const after = () => show('queue')
    main.append(button(t('btn_back'), () => { state.queueId = null; return show('queue') }))
    const header = el('div', '', { className: 'research-row' })
    header.append(
      el('h2', localized(data.name) || state.queueId),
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
        actions.append(button(t('label_edit_draft'), () => { state.editorId = state.queueId; return show('database') }))
      if (['draft', 'verification', 'reverification'].includes(bundle.state))
        actions.append(
          button(t('btn_verify'), async () => {
            await api({ kind: 'research', action: 'verify', id: state.queueId, version: bundle.version })
            await after()
          }),
        )
      if (bundle.state === 'verification')
        actions.append(
          button(t('btn_submit_review'), async () => {
            await api({ kind: 'research', action: 'submit', id: state.queueId, version: bundle.version })
            await after()
          }),
        )
    }
    if (isSupervisor && bundle.state === 'submitted') {
      const note = el('textarea', '', { rows: 2, maxLength: 2000, placeholder: t('f_note'), 'aria-label': t('f_note') })
      actions.append(
        note,
        button(t('btn_request_changes'), async () => {
          await api({ kind: 'research', action: 'request_changes', id: state.queueId, version: bundle.version, note: note.value })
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
              id: state.queueId,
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
          await api({ kind: 'research', action: 'publish', id: state.queueId, version: bundle.version })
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
          await api({ kind: 'research', action: 'reverify', id: state.queueId, version: bundle.version, note: note.value })
          await after()
        }),
      )
    }
    if (isOwner && ['published', 'reverification'].includes(bundle.state))
      actions.append(
        button(t('btn_archive'), async () => {
          if (!window.confirm(t('status_confirm_archive'))) return
          await api({ kind: 'research', action: 'archive', id: state.queueId, version: bundle.version })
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
          await api({ kind: 'research', action: 'note_add', id: state.queueId, version: bundle.version, note: noteInput.value })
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
          await api({ kind: 'research', action: 'mark_read', threadType: 'draft', threadId: state.queueId })
          await after()
        }),
      )
    if (!thread.messages.length) threadSection.append(el('p', t('label_no_messages'), { className: 'empty' }))
    for (const item of thread.messages) threadSection.append(renderMessage(item, after))
    const commentInput = el('textarea', '', { rows: 2, maxLength: 4000, placeholder: t('f_comment'), 'aria-label': t('f_comment') })
    threadSection.append(
      commentInput,
      button(t('btn_comment'), async () => {
        await api({ kind: 'research', action: 'comment', threadType: 'draft', threadId: state.queueId, body: commentInput.value })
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

  return { sourceForm, linkSection, startFromCatalog, startFromSource, sourceItem, queueView, renderMessage, workbenchView }
}
