import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { generateEventId, readAllEvents, writeImmutableEvent } from '../src/lib/event-store.js';
import { getCurrentVersion, resolveStateEvents } from '../src/lib/event-state.js';

const cli = resolve('src/index.js');

function runCli(args, cwd) {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd,
    encoding: 'utf8'
  });
}

test('T31a: generateEventId produces sortable Crockford IDs', () => {
  const first = generateEventId(1700000000000);
  const second = generateEventId(1700000001000);
  assert.match(first, /^[0-9A-HJKMNP-TV-Z]{26}$/);
  assert.ok(first < second);
});

test('T31a: writeImmutableEvent and readAllEvents handle concurrency, retries, and collisions', async () => {
  const root = mkdtempSync(join(tmpdir(), 'mb-t31a-store-'));
  try {
    const e1 = {
      schema_version: 1,
      event_id: '01J00000000000000000000001',
      kind: 'state.set',
      occurred_at: '2026-12-11T10:00:00.000Z',
      entity: { type: 'task', id: 'T31' },
      expected_version: 0,
      data: { field: 'status', value: 'in_progress' }
    };
    const e2 = {
      schema_version: 1,
      event_id: '01J00000000000000000000002',
      kind: 'state.set',
      occurred_at: '2026-12-11T10:01:00.000Z',
      entity: { type: 'task', id: 'T31' },
      expected_version: 0,
      data: { field: 'priority', value: 'HIGH' }
    };

    const [r1, r2] = await Promise.all([
      writeImmutableEvent({ root, event: e1 }),
      writeImmutableEvent({ root, event: e2 })
    ]);
    assert.equal(r1.created, true);
    assert.equal(r2.created, true);

    const retry = await writeImmutableEvent({ root, event: e1 });
    assert.deepEqual(retry, { created: false, duplicate: true, path: r1.path });

    await assert.rejects(
      writeImmutableEvent({ root, event: { ...e1, data: { field: 'status', value: 'tampered' } } }),
      /Event ID collision/
    );

    const loaded = await readAllEvents(root);
    assert.equal(loaded.length, 2);
    const resolved = resolveStateEvents(loaded);
    assert.equal(resolved.conflicts.length, 0);
    assert.equal(resolved.entities.task.T31.status.value, 'in_progress');
    assert.equal(resolved.entities.task.T31.priority.value, 'HIGH');
    assert.equal(getCurrentVersion(loaded, 'task', 'T31', 'status'), 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('T31a: mb event add enforces expected_version optimistic concurrency', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mb-t31a-cli-'));
  try {
    const root = join(dir, 'memory-bank');

    // First write at version 0 succeeds
    const r1 = runCli(
      ['event', 'add', '--root', root, '--type', 'task', '--id', 'T31', '--field', 'status', '--value', 'in_progress', '--expected-version', '0', '--json'],
      dir
    );
    assert.equal(r1.status, 0, r1.stderr);
    const p1 = JSON.parse(r1.stdout);
    assert.equal(p1.created, true);

    // Stale write claiming version 0 fails with conflict
    const rConflict = runCli(
      ['event', 'add', '--root', root, '--type', 'task', '--id', 'T31', '--field', 'status', '--value', 'paused', '--expected-version', '0', '--json'],
      dir
    );
    assert.equal(rConflict.status, 1);
    const errPayload = JSON.parse(rConflict.stderr);
    assert.equal(errPayload.error, 'VersionConflict');
    assert.equal(errPayload.expected_version, 0);
    assert.equal(errPayload.actual_version, 1);

    // Matching version 1 succeeds
    const r2 = runCli(
      ['event', 'add', '--root', root, '--type', 'task', '--id', 'T31', '--field', 'status', '--value', 'completed', '--expected-version', '1', '--json'],
      dir
    );
    assert.equal(r2.status, 0, r2.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('T31a: mb record writes task state updates and edit record atomically', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mb-t31a-record-'));
  try {
    const root = join(dir, 'memory-bank');
    const res = runCli(
      [
        'record',
        '--root', root,
        '--task', 'T31',
        '--title', 'Event-Sourced Memory Bank',
        '--priority', 'HIGH',
        '--status', 'in_progress',
        '--description', 'Implemented T31a event store',
        '--files', 'Created:src/lib/event-store.js,Modified:src/index.js',
        '--json'
      ],
      dir
    );
    assert.equal(res.status, 0, res.stderr);
    const parsed = JSON.parse(res.stdout);
    assert.equal(parsed.written.length, 4);

    const events = await readAllEvents(root);
    const resolved = resolveStateEvents(events);
    assert.equal(resolved.conflicts.length, 0);
    assert.equal(resolved.entities.task.T31.title.value, 'Event-Sourced Memory Bank');
    assert.equal(resolved.entities.task.T31.status.value, 'in_progress');
    assert.equal(resolved.records.length, 1);
    assert.equal(resolved.records[0].data.files.length, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('T31a: mb record --from-git captures changed files and excludes events/ and .cache/', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mb-t31a-from-git-'));
  try {
    execFileSync('git', ['init', '-b', 'main'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir, stdio: 'ignore' });

    mkdirSync(join(dir, 'src'), { recursive: true });
    mkdirSync(join(dir, 'test'), { recursive: true });
    writeFileSync(join(dir, 'src', 'app.js'), 'export const x = 1;\n', 'utf8');
    execFileSync('git', ['add', '.'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'init'], { cwd: dir, stdio: 'ignore' });

    // Modify tracked file, create a new test file, and create internal event/cache noise
    writeFileSync(join(dir, 'src', 'app.js'), 'export const x = 2;\n', 'utf8');
    writeFileSync(join(dir, 'test', 'app.test.js'), 'console.log("ok");\n', 'utf8');
    const root = join(dir, 'memory-bank');
    mkdirSync(join(root, '.cache'), { recursive: true });
    writeFileSync(join(root, '.cache', 'index.sqlite'), 'dummy', 'utf8');

    const res = runCli(
      [
        'record',
        '--root', root,
        '--task', 'T31',
        '--description', 'Captured git working tree',
        '--from-git',
        '--json'
      ],
      dir
    );
    assert.equal(res.status, 0, res.stderr);
    const parsed = JSON.parse(res.stdout);
    const files = parsed.written[0].event.data.files;
    const byPath = Object.fromEntries(files.map((f) => [f.path, f.action]));
    assert.equal(byPath['src/app.js'], 'Modified');
    assert.equal(byPath['test/app.test.js'], 'Created');
    assert.equal(byPath['memory-bank/.cache/index.sqlite'], undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
