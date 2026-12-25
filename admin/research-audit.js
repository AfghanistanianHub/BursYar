// Research Studio audit logging. Every research event is appended to the
// research activity table and to the shared Studio audit log. The tables are
// append-only through SQLite triggers created in research-schema.js and
// store.js; this module is the only writer for research audit records.

export function createResearchAudit({ db, log, now = () => new Date() }) {
  const stamp = () => now().toISOString()

  function event(ctx, action, resourceType, resourceId, owner, detail = '') {
    const time = stamp()
    db.prepare(
      'INSERT INTO research_events(time,day,actor,role,action,resource_type,resource_id,owner,detail) VALUES(?,?,?,?,?,?,?,?,?)',
    ).run(
      time,
      time.slice(0, 10),
      ctx.uid,
      ctx.role,
      action,
      resourceType,
      resourceId,
      owner || '',
      String(detail).slice(0, 2000),
    )
    log(
      ctx.uid,
      'research:' + action,
      resourceType + '/' + resourceId + (owner ? '/' + owner : ''),
    )
  }

  function recordDraftEvent(
    draftId,
    version,
    action,
    ctx,
    fromState,
    toState,
    note = '',
  ) {
    db.prepare(
      'INSERT INTO research_draft_events(draft_id,version,action,actor,role,from_state,to_state,note,time) VALUES(?,?,?,?,?,?,?,?,?)',
    ).run(
      draftId,
      version,
      action,
      ctx.uid,
      ctx.role,
      fromState ?? null,
      toState ?? null,
      note,
      stamp(),
    )
  }

  return { event, recordDraftEvent }
}
