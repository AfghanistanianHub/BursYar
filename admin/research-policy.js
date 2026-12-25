// Shared, framework-free rules for BursYar Research Studio. The server always
// re-validates every value; the browser uses the same helpers only for hints.

export const LANGUAGES = ['en', 'fa', 'ps']
export const DRAFT_STATES = [
  'discovered',
  'draft',
  'verification',
  'submitted',
  'changes_requested',
  'approved',
  'published',
  'reverification',
  'archived',
]
export const TASK_STATES = [
  'assigned',
  'in_progress',
  'submitted',
  'changes_requested',
  'approved',
  'completed',
]
export const TASK_PRIORITIES = ['low', 'normal', 'high', 'urgent']
export const TASK_TYPES = ['scholarship_research', 'source_recheck', 'general']
export const SOURCE_TYPES = ['university', 'government', 'provider', 'institution']
export const ACADEMIC_LEVELS = ['bachelor', 'master', 'phd', 'other']
export const AFGHAN_ELIGIBILITY = [
  'unreviewed',
  'applicant_eligible',
  'applicant_restricted',
]
export const REQUIREMENT_FIELDS = [
  'fundingCoverage',
  'nationalityRequirements',
  'residencyRequirements',
  'academicRequirements',
  'languageRequirements',
  'ageRestriction',
  'requiredDocuments',
  'applicationMethod',
  'applicantRestrictions',
]
export const DATE_FIELDS = ['applicationOpens', 'applicationCloses']
export const DRAFT_KEYS = [
  'sourceId',
  'name',
  'summary',
  'provider',
  'institution',
  'country',
  'officialUrl',
  'academicLevel',
  ...REQUIREMENT_FIELDS,
  ...DATE_FIELDS,
  'afghanEligibility',
  'afghanEligibilityEvidence',
  'sourceEvidence',
  'researchNotes',
  'lastVerificationDate',
]
export const REQUIREMENT_ERROR_PREFIX = 'evidence_missing_'
export const RESEARCH_RECHECK_DAYS = 30

const BAD_TEXT = /[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e\u2066-\u2069]/

export function cleanText(value, max, { multiline = true, required = false } = {}) {
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (text.length > max || value.length > max + 64) return null
  if (BAD_TEXT.test(text)) return null
  if (!multiline && /[\r\n]/.test(text)) return null
  if (required && !text) return null
  return text
}

export function isoDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return null
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
    ? value
    : null
}

export function addDays(day, days) {
  const date = new Date(day + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function dayDifference(from, to) {
  return Math.floor(
    (Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000,
  )
}

// Official scholarship sources must be public https pages on a real domain.
// No userinfo, custom port, fragment, IP literal, localhost or private suffix.
// Studio never fetches submitted URLs automatically; this gate protects stored
// links and any future approved retrieval step (SSRF hardening).
export function officialSourceUrl(value) {
  if (typeof value !== 'string' || value.length > 2000) return null
  if (/[\s\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value))
    return null
  let parsed
  try {
    parsed = new URL(value)
  } catch {
    return null
  }
  if (parsed.protocol !== 'https:') return null
  if (parsed.username || parsed.password || parsed.hash || parsed.port)
    return null
  const hostname = parsed.hostname.toLowerCase()
  if (!hostname || hostname.length > 253) return null
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.home.arpa') ||
    hostname.endsWith('.lan') ||
    hostname.startsWith('[') ||
    hostname.includes(':') ||
    /^[0-9.]+$/.test(hostname) ||
    /^0x/i.test(hostname)
  )
    return null
  const labels = hostname.split('.')
  if (labels.length < 2) return null
  if (
    labels.some(
      (label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label),
    )
  )
    return null
  const tld = labels[labels.length - 1]
  if (!/^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(tld)) return null
  if (parsed.href.length > 2000) return null
  return parsed.href
}

export function normalizeId(value, max = 80) {
  if (typeof value !== 'string' || value.length > max) return null
  return /^[a-z0-9][a-z0-9._:-]*$/.test(value) ? value : null
}

export function uidPattern(value) {
  return typeof value === 'string' && /^[\w-]{1,128}$/.test(value)
}

function fail() {
  throw Object.assign(Error('Rejected'), { status: 400 })
}

function localized(input, max) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail()
  if (
    Object.keys(input).length !== LANGUAGES.length ||
    !LANGUAGES.every((key) => Object.hasOwn(input, key))
  )
    fail()
  return Object.fromEntries(
    LANGUAGES.map((lang) => {
      const value = cleanText(input[lang], max, { multiline: false })
      if (value === null) fail()
      return [lang, value]
    }),
  )
}

function parseRequirement(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail()
  if (
    Object.keys(input).length !== 4 ||
    !['status', 'value', 'sourceId', 'evidence'].every((key) =>
      Object.hasOwn(input, key),
    )
  )
    fail()
  if (!['stated', 'unknown'].includes(input.status)) fail()
  const sourceId = input.sourceId === '' ? '' : normalizeId(input.sourceId)
  if (sourceId === null) fail()
  if (input.status === 'unknown') {
    if (
      typeof input.value !== 'string' ||
      input.value.trim() !== '' ||
      typeof input.evidence !== 'string' ||
      input.evidence.trim() !== '' ||
      sourceId !== ''
    )
      fail()
    return { status: 'unknown', value: '', sourceId: '', evidence: '' }
  }
  const value = cleanText(input.value, 2000, { required: true })
  const evidence = cleanText(input.evidence, 1000)
  if (value === null || evidence === null) fail()
  return { status: 'stated', value, sourceId, evidence }
}

function parseDate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail()
  if (Object.keys(input).length !== 2 || !Object.hasOwn(input, 'status'))
    fail()
  if (!['stated', 'unknown'].includes(input.status)) fail()
  if (input.status === 'unknown') {
    if (input.value !== '') fail()
    return { status: 'unknown', value: '' }
  }
  const value = isoDay(input.value)
  if (!value) fail()
  return { status: 'stated', value }
}

// Normalize and type-check draft content. Returns a fresh object so callers
// cannot attach extra properties that bypass later checks.
export function parseDraftData(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail()
  if (
    Object.keys(input).length !== DRAFT_KEYS.length ||
    !DRAFT_KEYS.every((key) => Object.hasOwn(input, key))
  )
    fail()
  const sourceId = input.sourceId === '' ? '' : normalizeId(input.sourceId)
  if (sourceId === null) fail()
  if (!Array.isArray(input.academicLevel) || input.academicLevel.length > 5)
    fail()
  const academicLevel = [
    ...new Set(
      input.academicLevel.map((level) =>
        typeof level === 'string' && ACADEMIC_LEVELS.includes(level)
          ? level
          : fail(),
      ),
    ),
  ]
  let officialUrl = ''
  if (input.officialUrl !== '') {
    officialUrl = officialSourceUrl(input.officialUrl)
    if (!officialUrl) fail()
  }
  const data = {
    sourceId,
    name: localized(input.name, 200),
    summary: localized(input.summary, 1000),
    provider: cleanText(input.provider, 200),
    institution: cleanText(input.institution, 200),
    country: cleanText(input.country, 120),
    officialUrl,
    academicLevel,
    afghanEligibility: AFGHAN_ELIGIBILITY.includes(input.afghanEligibility)
      ? input.afghanEligibility
      : fail(),
    afghanEligibilityEvidence: cleanText(input.afghanEligibilityEvidence, 1000),
    sourceEvidence: cleanText(input.sourceEvidence, 2000),
    researchNotes: cleanText(input.researchNotes, 4000),
    lastVerificationDate:
      input.lastVerificationDate === ''
        ? ''
        : isoDay(input.lastVerificationDate) ?? fail(),
  }
  for (const key of [
    'provider',
    'institution',
    'country',
    'afghanEligibilityEvidence',
    'sourceEvidence',
    'researchNotes',
  ])
    if (data[key] === null) fail()
  for (const field of REQUIREMENT_FIELDS) data[field] = parseRequirement(input[field])
  for (const field of DATE_FIELDS) data[field] = parseDate(input[field])
  return data
}

export function emptyDraftData() {
  return {
    sourceId: '',
    name: { en: '', fa: '', ps: '' },
    summary: { en: '', fa: '', ps: '' },
    provider: '',
    institution: '',
    country: '',
    officialUrl: '',
    academicLevel: [],
    ...Object.fromEntries(
      REQUIREMENT_FIELDS.map((field) => [
        field,
        { status: 'unknown', value: '', sourceId: '', evidence: '' },
      ]),
    ),
    ...Object.fromEntries(
      DATE_FIELDS.map((field) => [field, { status: 'unknown', value: '' }]),
    ),
    afghanEligibility: 'unreviewed',
    afghanEligibilityEvidence: '',
    sourceEvidence: '',
    researchNotes: '',
    lastVerificationDate: '',
  }
}

function conflictWarnings(data) {
  const warnings = []
  const funding = data.fundingCoverage
  if (
    funding.status === 'stated' &&
    /(fully[- ]funded|full (?:tuition|funding|scholarship)|covers? all)/i.test(
      funding.value,
    ) &&
    /(not funded|no funding|self[- ]funded|unfunded|does not cover)/i.test(
      funding.value,
    )
  )
    warnings.push({ code: 'conflict_funding', severity: 'warning', field: 'fundingCoverage' })
  const language = data.languageRequirements
  if (
    language.status === 'stated' &&
    /no (?:ielts|toefl)/i.test(language.value) &&
    /(?:ielts|toefl)[^.;]{0,24}\b[5-9](?:\.\d)?\b/i.test(language.value)
  )
    warnings.push({ code: 'conflict_language', severity: 'warning', field: 'languageRequirements' })
  const age = data.ageRestriction
  if (age.status === 'stated') {
    const range = age.value.match(/\b(\d{1,2})\s*[-–]\s*(\d{1,2})\b/)
    const lower =
      age.value.match(/(?:at least|over|older than|above|minimum(?: age)?(?: of)?)\s+(\d{1,2})/i)?.[1] ??
      range?.[1]
    const upper =
      age.value.match(/(?:under|below|younger than|maximum(?: age)?(?: of)?)\s+(\d{1,2})/i)?.[1] ??
      range?.[2]
    if (lower && upper && Number(lower) >= Number(upper))
      warnings.push({ code: 'conflict_age', severity: 'warning', field: 'ageRestriction' })
  }
  const restrictions = data.applicantRestrictions
  if (
    data.afghanEligibility === 'applicant_eligible' &&
    restrictions.status === 'stated' &&
    /afghan(?:istan)?[^.]{0,40}(?:not eligible|ineligible|excluded|cannot apply)/i.test(
      restrictions.value,
    )
  )
    warnings.push({
      code: 'conflict_afghan_eligibility',
      severity: 'warning',
      field: 'applicantRestrictions',
    })
  return warnings
}

// Deterministic, explainable checks used by the Verification Workbench.
// These are rule-based checks, not AI. Errors block verification, approval and
// publication; warnings ask for human review and never change student records.
export function evaluateDraft(data, context) {
  const findings = []
  const error = (code, field) => findings.push({ code, severity: 'error', field })
  const warning = (code, field) => findings.push({ code, severity: 'warning', field })
  const info = (code, field) => findings.push({ code, severity: 'info', field })
  const today = context.today

  for (const lang of LANGUAGES)
    if (!data.name[lang].trim()) error('name_required_' + lang, 'name.' + lang)
  if (!data.provider) error('provider_required', 'provider')
  if (!data.institution) error('institution_required', 'institution')
  if (!data.country) error('country_required', 'country')
  if (!data.academicLevel.length) error('academic_level_required', 'academicLevel')
  if (data.sourceEvidence.length < 20)
    error('source_evidence_required', 'sourceEvidence')

  const source = data.sourceId ? context.getSource(data.sourceId) : null
  if (!data.sourceId) error('source_required', 'sourceId')
  else if (!source) error('source_missing', 'sourceId')
  else {
    if (source.status === 'retired') error('source_retired', 'sourceId')
    else if (source.status !== 'approved')
      error('source_not_approved', 'sourceId')
    if (
      source.status === 'approved' &&
      source.freshness &&
      source.freshness !== 'fresh'
    )
      error('source_stale', 'sourceId')
    if (data.officialUrl && data.officialUrl !== source.url)
      error('source_url_mismatch', 'officialUrl')
    if (!data.officialUrl)
      error('official_url_required', 'officialUrl')
    if (source.provider && data.provider !== source.provider)
      error('source_provider_mismatch', 'provider')
  }

  let stated = 0
  let linked = 0
  for (const field of REQUIREMENT_FIELDS) {
    const requirement = data[field]
    if (requirement.status === 'unknown') {
      warning('requirement_unknown', field)
      continue
    }
    stated++
    if (!requirement.sourceId) {
      error('evidence_source_required', field)
    } else {
      const evidenceSource = context.getSource(requirement.sourceId)
      if (!evidenceSource) error('evidence_source_missing', field)
      else {
        if (evidenceSource.status === 'retired')
          error('evidence_source_retired', field)
        else if (evidenceSource.status !== 'approved')
          error('evidence_source_not_approved', field)
        if (
          evidenceSource.status === 'approved' &&
          evidenceSource.freshness &&
          evidenceSource.freshness !== 'fresh'
        )
          error('evidence_source_stale', field)
      }
    }
    if (requirement.evidence.trim().length < 8)
      error('evidence_excerpt_required', field)
    else if (
      requirement.sourceId &&
      context.getSource(requirement.sourceId)?.status === 'approved'
    )
      linked++
  }
  findings.push(...conflictWarnings(data))

  if (data.applicationOpens.status === 'stated' && data.applicationCloses.status === 'stated') {
    if (data.applicationOpens.value > data.applicationCloses.value)
      error('deadline_order', 'applicationCloses')
  }
  if (data.applicationOpens.status === 'unknown')
    warning('opening_date_unknown', 'applicationOpens')
  if (data.applicationCloses.status === 'unknown') {
    if (context.mode === 'publish') error('deadline_required', 'applicationCloses')
    else warning('deadline_unknown', 'applicationCloses')
  } else if (data.applicationCloses.value < today) {
    error('deadline_past', 'applicationCloses')
  }

  if (!data.lastVerificationDate) {
    error('verification_date_required', 'lastVerificationDate')
  } else if (data.lastVerificationDate > today) {
    error('verification_date_future', 'lastVerificationDate')
  } else if (dayDifference(data.lastVerificationDate, today) > RESEARCH_RECHECK_DAYS) {
    error('verification_date_stale', 'lastVerificationDate')
  }

  if (data.afghanEligibility === 'unreviewed')
    warning('afghan_unreviewed', 'afghanEligibility')
  else if (data.afghanEligibilityEvidence.trim().length < 10)
    error('afghan_evidence_required', 'afghanEligibilityEvidence')

  if (context.duplicates) {
    const duplicates = context.duplicates(data)
    for (const duplicate of duplicates) {
      if (duplicate.type === 'catalog')
        warning('catalog_overlap', 'sourceId')
      else if (duplicate.type === 'existing')
        error('duplicate_existing', 'sourceId')
      else if (duplicate.type === 'published')
        error('duplicate_published', 'sourceId')
      else warning('duplicate_draft', 'sourceId')
    }
  }
  if (context.published) warning('published_revision_exists', 'sourceId')
  warning('human_language_review_required', 'name')
  info('manual_evidence_required', 'sourceEvidence')

  const errors = findings.filter((item) => item.severity === 'error')
  const warnings = findings.filter((item) => item.severity === 'warning')
  return {
    findings,
    errors,
    warnings,
    quality: {
      statedRequirements: stated,
      linkedEvidence: linked,
      coverage: stated ? Math.round((linked / stated) * 100) : 0,
      unknownRequirements: REQUIREMENT_FIELDS.length - stated,
    },
  }
}

// Map a verified research draft to the existing Admin Studio scholarship
// revision shape. Only called after the approval gate passed for this exact
// version.
export function toScholarshipRecord(data) {
  const requirement = (field) =>
    data[field].status === 'stated' ? data[field].value : 'Unknown'
  const text = (lang) => {
    const name = data.name[lang]
    const summary = data.summary[lang]
    return (summary ? name + ' — ' + summary : name).slice(0, 2000)
  }
  return {
    provider: data.provider,
    source: data.officialUrl,
    deadline: data.applicationCloses.value,
    checked: data.lastVerificationDate,
    decision: 'source checked',
    evidence: data.sourceEvidence,
    level: data.academicLevel.join(', '),
    funding: requirement('fundingCoverage'),
    nationality: requirement('nationalityRequirements'),
    residence: requirement('residencyRequirements'),
    language: requirement('languageRequirements'),
    documents: requirement('requiredDocuments'),
    eligibility:
      requirement('applicantRestrictions') +
      ' | Afghan applicants: ' +
      data.afghanEligibility,
    en: text('en'),
    fa: text('fa'),
    ps: text('ps'),
  }
}

export function draftTitle(data, lang = 'en') {
  return data?.name?.[lang] || data?.name?.en || data?.sourceId || ''
}
