import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const cli = resolve('src/index.js');

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

function runCli(args, cwd, input = '') {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd,
    encoding: 'utf8',
    input
  });
}

test('T31 root-resolver: commands work from deeply nested Git subdirectories without creating stray folders', () => {
  const base = mkdtempSync(join(tmpdir(), 'mb-t31f-subdir-'));
  try {
    const repo = join(base, 'repo');
    const nested = join(repo, 'src', 'components', 'ui');
    mkdirSync(nested, { recursive: true });
    mkdirSync(join(repo, 'memory-bank', 'tasks'), { recursive: true });
    git(['init', '-b', 'main'], repo);

    writeFileSync(
      join(repo, 'memory-bank', 'tasks', 'T7.md'),
      '# T7: Subdir Test\n**Status:** in_progress\n',
      'utf8'
    );

    // Run import, status, query, and record from deeply nested src/components/ui/
    const imp = runCli(['import', '--yes', '--json'], nested);
    assert.equal(imp.status, 0, imp.stderr);
    assert.equal(JSON.parse(imp.stdout).tasksSeeded, 1);

    const rec = runCli(['record', '--task', 'T7', '--description', 'Recorded from nested subdir', '--json'], nested);
    assert.equal(rec.status, 0, rec.stderr);

    const st = runCli(['status', '--json'], nested);
    assert.equal(st.status, 0, st.stderr);
    assert.equal(JSON.parse(st.stdout).tasks.length, 1);

    const q = runCli(['query', '--search', 'nested', '--json'], nested);
    assert.equal(q.status, 0, q.stderr);
    assert.equal(JSON.parse(q.stdout).matches.length, 1);

    // Zero stray memory-bank/ directories created in subdirectories
    assert.ok(!existsSync(join(nested, 'memory-bank')));
    assert.ok(!existsSync(join(repo, 'src', 'memory-bank')));
    assert.ok(existsSync(join(repo, 'memory-bank', 'events')));
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('T31 root-resolver: stops at .git boundary and never escapes to an ancestor memory-bank/', () => {
  const base = mkdtempSync(join(tmpdir(), 'mb-t31f-git-boundary-'));
  try {
    // Ancestor workspace has its own memory-bank/
    mkdirSync(join(base, 'memory-bank', 'events'), { recursive: true });

    // Child Git repo does NOT have memory-bank/ yet
    const childRepo = join(base, 'new-app');
    const childSubdir = join(childRepo, 'src');
    mkdirSync(childSubdir, { recursive: true });
    git(['init', '-b', 'main'], childRepo);

    // Status and record must fail cleanly instead of escaping to base/memory-bank/
    const st = runCli(['status'], childSubdir);
    assert.equal(st.status, 1);
    assert.match(st.stderr, /No memory-bank\/ directory found at Git root/);

    const rec = runCli(['record', '--task', 'T1', '--description', 'Should not escape'], childSubdir);
    assert.equal(rec.status, 1);
    assert.match(rec.stderr, /No memory-bank\/ directory found at Git root/);
    assert.ok(!existsSync(join(childSubdir, 'memory-bank')));

    // With --create from subdir, creates at Git root (childRepo/memory-bank/), NOT childSubdir/memory-bank/
    const recCreate = runCli(['record', '--create', '--task', 'T1', '--description', 'Created at git root'], childSubdir);
    assert.equal(recCreate.status, 0, recCreate.stderr);
    assert.ok(existsSync(join(childRepo, 'memory-bank', 'events')));
    assert.ok(!existsSync(join(childSubdir, 'memory-bank')));
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('T31 root-resolver: outside any Git repo (e.g. ~/code/) does not scan children or parents', () => {
  const codeDir = mkdtempSync(join(tmpdir(), 'mb-t31f-code-dir-'));
  try {
    // Multiple sibling repos inside codeDir each have memory-bank/
    mkdirSync(join(codeDir, 'repo-a', 'memory-bank'), { recursive: true });
    mkdirSync(join(codeDir, 'repo-b', 'memory-bank'), { recursive: true });

    const st = runCli(['status'], codeDir);
    assert.equal(st.status, 1);
    assert.match(st.stderr, /No memory-bank\/ directory found/);
    assert.ok(!existsSync(join(codeDir, 'memory-bank')));

    const imp = runCli(['import'], codeDir, 'yes\n');
    assert.equal(imp.status, 1);
    assert.match(imp.stderr, /No memory-bank\/ directory found/);
  } finally {
    rmSync(codeDir, { recursive: true, force: true });
  }
});

test('T31 root-resolver: works from a subdirectory inside a git worktree (.git file)', () => {
  const base = mkdtempSync(join(tmpdir(), 'mb-t31f-wt-subdir-'));
  try {
    const mainRepo = join(base, 'repo');
    const wt = join(base, 'wt-1');
    mkdirSync(join(mainRepo, 'memory-bank'), { recursive: true });
    mkdirSync(join(mainRepo, 'packages', 'web'), { recursive: true });
    git(['init', '-b', 'main'], mainRepo);
    git(['config', 'user.email', 'test@example.com'], mainRepo);
    git(['config', 'user.name', 'Test'], mainRepo);
    writeFileSync(join(mainRepo, 'packages', 'web', 'index.js'), '// web\n', 'utf8');
    assert.equal(runCli(['record', '--task', 'T9', '--description', 'Seed'], mainRepo).status, 0);
    git(['add', '.'], mainRepo);
    git(['commit', '-m', 'init'], mainRepo);

    git(['worktree', 'add', '-b', 'feat-wt', wt, 'main'], mainRepo);
    const wtSubdir = join(wt, 'packages', 'web');

    const st = runCli(['status', '--json'], wtSubdir);
    assert.equal(st.status, 0, st.stderr);
    assert.equal(JSON.parse(st.stdout).recentEdits.length, 1);
    assert.ok(!existsSync(join(wtSubdir, 'memory-bank')));
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
