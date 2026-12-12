import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { normalizeStatus } from '../src/lib/event-import.js';
import { readAllEvents } from '../src/lib/event-store.js';

const cli = resolve('src/index.js');

function runCli(args, cwd, input = '') {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd,
    encoding: 'utf8',
    input
  });
}

test('T31 import: defaults to in-place with verification prompt, aborts on no, and succeeds on yes', () => {
  const base = mkdtempSync(join(tmpdir(), 'mb-t31-import-inplace-'));
  try {
    const mbDir = join(base, 'memory-bank');
    mkdirSync(join(mbDir, 'tasks'), { recursive: true });
    writeFileSync(
      join(mbDir, 'tasks', 'T10.md'),
      `# T10: In-Place Task\n**Status:** in_progress\n**Priority:** HIGH\n`,
      'utf8'
    );

    // Declining verification prompt cancels without creating events/
    const declined = runCli(['import'], base, 'no\n');
    assert.equal(declined.status, 0, declined.stderr);
    assert.match(declined.stdout, /Import mode: in-place/);
    assert.match(declined.stdout, /Import cancelled\./);
    assert.ok(!existsSync(join(mbDir, 'events')));

    // Confirming verification prompt imports in-place into memory-bank/events/
    const accepted = runCli(['import'], base, 'yes\n');
    assert.equal(accepted.status, 0, accepted.stderr);
    assert.match(accepted.stdout, /Imported 1 files \(in-place\)/);
    assert.ok(existsSync(join(mbDir, 'events')));

    // Existing Markdown file is untouched, and re-running skips events/ & .cache/ cleanly
    assert.match(readFileSync(join(mbDir, 'tasks', 'T10.md'), 'utf8'), /In-Place Task/);
    const st = runCli(['status', '--json'], base);
    assert.equal(st.status, 0, st.stderr);
    const stParsed = JSON.parse(st.stdout);
    assert.equal(stParsed.tasks.length, 1);
    assert.equal(stParsed.tasks[0].id, 'T10');

    // Second in-place import with --yes is 100% idempotent (does not re-ingest events/ or .cache/)
    const rerun = runCli(['import', '--yes', '--json'], base);
    assert.equal(rerun.status, 0, rerun.stderr);
    const r2 = JSON.parse(rerun.stdout);
    assert.equal(r2.inPlace, true);
    assert.equal(r2.filesRead, 1);
    assert.equal(r2.eventsCreated, 0);
    assert.equal(r2.eventsDuplicate, 4);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('T31 import: external --source seeds tasks, indexes docs in FTS5, and is idempotent on rerun', () => {
  const base = mkdtempSync(join(tmpdir(), 'mb-t31-import-'));
  try {
    const source = join(base, 'legacy-mb');
    const sandbox = join(base, 'sandbox-mb');
    mkdirSync(join(source, 'tasks'), { recursive: true });
    mkdirSync(join(source, 'implementation-details'), { recursive: true });

    writeFileSync(
      join(source, 'tasks', 'T42.md'),
      `# T42: Searchable PDF Pipeline\n*Last Updated: 2026-09-01 10:00:00 IST*\n\n**Status:** ✅ **COMPLETED**\n**Priority:** HIGH\n\nIndexed arXiv papers with semantic embeddings.\n`,
      'utf8'
    );
    writeFileSync(
      join(source, 'tasks', 'T43.md'),
      `# T43: Empty Status Line\n**Status:**\n**Priority:** HIGH\n`,
      'utf8'
    );
    writeFileSync(
      join(source, 'implementation-details', 'caching.md'),
      `# Caching Architecture\n\nUses IndexedDB and Supabase offline sync for arXiv metadata.\n`,
      'utf8'
    );
    writeFileSync(join(source, 'diagram.png'), Buffer.from([137, 80, 78, 71]));

    // Reject importing into a strict subdirectory nested inside source
    const bad = runCli(['import', '--source', source, '--root', join(source, 'nested'), '--yes'], base);
    assert.equal(bad.status, 1);

    // First import with --yes
    const imp1 = runCli(['import', '--source', source, '--root', sandbox, '--project', 'demo', '--yes', '--json'], base);
    assert.equal(imp1.status, 0, imp1.stderr);
    const r1 = JSON.parse(imp1.stdout);
    assert.equal(r1.inPlace, false);
    assert.equal(r1.filesRead, 4);
    assert.equal(r1.tasksSeeded, 2);
    assert.equal(r1.eventsCreated, 9);
    assert.equal(r1.eventsDuplicate, 0);

    // Re-import is 100% idempotent
    const imp2 = runCli(['import', '--source', source, '--root', sandbox, '--project', 'demo', '--yes', '--json'], base);
    assert.equal(imp2.status, 0, imp2.stderr);
    const r2 = JSON.parse(imp2.stdout);
    assert.equal(r2.eventsCreated, 0);
    assert.equal(r2.eventsDuplicate, 9);

    // Index + FTS5 search across imported knowledge docs
    const fts = runCli(['query', '--root', sandbox, '--search', 'IndexedDB', '--json'], base);
    assert.equal(fts.status, 0, fts.stderr);
    const ftsParsed = JSON.parse(fts.stdout);
    assert.equal(ftsParsed.matches.length, 1);
    assert.equal(ftsParsed.matches[0].entity_type, 'implementation_detail');
    assert.match(ftsParsed.matches[0].snippet, /\[IndexedDB\]/);

    // Status reflects seeded task state with zero conflicts
    const st = runCli(['status', '--root', sandbox, '--json'], base);
    assert.equal(st.status, 0, st.stderr);
    const stParsed = JSON.parse(st.stdout);
    assert.equal(stParsed.conflicts.length, 0);
    assert.equal(stParsed.tasks.length, 2);
    const t42 = stParsed.tasks.find((t) => t.id === 'T42');
    const t43 = stParsed.tasks.find((t) => t.id === 'T43');
    assert.equal(t42.fields.status.value, 'completed');
    assert.equal(t42.fields.priority.value, 'HIGH');
    assert.equal(t43.fields.status, undefined);
    assert.equal(t43.fields.priority.value, 'HIGH');

    // Render produces deterministic tasks.md
    const rend = runCli(['render', '--root', sandbox, '--out', join(base, 'rendered')], base);
    assert.equal(rend.status, 0, rend.stderr);
    const tasksMd = readFileSync(join(base, 'rendered', 'tasks.md'), 'utf8');
    assert.match(tasksMd, /\| T42 \| Searchable PDF Pipeline \| completed \| HIGH \|/);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('T31 import: omits binary base64 payloads, skips database/ and --exclude, and normalizes tricky statuses', async () => {
  assert.equal(normalizeStatus('🔄 PHASE A COMPLETE'), 'in_progress');
  assert.equal(normalizeStatus('🔄 **IN PROGRESS** (paused on review)'), 'in_progress');
  assert.equal(normalizeStatus('✅ Completed, superseded by T20'), 'completed');
  assert.equal(normalizeStatus('⏸️ **PAUSED**'), 'paused');
  assert.equal(normalizeStatus('❌ **CANCELLED** (obsolete)'), 'cancelled');

  const base = mkdtempSync(join(tmpdir(), 'mb-t31-import-hygiene-'));
  try {
    const source = join(base, 'legacy-mb');
    const target = join(base, 'events-mb');
    mkdirSync(join(source, 'tasks'), { recursive: true });
    mkdirSync(join(source, 'database'), { recursive: true });
    mkdirSync(join(source, 'scratch'), { recursive: true });

    writeFileSync(
      join(source, 'tasks', 'T6.md'),
      '# T6: Phase Rollout\n**Status:** 🔄 PHASE A COMPLETE\n**Priority:** HIGH\n',
      'utf8'
    );
    writeFileSync(join(source, 'mockup.png'), Buffer.alloc(1024, 0x89));
    writeFileSync(join(source, 'database', 'memory_bank.db'), Buffer.alloc(2048, 0x01));
    writeFileSync(join(source, 'scratch', 'notes.md'), '# Ignored Scratch\n', 'utf8');

    const imp = runCli(
      ['import', '--source', source, '--root', target, '--exclude', 'scratch', '--yes', '--json'],
      base
    );
    assert.equal(imp.status, 0, imp.stderr);
    const report = JSON.parse(imp.stdout);
    // Only T6.md and mockup.png imported (database/ skipped by default, scratch/ via --exclude)
    assert.equal(report.filesRead, 2);

    const events = await readAllEvents(target);
    const pngArchive = events.find((e) => e.kind === 'archive.recorded' && e.source?.path === 'mockup.png');
    assert.ok(pngArchive);
    assert.equal(pngArchive.raw_content_base64, null);
    assert.equal(pngArchive.source.byte_size, 1024);

    const statusEv = events.find((e) => e.kind === 'state.set' && e.entity?.id === 'T6' && e.data?.field === 'status');
    assert.equal(statusEv.data.value, 'in_progress');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
