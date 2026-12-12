import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { readAllEvents } from './event-store.js';
import { resolveStateEvents } from './event-state.js';

export const GENERATED_HEADER = '<!-- GENERATED FROM events/ — DO NOT EDIT -->';

function escapeCell(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

function renderTasksMarkdown(resolved) {
  const tasks = Object.entries(resolved.entities.task ?? {}).sort(([a], [b]) => a.localeCompare(b));
  const lines = [
    GENERATED_HEADER,
    '',
    '# Tasks',
    '',
    '| ID | Title | Status | Priority | Updated |',
    '|----|-------|--------|----------|---------|'
  ];

  for (const [id, fields] of tasks) {
    const title = fields.title?.value ?? '';
    const status = fields.status?.value ?? 'unknown';
    const priority = fields.priority?.value ?? '-';
    const updated = fields.status?.updated_at ?? fields.title?.updated_at ?? '-';
    lines.push(
      `| ${escapeCell(id)} | ${escapeCell(title)} | ${escapeCell(status)} | ${escapeCell(priority)} | ${escapeCell(updated)} |`
    );
  }

  if (resolved.conflicts.length > 0) {
    lines.push('', '## Unresolved Conflicts', '');
    for (const c of resolved.conflicts) {
      lines.push(
        `- \`${c.key}\` (event \`${c.event_id}\`): expected v${c.expected_version}, actual v${c.actual_version} (attempted: \`${c.attempted_value}\`, current: \`${c.current_value}\`)`
      );
    }
  }

  lines.push('');
  return lines.join('\n');
}

function renderSessionCacheMarkdown(resolved) {
  const tasks = Object.entries(resolved.entities.task ?? {}).sort(([a], [b]) => a.localeCompare(b));
  const edits = resolved.records.filter((r) => r.kind === 'record.edit');
  const handoffs = resolved.records.filter((r) => r.kind === 'session.handoff');
  const latestEdit = edits.length > 0 ? edits[edits.length - 1] : null;
  const latestHandoff = handoffs.length > 0 ? handoffs[handoffs.length - 1] : null;

  const lines = [
    GENERATED_HEADER,
    '',
    '# Session Cache',
    '',
    `- **Events Applied**: ${resolved.applied.length}`,
    `- **Tasks Tracked**: ${tasks.length}`,
    `- **Edits Recorded**: ${edits.length}`,
    `- **Unresolved Conflicts**: ${resolved.conflicts.length}`
  ];

  if (latestHandoff?.data?.focus_task) {
    lines.push(`- **Current Focus Task**: ${latestHandoff.data.focus_task}`);
  } else if (latestEdit) {
    lines.push(`- **Latest Focus Task**: ${latestEdit.data?.task_id ?? latestEdit.entity?.id ?? 'unknown'}`);
  }

  if (latestEdit) {
    const latestTaskId = latestEdit.data?.task_id ?? latestEdit.entity?.id ?? 'unknown';
    lines.push(
      `- **Latest Activity**: ${latestEdit.occurred_at ?? 'unknown'} [${latestTaskId}] — ${latestEdit.data?.description ?? ''}`
    );
  }

  if (latestHandoff) {
    const hd = latestHandoff.data ?? {};
    lines.push('', '## Session Handoff', '');
    if (latestHandoff.occurred_at) {
      lines.push(`- **Recorded**: ${latestHandoff.occurred_at}`);
    }
    if (hd.summary) {
      lines.push(`- **Summary**: ${hd.summary}`);
    }
    if (Array.isArray(hd.next) && hd.next.length > 0) {
      lines.push('', '### Next', '');
      for (const item of hd.next) lines.push(`- ${item}`);
    }
    if (Array.isArray(hd.open_questions) && hd.open_questions.length > 0) {
      lines.push('', '### Open Questions', '');
      for (const item of hd.open_questions) lines.push(`- ${item}`);
    }
    if (Array.isArray(hd.references) && hd.references.length > 0) {
      lines.push('', '### References', '');
      for (const item of hd.references) lines.push(`- \`${item}\``);
    }
  }

  const active = tasks.filter(([, f]) => {
    const st = (f.status?.value ?? '').toLowerCase();
    return st !== 'completed' && st !== 'cancelled' && st !== 'paused';
  });
  const paused = tasks.filter(([, f]) => (f.status?.value ?? '').toLowerCase() === 'paused');

  lines.push('', '## Active Tasks', '');
  if (active.length === 0) {
    lines.push('- None');
  } else {
    for (const [id, f] of active) {
      lines.push(`- **${id}** (${f.status?.value ?? 'unknown'}): ${f.title?.value ?? ''}`.trim());
    }
  }

  if (paused.length > 0) {
    lines.push('', '## Paused Tasks', '');
    for (const [id, f] of paused) {
      lines.push(`- **${id}** (${f.status?.value ?? 'paused'}): ${f.title?.value ?? ''}`.trim());
    }
  }

  lines.push('');
  return lines.join('\n');
}

function renderEditHistoryMarkdown(resolved) {
  const edits = resolved.records.filter((r) => r.kind === 'record.edit');
  const lines = [GENERATED_HEADER, '', '# Edit History', ''];

  if (edits.length === 0) {
    lines.push('_No edits recorded yet._', '');
    return lines.join('\n');
  }

  for (const edit of [...edits].reverse()) {
    const taskId = edit.data?.task_id ?? edit.entity?.id ?? 'unknown';
    const ts = edit.occurred_at ?? 'unknown';
    const period = edit.data?.period ? ` (${edit.data.period})` : '';
    const desc = edit.data?.description ?? '';
    lines.push(`- **${ts}**${period} [${taskId}]: ${desc}`);
    const files = edit.data?.files ?? [];
    for (const file of files) {
      lines.push(`  - ${file.action}: \`${file.path}\``);
    }
  }

  lines.push('');
  return lines.join('\n');
}

export function buildRenderedViews(resolved) {
  return [
    { name: 'tasks.md', content: renderTasksMarkdown(resolved) },
    { name: 'session_cache.md', content: renderSessionCacheMarkdown(resolved) },
    { name: 'edit_history.md', content: renderEditHistoryMarkdown(resolved) }
  ];
}

export async function renderMarkdownViews({ root, outDir, force = false }) {
  const resolvedRoot = resolve(root);
  const targetDir = outDir ? resolve(outDir) : resolvedRoot;
  await mkdir(targetDir, { recursive: true });

  const events = await readAllEvents(resolvedRoot);
  const resolved = resolveStateEvents(events);
  const outputs = buildRenderedViews(resolved);

  if (!force) {
    const protectedFiles = [];
    for (const item of outputs) {
      const filePath = join(targetDir, item.name);
      try {
        const existing = await readFile(filePath, 'utf8');
        if (!existing.replace(/^\uFEFF/, '').trimStart().startsWith(GENERATED_HEADER)) {
          protectedFiles.push(filePath);
        }
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    if (protectedFiles.length > 0) {
      const err = new Error(
        `Refusing to overwrite hand-maintained file(s) lacking "${GENERATED_HEADER}": ${protectedFiles.join(', ')}. Use --out <dir> or pass --force to overwrite.`
      );
      err.code = 'E_HAND_MAINTAINED';
      err.protectedFiles = protectedFiles;
      throw err;
    }
  }

  const writtenFiles = [];
  for (const item of outputs) {
    const filePath = join(targetDir, item.name);
    await writeFile(filePath, item.content, 'utf8');
    writtenFiles.push(filePath);
  }

  return {
    root: resolvedRoot,
    outDir: targetDir,
    eventCount: events.length,
    conflictCount: resolved.conflicts.length,
    files: writtenFiles
  };
}
