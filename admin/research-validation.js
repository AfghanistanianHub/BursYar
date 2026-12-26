// Research Studio validation layer.
//
// Publication and verification gates are pure decisions built from the draft data,
// visible sources and persistence snapshots. Handlers keep resource ownership
// checks; workflow transitions stay in research-workflow.js; SQL stays in
// research-repository.js.

import {
  researchScholarships,
  researchSourceUrl,
} from '../src/research-catalog.js'
import { evaluateDraft, toScholarshipRecord } from './research-policy.js'

export function createDraftValidation({
  repository,
  visibleSource,
  draftData,
  now,
  today,
  validateScholarship,
}) {
  function catalogRow(id) {
    return researchScholarships.find((row) => row.id === id) ?? null
  }

  function findCatalogRow(sourceId) {
    if (typeof sourceId !== 'string' || !sourceId.startsWith('catalog:'))
      return null
    return catalogRow(sourceId.slice('catalog:'.length))
  }

  function gate(ctx, draft, data, mode) {
    const date = now()
    const day = today()
    const sourceCache = new Map()
    const getSource = (id) => {
      if (!sourceCache.has(id)) sourceCache.set(id, visibleSource(ctx, id, date))
      return sourceCache.get(id)
    }
    const allDraftRows = repository.listAllDraftRows()
    const duplicates = (candidate) => {
      const found = new Map()
      const url =
        candidate.officialUrl ||
        (candidate.sourceId ? getSource(candidate.sourceId)?.url : null)
      if (!url) return []
      const catalogRowForUrl = researchScholarships.find(
        (row) => researchSourceUrl(row.sourceUrl) === url,
      )
      if (
        catalogRowForUrl &&
        candidate.sourceId !== 'catalog:' + catalogRowForUrl.id
      )
        found.set('catalog', { type: 'catalog', id: catalogRowForUrl.id })
      for (const other of allDraftRows) {
        if (other.id === draft.id || other.state === 'archived') continue
        const otherData = draftData(other)
        let otherUrl = otherData.officialUrl
        if (!otherUrl && otherData.sourceId) {
          if (otherData.sourceId.startsWith('catalog:')) {
            const cat = findCatalogRow(otherData.sourceId)
            otherUrl = cat ? researchSourceUrl(cat.sourceUrl) : ''
          } else {
            otherUrl = repository.sourceUrl(otherData.sourceId)
          }
        }
        if (otherUrl === url || otherData.sourceId === candidate.sourceId)
          found.set('draft', { type: 'draft', id: other.id })
      }
      const liveRows = repository.findLiveBySource(url, draft.id)
      for (const row of liveRows)
        found.set('published', { type: 'published', id: row.id })
      const existingRows = repository.findExistingBySource(url, draft.id)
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

  function checksFor(ctx, draft) {
    const data = draftData(draft)
    return {
      verify: gate(ctx, draft, data, 'verify'),
      publish: gate(ctx, draft, data, 'publish'),
    }
  }

  return { gate, checksFor }
}
