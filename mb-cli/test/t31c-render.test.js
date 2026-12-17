import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

test('T31c: mb render is byte-for-byte deterministic and never touches knowledge docs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mb-t31c-render-'));
  try {
    const root = join(dir, 'memory-bank');
    const implDir = join(root, 'implementation-details');
    mkdirSync(implDir, { recursive: true });

    const activeContextPath = join(root, 'activeContext.md');
    const techContextPath = join(root, 'techContext.md');
    const planPath = join(implDir, 'plan.md');
    writeFileSync(activeContextPath, '# Hand-edited Active Context\nDo not touch.\n', 'utf8');
    writeFileSync(techContextPath, '# Hand-edited Tech Context\nDo not touch.\n', 'utf8');
    writeFileSync(planPath, '# Hand-edited Plan\nDo not touch.\n', 'utf8');

    assert.equal(
      runCli(
        [
          'record',
          '--root', root,
          '--task', 'T31',
          '--title', 'One-Way Renderer',
          '--priority', 'HIGH',
          '--status', 'in_progress',
          '--description', 'Rendered deterministic views',
          '--files', 'Created:src/lib/event-renderer.js'
        ],
        dir
      ).status,
      0
    );

    const r1 = runCli(['render', '--root', root, '--json'], dir);
    assert.equal(r1.status, 0, r1.stderr);
    const snap1 = {
      tasks: readFileSync(join(root, 'tasks.md'), 'utf8'),
      session: readFileSync(join(root, 'session_cache.md'), 'utf8'),
      edits: readFileSync(join(root, 'edit_history.md'), 'utf8')
    };

    assert.ok(snap1.tasks.startsWith(GENERATED_HEADER));
    assert.ok(snap1.session.startsWith(GENERATED_HEADER));
    assert.ok(snap1.edits.startsWith(GENERATED_HEADER));
    assert.match(snap1.tasks, /\| T31 \| One-Way Renderer \| in_progress \| HIGH \|.*\[Details\]\(tasks\/T31\.md\)/);
    assert.match(snap1.edits, /Rendered deterministic views/);

    // Per-task and per-session views are rendered and linked in canonical text-based format
    const taskDetail = readFileSync(join(root, 'tasks', 'T31.md'), 'utf8');
    assert.ok(taskDetail.startsWith(GENERATED_HEADER));
    assert.match(taskDetail, /# T31: One-Way Renderer/);
    assert.match(taskDetail, /\*\*Status:\*\* 🔄 IN PROGRESS/);
    assert.match(taskDetail, /## Progress Tracking/);
    assert.match(taskDetail, /Rendered deterministic views/);
    assert.match(taskDetail, /src\/lib\/event-renderer\.js/);
    const sessionLinkMatch = snap1.session.match(/\*\*Latest Session File\*\*: \[(sessions\/[^\]]+\.md)\]/);
    assert.ok(sessionLinkMatch, 'expected Latest Session File link in session_cache.md');
    const sessionDetail = readFileSync(join(root, sessionLinkMatch[1]), 'utf8');
    assert.ok(sessionDetail.startsWith(GENERATED_HEADER));
    assert.match(sessionDetail, /## Focus Task\nT31: One-Way Renderer/);
    assert.match(sessionDetail, /## Work Completed/);
    assert.match(sessionDetail, /Rendered deterministic views/);

    // Re-render and verify byte-for-byte determinism
    const r2 = runCli(['render', '--root', root, '--json'], dir);
    assert.equal(r2.status, 0, r2.stderr);
    assert.equal(readFileSync(join(root, 'tasks.md'), 'utf8'), snap1.tasks);
    assert.equal(readFileSync(join(root, 'session_cache.md'), 'utf8'), snap1.session);
    assert.equal(readFileSync(join(root, 'edit_history.md'), 'utf8'), snap1.edits);
    assert.equal(readFileSync(join(root, 'tasks', 'T31.md'), 'utf8'), taskDetail);
    assert.equal(readFileSync(join(root, sessionLinkMatch[1]), 'utf8'), sessionDetail);

    // Knowledge docs remain untouched
    assert.equal(readFileSync(activeContextPath, 'utf8'), '# Hand-edited Active Context\nDo not touch.\n');
    assert.equal(readFileSync(techContextPath, 'utf8'), '# Hand-edited Tech Context\nDo not touch.\n');
    assert.equal(readFileSync(planPath, 'utf8'), '# Hand-edited Plan\nDo not touch.\n');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('T31c: mb render protects hand-maintained files, separates paused/cancelled tasks, preserves handoff focus, and sorts edits newest-first', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mb-t31c-guard-handoff-'));
  try {
    const root = join(dir, 'memory-bank');
    mkdirSync(root, { recursive: true });
    const handEditedTasks = '# Hand-Edited Tasks\nDo not overwrite!\n';
    writeFileSync(join(root, 'tasks.md'), handEditedTasks, 'utf8');

    assert.equal(
      runCli(['record', '--root', root, '--task', 'T1', '--title', 'Active Task', '--status', 'in_progress', '--description', 'First edit'], dir).status,
      0
    );
    assert.equal(
      runCli(['record', '--root', root, '--task', 'T2', '--title', 'Paused Task', '--status', 'paused', '--description', 'Paused work'], dir).status,
      0
    );
    assert.equal(
      runCli(['record', '--root', root, '--task', 'T3', '--title', 'Cancelled Task', '--status', 'cancelled', '--description', 'Cancelled work'], dir).status,
      0
    );
    assert.equal(
      runCli(
        [
          'handoff',
          '--root', root,
          '--focus', 'T1',
          '--summary', 'Continue T1 after admin update',
          '--next', 'Run parameter sweep',
          '--open-question', 'Check boundary condition',
          '--ref', 'implementation-details/sweep.md'
        ],
        dir
      ).status,
      0
    );
    // Trailing META-1 edit must not overwrite Current Focus Task from handoff
    assert.equal(
      runCli(['record', '--root', root, '--task', 'META-1', '--title', 'Housekeeping', '--status', 'in_progress', '--description', 'Updated tracking'], dir).status,
      0
    );

    // Bare render refuses to overwrite hand-edited tasks.md and leaves directory clean
    const blocked = runCli(['render', '--root', root], dir);
    assert.equal(blocked.status, 1);
    assert.match(blocked.stderr, /Refusing to overwrite hand-maintained file/);
    assert.equal(readFileSync(join(root, 'tasks.md'), 'utf8'), handEditedTasks);

    // Rendering into --out succeeds
    const outDir = join(dir, 'generated');
    const ok = runCli(['render', '--root', root, '--out', outDir], dir);
    assert.equal(ok.status, 0, ok.stderr);

    const sessionMd = readFileSync(join(outDir, 'session_cache.md'), 'utf8');
    assert.match(sessionMd, /\*\*Current Focus Task\*\*: T1/);
    assert.match(sessionMd, /\*\*Latest Activity\*\*:.*\[META-1\] — Updated tracking/);
    assert.match(sessionMd, /## Session Handoff/);
    assert.match(sessionMd, /- Run parameter sweep/);
    assert.match(sessionMd, /- Check boundary condition/);
    assert.match(sessionMd, /## Paused Tasks[\s\S]*\*\*T2\*\*/);
    const activeSection = sessionMd.split('## Active Tasks')[1].split('## Paused Tasks')[0];
    assert.match(activeSection, /\*\*T1\*\*/);
    assert.doesNotMatch(activeSection, /\*\*T2\*\*/);
    assert.doesNotMatch(activeSection, /\*\*T3\*\*/);

    // Edit history is newest-first (Updated tracking appears before First edit)
    const editsMd = readFileSync(join(outDir, 'edit_history.md'), 'utf8');
    assert.ok(editsMd.indexOf('Updated tracking') < editsMd.indexOf('First edit'));

    // Explicit --force overrides the guard
    const forced = runCli(['render', '--root', root, '--force'], dir);
    assert.equal(forced.status, 0, forced.stderr);
    assert.ok(readFileSync(join(root, 'tasks.md'), 'utf8').startsWith(GENERATED_HEADER));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
