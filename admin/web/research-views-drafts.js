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

// Research Studio draft and editor views — view rendering split out of research-ui.js.
// Presentation only: authorization decisions remain on the server, and the
// browser only hides or shows controls from the server-issued capability list.
export function createDraftViews(ctx) {
  const { api, main, language, alert, state, isSupervisor, isResearcher, t, localized, dirFor, el, button, select, field, badge, link, ltr, statusLabel, addList, show, sourceItem } = ctx

  // ---------- shared source options ----------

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

  // ---------- database and editor ----------

  async function databaseView(token) {
    if (state.editorId) return editorView(token)
    const { drafts, published } = await api({ kind: 'research', action: 'read', view: 'database' })
    if (token !== state.generation) return
    const draftsSection = el('section')
    const head = el('div', '', { className: 'research-row' })
    head.append(el('h2', t(isSupervisor ? 'label_all_drafts' : 'label_my_drafts')))
    if (isResearcher)
      head.append(
        button(t('btn_new_draft'), () => {
          state.editorId = 'new'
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
              state.queueId = draft.id
              return show('queue')
            }
            state.editorId = draft.id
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
    const isNew = state.editorId === 'new'
    let data
    let version = 0
    let draftState = 'new'
    let checksData = null
    if (isNew) data = emptyDraftData()
    else {
      const { drafts } = await api({ kind: 'research', action: 'read', view: 'database' })
      const meta = drafts.find((item) => item.id === state.editorId)
      if (!meta) {
        state.editorId = null
        return databaseView(token)
      }
      checksData = await api({ kind: 'research', action: 'checks', id: state.editorId, version: meta.version })
      data = checksData.versions.find((item) => item.current).data
      version = checksData.version
      draftState = checksData.state
    }
    if (token !== state.generation) return
    const header = el('div', '', { className: 'research-row' })
    header.append(el('h2', isNew ? t('btn_new_draft') : localized(data.name) || state.editorId))
    if (!isNew) header.append(badge(statusLabel(draftState)), badge('v' + version, 'muted'))
    main.append(header)
    main.append(button(t('btn_back'), () => { state.editorId = null; return show('database') }))
    const editable = isResearcher && (isNew || ['discovered', 'draft', 'verification', 'changes_requested', 'published', 'reverification'].includes(draftState))
    if (!editable) {
      main.append(renderDraftDetails(data, sourcesRes.sources))
      if (!isNew)
        main.append(button(t('label_workbench'), () => { state.queueId = state.editorId; return show('queue') }))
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
          state.editorId = created.id
        } else {
          await api({ kind: 'research', action: 'save', id: state.editorId, version, data: payload })
        }
        alert.textContent = t('status_saved')
        await show('database')
      }),
    )
    if (!isNew)
      actions.append(button(t('label_workbench'), () => { state.queueId = state.editorId; return show('queue') }))
    form.append(actions)
    main.append(form)
    if (checksData) renderFindings(main, checksData.checks, 'label_checks')
  }

  return { databaseView, fieldLabel, renderFindings, renderDraftDetails, editorView, sourceOptions }
}
