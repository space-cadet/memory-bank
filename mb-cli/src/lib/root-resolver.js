import { existsSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

/**
 * Walk upward from startDir looking for a Git repository or worktree boundary (.git).
 * Works for both regular repositories (.git directory) and worktrees (.git file).
 */
export function findGitRoot(startDir = process.cwd()) {
  let current = resolve(startDir);
  while (true) {
    if (existsSync(join(current, '.git'))) {
      return current;
    }
    const parent = dirname(current);
    if (parent === current) {
      return null;
    }
    current = parent;
  }
}

function isDirectory(dirPath) {
  try {
    return statSync(dirPath).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Resolve the Memory Bank root directory using Git-bounded rules:
 * 1. Explicit --root <dir> is always used directly.
 * 2. Inside a Git repo/worktree: checks ONLY <git-root>/memory-bank (never escapes above .git).
 * 3. Outside any Git repo: checks ONLY ./memory-bank in cwd (or cwd/parent if already inside memory-bank/),
 *    never walking upward to unrelated ancestors or scanning child directories.
 */
export function resolveMemoryBankRoot({
  rootOption,
  cwd = process.cwd(),
  requireExisting = true
} = {}) {
  const resolvedCwd = resolve(cwd);
  const gitRoot = findGitRoot(resolvedCwd);

  if (rootOption !== undefined && rootOption !== null && String(rootOption).trim() !== '') {
    const explicitRoot = resolve(resolvedCwd, String(rootOption));
    if (requireExisting && !isDirectory(explicitRoot)) {
      throw new Error(`Memory Bank directory not found: ${explicitRoot}`);
    }
    return { root: explicitRoot, explicit: true, gitRoot };
  }

  if (gitRoot) {
    const candidate = join(gitRoot, 'memory-bank');
    if (requireExisting && !isDirectory(candidate)) {
      throw new Error(
        `No memory-bank/ directory found at Git root (${gitRoot}). Run "mb init", pass --create, or specify --root <dir>.`
      );
    }
    return { root: candidate, explicit: false, gitRoot };
  }

  // Outside a Git repo: no arbitrary upward or downward scanning.
  // Only recognize cwd itself if already inside memory-bank/ or a direct child of memory-bank/.
  let candidate;
  if (basename(resolvedCwd) === 'memory-bank') {
    candidate = resolvedCwd;
  } else if (basename(dirname(resolvedCwd)) === 'memory-bank') {
    candidate = dirname(resolvedCwd);
  } else {
    candidate = join(resolvedCwd, 'memory-bank');
  }

  if (requireExisting && !isDirectory(candidate)) {
    throw new Error(
      `No memory-bank/ directory found in ${resolvedCwd}. Run "mb init", pass --create, or specify --root <dir>.`
    );
  }

  return { root: candidate, explicit: false, gitRoot: null };
}
