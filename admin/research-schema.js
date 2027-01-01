// SQLite schema for Research Studio tables. The audit tables are append-only:
// triggers reject UPDATE and DELETE so application-level mistakes cannot
// rewrite history. A local SQLite file can still be tampered with by someone
// who controls the filesystem; an external immutable audit sink is a staging
// prerequisite documented in SECURITY-REVIEW.md.

export const RESEARCH_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS research_sources(
 id TEXT PRIMARY KEY, url TEXT NOT NULL UNIQUE, provider TEXT NOT NULL, title TEXT NOT NULL,
 kind TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', status TEXT NOT NULL,
 owner TEXT NOT NULL, created_at TEXT NOT NULL, approved_by TEXT, approved_at TEXT,
 retired_by TEXT, retired_at TEXT
);
CREATE TABLE IF NOT EXISTS research_source_checks(
 id INTEGER PRIMARY KEY AUTOINCREMENT, source_id TEXT NOT NULL, checked_by TEXT NOT NULL,
 checked_on TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', time TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS research_links(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, url TEXT NOT NULL, label TEXT NOT NULL,
 note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL,
 UNIQUE(owner, url)
);
CREATE TABLE IF NOT EXISTS research_drafts(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, state TEXT NOT NULL,
 current_version INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 submitted_version INTEGER, submitted_at TEXT, approved_version INTEGER,
 approved_hash TEXT, approved_by TEXT, approved_at TEXT,
 published_version INTEGER, published_time TEXT, task_id TEXT
);
CREATE TABLE IF NOT EXISTS research_draft_versions(
 draft_id TEXT NOT NULL, version INTEGER NOT NULL, data TEXT NOT NULL,
 hash TEXT NOT NULL, author TEXT NOT NULL, time TEXT NOT NULL,
 source TEXT NOT NULL DEFAULT 'human', PRIMARY KEY(draft_id, version)
);
CREATE TABLE IF NOT EXISTS research_draft_events(
 id INTEGER PRIMARY KEY AUTOINCREMENT, draft_id TEXT NOT NULL, version INTEGER NOT NULL,
 action TEXT NOT NULL, actor TEXT NOT NULL, role TEXT NOT NULL,
 from_state TEXT, to_state TEXT, note TEXT NOT NULL DEFAULT '', time TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS research_notes(
 id INTEGER PRIMARY KEY AUTOINCREMENT, draft_id TEXT NOT NULL, version INTEGER NOT NULL,
 author TEXT NOT NULL, role TEXT NOT NULL, note TEXT NOT NULL, time TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS research_tasks(
 id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL,
 type TEXT NOT NULL, assignee TEXT NOT NULL, priority TEXT NOT NULL, due TEXT,
 state TEXT NOT NULL, created_by TEXT NOT NULL, created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL, draft_id TEXT, source_url TEXT,
 version INTEGER NOT NULL DEFAULT 1, feedback TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS research_messages(
 id INTEGER PRIMARY KEY AUTOINCREMENT, thread_type TEXT NOT NULL, thread_id TEXT NOT NULL,
 author TEXT NOT NULL, author_role TEXT NOT NULL, kind TEXT NOT NULL,
 body TEXT NOT NULL, created_at TEXT NOT NULL,
 acknowledged_by TEXT, acknowledged_at TEXT
);
CREATE TABLE IF NOT EXISTS research_reads(
 uid TEXT NOT NULL, thread_type TEXT NOT NULL, thread_id TEXT NOT NULL,
 last_read INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(uid, thread_type, thread_id)
);
CREATE TABLE IF NOT EXISTS research_events(
 id INTEGER PRIMARY KEY AUTOINCREMENT, time TEXT NOT NULL, day TEXT NOT NULL,
 actor TEXT NOT NULL, role TEXT NOT NULL, action TEXT NOT NULL,
 resource_type TEXT NOT NULL, resource_id TEXT NOT NULL,
 owner TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS research_members(
 uid TEXT PRIMARY KEY, role TEXT NOT NULL, first_seen TEXT NOT NULL, last_seen TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS research_progress(
 uid TEXT NOT NULL, item TEXT NOT NULL, done_at TEXT NOT NULL,
 PRIMARY KEY(uid, item)
);
CREATE TRIGGER IF NOT EXISTS research_events_append_only_update
BEFORE UPDATE ON research_events
BEGIN
  SELECT RAISE(ABORT, 'research_events is append-only');
END;
CREATE TRIGGER IF NOT EXISTS research_events_append_only_delete
BEFORE DELETE ON research_events
BEGIN
  SELECT RAISE(ABORT, 'research_events is append-only');
END;
CREATE TRIGGER IF NOT EXISTS research_draft_events_append_only_update
BEFORE UPDATE ON research_draft_events
BEGIN
  SELECT RAISE(ABORT, 'research_draft_events is append-only');
END;
CREATE TRIGGER IF NOT EXISTS research_draft_events_append_only_delete
BEFORE DELETE ON research_draft_events
BEGIN
  SELECT RAISE(ABORT, 'research_draft_events is append-only');
END;`
