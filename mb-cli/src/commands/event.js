import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { generateEventId, readAllEvents, writeImmutableEvent } from '../lib/event-store.js';
import { getCurrentVersion, parseStateKey, resolveStateEvents, stateKeyFor } from '../lib/event-state.js';
import { renderMarkdownViews } from '../lib/event-renderer.js';
import { ensureIndex, getIndexStatus } from '../lib/sqlite-index.js';
import { resolveMemoryBankRoot } from '../lib/root-resolver.js';
import {
  validateFieldValue,
  validateNonEmpty,
  validatePeriod,
  validateTaskPriority,
  validateTaskStatus
} from '../lib/event-validators.js';

function collectOption(value, previous) {
  return [...previous, value];
}

function defaultLocalPeriod(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

function collectGitFiles(root) {
  const candidates = [process.cwd(), dirname(resolve(root))];
  let gitRoot = null;
  for (const cwd of candidates) {
    try {
      gitRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore']
      }).trim();
      if (gitRoot) break;
    } catch {
      // Try next candidate
    }
  }
  if (!gitRoot) {
    throw new Error('--from-git requires a Git repository.');
  }

  const raw = execFileSync('git', ['status', '--porcelain=v1', '-uall'], {
    cwd: gitRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });

  const results = [];
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.length < 4) continue;
    const code = line.slice(0, 2);
    let filePath = line.slice(3).trim();
    if (filePath.includes(' -> ')) {
      filePath = filePath.split(' -> ').pop().trim();
    }
    if (filePath.startsWith('"') && filePath.endsWith('"')) {
      filePath = filePath.slice(1, -1);
    }
    // Skip internal event store, disposable SQLite cache, and macOS Finder metadata
    if (
      /(?:^|\/)(?:events|\.cache)(?:\/|$)/.test(filePath) ||
      /(?:^|\/)\.DS_Store$/.test(filePath) ||
      filePath.startsWith('memory-bank-events/')
    ) {
      continue;
    }
    let action = 'Modified';
    if (code === '??' || code.includes('A')) action = 'Created';
    else if (code.includes('D')) action = 'Deleted';
    else if (code.includes('R')) action = 'Renamed';
    results.push({ action, path: filePath });
  }
  return results;
}

function mergeFileLists(gitFiles, explicitFiles) {
  const byPath = new Map();
  for (const entry of gitFiles) byPath.set(entry.path, entry);
  for (const entry of explicitFiles) byPath.set(entry.path, entry);
  return [...byPath.values()];
}

function parseFilesOption(filesStr) {
  if (!filesStr) return [];
  return filesStr
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const idx = entry.indexOf(':');
      if (idx === -1) return { action: 'Modified', path: entry };
      return { action: entry.slice(0, idx).trim(), path: entry.slice(idx + 1).trim() };
    });
}

function parseExpectedVersion(raw) {
  if (raw === undefined || raw === null) return undefined;
  const parsed = Number.parseInt(String(raw), 10);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`Invalid --expected-version: ${raw}`);
  }
  return parsed;
}

async function recordWorkEvents({
  root,
  task,
  description,
  title,
  summary,
  dependsOn,
  priority,
  status,
  period,
  filesStr,
  fromGit = false,
  expectedStatusVersion,
  actor
}) {
  const taskId = validateNonEmpty('Task ID', task);
  const desc = validateNonEmpty('Description', description);
  const validatedPeriod = validatePeriod(period || defaultLocalPeriod());
  const explicitFiles = parseFilesOption(filesStr);
  const gitFiles = fromGit ? collectGitFiles(root) : [];
  const files = mergeFileLists(gitFiles, explicitFiles);

  const fieldUpdates = [];
  if (title !== undefined) {
    fieldUpdates.push({ field: 'title', value: validateNonEmpty('Task title', title) });
  }
  if (summary !== undefined) {
    fieldUpdates.push({ field: 'summary', value: validateNonEmpty('Task summary', summary) });
  }
  if (dependsOn !== undefined) {
    fieldUpdates.push({ field: 'depends_on', value: String(dependsOn).trim() });
  }
  if (priority !== undefined) {
    fieldUpdates.push({ field: 'priority', value: validateTaskPriority(priority) });
  }
  if (status !== undefined) {
    fieldUpdates.push({
      field: 'status',
      value: validateTaskStatus(status),
      expected: parseExpectedVersion(expectedStatusVersion)
    });
  }

  const existingEvents = await readAllEvents(root);
  for (const update of fieldUpdates) {
    const actual = getCurrentVersion(existingEvents, 'task', taskId, update.field);
    const expected = update.expected ?? actual;
    if (expected !== actual) {
      const err = new Error(
        `Version conflict on ${stateKeyFor('task', taskId, update.field)}: expected_version=${expected}, actual_version=${actual}`
      );
      err.code = 'VersionConflict';
      err.payload = {
        error: 'VersionConflict',
        key: stateKeyFor('task', taskId, update.field),
        expected_version: expected,
        actual_version: actual
      };
      throw err;
    }
    update.resolvedExpected = expected;
  }

  const now = new Date().toISOString();
  const written = [];
  for (const update of fieldUpdates) {
    const event = {
      schema_version: 1,
      event_id: generateEventId(),
      kind: 'state.set',
      occurred_at: now,
      actor,
      entity: { type: 'task', id: taskId },
      expected_version: update.resolvedExpected,
      data: { field: update.field, value: update.value }
    };
    const res = await writeImmutableEvent({ root, event });
    written.push({ ...res, event });
  }

  const editEvent = {
    schema_version: 1,
    event_id: generateEventId(),
    kind: 'record.edit',
    occurred_at: now,
    actor,
    entity: { type: 'task', id: taskId },
    data: {
      task_id: taskId,
      description: desc,
      period: validatedPeriod,
      files
    }
  };
  const editRes = await writeImmutableEvent({ root, event: editEvent });
  written.push({ ...editRes, event: editEvent });
  return written;
}

async function writeHandoffEvent({
  root,
  focus,
  summary,
  period,
  next = [],
  openQuestions = [],
  references = [],
  actor
}) {
  const focusTask = focus ? validateNonEmpty('Focus task', focus) : null;
  const cleanSummary = summary ? validateNonEmpty('Handoff summary', summary) : null;
  const validatedPeriod = validatePeriod(period || defaultLocalPeriod());
  const cleanNext = next.map((item) => String(item ?? '').trim()).filter(Boolean);
  const cleanOpen = openQuestions.map((item) => String(item ?? '').trim()).filter(Boolean);
  const cleanRefs = references.map((item) => String(item ?? '').trim()).filter(Boolean);

  const hasPayload = Boolean(
    focusTask || cleanSummary || cleanNext.length > 0 || cleanOpen.length > 0 || cleanRefs.length > 0
  );
  if (!hasPayload) {
    throw new Error('Provide at least one of --focus, --summary, --next, --open-question, or --ref.');
  }

  const event = {
    schema_version: 1,
    event_id: generateEventId(),
    kind: 'session.handoff',
    occurred_at: new Date().toISOString(),
    actor,
    entity: { type: 'session', id: focusTask || 'latest' },
    data: {
      focus_task: focusTask,
      summary: cleanSummary,
      period: validatedPeriod,
      next: cleanNext,
      open_questions: cleanOpen,
      references: cleanRefs
    }
  };

  const result = await writeImmutableEvent({ root, event });
  return { ...result, event };
}

export function eventCommand(program) {
  const eventCmd = program
    .command('event')
    .description('Manage immutable Memory Bank events (T31 event store)');

  eventCmd
    .command('add')
    .description('Write an immutable state event with optimistic concurrency')
    .requiredOption('--type <entityType>', 'Entity type (e.g., task, session, decision)')
    .requiredOption('--id <entityId>', 'Entity ID (e.g., T31)')
    .requiredOption('--field <field>', 'Field name (e.g., status, title, priority)')
    .requiredOption('--value <value>', 'Field value')
    .option('--expected-version <n>', 'Expected current field version for optimistic concurrency')
    .option('--event-id <id>', 'Explicit event ID (defaults to generated sortable ULID)')
    .option('--actor <name>', 'Actor recording the event', process.env.USER || 'agent')
    .option('--root <dir>', 'Memory Bank root directory (auto-detects <git-root>/memory-bank if omitted)')
    .option('--create', 'Create memory-bank/ at the resolved project root if it does not exist yet')
    .option('--force-write', 'Write event even if expected_version does not match current state')
    .option('--json', 'Output JSON')
    .action(async (options) => {
      try {
        const entityType = validateNonEmpty('Entity type', options.type);
        const entityId = validateNonEmpty('Entity ID', options.id);
        const field = validateNonEmpty('Field', options.field);
        const value = validateFieldValue(entityType, field, options.value);

        const { root } = resolveMemoryBankRoot({
          rootOption: options.root,
          requireExisting: !options.create && !options.root
        });
        const existingEvents = await readAllEvents(root);
        const currentVersion = getCurrentVersion(existingEvents, entityType, entityId, field);
        const expectedVersion =
          options.expectedVersion !== undefined
            ? parseExpectedVersion(options.expectedVersion)
            : currentVersion;

        if (!options.forceWrite && expectedVersion !== currentVersion) {
          const key = stateKeyFor(entityType, entityId, field);
          const payload = {
            error: 'VersionConflict',
            key,
            expected_version: expectedVersion,
            actual_version: currentVersion
          };
          if (options.json) {
            console.error(JSON.stringify(payload));
          } else {
            console.error(
              `Version conflict on ${key}: expected_version=${expectedVersion}, actual_version=${currentVersion}`
            );
          }
          process.exitCode = 1;
          return;
        }

        const event = {
          schema_version: 1,
          event_id: options.eventId || generateEventId(),
          kind: 'state.set',
          occurred_at: new Date().toISOString(),
          actor: options.actor,
          entity: { type: entityType, id: entityId },
          expected_version: expectedVersion,
          data: { field, value }
        };

        const result = await writeImmutableEvent({ root, event });
        const output = { ...result, event };
        if (options.json) {
          console.log(JSON.stringify(output));
        } else {
          console.log(
            `${result.created ? 'Created' : 'Duplicate'} event ${event.event_id} (${entityType}:${entityId}.${field} -> v${expectedVersion + 1})`
          );
        }
      } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exitCode = 1;
      }
    });

  program
    .command('record')
    .description('Record a work entry and optional task field updates as immutable events')
    .requiredOption('--task <id>', 'Task ID (e.g., T31)')
    .requiredOption('--description <text>', 'Summary of work performed')
    .option('--status <status>', 'Update task status (e.g., in_progress, completed, paused)')
    .option('--title <title>', 'Update task title')
    .option('--summary <text>', 'Update task description/goal')
    .option('--depends-on <ids>', 'Update task dependencies (e.g., T28, T13)')
    .option('--priority <priority>', 'Update task priority (e.g., HIGH, MEDIUM, LOW)')
    .option('--files <list>', 'Comma-separated file changes: Action:path,Action:path')
    .option('--from-git', 'Auto-populate changed files from git status (excluding events/ and .cache/)')
    .option('--period <period>', 'Session period: morning, afternoon, evening, night (defaults to local time)')
    .option('--expected-status-version <n>', 'Expected version for task status field')
    .option('--actor <name>', 'Actor recording the work', process.env.USER || 'agent')
    .option('--root <dir>', 'Memory Bank root directory (auto-detects <git-root>/memory-bank if omitted)')
    .option('--create', 'Create memory-bank/ at the resolved project root if it does not exist yet')
    .option('--json', 'Output JSON')
    .action(async (options) => {
      try {
        const { root } = resolveMemoryBankRoot({
          rootOption: options.root,
          requireExisting: !options.create && !options.root
        });
        const written = await recordWorkEvents({
          root,
          task: options.task,
          description: options.description,
          title: options.title,
          summary: options.summary,
          dependsOn: options.dependsOn,
          priority: options.priority,
          status: options.status,
          period: options.period,
          filesStr: options.files,
          fromGit: Boolean(options.fromGit),
          expectedStatusVersion: options.expectedStatusVersion,
          actor: options.actor
        });

        if (options.json) {
          console.log(JSON.stringify({ written }));
        } else {
          console.log(`Recorded ${written.length} immutable event(s) for ${options.task}.`);
        }
      } catch (error) {
        if (error.code === 'VersionConflict' && options.json) {
          console.error(JSON.stringify(error.payload));
        } else {
          console.error(`Error: ${error.message}`);
        }
        process.exitCode = 1;
      }
    });

  program
    .command('handoff')
    .description('Record an explicit session.handoff event for next-session continuity')
    .option('--focus <taskId>', 'Next or current focus task ID (e.g., T34)')
    .option('--summary <text>', 'Short summary of current session state')
    .option('--period <period>', 'Session period: morning, afternoon, evening, night (defaults to local time)')
    .option('--next <item>', 'Next intended action (repeatable)', collectOption, [])
    .option('--open-question <item>', 'Open question or blocker (repeatable)', collectOption, [])
    .option('--ref <path>', 'Relevant knowledge doc or file path (repeatable)', collectOption, [])
    .option('--actor <name>', 'Actor recording the handoff', process.env.USER || 'agent')
    .option('--root <dir>', 'Memory Bank root directory (auto-detects <git-root>/memory-bank if omitted)')
    .option('--create', 'Create memory-bank/ at the resolved project root if it does not exist yet')
    .option('--json', 'Output JSON')
    .action(async (options) => {
      try {
        const { root } = resolveMemoryBankRoot({
          rootOption: options.root,
          requireExisting: !options.create && !options.root
        });
        const output = await writeHandoffEvent({
          root,
          focus: options.focus,
          summary: options.summary,
          period: options.period,
          next: options.next,
          openQuestions: options.openQuestion,
          references: options.ref,
          actor: options.actor
        });

        if (options.json) {
          console.log(JSON.stringify(output));
        } else {
          console.log(
            `Recorded session.handoff ${output.event.event_id}${output.event.data.focus_task ? ` (focus: ${output.event.data.focus_task})` : ''}.`
          );
        }
      } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exitCode = 1;
      }
    });

  program
    .command('close')
    .description('One-command session close: record work, optional handoff, refresh index, and safely render views')
    .requiredOption('--task <id>', 'Task ID (e.g., T31)')
    .requiredOption('--description <text>', 'Summary of work performed')
    .option('--status <status>', 'Update task status (pending, in_progress, paused, completed, cancelled)')
    .option('--title <title>', 'Update task title')
    .option('--summary <text>', 'Update task description/goal')
    .option('--depends-on <ids>', 'Update task dependencies (e.g., T28, T13)')
    .option('--priority <priority>', 'Update task priority (CRITICAL, HIGH, MEDIUM, LOW, P0-P3)')
    .option('--files <list>', 'Comma-separated file changes: Action:path,Action:path')
    .option('--from-git', 'Auto-populate changed files from git status (excluding events/ and .cache/)')
    .option('--period <period>', 'Session period: morning, afternoon, evening, night (defaults to local time)')
    .option('--expected-status-version <n>', 'Expected version for task status field')
    .option('--focus <taskId>', 'Handoff next/current focus task ID (records a session.handoff event)')
    .option('--handoff-summary <text>', 'Short handoff summary for next session')
    .option('--next <item>', 'Next intended action for handoff (repeatable)', collectOption, [])
    .option('--open-question <item>', 'Open question or blocker for handoff (repeatable)', collectOption, [])
    .option('--ref <path>', 'Relevant knowledge doc or file path for handoff (repeatable)', collectOption, [])
    .option('--out <dir>', 'Output directory for rendered Markdown views (defaults to --root)')
    .option('--no-render', 'Skip rendering Markdown views')
    .option('-f, --force', 'Overwrite existing Markdown files even if they lack the generated header')
    .option('--actor <name>', 'Actor recording the close', process.env.USER || 'agent')
    .option('--root <dir>', 'Memory Bank root directory (auto-detects <git-root>/memory-bank if omitted)')
    .option('--create', 'Create memory-bank/ at the resolved project root if it does not exist yet')
    .option('--json', 'Output JSON')
    .action(async (options) => {
      try {
        const { root } = resolveMemoryBankRoot({
          rootOption: options.root,
          requireExisting: !options.create && !options.root
        });

        const resolvedPeriod = validatePeriod(options.period || defaultLocalPeriod());
        const written = await recordWorkEvents({
          root,
          task: options.task,
          description: options.description,
          title: options.title,
          summary: options.summary,
          dependsOn: options.dependsOn,
          priority: options.priority,
          status: options.status,
          period: resolvedPeriod,
          filesStr: options.files,
          fromGit: Boolean(options.fromGit),
          expectedStatusVersion: options.expectedStatusVersion,
          actor: options.actor
        });

        const hasHandoff = Boolean(
          options.focus ||
          options.handoffSummary ||
          options.next.length > 0 ||
          options.openQuestion.length > 0 ||
          options.ref.length > 0
        );
        let handoffResult = null;
        if (hasHandoff) {
          handoffResult = await writeHandoffEvent({
            root,
            focus: options.focus,
            summary: options.handoffSummary,
            period: resolvedPeriod,
            next: options.next,
            openQuestions: options.openQuestion,
            references: options.ref,
            actor: options.actor
          });
          written.push(handoffResult);
        }

        let render = { skipped: true, reason: 'disabled' };
        if (options.render !== false) {
          try {
            const rendered = await renderMarkdownViews({
              root,
              outDir: options.out,
              force: Boolean(options.force)
            });
            render = { skipped: false, ...rendered };
          } catch (error) {
            if (error.code === 'E_HAND_MAINTAINED') {
              render = {
                skipped: true,
                reason: 'hand_maintained_files',
                protectedFiles: error.protectedFiles,
                message: error.message
              };
            } else {
              throw error;
            }
          }
        }

        const index = await ensureIndex({ root });

        const status = await getIndexStatus({ root });
        const payload = {
          root,
          written,
          handoff: handoffResult ? handoffResult.event : null,
          index,
          render,
          conflictCount: status.conflicts.length
        };

        if (options.json) {
          console.log(JSON.stringify(payload));
        } else {
          console.log(
            `Closed ${options.task}: wrote ${written.length} event(s), indexed ${index.eventCount} total event(s), ${status.conflicts.length} conflict(s).`
          );
          if (handoffResult) {
            console.log(
              `Handoff recorded${handoffResult.event.data.focus_task ? ` (focus: ${handoffResult.event.data.focus_task})` : ''}.`
            );
          }
          if (!render.skipped) {
            console.log(`Rendered ${render.files.length} view(s) into ${render.outDir}.`);
          } else if (render.reason === 'hand_maintained_files') {
            console.log(`Render skipped: hand-maintained files detected (pass --out <dir> to write generated views separately).`);
          }
        }
      } catch (error) {
        if (error.code === 'VersionConflict' && options.json) {
          console.error(JSON.stringify(error.payload));
        } else {
          console.error(`Error: ${error.message}`);
        }
        process.exitCode = 1;
      }
    });

  program
    .command('resolve')
    .description('Resolve one or more active event conflicts via an immutable conflict.resolved event')
    .option('--event <eventId>', 'Specific conflicted event ID to resolve (repeatable)', collectOption, [])
    .option('--key <stateKey>', 'Resolve all active conflicts on a state key (e.g., task:T31:status)')
    .option('--keep-current', 'Keep the current state value and mark the conflict(s) resolved')
    .option('--accept-attempted', 'Adopt the conflicted event attempted value as the new state value')
    .option('--value <value>', 'Set an explicit merged/resolved value')
    .option('--note <text>', 'Optional explanation for the resolution')
    .option('--render', 'Re-render Markdown views after resolving')
    .option('--out <dir>', 'Output directory when using --render (defaults to --root)')
    .option('-f, --force', 'Overwrite existing Markdown files when using --render')
    .option('--actor <name>', 'Actor recording the resolution', process.env.USER || 'agent')
    .option('--root <dir>', 'Memory Bank root directory (auto-detects <git-root>/memory-bank if omitted)')
    .option('--json', 'Output JSON')
    .action(async (options) => {
      try {
        if (options.event.length === 0 && !options.key) {
          throw new Error('Specify --event <eventId> or --key <entityType:entityId:field>.');
        }
        const modes = [
          Boolean(options.keepCurrent),
          Boolean(options.acceptAttempted),
          options.value !== undefined
        ].filter(Boolean);
        if (modes.length !== 1) {
          throw new Error('Specify exactly one of --keep-current, --accept-attempted, or --value <value>.');
        }

        const { root } = resolveMemoryBankRoot({
          rootOption: options.root,
          requireExisting: true
        });
        const existingEvents = await readAllEvents(root);
        const resolved = resolveStateEvents(existingEvents);

        let targets = resolved.conflicts;
        if (options.event.length > 0) {
          const wanted = new Set(options.event);
          targets = targets.filter((c) => wanted.has(c.event_id));
        }
        if (options.key) {
          targets = targets.filter((c) => c.key === options.key);
        }
        if (targets.length === 0) {
          throw new Error('No matching active conflict found.');
        }

        const distinctKeys = new Set(targets.map((c) => c.key));
        if (distinctKeys.size > 1) {
          throw new Error(
            `Matched conflicts span multiple state keys (${[...distinctKeys].join(', ')}). Narrow with --key or --event.`
          );
        }

        const stateKey = targets[0].key;
        const { entityType, entityId, field } = parseStateKey(stateKey);

        let resolution = 'keep_current';
        let finalValue = targets[0].current_value ?? null;
        if (options.acceptAttempted) {
          const distinctAttempted = new Set(targets.map((c) => c.attempted_value));
          if (distinctAttempted.size > 1) {
            throw new Error(
              'Matched conflicts have different attempted values. Resolve a specific --event or pass --value <value>.'
            );
          }
          resolution = 'set_value';
          finalValue = validateFieldValue(entityType, field, targets[0].attempted_value);
        } else if (options.value !== undefined) {
          resolution = 'set_value';
          finalValue = validateFieldValue(entityType, field, options.value);
        }

        const event = {
          schema_version: 1,
          event_id: generateEventId(),
          kind: 'conflict.resolved',
          occurred_at: new Date().toISOString(),
          actor: options.actor,
          entity: { type: entityType, id: entityId },
          data: {
            field,
            state_key: stateKey,
            resolved_event_ids: targets.map((c) => c.event_id),
            resolution,
            value: finalValue,
            note: options.note ? String(options.note).trim() : null
          }
        };

        const writeResult = await writeImmutableEvent({ root, event });
        const index = await ensureIndex({ root });
        let render = null;
        if (options.render) {
          render = await renderMarkdownViews({
            root,
            outDir: options.out,
            force: Boolean(options.force)
          });
        }

        const payload = {
          ...writeResult,
          event,
          resolvedCount: targets.length,
          remainingConflicts: index.conflictCount,
          index,
          render
        };
        if (options.json) {
          console.log(JSON.stringify(payload));
        } else {
          console.log(
            `Resolved ${targets.length} conflict(s) on ${stateKey} (${resolution}${resolution === 'set_value' ? ` = ${finalValue}` : ''}); remaining conflicts: ${index.conflictCount}.`
          );
        }
      } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exitCode = 1;
      }
    });
}
