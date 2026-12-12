import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const cli = resolve('src/index.js');

function runCli(args, cwd) {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd,
    encoding: 'utf8'
  });
}

test('T31b: mb index builds disposable node:sqlite cache, skips when unchanged, and rebuilds after deletion', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mb-t31b-index-'));
  try {
    const root = join(dir, 'memory-bank');
    const dbPath = join(root, '.cache', 'index.sqlite');

    const rec = runCli(
      ['record', '--root', root, '--task', 'T31', '--title', 'Disposable SQLite Index', '--status', 'in_progress', '--description', 'Added WAL and FTS5 search'],
      dir
    );
    assert.equal(rec.status, 0, rec.stderr);

    // Cold build
    const idx1 = runCli(['index', '--root', root, '--json'], dir);
    assert.equal(idx1.status, 0, idx1.stderr);
    const p1 = JSON.parse(idx1.stdout);
    assert.equal(p1.rebuilt, true);
    assert.equal(p1.eventCount, 3);
    assert.ok(existsSync(dbPath));

    // Second run with no new events is a no-op
    const idx2 = runCli(['index', '--root', root, '--json'], dir);
    assert.equal(idx2.status, 0, idx2.stderr);
    assert.equal(JSON.parse(idx2.stdout).rebuilt, false);

    // Delete cache and verify deterministic rebuild
    unlinkSync(dbPath);
    assert.ok(!existsSync(dbPath));
    const idx3 = runCli(['index', '--root', root, '--json'], dir);
    assert.equal(idx3.status, 0, idx3.stderr);
    const p3 = JSON.parse(idx3.stdout);
    assert.equal(p3.rebuilt, true);
    assert.equal(p3.eventCount, 3);
    assert.ok(existsSync(dbPath));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('T31b: mb query supports structured filters and FTS5 search, and mb status surfaces conflicts', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mb-t31b-query-'));
  try {
    const root = join(dir, 'memory-bank');

    assert.equal(
      runCli(['record', '--root', root, '--task', 'T31', '--title', 'Event Sourced Store', '--status', 'in_progress', '--description', 'Implemented FTS5 full-text search'], dir).status,
      0
    );
    assert.equal(
      runCli(['record', '--root', root, '--task', 'T32', '--title', 'Other Task', '--status', 'completed', '--description', 'Finished unrelated work'], dir).status,
      0
    );

    // Force-write a conflicting event (simulating a merged Git branch with stale expected_version)
    const conflictWrite = runCli(
      ['event', 'add', '--root', root, '--type', 'task', '--id', 'T31', '--field', 'status', '--value', 'paused', '--expected-version', '0', '--force-write'],
      dir
    );
    assert.equal(conflictWrite.status, 0, conflictWrite.stderr);

    // FTS5 search
    const fts = runCli(['query', '--root', root, '--search', 'FTS5', '--json'], dir);
    assert.equal(fts.status, 0, fts.stderr);
    const ftsParsed = JSON.parse(fts.stdout);
    assert.equal(ftsParsed.mode, 'fts');
    assert.equal(ftsParsed.matches.length, 1);
    assert.equal(ftsParsed.matches[0].entity_id, 'T31');

    // Structured filter by status
    const filtered = runCli(['query', '--root', root, '--type', 'task', '--status', 'completed', '--json'], dir);
    assert.equal(filtered.status, 0, filtered.stderr);
    const filteredParsed = JSON.parse(filtered.stdout);
    assert.ok(filteredParsed.rows.every((r) => r.entity_id === 'T32'));

    // Status surfaces the conflict explicitly
    const st = runCli(['status', '--root', root, '--json'], dir);
    assert.equal(st.status, 0, st.stderr);
    const stParsed = JSON.parse(st.stdout);
    assert.equal(stParsed.tasks.length, 2);
    assert.equal(stParsed.conflicts.length, 1);
    assert.equal(stParsed.conflicts[0].state_key, 'task:T31:status');
    assert.equal(stParsed.conflicts[0].expected_version, 0);
    assert.equal(stParsed.conflicts[0].actual_version, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('T31b: mb handoff appears in status/FTS and live Markdown docs supersede stale archives in parallel mode', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mb-t31b-live-handoff-'));
  try {
    const textMb = join(dir, 'memory-bank');
    const eventsMb = join(dir, 'memory-bank-events');
    mkdirSync(join(textMb, 'implementation-details'), { recursive: true });
    writeFileSync(
      join(textMb, 'activeContext.md'),
      '# Active Context\n\nOriginal archive marker: alpha_snapshot_token\n',
      'utf8'
    );
    writeFileSync(
      join(textMb, 'implementation-details', 'explorer.md'),
      '# Explorer\n\nInitial version.\n',
      'utf8'
    );

    const imp = runCli(['import', '--source', textMb, '--root', eventsMb, '--yes'], dir);
    assert.equal(imp.status, 0, imp.stderr);

    const handoff = runCli(
      [
        'handoff',
        '--root', eventsMb,
        '--focus', 'T34',
        '--summary', 'Ready for mobile navigation rollout',
        '--next', 'Implement tab bar',
        '--next', 'Run iOS smoke tests',
        '--open-question', 'Confirm drawer gesture',
        '--ref', 'implementation-details/explorer.md',
        '--json'
      ],
      dir
    );
    assert.equal(handoff.status, 0, handoff.stderr);

    // Update live activeContext.md on disk after import (archive still has alpha_snapshot_token)
    writeFileSync(
      join(textMb, 'activeContext.md'),
      '# Active Context\n\nUpdated live marker: omega_live_token\n',
      'utf8'
    );

    // Search for the new live token succeeds and tags source='live'
    const liveHit = runCli(['query', '--root', eventsMb, '--search', 'omega_live_token', '--json'], dir);
    assert.equal(liveHit.status, 0, liveHit.stderr);
    const liveParsed = JSON.parse(liveHit.stdout);
    assert.equal(liveParsed.matches.length, 1);
    assert.equal(liveParsed.matches[0].source, 'live');
    assert.equal(liveParsed.matches[0].source_path, 'activeContext.md');

    // Stale archived text for activeContext.md is suppressed because the live file exists
    const staleHit = runCli(['query', '--root', eventsMb, '--search', 'alpha_snapshot_token', '--json'], dir);
    assert.equal(staleHit.status, 0, staleHit.stderr);
    assert.equal(JSON.parse(staleHit.stdout).matches.length, 0);

    // Handoff is surfaced in status and searchable via FTS
    const st = runCli(['status', '--root', eventsMb, '--json'], dir);
    assert.equal(st.status, 0, st.stderr);
    const stParsed = JSON.parse(st.stdout);
    assert.equal(stParsed.latestHandoff.focus_task, 'T34');
    assert.deepEqual(stParsed.latestHandoff.next, ['Implement tab bar', 'Run iOS smoke tests']);
    assert.deepEqual(stParsed.latestHandoff.open_questions, ['Confirm drawer gesture']);

    const handoffHit = runCli(['query', '--root', eventsMb, '--search', 'drawer', '--json'], dir);
    assert.equal(handoffHit.status, 0, handoffHit.stderr);
    assert.equal(JSON.parse(handoffHit.stdout).matches[0].field, 'handoff');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
