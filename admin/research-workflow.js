// Pure Research Studio workflow rules. Handlers keep persistence, version
// checks and resource ownership checks; this module owns which states may
// take which transition. Every function denies states it does not list.

import { DRAFT_STATES, TASK_STATES } from './research-policy.js'

export { DRAFT_STATES, TASK_STATES }

export const TASK_TRANSITIONS = Object.freeze([
  'start',
  'submit',
  'approve',
  'request_changes',
  'complete',
])

const SAVE_STATES = Object.freeze([
  'discovered',
  'draft',
  'verification',
  'changes_requested',
  'published',
  'reverification',
])
const VERIFY_STATES = Object.freeze(['draft', 'verification', 'reverification'])
const REVIEW_STATES = Object.freeze(['submitted', 'approved'])
const ARCHIVE_STATES = Object.freeze(['published', 'reverification'])

export function draftAllowsSave(state) {
  return SAVE_STATES.includes(state)
}

export function savedDraftState(state) {
  return state === 'published' ? 'reverification' : 'draft'
}

export function draftAllowsVerify(state) {
  return VERIFY_STATES.includes(state)
}

export function draftAllowsSubmit(state) {
  return state === 'verification'
}

export function draftAllowsRequestChanges(state) {
  return REVIEW_STATES.includes(state)
}

export function draftAllowsApprove(state) {
  return state === 'submitted'
}

export function draftAllowsPublish(state) {
  return state === 'approved'
}

export function draftAllowsArchive(state) {
  return ARCHIVE_STATES.includes(state)
}

export function draftAllowsReverify(state) {
  return state === 'published'
}

export function taskNextState(state, transition) {
  if (transition === 'start')
    return ['assigned', 'changes_requested'].includes(state)
      ? 'in_progress'
      : null
  if (transition === 'submit') return state === 'in_progress' ? 'submitted' : null
  if (transition === 'request_changes')
    return state === 'submitted' ? 'changes_requested' : null
  if (transition === 'approve') return state === 'submitted' ? 'approved' : null
  if (transition === 'complete') return state === 'approved' ? 'completed' : null
  return null
}
