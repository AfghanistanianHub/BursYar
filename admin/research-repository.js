// Research Studio persistence layer.
//
// Every SQL statement for research drafts, sources, messages, tasks, links,
// progress, members and activity metrics lives here. Handlers and read models
// use these named operations; they never build SQL. Audit writes stay in
// research-audit.js (the single audit writer) and schema/triggers stay in
// research-schema.js.

import { RESEARCH_SCHEMA_SQL } from './research-schema.js'

export function createResearchRepository({ db }) {
  const all = (sql, ...args) => db.prepare(sql).all(...args)
  const one = (sql, ...args) => db.prepare(sql).get(...args)
  const run = (sql, ...args) => db.prepare(sql).run(...args)

  return {
    init() {
      db.exec(RESEARCH_SCHEMA_SQL)
    },

    transaction(work) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const result = work()
        db.exec('COMMIT')
        return result
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },

    // ---------- sources ----------

    lastSourceCheck(sourceId) {
      return one(
        'SELECT * FROM research_source_checks WHERE source_id=? ORDER BY checked_on DESC, id DESC LIMIT 1',
        sourceId,
      )
    },

    getSource(id) {
      return one('SELECT * FROM research_sources WHERE id=?', id)
    },

    listSources() {
      return all('SELECT * FROM research_sources ORDER BY created_at, id')
    },

    sourceUrlExists(url) {
      return !!one('SELECT 1 FROM research_sources WHERE url=?', url)
    },

    insertSource({
      id,
      url,
      provider,
      title,
      kind,
      notes,
      status = 'pending',
      owner,
      createdAt,
    }) {
      return run(
        'INSERT INTO research_sources(id,url,provider,title,kind,notes,status,owner,created_at) VALUES(?,?,?,?,?,?,?,?,?)',
        id,
        url,
        provider,
        title,
        kind,
        notes,
        status,
        owner,
        createdAt,
      )
    },

    approveSource(id, approver, time) {
      return run(
        "UPDATE research_sources SET status='approved', approved_by=?, approved_at=? WHERE id=? AND status='pending'",
        approver,
        time,
        id,
      )
    },

    retireSource(id, actor, time) {
      return run(
        "UPDATE research_sources SET status='retired', retired_by=?, retired_at=? WHERE id=? AND status='approved'",
        actor,
        time,
        id,
      )
    },

    insertSourceCheck({ sourceId, checkedBy, checkedOn, note, time }) {
      return run(
        'INSERT INTO research_source_checks(source_id,checked_by,checked_on,note,time) VALUES(?,?,?,?,?)',
        sourceId,
        checkedBy,
        checkedOn,
        note,
        time,
      )
    },

    // ---------- drafts ----------

    getDraft(id) {
      return one('SELECT * FROM research_drafts WHERE id=?', id)
    },

    getDraftVersion(draftId, version) {
      return one(
        'SELECT * FROM research_draft_versions WHERE draft_id=? AND version=?',
        draftId,
        version,
      )
    },

    listDrafts() {
      return all('SELECT * FROM research_drafts ORDER BY updated_at DESC, id')
    },

    listDraftsByOwner(owner) {
      return all(
        'SELECT * FROM research_drafts WHERE owner=? ORDER BY updated_at DESC, id',
        owner,
      )
    },

    listAllDraftRows() {
      return all('SELECT * FROM research_drafts')
    },

    scholarshipRevisionExists(id) {
      return !!one(
        "SELECT 1 FROM revisions WHERE kind='scholarship' AND id=?",
        id,
      )
    },

    insertDraft({ id, owner, state, version, time }) {
      return run(
        'INSERT INTO research_drafts(id,owner,state,current_version,created_at,updated_at) VALUES(?,?,?,?,?,?)',
        id,
        owner,
        state,
        version,
        time,
        time,
      )
    },

    insertDraftVersion({
      draftId,
      version,
      data,
      hash,
      author,
      time,
      source = 'human',
    }) {
      return run(
        'INSERT INTO research_draft_versions(draft_id,version,data,hash,author,time,source) VALUES(?,?,?,?,?,?,?)',
        draftId,
        version,
        data,
        hash,
        author,
        time,
        source,
      )
    },

    updateDraftForSave({ id, state, version, time }) {
      return run(
        'UPDATE research_drafts SET state=?, current_version=?, updated_at=?, submitted_version=NULL, submitted_at=NULL, approved_version=NULL, approved_hash=NULL, approved_by=NULL, approved_at=NULL WHERE id=?',
        state,
        version,
        time,
        id,
      )
    },

    updateDraftState({ id, state, version, time }) {
      return run(
        'UPDATE research_drafts SET state=?, updated_at=? WHERE id=? AND current_version=?',
        state,
        time,
        id,
        version,
      )
    },

    markDraftSubmitted({ id, version, time }) {
      return run(
        'UPDATE research_drafts SET state=?, submitted_version=?, submitted_at=?, updated_at=? WHERE id=? AND current_version=?',
        'submitted',
        version,
        time,
        time,
        id,
        version,
      )
    },

    markDraftChangesRequested({ id, version, time }) {
      return run(
        "UPDATE research_drafts SET state='changes_requested', approved_version=NULL, approved_hash=NULL, approved_by=NULL, approved_at=NULL, updated_at=? WHERE id=? AND current_version=?",
        time,
        id,
        version,
      )
    },

    markDraftApproved({ id, version, hash, actor, time }) {
      return run(
        "UPDATE research_drafts SET state='approved', approved_version=?, approved_hash=?, approved_by=?, approved_at=?, updated_at=? WHERE id=? AND current_version=?",
        version,
        hash,
        actor,
        time,
        time,
        id,
        version,
      )
    },

    markDraftPublished({ id, version, time }) {
      return run(
        "UPDATE research_drafts SET state='published', published_version=?, published_time=?, updated_at=? WHERE id=? AND current_version=?",
        version,
        time,
        time,
        id,
        version,
      )
    },

    markDraftArchived({ id, version, time }) {
      return run(
        "UPDATE research_drafts SET state='archived', updated_at=? WHERE id=? AND current_version=?",
        time,
        id,
        version,
      )
    },

    listDraftVersions(draftId, limit = 50) {
      return all(
        'SELECT * FROM research_draft_versions WHERE draft_id=? ORDER BY version DESC LIMIT ?',
        draftId,
        limit,
      )
    },

    listNotes(draftId, limit = 50) {
      return all(
        'SELECT * FROM research_notes WHERE draft_id=? ORDER BY id DESC LIMIT ?',
        draftId,
        limit,
      )
    },

    listDraftEvents(draftId, limit = 100) {
      return all(
        'SELECT * FROM research_draft_events WHERE draft_id=? ORDER BY id DESC LIMIT ?',
        draftId,
        limit,
      )
    },

    findLiveBySource(url, excludeId) {
      return all(
        "SELECT id FROM live WHERE kind='scholarship' AND id<>? AND json_extract(data,'$.source')=?",
        excludeId,
        url,
      )
    },

    findExistingBySource(url, excludeId) {
      return all(
        "SELECT DISTINCT id, state FROM latest WHERE kind='scholarship' AND id<>? AND state!='archived' AND json_extract(data,'$.source')=?",
        excludeId,
        url,
      )
    },

    sourceUrl(id) {
      return one('SELECT url FROM research_sources WHERE id=?', id)?.url || ''
    },

    publishedScholarships() {
      return all(
        "SELECT id,version,time,data FROM live WHERE kind='scholarship' ORDER BY time DESC, id",
      )
    },

    insertNote({ draftId, version, author, role, note, time }) {
      return Number(
        run(
          'INSERT INTO research_notes(draft_id,version,author,role,note,time) VALUES(?,?,?,?,?,?)',
          draftId,
          version,
          author,
          role,
          note,
          time,
        ).lastInsertRowid,
      )
    },

    // ---------- messages and reads ----------

    insertMessage({
      threadType,
      threadId,
      author,
      authorRole,
      kind,
      body,
      createdAt,
    }) {
      return Number(
        run(
          'INSERT INTO research_messages(thread_type,thread_id,author,author_role,kind,body,created_at) VALUES(?,?,?,?,?,?,?)',
          threadType,
          threadId,
          author,
          authorRole,
          kind,
          body,
          createdAt,
        ).lastInsertRowid,
      )
    },

    getReadCursor(uid, threadType, threadId) {
      return one(
        'SELECT last_read FROM research_reads WHERE uid=? AND thread_type=? AND thread_id=?',
        uid,
        threadType,
        threadId,
      )
    },

    countUnread({ uid, threadType, threadId, after }) {
      return one(
        'SELECT count(*) n FROM research_messages WHERE thread_type=? AND thread_id=? AND id>? AND author!=?',
        threadType,
        threadId,
        after,
        uid,
      ).n
    },

    listThreadMessages(threadType, threadId) {
      return all(
        'SELECT * FROM research_messages WHERE thread_type=? AND thread_id=? ORDER BY id',
        threadType,
        threadId,
      )
    },

    getLastMessage(threadType, threadId) {
      return one(
        'SELECT * FROM research_messages WHERE thread_type=? AND thread_id=? ORDER BY id DESC LIMIT 1',
        threadType,
        threadId,
      )
    },

    getMessage(id) {
      return one('SELECT * FROM research_messages WHERE id=?', id)
    },

    acknowledgeMessage(id, uid, time) {
      return run(
        'UPDATE research_messages SET acknowledged_by=?, acknowledged_at=? WHERE id=? AND acknowledged_by IS NULL',
        uid,
        time,
        id,
      )
    },

    latestMessageId(threadType, threadId) {
      return one(
        'SELECT coalesce(max(id),0) id FROM research_messages WHERE thread_type=? AND thread_id=?',
        threadType,
        threadId,
      ).id
    },

    markThreadRead(uid, threadType, threadId, lastRead) {
      return run(
        'INSERT INTO research_reads(uid,thread_type,thread_id,last_read) VALUES(?,?,?,?) ON CONFLICT(uid,thread_type,thread_id) DO UPDATE SET last_read=excluded.last_read',
        uid,
        threadType,
        threadId,
        lastRead,
      )
    },

    // ---------- tasks ----------

    getTask(id) {
      return one('SELECT * FROM research_tasks WHERE id=?', id)
    },

    listTasks() {
      return all('SELECT * FROM research_tasks ORDER BY updated_at DESC, id')
    },

    listTasksByAssignee(assignee) {
      return all(
        'SELECT * FROM research_tasks WHERE assignee=? ORDER BY updated_at DESC, id',
        assignee,
      )
    },

    taskIdExists(id) {
      return !!one('SELECT 1 FROM research_tasks WHERE id=?', id)
    },

    insertTask({
      id,
      title,
      description,
      type,
      assignee,
      priority,
      due,
      state = 'assigned',
      createdBy,
      createdAt,
      updatedAt,
      draftId,
      sourceUrl,
    }) {
      return run(
        'INSERT INTO research_tasks(id,title,description,type,assignee,priority,due,state,created_by,created_at,updated_at,draft_id,source_url,version) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1)',
        id,
        title,
        description,
        type,
        assignee,
        priority,
        due,
        state,
        createdBy,
        createdAt,
        updatedAt,
        draftId || null,
        sourceUrl || null,
      )
    },

    updateTask({
      id,
      expectedVersion,
      state,
      version,
      updatedAt,
      draftId,
      feedback,
    }) {
      return run(
        'UPDATE research_tasks SET state=?, version=?, updated_at=?, draft_id=?, feedback=? WHERE id=? AND version=?',
        state,
        version,
        updatedAt,
        draftId || null,
        feedback,
        id,
        expectedVersion,
      )
    },

    researcherMembers() {
      const set = new Set()
      for (const row of all(
        "SELECT uid FROM research_members WHERE role='researcher'",
      ))
        set.add(row.uid)
      for (const row of all('SELECT DISTINCT assignee FROM research_tasks'))
        set.add(row.assignee)
      for (const row of all('SELECT DISTINCT owner FROM research_drafts'))
        set.add(row.owner)
      return [...set].filter((uid) => uid !== 'system').sort()
    },

    touchMember(uid, role, time) {
      return run(
        'INSERT INTO research_members(uid,role,first_seen,last_seen) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET role=excluded.role,last_seen=excluded.last_seen',
        uid,
        role,
        time,
        time,
      )
    },

    // ---------- links ----------

    listLinks(owner) {
      return all(
        'SELECT id,url,label,note,created_at createdAt FROM research_links WHERE owner=? ORDER BY created_at DESC',
        owner,
      )
    },

    linkIdExists(id) {
      return !!one('SELECT 1 FROM research_links WHERE id=?', id)
    },

    linkOwnerUrlExists(owner, url) {
      return !!one(
        'SELECT 1 FROM research_links WHERE owner=? AND url=?',
        owner,
        url,
      )
    },

    insertLink({ id, owner, url, label, note, createdAt }) {
      return run(
        'INSERT INTO research_links(id,owner,url,label,note,created_at) VALUES(?,?,?,?,?,?)',
        id,
        owner,
        url,
        label,
        note,
        createdAt,
      )
    },

    getLink(id) {
      return one('SELECT * FROM research_links WHERE id=?', id)
    },

    deleteLink(id, owner) {
      return run(
        'DELETE FROM research_links WHERE id=? AND owner=?',
        id,
        owner,
      )
    },

    // ---------- progress ----------

    listProgress(uid) {
      return all(
        'SELECT item FROM research_progress WHERE uid=?',
        uid,
      ).map((row) => row.item)
    },

    setProgress(uid, item, doneAt) {
      return run(
        'INSERT INTO research_progress(uid,item,done_at) VALUES(?,?,?) ON CONFLICT(uid,item) DO UPDATE SET done_at=excluded.done_at',
        uid,
        item,
        doneAt,
      )
    },

    deleteProgress(uid, item) {
      return run(
        'DELETE FROM research_progress WHERE uid=? AND item=?',
        uid,
        item,
      )
    },

    // ---------- activity events (read side) ----------

    metricsEvents(from, to, ownerFilter) {
      return all(
        "SELECT * FROM research_events WHERE day>=? AND day<=? AND (?='' OR owner=?)",
        from,
        to,
        ownerFilter,
        ownerFilter,
      )
    },

    recentActivity(limit = 10) {
      return all(
        'SELECT time,actor,role,action,resource_type,resource_id,owner FROM research_events ORDER BY id DESC LIMIT ?',
        limit,
      )
    },
  }
}
