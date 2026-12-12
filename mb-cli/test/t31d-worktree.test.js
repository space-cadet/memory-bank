import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const cli = resolve('src/index.js');

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

function runCli(args, cwd) {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd,
    encoding: 'utf8'
  });
}

function setupRepoWithWorktrees() {
  const base = mkdtempSync(join(tmpdir(), 'mb-t31d-worktree-'));
  const mainRepo = join(base, 'repo');
  const wtA = join(base, 'wt-a');
  const wtB = join(base, 'wt-b');

  git(['init', '-b', 'main', mainRepo], base);
  git(['config', 'user.email', 'test@example.com'], mainRepo);
  git(['config', 'user.name', 'Test Agent'], mainRepo);

  writeFileSync(join(mainRepo, '.gitignore'), 'memory-bank/.cache/\n', 'utf8');
  assert.equal(
    runCli(['record', '--create', '--task', 'T31', '--status', 'in_progress', '--priority', 'HIGH', '--description', 'Initial seed'], mainRepo).status,
    0
  );
  // Build local cache to verify .gitignore keeps it untracked
  assert.equal(runCli(['index'], mainRepo).status, 0);

  git(['add', '.'], mainRepo);
  git(['commit', '-m', 'seed memory-bank events'], mainRepo);

  // Ensure .cache/index.sqlite is NOT tracked by git
  const tracked = git(['ls-files'], mainRepo);
  assert.ok(!tracked.includes('.cache/index.sqlite'), 'index.sqlite must remain gitignored');

  git(['worktree', 'add', '-b', 'agent-a', wtA, 'main'], mainRepo);
  git(['worktree', 'add', '-b', 'agent-b', wtB, 'main'], mainRepo);

  return { base, mainRepo, wtA, wtB };
}

test('T31d: two concurrent Git worktrees converge on independent updates with zero merge conflicts', () => {
  const { base, mainRepo, wtA, wtB } = setupRepoWithWorktrees();
  try {
    // Worktree A updates T31 title and records an edit
    assert.equal(
      runCli(['record', '--task', 'T31', '--title', 'Worktree A Title', '--description', 'Agent A work', '--actor', 'agent-a'], wtA).status,
      0
    );
    git(['add', 'memory-bank/events'], wtA);
    git(['commit', '-m', 'agent-a update'], wtA);

    // Worktree B creates T32 and records an edit
    assert.equal(
      runCli(['record', '--task', 'T32', '--title', 'Worktree B Task', '--status', 'completed', '--description', 'Agent B work', '--actor', 'agent-b'], wtB).status,
      0
    );
    git(['add', 'memory-bank/events'], wtB);
    git(['commit', '-m', 'agent-b update'], wtB);

    // Merge both branches into main without any Git conflicts
    git(['merge', '--no-edit', 'agent-a'], mainRepo);
    git(['merge', '--no-edit', 'agent-b'], mainRepo);

    // Verify converged state and FTS5 search
    const statusRes = runCli(['status', '--json'], mainRepo);
    assert.equal(statusRes.status, 0, statusRes.stderr);
    const status = JSON.parse(statusRes.stdout);
    assert.equal(status.conflicts.length, 0);
    assert.equal(status.tasks.length, 2);

    const t31 = status.tasks.find((t) => t.id === 'T31');
    const t32 = status.tasks.find((t) => t.id === 'T32');
    assert.equal(t31.fields.title.value, 'Worktree A Title');
    assert.equal(t31.fields.status.value, 'in_progress');
    assert.equal(t32.fields.status.value, 'completed');

    const renderRes = runCli(['render'], mainRepo);
    assert.equal(renderRes.status, 0, renderRes.stderr);
    const tasksMd = readFileSync(join(mainRepo, 'memory-bank', 'tasks.md'), 'utf8');
    assert.match(tasksMd, /Worktree A Title/);
    assert.match(tasksMd, /Worktree B Task/);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('T31d: two concurrent Git worktrees editing the same field merge cleanly in Git and surface an explicit conflict on replay', () => {
  const { base, mainRepo, wtA, wtB } = setupRepoWithWorktrees();
  try {
    // Both worktrees update T31.status from version 1 concurrently
    assert.equal(
      runCli(['event', 'add', '--type', 'task', '--id', 'T31', '--field', 'status', '--value', 'completed', '--expected-version', '1', '--actor', 'agent-a'], wtA).status,
      0
    );
    git(['add', 'memory-bank/events'], wtA);
    git(['commit', '-m', 'agent-a completes T31'], wtA);

    assert.equal(
      runCli(['event', 'add', '--type', 'task', '--id', 'T31', '--field', 'status', '--value', 'paused', '--expected-version', '1', '--actor', 'agent-b'], wtB).status,
      0
    );
    git(['add', 'memory-bank/events'], wtB);
    git(['commit', '-m', 'agent-b pauses T31'], wtB);

    // Git merges both immutable event files cleanly
    git(['merge', '--no-edit', 'agent-a'], mainRepo);
    git(['merge', '--no-edit', 'agent-b'], mainRepo);

    // Replay/index surfaces the exact same-field conflict
    const statusRes = runCli(['status', '--json'], mainRepo);
    assert.equal(statusRes.status, 0, statusRes.stderr);
    const status = JSON.parse(statusRes.stdout);
    assert.equal(status.conflicts.length, 1);
    assert.equal(status.conflicts[0].state_key, 'task:T31:status');
    assert.equal(status.conflicts[0].expected_version, 1);
    assert.equal(status.conflicts[0].actual_version, 2);

    // Renderer also surfaces the conflict in tasks.md
    assert.equal(runCli(['render'], mainRepo).status, 0);
    const tasksMd = readFileSync(join(mainRepo, 'memory-bank', 'tasks.md'), 'utf8');
    assert.match(tasksMd, /## Unresolved Conflicts/);
    assert.match(tasksMd, /task:T31:status/);

    // mb doctor fails while conflict is unresolved
    const docBefore = runCli(['doctor', '--json'], mainRepo);
    assert.equal(docBefore.status, 1);
    assert.equal(JSON.parse(docBefore.stdout).conflictCount, 1);

    // Resolve conflict cleanly via mb resolve --accept-attempted --render
    const conflictEventId = status.conflicts[0].event_id;
    const resolvedRes = runCli(
      ['resolve', '--event', conflictEventId, '--accept-attempted', '--note', 'Adopt worktree B pause', '--render', '--json'],
      mainRepo
    );
    assert.equal(resolvedRes.status, 0, resolvedRes.stderr);
    const resolvedPayload = JSON.parse(resolvedRes.stdout);
    assert.equal(resolvedPayload.remainingConflicts, 0);

    // Status and rendered tasks.md reflect zero conflicts and the resolved value
    const statusAfter = JSON.parse(runCli(['status', '--json'], mainRepo).stdout);
    assert.equal(statusAfter.conflicts.length, 0);
    const t31After = statusAfter.tasks.find((t) => t.id === 'T31');
    assert.equal(t31After.fields.status.value, 'paused');

    const tasksAfter = readFileSync(join(mainRepo, 'memory-bank', 'tasks.md'), 'utf8');
    assert.doesNotMatch(tasksAfter, /## Unresolved Conflicts/);

    // mb doctor --strict now passes completely
    const docAfter = runCli(['doctor', '--strict', '--json'], mainRepo);
    assert.equal(docAfter.status, 0, docAfter.stdout + docAfter.stderr);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
