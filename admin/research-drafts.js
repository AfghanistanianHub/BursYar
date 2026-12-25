// Research Studio draft workflow handlers.
//
// Draft create/save/verify/submit/review/approve/publish/archive/reverify/note
// operations live here. Authorization runs before these handlers through
// research-access.js; transition predicates come from research-workflow.js;
// SQL stays in research-repository.js; publication gates come from
// research-validation.js. Every state change writes one audit record through
// research-audit.js.

import { createHash, randomUUID } from 'node:crypto'
import {
  cleanText,
  normalizeId,
  parseDraftData,
  toScholarshipRecord,
} from './research-policy.js'
import {
  draftAllowsSave,
  savedDraftState,
  draftAllowsVerify,
  draftAllowsSubmit,
  draftAllowsRequestChanges,
  draftAllowsApprove,
  draftAllowsPublish,
  draftAllowsArchive,
  draftAllowsReverify,
} from './research-workflow.js'

const digest = (data) =>
  createHash('sha256').update(JSON.stringify(data)).digest('hex')

export function createDraftHandlers({
  repository,
  validation,
  requireThat,
  requireExact,
  stamp,
  now,
  draftRow,
  draftData,
  draftVersion,
  requireDraft,
  visibleSource,
  recordDraftEvent,
  event,
  notify,
  message,
  publishScholarship,
  archiveScholarship,
}) {
  function createDraft(ctx, body, discovered) {
    requireExact(body, ['kind', 'action', 'id', 'data'])
    requireThat(typeof body.id === 'string', 400)
    const id =
      body.id === '' ? 'res-' + randomUUID().slice(0, 8) : normalizeId(body.id)
    requireThat(id && id.length >= 3, 400)
    requireThat(!draftRow(id), 409)
    requireThat(!repository.scholarshipRevisionExists(id), 409)
    const data = parseDraftData(body.data)
    const state = discovered ? 'discovered' : 'draft'
    const time = stamp()
    repository.insertDraft({ id, owner: ctx.uid, state, version: 1, time })
    repository.insertDraftVersion({
      draftId: id,
      version: 1,
      data: JSON.stringify(data),
      hash: digest(data),
      author: ctx.uid,
      time,
      source: 'human',
    })
    recordDraftEvent(id, 1, discovered ? 'discover' : 'create', ctx, null, state)
    event(ctx, discovered ? 'discover' : 'create', 'draft', id, ctx.uid)
    return { id, version: 1, state }
  }

  function saveDraft(ctx, body) {
    requireExact(body, ['kind', 'action', 'id', 'version', 'data'])
    requireThat(Number.isSafeInteger(body.version) && body.version >= 0, 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.owner === ctx.uid, 403)
    requireThat(draft.current_version === body.version, 409)
    requireThat(draftAllowsSave(draft.state), 409)
    const data = parseDraftData(body.data)
    const nextVersion = draft.current_version + 1
    const nextState = savedDraftState(draft.state)
    const time = stamp()
    repository.transaction(() => {
      const fresh = draftRow(draft.id)
      requireThat(fresh.current_version === body.version, 409)
      requireThat(draftAllowsSave(fresh.state), 409)
      repository.insertDraftVersion({
        draftId: draft.id,
        version: nextVersion,
        data: JSON.stringify(data),
        hash: digest(data),
        author: ctx.uid,
        time,
        source: 'human',
      })
      repository.updateDraftForSave({
        id: draft.id,
        state: nextState,
        version: nextVersion,
        time,
      })
      recordDraftEvent(
        draft.id,
        nextVersion,
        draft.state === 'changes_requested' ? 'revise' : 'save',
        ctx,
        draft.state,
        nextState,
      )
      event(
        ctx,
        draft.state === 'changes_requested' ? 'revise' : 'save',
        'draft',
        draft.id,
        draft.owner,
      )
    })
    return { id: draft.id, version: nextVersion, state: nextState }
  }

  function draftChecks(ctx, body) {
    requireExact(body, ['kind', 'action', 'id', 'version'])
    requireThat(Number.isSafeInteger(body.version) && body.version >= 1, 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.current_version === body.version, 409)
    const { verify, publish } = validation.checksFor(ctx, draft)
    const versions = repository.listDraftVersions(draft.id).map((row) => ({
      version: row.version,
      hash: row.hash,
      author: row.author,
      time: row.time,
      source: row.source,
      data: JSON.parse(row.data),
      current: row.version === draft.current_version,
    }))
    return {
      id: draft.id,
      state: draft.state,
      version: draft.current_version,
      owner: draft.owner,
      approvedVersion: draft.approved_version,
      publishedVersion: draft.published_version,
      source: draftData(draft).sourceId
        ? visibleSource(ctx, draftData(draft).sourceId, now())
        : null,
      checks: verify,
      publishChecks: publish,
      notes: repository.listNotes(draft.id),
      events: repository.listDraftEvents(draft.id),
      versions,
    }
  }

  function verifyDraft(ctx, body) {
    requireExact(body, ['kind', 'action', 'id', 'version'])
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.owner === ctx.uid, 403)
    requireThat(Number.isSafeInteger(body.version), 400)
    requireThat(draft.current_version === body.version, 409)
    requireThat(draftAllowsVerify(draft.state), 409)
    const data = draftData(draft)
    const gate = validation.gate(ctx, draft, data, 'verify')
    requireThat(gate.errors.length === 0, 400)
    if (draft.state === 'verification') return { id: draft.id, version: body.version, state: 'verification' }
    repository.updateDraftState({
      id: draft.id,
      state: 'verification',
      version: body.version,
      time: stamp(),
    })
    recordDraftEvent(draft.id, body.version, 'verify', ctx, draft.state, 'verification')
    event(ctx, 'verify', 'draft', draft.id, draft.owner)
    return { id: draft.id, version: body.version, state: 'verification' }
  }

  function submitDraft(ctx, body) {
    requireExact(body, ['kind', 'action', 'id', 'version'])
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.owner === ctx.uid, 403)
    requireThat(Number.isSafeInteger(body.version), 400)
    requireThat(draft.current_version === body.version, 409)
    requireThat(draftAllowsSubmit(draft.state), 409)
    const data = draftData(draft)
    const gate = validation.gate(ctx, draft, data, 'verify')
    requireThat(gate.errors.length === 0, 400)
    const time = stamp()
    repository.markDraftSubmitted({
      id: draft.id,
      version: body.version,
      time,
    })
    recordDraftEvent(draft.id, body.version, 'submit', ctx, 'verification', 'submitted')
    event(ctx, 'submit', 'draft', draft.id, draft.owner)
    notify(ctx, 'draft', draft.id, 'draft_submitted')
    return { id: draft.id, version: body.version, state: 'submitted' }
  }

  function requestChanges(ctx, body) {
    requireExact(body, ['kind', 'action', 'id', 'version', 'note'])
    requireThat(Number.isSafeInteger(body.version), 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.owner !== ctx.uid, 403)
    requireThat(draft.current_version === body.version, 409)
    requireThat(draftAllowsRequestChanges(draft.state), 409)
    if (draft.state === 'submitted')
      requireThat(draft.submitted_version === body.version, 409)
    const note = cleanText(body.note, 2000, { required: true })
    requireThat(note && note.length >= 5, 400)
    const time = stamp()
    repository.transaction(() => {
      repository.markDraftChangesRequested({
        id: draft.id,
        version: body.version,
        time,
      })
      recordDraftEvent(
        draft.id,
        body.version,
        'request_changes',
        ctx,
        draft.state,
        'changes_requested',
        note,
      )
      event(ctx, 'request_changes', 'draft', draft.id, draft.owner, note)
      message(ctx, 'draft', draft.id, 'correction', note)
    })
    return { id: draft.id, version: body.version, state: 'changes_requested' }
  }

  function approveDraft(ctx, body) {
    requireExact(body, [
      'kind',
      'action',
      'id',
      'version',
      'confirmSource',
      'confirmLanguages',
    ])
    requireThat(Number.isSafeInteger(body.version), 400)
    requireThat(body.confirmSource === true && body.confirmLanguages === true, 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.owner !== ctx.uid, 403)
    requireThat(draft.current_version === body.version, 409)
    requireThat(draftAllowsApprove(draft.state), 409)
    requireThat(draft.submitted_version === body.version, 409)
    const version = draftVersion(draft.id, body.version)
    const gate = validation.gate(ctx, draft, version.data, 'publish')
    requireThat(gate.errors.length === 0, 400)
    const time = stamp()
    repository.markDraftApproved({
      id: draft.id,
      version: body.version,
      hash: version.hash,
      actor: ctx.uid,
      time,
    })
    recordDraftEvent(draft.id, body.version, 'approve', ctx, 'submitted', 'approved')
    event(ctx, 'approve', 'draft', draft.id, draft.owner)
    notify(ctx, 'draft', draft.id, 'draft_approved')
    return { id: draft.id, version: body.version, state: 'approved' }
  }

  function publishDraft(ctx, body) {
    requireExact(body, ['kind', 'action', 'id', 'version'])
    requireThat(Number.isSafeInteger(body.version), 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.owner !== ctx.uid, 403)
    requireThat(draft.current_version === body.version, 409)
    requireThat(draftAllowsPublish(draft.state), 409)
    requireThat(draft.approved_version === body.version, 409)
    requireThat(typeof draft.approved_by === 'string' && !!draft.approved_by, 409)
    const version = draftVersion(draft.id, body.version)
    requireThat(version && version.hash === draft.approved_hash, 409)
    const data = version.data
    const gate = validation.gate(ctx, draft, data, 'publish')
    requireThat(gate.errors.length === 0, 400)
    const time = stamp()
    return repository.transaction(() => {
      const fresh = draftRow(draft.id)
      requireThat(
        fresh.state === 'approved' &&
          fresh.current_version === body.version &&
          fresh.approved_version === body.version &&
          fresh.approved_hash === version.hash,
        409,
      )
      const publication = publishScholarship({
        id: draft.id,
        data: toScholarshipRecord(data),
        author: draft.owner,
        actor: ctx.uid,
        time,
      })
      repository.markDraftPublished({
        id: draft.id,
        version: body.version,
        time,
      })
      recordDraftEvent(
        draft.id,
        body.version,
        'publish',
        ctx,
        'approved',
        'published',
        'revision:' + publication.version,
      )
      event(ctx, 'publish', 'draft', draft.id, draft.owner, 'revision:' + publication.version)
      notify(ctx, 'draft', draft.id, 'draft_published')
      return {
        id: draft.id,
        version: body.version,
        revision: publication.version,
        state: 'published',
      }
    })
  }

  function archiveDraft(ctx, body) {
    requireExact(body, ['kind', 'action', 'id', 'version'])
    requireThat(Number.isSafeInteger(body.version), 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.owner !== ctx.uid, 403)
    requireThat(draft.current_version === body.version, 409)
    requireThat(draftAllowsArchive(draft.state), 409)
    const time = stamp()
    repository.transaction(() => {
      const fresh = draftRow(draft.id)
      requireThat(
        fresh.current_version === body.version &&
          draftAllowsArchive(fresh.state),
        409,
      )
      archiveScholarship(draft.id, ctx.uid, time)
      repository.markDraftArchived({
        id: draft.id,
        version: body.version,
        time,
      })
      recordDraftEvent(draft.id, body.version, 'archive', ctx, draft.state, 'archived')
      event(ctx, 'archive', 'draft', draft.id, draft.owner)
      notify(ctx, 'draft', draft.id, 'draft_archived')
    })
    return { id: draft.id, version: body.version, state: 'archived' }
  }

  function reverifyDraft(ctx, body) {
    requireExact(body, ['kind', 'action', 'id', 'version', 'note'])
    requireThat(Number.isSafeInteger(body.version), 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.current_version === body.version, 409)
    requireThat(draftAllowsReverify(draft.state), 409)
    const note = body.note === '' ? '' : cleanText(body.note, 2000, { required: true })
    requireThat(note !== null && (note === '' || note.length >= 5), 400)
    const time = stamp()
    repository.updateDraftState({
      id: draft.id,
      state: 'reverification',
      version: body.version,
      time,
    })
    recordDraftEvent(draft.id, body.version, 'reverify', ctx, 'published', 'reverification', note)
    event(ctx, 'reverify', 'draft', draft.id, draft.owner, note)
    if (note) message(ctx, 'draft', draft.id, 'feedback', note)
    else notify(ctx, 'draft', draft.id, 'reverify_requested')
    return { id: draft.id, version: body.version, state: 'reverification' }
  }

  function noteAdd(ctx, body) {
    requireExact(body, ['kind', 'action', 'id', 'version', 'note'])
    requireThat(Number.isSafeInteger(body.version) && body.version >= 1, 400)
    const draft = requireDraft(ctx, body.id)
    requireThat(draft.current_version === body.version, 409)
    const note = cleanText(body.note, 2000, { required: true })
    requireThat(note && note.length >= 5, 400)
    const time = stamp()
    const id = repository.insertNote({
      draftId: draft.id,
      version: body.version,
      author: ctx.uid,
      role: ctx.role,
      note,
      time,
    })
    recordDraftEvent(draft.id, body.version, 'note', ctx, draft.state, draft.state, note)
    event(ctx, 'note', 'draft', draft.id, draft.owner, note)
    return { id }
  }


  return {
    createDraft,
    saveDraft,
    draftChecks,
    verifyDraft,
    submitDraft,
    requestChanges,
    approveDraft,
    publishDraft,
    archiveDraft,
    reverifyDraft,
    noteAdd,
  }
}
