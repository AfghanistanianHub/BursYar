// Shared Research Studio constants. Kept separate so handlers, read models and
// validation share one list instead of duplicating string literals.

export const ASSISTANT_TASKS = Object.freeze([
  'summary',
  'extract',
  'compare',
  'translate',
  'missing',
  'conflicts',
  'questions',
])

export const NOTIFY_CODES = Object.freeze([
  'draft_submitted',
  'draft_approved',
  'draft_published',
  'draft_archived',
  'reverify_requested',
  'task_assigned',
  'task_submitted',
  'task_approved',
  'task_completed',
])
