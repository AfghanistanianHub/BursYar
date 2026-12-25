// Central, framework-free Research Studio capability policy.
// The server enforces every capability at the action boundary. The browser
// receives the resolved capability list for presentation only and never
// decides access on its own. Unknown roles and unknown capabilities deny.

export const RESEARCH_TOKEN_ROLES = Object.freeze(['super', 'lead', 'researcher'])

// Map the Firebase token claim (`studioRole`) to the session-facing research
// role. Any role not in this table has no Research Studio access.
export const SESSION_RESEARCH_ROLES = Object.freeze({
  super: 'owner',
  lead: 'lead',
  researcher: 'researcher',
})

const CAPABILITY_GRANTS = {
  'research.access': ['super', 'lead', 'researcher'],
  'research.read': ['super', 'lead', 'researcher'],
  'research.supervise': ['super', 'lead'],
  'research.own': ['researcher'],
  'draft.create': ['researcher'],
  'draft.edit': ['researcher'],
  'draft.verify': ['researcher'],
  'draft.submit': ['researcher'],
  'draft.review': ['super', 'lead'],
  'draft.note': ['super', 'lead'],
  'draft.approve': ['super'],
  'draft.publish': ['super'],
  'draft.archive': ['super'],
  'draft.reverify': ['super'],
  'source.submit': ['super', 'lead', 'researcher'],
  'source.approve': ['super', 'lead'],
  'source.retire': ['super', 'lead'],
  'source.check': ['super', 'lead', 'researcher'],
  'link.manage': ['researcher'],
  'thread.comment': ['super', 'lead', 'researcher'],
  'thread.read': ['super', 'lead', 'researcher'],
  'thread.mark_read': ['super', 'lead', 'researcher'],
  'feedback.acknowledge': ['researcher'],
  'task.create': ['super', 'lead'],
  'task.work': ['researcher'],
  'task.decide': ['super', 'lead'],
  'onboarding.manage': ['researcher'],
  'assistant.use': ['super', 'lead', 'researcher'],
}

export const CAPABILITY_ROLES = Object.freeze(
  Object.fromEntries(
    Object.entries(CAPABILITY_GRANTS).map(([capability, roles]) => [
      capability,
      Object.freeze([...roles]),
    ]),
  ),
)

// Capabilities that always require the token to carry a second factor. The
// HTTP gate also requires MFA for every privileged session; this table is the
// defense-in-depth check inside the research action boundary.
const MFA_REQUIRED = new Set([
  'draft.review',
  'draft.note',
  'draft.approve',
  'draft.publish',
  'draft.archive',
  'draft.reverify',
  'source.approve',
  'source.retire',
  'task.create',
  'task.decide',
])

// Single source of truth for action authorization. `recent` requires the
// caller to have authenticated within the last 300 seconds. Actions that are
// not listed here are rejected by the handler as unknown (400).
export const ACTION_POLICY = Object.freeze({
  read: Object.freeze({ capability: 'research.read' }),
  catalog: Object.freeze({ capability: 'research.read' }),
  checks: Object.freeze({ capability: 'research.read' }),
  thread: Object.freeze({ capability: 'thread.read' }),
  report: Object.freeze({ capability: 'research.read' }),
  assistant: Object.freeze({ capability: 'assistant.use' }),
  create: Object.freeze({ capability: 'draft.create', recent: true }),
  discover: Object.freeze({ capability: 'draft.create', recent: true }),
  save: Object.freeze({ capability: 'draft.edit', recent: true }),
  verify: Object.freeze({ capability: 'draft.verify', recent: true }),
  submit: Object.freeze({ capability: 'draft.submit', recent: true }),
  request_changes: Object.freeze({ capability: 'draft.review', recent: true }),
  approve: Object.freeze({ capability: 'draft.approve', recent: true }),
  publish: Object.freeze({ capability: 'draft.publish', recent: true }),
  archive: Object.freeze({ capability: 'draft.archive', recent: true }),
  reverify: Object.freeze({ capability: 'draft.reverify', recent: true }),
  source_submit: Object.freeze({ capability: 'source.submit', recent: true }),
  source_approve: Object.freeze({ capability: 'source.approve', recent: true }),
  source_retire: Object.freeze({ capability: 'source.retire', recent: true }),
  source_check: Object.freeze({ capability: 'source.check', recent: true }),
  link_save: Object.freeze({ capability: 'link.manage', recent: true }),
  link_delete: Object.freeze({ capability: 'link.manage', recent: true }),
  comment: Object.freeze({ capability: 'thread.comment', recent: true }),
  acknowledge: Object.freeze({ capability: 'feedback.acknowledge', recent: true }),
  mark_read: Object.freeze({ capability: 'thread.mark_read', recent: true }),
  note_add: Object.freeze({ capability: 'draft.note', recent: true }),
  onboarding: Object.freeze({ capability: 'onboarding.manage', recent: true }),
  task_create: Object.freeze({ capability: 'task.create', recent: true }),
  task_transition: Object.freeze({
    capability: 'research.access',
    recent: true,
    transition: true,
  }),
})

export const TASK_TRANSITION_CAPABILITIES = Object.freeze({
  start: 'task.work',
  submit: 'task.work',
  approve: 'task.decide',
  request_changes: 'task.decide',
  complete: 'task.decide',
})

function deny() {
  throw Object.assign(Error('Rejected'), { status: 403 })
}

export function researchRoleForTokenRole(role) {
  return typeof role === 'string' && Object.hasOwn(SESSION_RESEARCH_ROLES, role)
    ? SESSION_RESEARCH_ROLES[role]
    : null
}

export function hasCapability(role, capability) {
  return (
    typeof role === 'string' &&
    typeof capability === 'string' &&
    Object.hasOwn(CAPABILITY_ROLES, capability) &&
    CAPABILITY_ROLES[capability].includes(role)
  )
}

export function capabilitiesForRole(role) {
  if (typeof role !== 'string') return []
  return Object.entries(CAPABILITY_ROLES)
    .filter(([, roles]) => roles.includes(role))
    .map(([capability]) => capability)
}

export function capabilitiesForSessionRole(sessionRole) {
  const tokenRole = Object.entries(SESSION_RESEARCH_ROLES).find(
    ([, value]) => value === sessionRole,
  )?.[0]
  return tokenRole ? capabilitiesForRole(tokenRole) : []
}

export function requiresMfa(capability) {
  return MFA_REQUIRED.has(capability)
}

// Server-side enforcement. Throws HTTP 403 on any denial.
export function requireCapability(ctx, capability, { recent = false, mfa = false } = {}) {
  if (!ctx || typeof ctx !== 'object' || !hasCapability(ctx.role, capability))
    deny()
  if ((mfa || requiresMfa(capability)) && ctx.mfa !== true) deny()
  if (recent && ctx.recent !== true) deny()
  return true
}

// Authorize one of the fixed action names. Returns false for an unknown
// action so the handler can return the existing 400 validation error.
export function authorizeAction(ctx, action) {
  if (typeof action !== 'string' || !Object.hasOwn(ACTION_POLICY, action))
    return false
  const policy = ACTION_POLICY[action]
  requireCapability(ctx, policy.capability, { recent: policy.recent === true })
  return true
}

// Task transitions share one action name, but the required capability
// depends on the transition: researchers start and submit their own tasks;
// supervisors approve, return and complete them.
export function requireTaskTransition(ctx, transition) {
  if (
    typeof transition !== 'string' ||
    !Object.hasOwn(TASK_TRANSITION_CAPABILITIES, transition)
  )
    deny()
  return requireCapability(ctx, TASK_TRANSITION_CAPABILITIES[transition])
}
