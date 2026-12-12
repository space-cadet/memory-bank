import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { GENERATED_HEADER } from '../src/lib/event-renderer.js';

const cli = resolve('src/index.js');

function runCli(args, cwd) {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd,
    encoding: 'utf8'
  });
}

test('T31: write-time validation rejects invalid task status, priority, and period', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mb-t31-validate-'));
  try {
    const root = join(dir, 'memory-bank');

    const badStatus = runCli(
      ['record', '--root', root, '--task', 'T1', '--status', 'banana', '--description', 'Bad status'],
      dir
    );
    assert.equal(badStatus.status, 1);
    assert.match(badStatus.stderr, /Invalid task status/);

    const badPriority = runCli(
      ['record', '--root', root, '--task', 'T1', '--priority', 'MEGA', '--description', 'Bad priority'],
      dir
    );
    assert.equal(badPriority.status, 1);
    assert.match(badPriority.stderr, /Invalid task priority/);

    const badPeriod = runCli(
      ['record', '--root', root, '--task', 'T1', '--period', 'midnight', '--description', 'Bad period'],
      dir
    );
    assert.equal(badPeriod.status, 1);
    assert.match(badPeriod.stderr, /Invalid period/);

    const badEventAdd = runCli(
      ['event', 'add', '--root', root, '--type', 'task', '--id', 'T1', '--field', 'status', '--value', 'done '],
      dir
    );
    assert.equal(badEventAdd.status, 1);
    assert.match(badEventAdd.stderr, /Invalid task status/);

    // Canonical case-insensitive normalization succeeds
    const ok = runCli(
      ['record', '--root', root, '--task', 'T1', '--status', 'IN_PROGRESS', '--priority', 'high', '--description', 'Normalized write', '--json'],
      dir
    );
    assert.equal(ok.status, 0, ok.stderr);
    const parsed = JSON.parse(ok.stdout);
    const stEv = parsed.written.find((w) => w.event.data?.field === 'status');
    const prEv = parsed.written.find((w) => w.event.data?.field === 'priority');
    assert.equal(stEv.event.data.value, 'in_progress');
    assert.equal(prEv.event.data.value, 'HIGH');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('T31: mb close records work + handoff, refreshes index, renders safely, and skips hand-maintained files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mb-t31-close-'));
  try {
    execFileSync('git', ['init', '-b', 'main'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir, stdio: 'ignore' });
    writeFileSync(join(dir, '.gitignore'), 'memory-bank-events/.cache/\n', 'utf8');
    writeFileSync(join(dir, 'app.js'), 'export const v = 1;\n', 'utf8');
    execFileSync('git', ['add', '.'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'init'], { cwd: dir, stdio: 'ignore' });

    writeFileSync(join(dir, 'app.js'), 'export const v = 2;\n', 'utf8');

    const root = join(dir, 'memory-bank-events');
    const closeRes = runCli(
      [
        'close',
        '--root', root,
        '--task', 'T31',
        '--title', 'One-Command Close',
        '--priority', 'HIGH',
        '--status', 'in_progress',
        '--description', 'Implemented mb close',
        '--from-git',
        '--period', 'night',
        '--focus', 'T32',
        '--handoff-summary', 'Move to T32 next',
        '--next', 'Benchmark closeouts',
        '--open-question', 'Check npm link',
        '--ref', 'implementation-details/plan.md',
        '--json'
      ],
      dir
    );
    assert.equal(closeRes.status, 0, closeRes.stderr);
    const payload = JSON.parse(closeRes.stdout);
    assert.equal(payload.conflictCount, 0);
    assert.equal(payload.render.skipped, false);
    assert.equal(payload.handoff.data.focus_task, 'T32');
    assert.ok(existsSync(join(root, '.cache', 'index.sqlite')));
    assert.ok(readFileSync(join(root, 'tasks.md'), 'utf8').startsWith(GENERATED_HEADER));
    assert.match(readFileSync(join(root, 'session_cache.md'), 'utf8'), /\*\*Current Focus Task\*\*: T32/);
    assert.match(readFileSync(join(root, 'edit_history.md'), 'utf8'), /Modified: `app\.js`/);

    // Doctor --strict passes cleanly right after mb close
    const doc = runCli(['doctor', '--root', root, '--strict', '--json'], dir);
    assert.equal(doc.status, 0, doc.stdout + doc.stderr);

    // In-place repo with hand-maintained tasks.md: mb close records + indexes, skips render without overwriting
    const handRoot = join(dir, 'memory-bank');
    mkdirSync(handRoot, { recursive: true });
    writeFileSync(join(handRoot, 'tasks.md'), '# Manual Tasks\nKeep me.\n', 'utf8');
    const safeClose = runCli(
      [
        'close',
        '--root', handRoot,
        '--task', 'T1',
        '--description', 'Safe in-place close',
        '--json'
      ],
      dir
    );
    assert.equal(safeClose.status, 0, safeClose.stderr);
    const safePayload = JSON.parse(safeClose.stdout);
    assert.equal(safePayload.render.skipped, true);
    assert.equal(safePayload.render.reason, 'hand_maintained_files');
    assert.equal(readFileSync(join(handRoot, 'tasks.md'), 'utf8'), '# Manual Tasks\nKeep me.\n');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('T31: mb resolve clears targeted conflicts via keep-current or explicit value without hiding future conflicts', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mb-t31-resolve-'));
  try {
    const root = join(dir, 'memory-bank');
    assert.equal(
      runCli(['event', 'add', '--root', root, '--type', 'task', '--id', 'T10', '--field', 'status', '--value', 'in_progress'], dir).status,
      0
    );
    // Force a conflict at expected_version=0
    const forceRes = runCli(
      ['event', 'add', '--root', root, '--type', 'task', '--id', 'T10', '--field', 'status', '--value', 'paused', '--expected-version', '0', '--force-write', '--json'],
      dir
    );
    assert.equal(forceRes.status, 0, forceRes.stderr);
    const conflictId = JSON.parse(forceRes.stdout).event.event_id;

    // Resolve with --keep-current
    const res1 = runCli(
      ['resolve', '--root', root, '--event', conflictId, '--keep-current', '--note', 'Still in progress', '--json'],
      dir
    );
    assert.equal(res1.status, 0, res1.stderr);
    assert.equal(JSON.parse(res1.stdout).remainingConflicts, 0);

    const st1 = JSON.parse(runCli(['status', '--root', root, '--json'], dir).stdout);
    assert.equal(st1.conflicts.length, 0);
    assert.equal(st1.tasks[0].fields.status.value, 'in_progress');

    // A future conflict on the same key is still detected and resolvable with --value
    const force2 = runCli(
      ['event', 'add', '--root', root, '--type', 'task', '--id', 'T10', '--field', 'status', '--value', 'cancelled', '--expected-version', '0', '--force-write', '--json'],
      dir
    );
    assert.equal(force2.status, 0, force2.stderr);
    const st2 = JSON.parse(runCli(['status', '--root', root, '--json'], dir).stdout);
    assert.equal(st2.conflicts.length, 1);

    const res2 = runCli(
      ['resolve', '--root', root, '--key', 'task:T10:status', '--value', 'completed', '--json'],
      dir
    );
    assert.equal(res2.status, 0, res2.stderr);
    assert.equal(JSON.parse(res2.stdout).remainingConflicts, 0);
    const st3 = JSON.parse(runCli(['status', '--root', root, '--json'], dir).stdout);
    assert.equal(st3.tasks[0].fields.status.value, 'completed');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('T31: mb doctor detects missing gitignore, stale index/views, and corrupt JSON events', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mb-t31-doctor-'));
  try {
    execFileSync('git', ['init', '-b', 'main'], { cwd: dir, stdio: 'ignore' });
    const root = join(dir, 'memory-bank');
    assert.equal(
      runCli(['record', '--root', root, '--task', 'T1', '--status', 'in_progress', '--description', 'Seed'], dir).status,
      0
    );

    // Without .gitignore, index, or rendered views, doctor warns (strict fails, default passes)
    const warnDoc = runCli(['doctor', '--root', root, '--json'], dir);
    assert.equal(warnDoc.status, 0, warnDoc.stderr);
    const warnReport = JSON.parse(warnDoc.stdout);
    assert.equal(warnReport.summary.fail, 0);
    assert.ok(warnReport.summary.warn >= 3);
    assert.equal(runCli(['doctor', '--root', root, '--strict'], dir).status, 1);

    // Introduce a corrupt event file: doctor fails even without --strict
    const corruptDir = join(root, 'events', 'ZZ');
    mkdirSync(corruptDir, { recursive: true });
    writeFileSync(join(corruptDir, 'ZZ_BROKEN.json'), '{not valid json', 'utf8');
    const failDoc = runCli(['doctor', '--root', root, '--json'], dir);
    assert.equal(failDoc.status, 1);
    const failReport = JSON.parse(failDoc.stdout);
    assert.equal(failReport.ok, false);
    assert.equal(failReport.checks.find((c) => c.id === 'event_integrity').status, 'fail');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
