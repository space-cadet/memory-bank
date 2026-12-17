import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { readAllEvents } from './event-store.js';
import { resolveStateEvents } from './event-state.js';

export const GENERATED_HEADER = '<!-- GENERATED FROM events/ — DO NOT EDIT -->';

function escapeCell(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

function safeFileSegment(value) {
  return String(value ?? 'unknown').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^\.+/, '_') || 'unknown';
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatLocalTimestamp(iso) {
  if (!iso) return 'unknown';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const dateStr = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const timeStr = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  const tz =
    Intl.DateTimeFormat('en-US', { timeZoneName: 'short' })
      .formatToParts(d)
      .find((p) => p.type === 'timeZoneName')?.value ?? 'LOCAL';
  return `${dateStr} ${timeStr} ${tz}`;
}

function localDateKey(iso) {
  if (!iso) return 'unknown-date';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    const m = String(iso).match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : 'unknown-date';
  }
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatStatusBadge(status) {
  const s = String(status ?? 'unknown').toLowerCase();
  if (s === 'in_progress') return '🔄 IN PROGRESS';
  if (s === 'completed') return '✅ COMPLETED';
  if (s === 'paused') return '⏸️ PAUSED';
  if (s === 'cancelled') return '❌ CANCELLED';
  if (s === 'pending') return '⬜ PENDING';
  return String(status ?? 'unknown');
}

function capitalize(str) {
  const s = String(str ?? '');
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

function renderTasksMarkdown(resolved) {
  const tasks = Object.entries(resolved.entities.task ?? {}).sort(([a], [b]) => a.localeCompare(b));
  const lines = [
    GENERATED_HEADER,
    '',
    '# Tasks',
    '',
    '| ID | Title | Status | Priority | Updated | Details |',
    '|----|-------|--------|----------|---------|---------|'
  ];

  for (const [id, fields] of tasks) {
    const title = fields.title?.value ?? '';
    const status = fields.status?.value ?? 'unknown';
    const priority = fields.priority?.value ?? '-';
    const updatedRaw = fields.status?.updated_at ?? fields.title?.updated_at ?? null;
    const updated = updatedRaw ? formatLocalTimestamp(updatedRaw) : '-';
    const detailPath = `tasks/${safeFileSegment(id)}.md`;
    lines.push(
      `| ${escapeCell(id)} | ${escapeCell(title)} | ${escapeCell(status)} | ${escapeCell(priority)} | ${escapeCell(updated)} | [Details](${detailPath}) |`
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

function renderTaskDetailMarkdown(id, fields, resolved) {
  const title = fields.title?.value ?? '';
  const status = fields.status?.value ?? 'unknown';
  const priority = fields.priority?.value ?? '-';
  const summary = fields.summary?.value ?? '';
  const dependsOn = fields.depends_on?.value ?? '';

  const taskEdits = resolved.records.filter(
    (r) => r.kind === 'record.edit' && (r.data?.task_id ?? r.entity?.id) === id
  );
  const taskHandoffs = resolved.records.filter(
    (r) => r.kind === 'session.handoff' && r.data?.focus_task === id
  );

  const timestamps = [
    ...Object.values(fields).map((f) => f?.updated_at),
    ...taskEdits.map((e) => e.occurred_at)
  ].filter(Boolean).sort();
  const createdTs = timestamps[0] ? formatLocalTimestamp(timestamps[0]) : 'unknown';
  const updatedTs = timestamps.length > 0 ? formatLocalTimestamp(timestamps[timestamps.length - 1]) : 'unknown';
  const startedDate = timestamps[0] ? localDateKey(timestamps[0]) : null;
  const completedDate =
    String(status).toLowerCase() === 'completed' && fields.status?.updated_at
      ? localDateKey(fields.status.updated_at)
      : null;

  const lines = [
    GENERATED_HEADER,
    '',
    `# ${id}${title ? `: ${title}` : ''}`,
    '',
    `*Created: ${createdTs}*`,
    `*Last Updated: ${updatedTs}*`,
    '',
    '## Task Information',
    `**Title:** ${title || '-'}`,
    `**Status:** ${formatStatusBadge(status)}`,
    `**Priority:** ${priority}`
  ];
  if (startedDate) lines.push(`**Started:** ${startedDate}`);
  if (completedDate) lines.push(`**Completed:** ${completedDate}`);

  const extraFields = Object.entries(fields)
    .filter(([k]) => !['title', 'status', 'priority', 'summary', 'depends_on'].includes(k))
    .sort(([a], [b]) => a.localeCompare(b));
  for (const [k, meta] of extraFields) {
    lines.push(`**${capitalize(k)}:** ${meta?.value ?? ''}`);
  }

  if (summary) {
    lines.push('', '## Description', summary);
  }

  if (dependsOn) {
    lines.push('', '## Dependencies', `- **Depends On:** ${dependsOn}`);
  }

  const refs = new Set();
  for (const h of taskHandoffs) {
    for (const ref of h.data?.references ?? []) refs.add(ref);
  }
  const relatedFiles = new Set();
  for (const edit of taskEdits) {
    for (const file of edit.data?.files ?? []) {
      if (file?.path) relatedFiles.add(file.path);
    }
  }
  const allFiles = [...new Set([...refs, ...relatedFiles])].sort();
  if (allFiles.length > 0) {
    lines.push('', '## Related Files');
    for (const filePath of allFiles) {
      lines.push(`- \`${filePath}\``);
    }
  }

  lines.push('', '## Progress Tracking');
  if (taskEdits.length === 0) {
    lines.push('- _No progress recorded yet._');
  } else {
    for (const edit of [...taskEdits].reverse()) {
      const ts = formatLocalTimestamp(edit.occurred_at);
      const desc = edit.data?.description ?? '';
      lines.push(`- ${ts}: ${desc}`);
      for (const file of edit.data?.files ?? []) {
        lines.push(`  - ${file.action}: \`${file.path}\``);
      }
    }
  }

  const taskConflicts = resolved.conflicts.filter((c) => c.key.startsWith(`task:${id}:`));
  if (taskConflicts.length > 0) {
    lines.push('', '## Unresolved Conflicts');
    for (const c of taskConflicts) {
      lines.push(
        `- \`${c.key}\` (event \`${c.event_id}\`): expected v${c.expected_version}, actual v${c.actual_version} (attempted: \`${c.attempted_value}\`, current: \`${c.current_value}\`)`
      );
    }
  }

  lines.push('');
  return lines.join('\n');
}

function buildSessionViews(resolved) {
  const buckets = new Map();
  const latestPeriodByDate = new Map();

  // First pass: register all records that carry an explicit period
  for (const record of resolved.records) {
    if (record.kind !== 'record.edit' && record.kind !== 'session.handoff') continue;
    if (!record.data?.period) continue;
    const date = localDateKey(record.occurred_at);
    const period = safeFileSegment(record.data.period);
    latestPeriodByDate.set(date, period);
  }

  for (const record of resolved.records) {
    if (record.kind !== 'record.edit' && record.kind !== 'session.handoff') continue;
    const date = localDateKey(record.occurred_at);
    // Fold legacy period-less handoffs into the matching date's period bucket when present
    const period = record.data?.period
      ? safeFileSegment(record.data.period)
      : latestPeriodByDate.get(date) ?? 'session';
    const key = `${date}-${period}`;
    if (!buckets.has(key)) {
      buckets.set(key, { key, date, period, name: `sessions/${date}-${period}.md`, edits: [], handoffs: [] });
    }
    const bucket = buckets.get(key);
    if (record.kind === 'record.edit') bucket.edits.push(record);
    else bucket.handoffs.push(record);
  }

  const ordered = [...buckets.values()].sort((a, b) => a.key.localeCompare(b.key));
  return ordered.map((bucket) => {
    const allTs = [
      ...bucket.edits.map((e) => e.occurred_at),
      ...bucket.handoffs.map((h) => h.occurred_at)
    ].filter(Boolean).sort();
    const createdTs = allTs[0] ? formatLocalTimestamp(allTs[0]) : 'unknown';
    const updatedTs = allTs.length > 0 ? formatLocalTimestamp(allTs[allTs.length - 1]) : 'unknown';

    const latestHandoff = bucket.handoffs.length > 0 ? bucket.handoffs[bucket.handoffs.length - 1] : null;
    const focusTaskId =
      latestHandoff?.data?.focus_task ??
      (bucket.edits.length > 0 ? (bucket.edits[bucket.edits.length - 1].data?.task_id ?? bucket.edits[bucket.edits.length - 1].entity?.id) : null);
    const focusTitle = focusTaskId ? resolved.entities.task?.[focusTaskId]?.title?.value : null;

    const lines = [
      GENERATED_HEADER,
      '',
      `# Session ${bucket.date} - ${capitalize(bucket.period)}`,
      '',
      `*Created: ${createdTs}*`,
      `*Last Updated: ${updatedTs}*`
    ];

    if (focusTaskId) {
      lines.push('', '## Focus Task', `${focusTaskId}${focusTitle ? `: ${focusTitle}` : ''}`);
    }

    lines.push('', '## Work Completed');
    if (bucket.edits.length === 0) {
      lines.push('- _No edits recorded in this session._');
    } else {
      for (const edit of bucket.edits) {
        const taskId = edit.data?.task_id ?? edit.entity?.id ?? 'unknown';
        const ts = formatLocalTimestamp(edit.occurred_at);
        const desc = edit.data?.description ?? '';
        lines.push(`- **${ts}** [${taskId}]: ${desc}`);
        for (const file of edit.data?.files ?? []) {
          lines.push(`  - ${file.action}: \`${file.path}\``);
        }
      }
    }

    if (bucket.handoffs.length > 0) {
      const summaries = bucket.handoffs.map((h) => h.data?.summary).filter(Boolean);
      const nextItems = bucket.handoffs.flatMap((h) => h.data?.next ?? []);
      const openQuestions = bucket.handoffs.flatMap((h) => h.data?.open_questions ?? []);
      const references = [...new Set(bucket.handoffs.flatMap((h) => h.data?.references ?? []))];

      if (summaries.length > 0) {
        lines.push('', '## Session Summary');
        for (const s of summaries) lines.push(`- ${s}`);
      }
      if (nextItems.length > 0) {
        lines.push('', '## Next Steps');
        for (const item of nextItems) lines.push(`- ${item}`);
      }
      if (openQuestions.length > 0) {
        lines.push('', '## Open Questions');
        for (const item of openQuestions) lines.push(`- ${item}`);
      }
      if (references.length > 0) {
        lines.push('', '## References');
        for (const item of references) lines.push(`- \`${item}\``);
      }
    }

    lines.push('');
    return { name: bucket.name, content: lines.join('\n') };
  });
}

function renderSessionCacheMarkdown(resolved, sessionViews = []) {
  const tasks = Object.entries(resolved.entities.task ?? {}).sort(([a], [b]) => a.localeCompare(b));
  const edits = resolved.records.filter((r) => r.kind === 'record.edit');
  const handoffs = resolved.records.filter((r) => r.kind === 'session.handoff');
  const latestEdit = edits.length > 0 ? edits[edits.length - 1] : null;
  const latestHandoff = handoffs.length > 0 ? handoffs[handoffs.length - 1] : null;
  const latestSession = sessionViews.length > 0 ? sessionViews[sessionViews.length - 1] : null;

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

  if (latestSession) {
    lines.push(`- **Latest Session File**: [${latestSession.name}](${latestSession.name})`);
  }

  if (latestHandoff?.data?.focus_task) {
    lines.push(`- **Current Focus Task**: ${latestHandoff.data.focus_task}`);
  } else if (latestEdit) {
    lines.push(`- **Latest Focus Task**: ${latestEdit.data?.task_id ?? latestEdit.entity?.id ?? 'unknown'}`);
  }

  if (latestEdit) {
    const latestTaskId = latestEdit.data?.task_id ?? latestEdit.entity?.id ?? 'unknown';
    lines.push(
      `- **Latest Activity**: ${formatLocalTimestamp(latestEdit.occurred_at)} [${latestTaskId}] — ${latestEdit.data?.description ?? ''}`
    );
  }

  if (latestHandoff) {
    const hd = latestHandoff.data ?? {};
    lines.push('', '## Session Handoff', '');
    if (latestHandoff.occurred_at) {
      lines.push(`- **Recorded**: ${formatLocalTimestamp(latestHandoff.occurred_at)}`);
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
    const ts = formatLocalTimestamp(edit.occurred_at);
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
  const tasks = Object.entries(resolved.entities.task ?? {}).sort(([a], [b]) => a.localeCompare(b));
  const taskViews = tasks.map(([id, fields]) => ({
    name: `tasks/${safeFileSegment(id)}.md`,
    content: renderTaskDetailMarkdown(id, fields, resolved)
  }));
  const sessionViews = buildSessionViews(resolved);

  return [
    { name: 'tasks.md', content: renderTasksMarkdown(resolved) },
    { name: 'session_cache.md', content: renderSessionCacheMarkdown(resolved, sessionViews) },
    { name: 'edit_history.md', content: renderEditHistoryMarkdown(resolved) },
    ...taskViews,
    ...sessionViews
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
    await mkdir(dirname(filePath), { recursive: true });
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
