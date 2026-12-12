import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, dirname, relative, resolve, sep } from 'node:path';
import { readAllEvents } from './event-store.js';
import { resolveStateEvents } from './event-state.js';
import { GENERATED_HEADER } from './event-renderer.js';

const LIVE_SKIP_NAMES = new Set(['.DS_Store', '.git', '.cache', 'events', 'node_modules', 'database', 'database.old']);
const INDEX_SCHEMA_VERSION = '2';

let cachedDatabaseSync = null;
async function getDatabaseSync() {
  if (!cachedDatabaseSync) {
    ({ DatabaseSync: cachedDatabaseSync } = await import('node:sqlite'));
  }
  return cachedDatabaseSync;
}

export function defaultIndexPath(root) {
  return resolve(root, '.cache', 'index.sqlite');
}

function resolveLiveDocsDir(resolvedRoot) {
  // In parallel mode (memory-bank-events/), index live Markdown docs from sibling memory-bank/
  if (basename(resolvedRoot) === 'memory-bank-events') {
    const sibling = resolve(dirname(resolvedRoot), 'memory-bank');
    try {
      if (existsSync(sibling) && statSync(sibling).isDirectory()) return sibling;
    } catch {
      return null;
    }
  }
  return resolvedRoot;
}

function inferLiveRecordType(relativePath) {
  if (relativePath.startsWith('tasks/')) return 'task';
  if (relativePath.startsWith('sessions/')) return 'session';
  if (relativePath.startsWith('edits/')) return 'edit';
  if (relativePath.startsWith('implementation-details/')) return 'implementation_detail';
  return 'artifact';
}

async function listLiveMarkdownFiles(liveDir) {
  if (!liveDir) return [];
  const results = [];
  async function visit(dir) {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (LIVE_SKIP_NAMES.has(entry.name) || entry.name.startsWith('.')) continue;
      const fullPath = resolve(dir, entry.name);
      if (entry.isDirectory()) {
        await visit(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
        const info = await stat(fullPath).catch(() => null);
        if (!info) continue;
        const relPath = relative(liveDir, fullPath).split(sep).join('/');
        results.push({ fullPath, relativePath: relPath, mtimeMs: Math.trunc(info.mtimeMs), size: info.size });
      }
    }
  }
  await visit(liveDir);
  return results;
}

function fingerprintInputs(events, liveFiles) {
  const hash = createHash('sha256');
  hash.update(`schema:${INDEX_SCHEMA_VERSION}\n`);
  for (const event of events) {
    hash.update(event.event_id ?? '');
    hash.update('\n');
  }
  hash.update('---live---\n');
  for (const file of liveFiles) {
    hash.update(`${file.relativePath}:${file.mtimeMs}:${file.size}\n`);
  }
  return `${events.length}:${liveFiles.length}:${hash.digest('hex')}`;
}

function initSchema(db) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;

    CREATE TABLE IF NOT EXISTS _meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS events (
      event_id TEXT PRIMARY KEY,
      kind TEXT,
      occurred_at TEXT,
      actor TEXT,
      entity_type TEXT,
      entity_id TEXT,
      expected_version INTEGER,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS entity_state (
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      field TEXT NOT NULL,
      value TEXT,
      version INTEGER NOT NULL,
      updated_at TEXT,
      event_id TEXT NOT NULL,
      PRIMARY KEY (entity_type, entity_id, field)
    );

    CREATE TABLE IF NOT EXISTS conflicts (
      event_id TEXT PRIMARY KEY,
      state_key TEXT NOT NULL,
      expected_version INTEGER NOT NULL,
      actual_version INTEGER NOT NULL,
      attempted_value TEXT,
      current_value TEXT
    );

    CREATE TABLE IF NOT EXISTS edits (
      event_id TEXT PRIMARY KEY,
      task_id TEXT,
      occurred_at TEXT,
      actor TEXT,
      period TEXT,
      description TEXT,
      files_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS documents (
      event_id TEXT PRIMARY KEY,
      record_type TEXT,
      entity_id TEXT,
      source_path TEXT,
      title TEXT,
      source_timestamp TEXT,
      warnings_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS handoffs (
      event_id TEXT PRIMARY KEY,
      occurred_at TEXT,
      actor TEXT,
      focus_task TEXT,
      summary TEXT,
      next_json TEXT NOT NULL,
      open_questions_json TEXT NOT NULL,
      references_json TEXT NOT NULL
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS search_fts USING fts5(
      entity_type,
      entity_id,
      field,
      content,
      event_id UNINDEXED,
      source UNINDEXED,
      source_path UNINDEXED
    );
  `);
}

function getMeta(db, key) {
  const row = db.prepare('SELECT value FROM _meta WHERE key = ?').get(key);
  return row ? row.value : null;
}

export async function ensureIndex({ root, dbPath, force = false }) {
  const resolvedRoot = resolve(root);
  const resolvedDbPath = dbPath ? resolve(dbPath) : defaultIndexPath(resolvedRoot);
  mkdirSync(dirname(resolvedDbPath), { recursive: true });

  const events = await readAllEvents(resolvedRoot);
  const liveDocsDir = resolveLiveDocsDir(resolvedRoot);
  const liveFiles = await listLiveMarkdownFiles(liveDocsDir);
  const fingerprint = fingerprintInputs(events, liveFiles);

  const DatabaseSync = await getDatabaseSync();
  const db = new DatabaseSync(resolvedDbPath);
  try {
    // Recreate search_fts cleanly if upgrading from an older schema version
    const currentSchema = (() => {
      try {
        return getMeta(db, 'schema_version');
      } catch {
        return null;
      }
    })();
    if (currentSchema !== null && currentSchema !== INDEX_SCHEMA_VERSION) {
      db.exec('DROP TABLE IF EXISTS search_fts; DROP TABLE IF EXISTS handoffs;');
    }
    initSchema(db);
    const existingFingerprint = getMeta(db, 'events_fingerprint');
    if (!force && currentSchema === INDEX_SCHEMA_VERSION && existingFingerprint === fingerprint) {
      return {
        dbPath: resolvedDbPath,
        rebuilt: false,
        eventCount: Number(getMeta(db, 'event_count') ?? 0),
        conflictCount: Number(getMeta(db, 'conflict_count') ?? 0),
        editCount: Number(getMeta(db, 'edit_count') ?? 0),
        documentCount: Number(getMeta(db, 'document_count') ?? 0),
        liveDocumentCount: Number(getMeta(db, 'live_document_count') ?? 0)
      };
    }

    const liveDocs = [];
    for (const file of liveFiles) {
      const content = await readFile(file.fullPath, 'utf8').catch(() => null);
      if (!content || content.replace(/^\uFEFF/, '').trimStart().startsWith(GENERATED_HEADER)) continue;
      liveDocs.push({ ...file, content });
    }
    const livePathSet = new Set(liveDocs.map((d) => d.relativePath));

    const resolved = resolveStateEvents(events);
    const insertEvent = db.prepare(`
      INSERT INTO events (event_id, kind, occurred_at, actor, entity_type, entity_id, expected_version, payload_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertState = db.prepare(`
      INSERT INTO entity_state (entity_type, entity_id, field, value, version, updated_at, event_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertConflict = db.prepare(`
      INSERT INTO conflicts (event_id, state_key, expected_version, actual_version, attempted_value, current_value)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const insertEdit = db.prepare(`
      INSERT INTO edits (event_id, task_id, occurred_at, actor, period, description, files_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertDoc = db.prepare(`
      INSERT INTO documents (event_id, record_type, entity_id, source_path, title, source_timestamp, warnings_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertHandoff = db.prepare(`
      INSERT INTO handoffs (event_id, occurred_at, actor, focus_task, summary, next_json, open_questions_json, references_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertFts = db.prepare(`
      INSERT INTO search_fts (entity_type, entity_id, field, content, event_id, source, source_path)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const upsertMeta = db.prepare(`
      INSERT INTO _meta (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `);

    db.exec('BEGIN');
    try {
      db.exec('DELETE FROM events; DELETE FROM entity_state; DELETE FROM conflicts; DELETE FROM edits; DELETE FROM documents; DELETE FROM handoffs; DELETE FROM search_fts;');

      for (const event of events) {
        insertEvent.run(
          event.event_id,
          event.kind ?? null,
          event.occurred_at ?? null,
          event.actor ?? null,
          event.entity?.type ?? null,
          event.entity?.id ?? null,
          event.expected_version ?? null,
          JSON.stringify(event)
        );
      }

      for (const [entityType, byId] of Object.entries(resolved.entities)) {
        for (const [entityId, fields] of Object.entries(byId)) {
          for (const [field, entry] of Object.entries(fields)) {
            const valStr = entry.value === null || entry.value === undefined ? '' : String(entry.value);
            insertState.run(entityType, entityId, field, valStr, entry.version, entry.updated_at, entry.event_id);
            insertFts.run(entityType, entityId, field, valStr, entry.event_id, 'event', null);
          }
        }
      }

      for (const conflict of resolved.conflicts) {
        insertConflict.run(
          conflict.event_id,
          conflict.key,
          conflict.expected_version,
          conflict.actual_version,
          conflict.attempted_value === undefined ? null : String(conflict.attempted_value),
          conflict.current_value === undefined || conflict.current_value === null ? null : String(conflict.current_value)
        );
      }

      let editCount = 0;
      let documentCount = 0;
      for (const rec of resolved.records) {
        if (rec.kind === 'record.edit') {
          editCount += 1;
          const desc = rec.data?.description ?? '';
          const filesJson = JSON.stringify(rec.data?.files ?? []);
          insertEdit.run(
            rec.event_id,
            rec.data?.task_id ?? rec.entity?.id ?? null,
            rec.occurred_at ?? null,
            rec.actor ?? null,
            rec.data?.period ?? null,
            desc,
            filesJson
          );
          insertFts.run('edit', rec.data?.task_id ?? rec.entity?.id ?? '', 'description', desc, rec.event_id, 'event', null);
        } else if (rec.kind === 'session.handoff') {
          const hd = rec.data ?? {};
          const next = Array.isArray(hd.next) ? hd.next : [];
          const openQuestions = Array.isArray(hd.open_questions) ? hd.open_questions : [];
          const references = Array.isArray(hd.references) ? hd.references : [];
          insertHandoff.run(
            rec.event_id,
            rec.occurred_at ?? null,
            rec.actor ?? null,
            hd.focus_task ?? null,
            hd.summary ?? null,
            JSON.stringify(next),
            JSON.stringify(openQuestions),
            JSON.stringify(references)
          );
          const handoffText = [hd.summary, ...next, ...openQuestions, ...references].filter(Boolean).join('\n');
          if (handoffText) {
            insertFts.run('session', hd.focus_task ?? 'latest', 'handoff', handoffText, rec.event_id, 'event', null);
          }
        } else if (rec.kind === 'archive.recorded') {
          documentCount += 1;
          const recType = rec.data?.type ?? rec.entity?.type ?? 'artifact';
          const entityId = rec.entity?.id ?? rec.source?.path ?? '';
          const sourcePath = rec.source?.path ?? null;
          insertDoc.run(
            rec.event_id,
            recType,
            entityId,
            sourcePath,
            rec.data?.title ?? null,
            rec.source?.source_timestamp ?? null,
            JSON.stringify(rec.warnings ?? [])
          );
          // Only index archived text into FTS when no live Markdown counterpart exists on disk
          if (
            typeof rec.raw_content === 'string' &&
            rec.raw_content.length > 0 &&
            (!sourcePath || !livePathSet.has(sourcePath))
          ) {
            insertFts.run(recType, entityId, 'document', rec.raw_content, rec.event_id, 'archive', sourcePath);
          }
        }
      }

      for (const doc of liveDocs) {
        const recType = inferLiveRecordType(doc.relativePath);
        insertFts.run(recType, doc.relativePath, 'document', doc.content, `live:${doc.relativePath}`, 'live', doc.relativePath);
      }

      upsertMeta.run('schema_version', INDEX_SCHEMA_VERSION);
      upsertMeta.run('events_fingerprint', fingerprint);
      upsertMeta.run('indexed_at', new Date().toISOString());
      upsertMeta.run('event_count', String(events.length));
      upsertMeta.run('conflict_count', String(resolved.conflicts.length));
      upsertMeta.run('edit_count', String(editCount));
      upsertMeta.run('document_count', String(documentCount));
      upsertMeta.run('live_document_count', String(liveDocs.length));

      db.exec('COMMIT');
      return {
        dbPath: resolvedDbPath,
        rebuilt: true,
        eventCount: events.length,
        conflictCount: resolved.conflicts.length,
        editCount,
        documentCount,
        liveDocumentCount: liveDocs.length
      };
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  } finally {
    db.close();
  }
}

export async function queryIndex({ root, dbPath, search, type, id, status, limit = 50 }) {
  const indexInfo = await ensureIndex({ root, dbPath });
  const DatabaseSync = await getDatabaseSync();
  const db = new DatabaseSync(indexInfo.dbPath, { readOnly: true });
  try {
    if (search) {
      const rows = db
        .prepare(
          `SELECT entity_type, entity_id, field,
                  snippet(search_fts, 3, '[', ']', '...', 18) AS snippet,
                  event_id, source, source_path
           FROM search_fts
           WHERE search_fts MATCH ?
           ORDER BY rank
           LIMIT ?`
        )
        .all(search, limit);
      return { index: indexInfo, mode: 'fts', matches: rows };
    }

    const clauses = [];
    const params = [];
    if (type) {
      clauses.push('entity_type = ?');
      params.push(type);
    }
    if (id) {
      clauses.push('entity_id = ?');
      params.push(id);
    }
    if (status) {
      clauses.push(
        `EXISTS (SELECT 1 FROM entity_state s WHERE s.entity_type = entity_state.entity_type AND s.entity_id = entity_state.entity_id AND s.field = 'status' AND s.value = ?)`
      );
      params.push(status);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db
      .prepare(
        `SELECT entity_type, entity_id, field, value, version, updated_at, event_id
         FROM entity_state
         ${where}
         ORDER BY entity_type, entity_id, field
         LIMIT ?`
      )
      .all(...params, limit);

    return { index: indexInfo, mode: 'state', rows };
  } finally {
    db.close();
  }
}

export async function getIndexStatus({ root, dbPath }) {
  const indexInfo = await ensureIndex({ root, dbPath });
  const DatabaseSync = await getDatabaseSync();
  const db = new DatabaseSync(indexInfo.dbPath, { readOnly: true });
  try {
    const stateRows = db
      .prepare(
        `SELECT entity_id, field, value, version, updated_at
         FROM entity_state
         WHERE entity_type = 'task'
         ORDER BY entity_id, field`
      )
      .all();

    const tasksMap = new Map();
    for (const row of stateRows) {
      if (!tasksMap.has(row.entity_id)) {
        tasksMap.set(row.entity_id, { id: row.entity_id, fields: {} });
      }
      tasksMap.get(row.entity_id).fields[row.field] = {
        value: row.value,
        version: row.version,
        updated_at: row.updated_at
      };
    }

    const conflicts = db
      .prepare(
        `SELECT event_id, state_key, expected_version, actual_version, attempted_value, current_value
         FROM conflicts
         ORDER BY state_key, event_id`
      )
      .all();

    const recentEdits = db
      .prepare(
        `SELECT event_id, task_id, occurred_at, actor, period, description, files_json
         FROM edits
         ORDER BY occurred_at DESC, event_id DESC
         LIMIT 10`
      )
      .all()
      .map((row) => ({ ...row, files: JSON.parse(row.files_json) }));

    const latestHandoffRow = db
      .prepare(
        `SELECT event_id, occurred_at, actor, focus_task, summary, next_json, open_questions_json, references_json
         FROM handoffs
         ORDER BY occurred_at DESC, event_id DESC
         LIMIT 1`
      )
      .get();

    const latestHandoff = latestHandoffRow
      ? {
          event_id: latestHandoffRow.event_id,
          occurred_at: latestHandoffRow.occurred_at,
          actor: latestHandoffRow.actor,
          focus_task: latestHandoffRow.focus_task,
          summary: latestHandoffRow.summary,
          next: JSON.parse(latestHandoffRow.next_json),
          open_questions: JSON.parse(latestHandoffRow.open_questions_json),
          references: JSON.parse(latestHandoffRow.references_json)
        }
      : null;

    return {
      index: indexInfo,
      tasks: [...tasksMap.values()],
      conflicts,
      recentEdits,
      latestHandoff
    };
  } finally {
    db.close();
  }
}

export async function checkIndexFreshness({ root, dbPath }) {
  const resolvedRoot = resolve(root);
  const resolvedDbPath = dbPath ? resolve(dbPath) : defaultIndexPath(resolvedRoot);
  const events = await readAllEvents(resolvedRoot);
  const liveDocsDir = resolveLiveDocsDir(resolvedRoot);
  const liveFiles = await listLiveMarkdownFiles(liveDocsDir);
  const expectedFingerprint = fingerprintInputs(events, liveFiles);

  if (!existsSync(resolvedDbPath)) {
    return {
      dbPath: resolvedDbPath,
      exists: false,
      fresh: false,
      reason: 'missing'
    };
  }

  const DatabaseSync = await getDatabaseSync();
  let db;
  try {
    db = new DatabaseSync(resolvedDbPath, { readOnly: true });
    const schemaVersion = getMeta(db, 'schema_version');
    const existingFingerprint = getMeta(db, 'events_fingerprint');
    const fresh = schemaVersion === INDEX_SCHEMA_VERSION && existingFingerprint === expectedFingerprint;
    return {
      dbPath: resolvedDbPath,
      exists: true,
      fresh,
      reason: fresh ? 'up_to_date' : schemaVersion !== INDEX_SCHEMA_VERSION ? 'schema_outdated' : 'stale'
    };
  } catch (error) {
    return {
      dbPath: resolvedDbPath,
      exists: true,
      fresh: false,
      reason: `unreadable: ${error.message}`
    };
  } finally {
    db?.close();
  }
}
