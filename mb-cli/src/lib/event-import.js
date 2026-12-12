import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, relative, resolve, sep } from 'node:path';
import { writeImmutableEvent } from './event-store.js';

const TEXT_EXTENSIONS = new Set([
  '.css', '.dot', '.html', '.js', '.json', '.md', '.mjs', '.sql', '.svg', '.txt', '.xml', '.yaml', '.yml'
]);

const SKIP_NAMES = new Set(['.DS_Store', '.git', '.cache', 'events', 'node_modules', 'database', 'database.old']);

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function normalizePath(filePath) {
  return filePath.split(sep).join('/');
}

function normalizeExcludes(exclude = []) {
  return exclude
    .map((item) => String(item ?? '').trim().replace(/^\/+|\/+$/g, ''))
    .filter(Boolean);
}

function isExcluded(relativePath, entryName, excludes) {
  if (SKIP_NAMES.has(entryName) || entryName.startsWith('.')) return true;
  if (excludes.length === 0) return false;
  return excludes.some(
    (pattern) =>
      entryName === pattern ||
      relativePath === pattern ||
      relativePath.startsWith(`${pattern}/`)
  );
}

async function listSourceFiles(root, excludes = []) {
  const files = [];
  async function visit(dir) {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const fullPath = resolve(dir, entry.name);
      const relPath = normalizePath(relative(root, fullPath));
      if (isExcluded(relPath, entry.name, excludes)) continue;
      if (entry.isDirectory()) {
        await visit(fullPath);
      } else if (entry.isFile()) {
        files.push(fullPath);
      }
    }
  }
  await visit(root);
  return files;
}

function inferRecordType(relativePath) {
  if (relativePath.startsWith('tasks/')) return 'task';
  if (relativePath.startsWith('sessions/')) return 'session';
  if (relativePath.startsWith('edits/')) return 'edit';
  if (relativePath.startsWith('implementation-details/')) return 'implementation_detail';
  return 'artifact';
}

function parseFrontMatter(markdown) {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return {};
  return Object.fromEntries(
    match[1]
      .split(/\r?\n/)
      .map((line) => line.match(/^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/))
      .filter(Boolean)
      .map(([, key, value]) => [key, value.trim()])
  );
}

function firstMatch(markdown, patterns) {
  for (const pattern of patterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) return match[1].trim();
  }
  return null;
}

function stripMarkdownFormatting(raw) {
  if (!raw) return null;
  return raw
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .trim();
}

function matchStatusText(text) {
  const lower = text.toLowerCase();
  // Partial phase/stage completion (e.g. "PHASE A COMPLETE") means the overall task is still in progress
  if (/\b(?:phase|stage|part|milestone)\b[^\n]*\b(?:complet\w*|done)\b|\bpartially\s+complet/.test(lower)) {
    return 'in_progress';
  }
  if (/\bin[_ -]?progress\b|\bactive\b|\bwip\b/.test(lower)) return 'in_progress';
  if (/\bcancell?ed\b|\bcancel\b|\bsupersed/.test(lower)) return 'cancelled';
  if (/\bcomplet|\bdone\b/.test(lower)) return 'completed';
  if (/\bpaus|\bdefer|\bon\s+hold\b|\bhold\b|\bblock/.test(lower)) return 'paused';
  if (/\bpending\b|\btodo\b|\bnot\s+started\b|\bplanned\b|\bqueued\b/.test(lower)) return 'pending';
  return null;
}

function matchLeadingEmoji(raw) {
  const trimmed = String(raw ?? '').trim();
  if (trimmed.startsWith('🔄')) return 'in_progress';
  if (trimmed.startsWith('✅')) return 'completed';
  if (trimmed.startsWith('⏸')) return 'paused';
  if (trimmed.startsWith('❌') || trimmed.startsWith('🚫')) return 'cancelled';
  if (trimmed.startsWith('⏳') || trimmed.startsWith('⬜') || trimmed.startsWith('📋')) return 'pending';
  return null;
}

export function normalizeStatus(raw) {
  const cleaned = stripMarkdownFormatting(raw);
  if (!cleaned) return null;
  // Evaluate the primary status clause before parentheticals, commas, dashes, or semicolons
  const primary = cleaned.split(/\s*(?:\(|,|;|—|–| - )\s*/)[0].trim();
  if (primary) {
    const primaryMatch = matchStatusText(primary);
    if (primaryMatch) return primaryMatch;
  }
  const emojiMatch = matchLeadingEmoji(raw);
  if (emojiMatch) return emojiMatch;
  return matchStatusText(cleaned) ?? cleaned;
}

function normalizePriority(raw) {
  const cleaned = stripMarkdownFormatting(raw);
  if (!cleaned) return null;
  const upper = cleaned.toUpperCase();
  if (/^(HIGH|MEDIUM|LOW|CRITICAL|P[0-3])$/.test(upper)) return upper;
  return cleaned;
}

function taskIdFrom(relativePath, markdown) {
  const fileName = relativePath.split('/').pop().replace(/\.md$/i, '');
  if (/^(?:T\d+[a-z]?|META-\d+[a-z]?|INFRA-[A-Z0-9-]+|SEC-\d{4}-\d{2}-\d{2}|P\d+(?:\.\d+)?[a-z]?)$/i.test(fileName)) {
    return fileName;
  }
  return firstMatch(markdown, [/^#\s+(T\d+[a-z]?|META-\d+[a-z]?|INFRA-[A-Z0-9-]+)\b/im]);
}

function titleFrom(markdown, taskId) {
  const explicit = firstMatch(markdown, [/^\*\*Title(?::)?\*\*:?[ \t]*([^\r\n]+)$/im]);
  if (explicit) return stripMarkdownFormatting(explicit);
  const h1 = firstMatch(markdown, [/^#[ \t]+([^\r\n]+)$/m]);
  if (!h1) return null;
  const cleaned = stripMarkdownFormatting(h1);
  if (taskId) {
    const stripped = cleaned.replace(new RegExp(`^${taskId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[:\\-–—]\\s*`, 'i'), '').trim();
    if (stripped) return stripped;
  }
  return cleaned;
}

function parseMarkdown(relativePath, markdown) {
  const type = inferRecordType(relativePath);
  const entityId = type === 'task' ? taskIdFrom(relativePath, markdown) : null;
  const rawStatus = firstMatch(markdown, [/^\*\*Status(?::)?\*\*:?[ \t]*([^\r\n]+)$/im]);
  const rawPriority = firstMatch(markdown, [/^\*\*Priority(?::)?\*\*:?[ \t]*([^\r\n]+)$/im]);
  const sourceTimestamp = firstMatch(markdown, [/^\*Last Updated:[ \t]*([^*]+)\*$/im, /^\*Created:[ \t]*([^*]+)\*$/im]);
  const title = titleFrom(markdown, entityId);
  const metadata = parseFrontMatter(markdown);
  return {
    type,
    entity_id: entityId,
    title,
    status: normalizeStatus(rawStatus),
    raw_status: rawStatus,
    priority: normalizePriority(rawPriority),
    source_timestamp: sourceTimestamp,
    metadata
  };
}

export async function importMemoryBankToEvents({ source, root = 'memory-bank', projectId, exclude = [] }) {
  const targetRoot = resolve(root);
  const sourceRoot = source ? resolve(source) : targetRoot;
  const inPlace = targetRoot === sourceRoot;

  if (!inPlace && targetRoot.startsWith(`${sourceRoot}${sep}`)) {
    throw new Error('Target --root cannot be nested inside --source.');
  }
  const sourceStat = await stat(sourceRoot).catch(() => null);
  if (!sourceStat || !sourceStat.isDirectory()) {
    throw new Error(`Source directory not found: ${sourceRoot}`);
  }

  const resolvedProject = projectId || basename(resolve(sourceRoot, '..')) || 'project';
  const excludes = normalizeExcludes(exclude);
  const files = await listSourceFiles(sourceRoot, excludes);

  let eventsCreated = 0;
  let eventsDuplicate = 0;
  let tasksSeeded = 0;
  const byRecordType = {};
  const warnings = [];
  const seededTaskIds = new Set();

  for (const filePath of files) {
    const content = await readFile(filePath);
    const relativePath = normalizePath(relative(sourceRoot, filePath));
    const contentHash = sha256(content);
    const dotIdx = relativePath.lastIndexOf('.');
    const ext = dotIdx === -1 ? '' : relativePath.slice(dotIdx).toLowerCase();
    const isText = TEXT_EXTENSIONS.has(ext);
    const textContent = isText ? content.toString('utf8') : null;
    const parsed = isText ? parseMarkdown(relativePath, textContent) : { type: inferRecordType(relativePath), entity_id: null };

    const fileWarnings = [];
    if (!isText) fileWarnings.push('non_text_artifact');
    if (isText && !parsed.source_timestamp) fileWarnings.push('missing_source_timestamp');
    if (parsed.type === 'task' && !parsed.entity_id) fileWarnings.push('missing_task_id');

    byRecordType[parsed.type] = (byRecordType[parsed.type] ?? 0) + 1;

    const archiveEventId = `imparc_${sha256(`${resolvedProject}\0${relativePath}\0${contentHash}`).slice(0, 24)}`;
    const archiveEvent = {
      schema_version: 1,
      event_id: archiveEventId,
      kind: 'archive.recorded',
      project_id: resolvedProject,
      occurred_at: parsed.source_timestamp ?? null,
      actor: 'mb-import',
      entity: { type: parsed.type, id: parsed.entity_id ?? relativePath },
      source: {
        path: relativePath,
        content_hash: `sha256:${contentHash}`,
        byte_size: content.length,
        extension: ext || null,
        branch: parsed.metadata?.source_branch ?? null,
        commit: parsed.metadata?.source_commit ?? null,
        source_timestamp: parsed.source_timestamp ?? null
      },
      data: {
        type: parsed.type,
        title: parsed.title ?? null,
        status: parsed.status ?? null,
        raw_status: parsed.raw_status ?? null,
        priority: parsed.priority ?? null
      },
      raw_content: textContent,
      raw_content_base64: null,
      warnings: fileWarnings
    };

    const res = await writeImmutableEvent({ root: targetRoot, event: archiveEvent });
    if (res.created) eventsCreated += 1;
    else eventsDuplicate += 1;

    // Seed structured task state fields for forward-going queries/renders
    if (parsed.type === 'task' && parsed.entity_id) {
      if (seededTaskIds.has(parsed.entity_id)) {
        fileWarnings.push('duplicate_task_id');
      } else {
        seededTaskIds.add(parsed.entity_id);
        const seedFields = [];
        if (parsed.title) seedFields.push({ field: 'title', value: parsed.title });
        if (parsed.status) seedFields.push({ field: 'status', value: parsed.status });
        if (parsed.priority) seedFields.push({ field: 'priority', value: parsed.priority });

        if (seedFields.length > 0) tasksSeeded += 1;
        for (const item of seedFields) {
          const stateEventId = `impst_${sha256(`${resolvedProject}\0${parsed.entity_id}\0${item.field}\0${item.value}`).slice(0, 24)}`;
          const stateEvent = {
            schema_version: 1,
            event_id: stateEventId,
            kind: 'state.set',
            project_id: resolvedProject,
            occurred_at: parsed.source_timestamp ?? null,
            actor: 'mb-import',
            entity: { type: 'task', id: parsed.entity_id },
            expected_version: 0,
            source: { path: relativePath, content_hash: `sha256:${contentHash}` },
            data: { field: item.field, value: item.value }
          };
          const stRes = await writeImmutableEvent({ root: targetRoot, event: stateEvent });
          if (stRes.created) eventsCreated += 1;
          else eventsDuplicate += 1;
        }
      }
    }

    for (const w of fileWarnings) {
      warnings.push({ path: relativePath, warning: w });
    }
  }

  return {
    projectId: resolvedProject,
    inPlace,
    source: sourceRoot,
    root: targetRoot,
    filesRead: files.length,
    eventsCreated,
    eventsDuplicate,
    tasksSeeded,
    byRecordType,
    warningsCount: warnings.length,
    warnings
  };
}
