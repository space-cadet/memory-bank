import { execFileSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { resolveStateEvents } from './event-state.js';
import { buildRenderedViews, GENERATED_HEADER } from './event-renderer.js';
import { checkIndexFreshness, defaultIndexPath } from './sqlite-index.js';
import { isCanonicalTaskPriority, isCanonicalTaskStatus } from './event-validators.js';

async function collectEventFilePaths(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  const files = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectEventFilePaths(fullPath)));
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      files.push(fullPath);
    }
  }
  return files;
}

function findGitRoot(root) {
  const candidates = [resolve(root), dirname(resolve(root)), process.cwd()];
  for (const cwd of candidates) {
    if (!existsSync(cwd)) continue;
    try {
      const top = execFileSync('git', ['rev-parse', '--show-toplevel'], {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore']
      }).trim();
      if (top) return top;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

function checkGitIgnore(gitRoot, rootDir, targetPath) {
  let canonicalGitRoot = gitRoot;
  let canonicalTarget = targetPath;
  try {
    canonicalGitRoot = realpathSync(gitRoot);
    const canonicalRoot = existsSync(rootDir) ? realpathSync(rootDir) : rootDir;
    canonicalTarget = resolve(canonicalRoot, relative(rootDir, targetPath));
  } catch {
    // Fall back to resolved paths
  }
  const rel = relative(canonicalGitRoot, canonicalTarget);
  if (rel.startsWith('..')) return { applicable: false };
  try {
    execFileSync('git', ['check-ignore', '-q', rel], {
      cwd: canonicalGitRoot,
      stdio: 'ignore'
    });
    return { applicable: true, ignored: true, path: rel, gitRoot: canonicalGitRoot };
  } catch (error) {
    // Exit status 1 means not ignored
    if (error.status === 1) return { applicable: true, ignored: false, path: rel, gitRoot: canonicalGitRoot };
    return { applicable: false };
  }
}

export async function runDoctor({ root, outDir, dbPath }) {
  const resolvedRoot = resolve(root);
  const targetOutDir = outDir ? resolve(outDir) : resolvedRoot;
  const eventsDir = resolve(resolvedRoot, 'events');
  const checks = [];

  // 1. Events directory & JSON/schema validation
  const eventFiles = await collectEventFilePaths(eventsDir);
  if (!existsSync(eventsDir)) {
    checks.push({
      id: 'events_dir',
      status: 'fail',
      message: `Missing events/ directory at ${eventsDir}`
    });
  } else {
    checks.push({
      id: 'events_dir',
      status: 'pass',
      message: `Found ${eventFiles.length} event file(s) in ${eventsDir}`
    });
  }

  const events = [];
  const corruptFiles = [];
  const schemaErrors = [];
  const nonCanonicalWarnings = [];
  const seenIds = new Set();
  const duplicateIds = [];

  for (const filePath of eventFiles) {
    let parsed;
    try {
      parsed = JSON.parse(await readFile(filePath, 'utf8'));
    } catch (error) {
      corruptFiles.push({ path: filePath, error: error.message });
      continue;
    }
    if (!parsed || typeof parsed !== 'object' || !parsed.event_id || !parsed.kind) {
      schemaErrors.push({ path: filePath, error: 'Missing required event_id or kind' });
      continue;
    }
    if (seenIds.has(parsed.event_id)) {
      duplicateIds.push(parsed.event_id);
    } else {
      seenIds.add(parsed.event_id);
    }
    if (parsed.kind === 'state.set' && parsed.entity?.type === 'task') {
      if (parsed.data?.field === 'status' && !isCanonicalTaskStatus(parsed.data?.value)) {
        nonCanonicalWarnings.push(
          `${parsed.event_id}: task:${parsed.entity.id}.status = "${parsed.data?.value}"`
        );
      }
      if (parsed.data?.field === 'priority' && !isCanonicalTaskPriority(parsed.data?.value)) {
        nonCanonicalWarnings.push(
          `${parsed.event_id}: task:${parsed.entity.id}.priority = "${parsed.data?.value}"`
        );
      }
    }
    events.push(parsed);
  }

  if (corruptFiles.length > 0 || schemaErrors.length > 0 || duplicateIds.length > 0) {
    checks.push({
      id: 'event_integrity',
      status: 'fail',
      message: `Event integrity issues: ${corruptFiles.length} corrupt JSON, ${schemaErrors.length} schema error(s), ${duplicateIds.length} duplicate ID(s)`,
      details: { corruptFiles, schemaErrors, duplicateIds }
    });
  } else if (nonCanonicalWarnings.length > 0) {
    checks.push({
      id: 'event_integrity',
      status: 'warn',
      message: `${nonCanonicalWarnings.length} non-canonical task status/priority value(s) in history`,
      details: nonCanonicalWarnings
    });
  } else {
    checks.push({
      id: 'event_integrity',
      status: 'pass',
      message: `All ${events.length} event(s) valid with canonical task fields`
    });
  }

  // 2. Unresolved conflicts
  const resolved = resolveStateEvents(events);
  if (resolved.conflicts.length > 0) {
    checks.push({
      id: 'conflicts',
      status: 'fail',
      message: `${resolved.conflicts.length} unresolved conflict(s); run \`mb resolve --event <id> ...\``,
      details: resolved.conflicts
    });
  } else {
    checks.push({
      id: 'conflicts',
      status: 'pass',
      message: 'Zero unresolved conflicts'
    });
  }

  // 3. Git ignore check for disposable .cache/
  const gitRoot = findGitRoot(resolvedRoot);
  if (gitRoot) {
    const cacheProbe = dbPath ? resolve(dbPath) : defaultIndexPath(resolvedRoot);
    const ignoreCheck = checkGitIgnore(gitRoot, resolvedRoot, cacheProbe);
    if (ignoreCheck.applicable) {
      const cacheDirRel = dirname(ignoreCheck.path);
      checks.push({
        id: 'gitignore',
        status: ignoreCheck.ignored ? 'pass' : 'warn',
        message: ignoreCheck.ignored
          ? `Disposable index path (${ignoreCheck.path}) is gitignored`
          : `Disposable index path (${ignoreCheck.path}) is NOT gitignored; add ${cacheDirRel}/ to .gitignore`
      });
    }
  }

  // 4. Local SQLite index freshness
  if (corruptFiles.length > 0) {
    checks.push({
      id: 'sqlite_index',
      status: 'warn',
      message: 'Skipped index freshness check due to corrupt event JSON file(s)'
    });
  } else {
    const freshness = await checkIndexFreshness({ root: resolvedRoot, dbPath });
    checks.push({
      id: 'sqlite_index',
      status: freshness.fresh ? 'pass' : 'warn',
      message: freshness.fresh
        ? `Local SQLite index is up-to-date (${freshness.dbPath})`
        : `Local SQLite index is ${freshness.reason} (${freshness.dbPath}); run \`mb index\``
    });
  }

  // 5. Rendered Markdown view status
  const expectedViews = buildRenderedViews(resolved);
  const viewStates = [];
  let hasStale = false;
  let hasMissing = false;
  for (const view of expectedViews) {
    const filePath = join(targetOutDir, view.name);
    try {
      const existing = await readFile(filePath, 'utf8');
      if (!existing.replace(/^\uFEFF/, '').trimStart().startsWith(GENERATED_HEADER)) {
        viewStates.push({ name: view.name, state: 'hand_maintained' });
      } else if (existing === view.content) {
        viewStates.push({ name: view.name, state: 'up_to_date' });
      } else {
        hasStale = true;
        viewStates.push({ name: view.name, state: 'stale' });
      }
    } catch (error) {
      if (error.code === 'ENOENT') {
        hasMissing = true;
        viewStates.push({ name: view.name, state: 'missing' });
      } else {
        throw error;
      }
    }
  }

  const nonOkViews = viewStates.filter((v) => v.state !== 'up_to_date');
  const viewSummary =
    viewStates.length <= 5
      ? viewStates.map((v) => `${v.name}=${v.state}`).join(', ')
      : nonOkViews.length === 0
        ? `${viewStates.length} views up_to_date`
        : `${viewStates.length - nonOkViews.length}/${viewStates.length} up_to_date; attention: ${nonOkViews.slice(0, 8).map((v) => `${v.name}=${v.state}`).join(', ')}${nonOkViews.length > 8 ? ` (+${nonOkViews.length - 8} more)` : ''}`;

  if (hasStale || hasMissing) {
    checks.push({
      id: 'rendered_views',
      status: 'warn',
      message: `Rendered views in ${targetOutDir}: ${viewSummary}`,
      details: viewStates
    });
  } else {
    checks.push({
      id: 'rendered_views',
      status: 'pass',
      message: `Views in ${targetOutDir}: ${viewSummary}`,
      details: viewStates
    });
  }

  const summary = {
    pass: checks.filter((c) => c.status === 'pass').length,
    warn: checks.filter((c) => c.status === 'warn').length,
    fail: checks.filter((c) => c.status === 'fail').length
  };

  return {
    root: resolvedRoot,
    outDir: targetOutDir,
    eventCount: events.length,
    taskCount: Object.keys(resolved.entities.task ?? {}).length,
    conflictCount: resolved.conflicts.length,
    summary,
    ok: summary.fail === 0,
    checks
  };
}
