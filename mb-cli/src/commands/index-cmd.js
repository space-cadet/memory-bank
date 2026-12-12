import { ensureIndex, getIndexStatus, queryIndex } from '../lib/sqlite-index.js';
import { resolveMemoryBankRoot } from '../lib/root-resolver.js';

export function indexCommand(program) {
  program
    .command('index')
    .description('Build or refresh the gitignored local node:sqlite index from events/')
    .option('--root <dir>', 'Memory Bank root directory (auto-detects <git-root>/memory-bank if omitted)')
    .option('--db <path>', 'Custom path to index.sqlite')
    .option('-f, --force', 'Force full rebuild even if event fingerprint is unchanged')
    .option('--json', 'Output JSON')
    .action(async (options) => {
      try {
        const { root } = resolveMemoryBankRoot({ rootOption: options.root, requireExisting: true });
        const result = await ensureIndex({
          root,
          dbPath: options.db,
          force: Boolean(options.force)
        });
        if (options.json) {
          console.log(JSON.stringify(result));
        } else {
          console.log(
            `${result.rebuilt ? 'Rebuilt' : 'Up-to-date'} index at ${result.dbPath} (${result.eventCount} events, ${result.documentCount} archived docs, ${result.liveDocumentCount ?? 0} live docs, ${result.editCount} edits, ${result.conflictCount} conflicts)`
          );
        }
      } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exitCode = 1;
      }
    });

  program
    .command('query')
    .description('Query structured state or FTS5 full-text search over the local SQLite index')
    .option('--root <dir>', 'Memory Bank root directory (auto-detects <git-root>/memory-bank if omitted)')
    .option('--db <path>', 'Custom path to index.sqlite')
    .option('--search <fts>', 'FTS5 full-text search query')
    .option('--type <entityType>', 'Filter by entity type (e.g., task)')
    .option('--id <entityId>', 'Filter by entity ID (e.g., T31)')
    .option('--status <status>', 'Filter entities by status field value')
    .option('--limit <n>', 'Maximum rows to return', '50')
    .option('--json', 'Output JSON')
    .action(async (options) => {
      try {
        const { root } = resolveMemoryBankRoot({ rootOption: options.root, requireExisting: true });
        const limit = Number.parseInt(String(options.limit), 10) || 50;
        const result = await queryIndex({
          root,
          dbPath: options.db,
          search: options.search,
          type: options.type,
          id: options.id,
          status: options.status,
          limit
        });
        if (options.json) {
          console.log(JSON.stringify(result));
        } else if (result.mode === 'fts') {
          if (result.matches.length === 0) {
            console.log('No FTS matches.');
          } else {
            for (const m of result.matches) {
              const origin =
                m.source && m.source !== 'event'
                  ? ` (${m.source}${m.source_path ? `:${m.source_path}` : ''})`
                  : '';
              console.log(`[${m.entity_type}:${m.entity_id}.${m.field}]${origin} ${m.snippet}`);
            }
          }
        } else if (result.rows.length === 0) {
          console.log('No matching state rows.');
        } else {
          for (const row of result.rows) {
            console.log(`${row.entity_type}:${row.entity_id}.${row.field} = ${row.value} (v${row.version})`);
          }
        }
      } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exitCode = 1;
      }
    });

  program
    .command('status')
    .description('Show task status, recent edits, and any unresolved event conflicts')
    .option('--root <dir>', 'Memory Bank root directory (auto-detects <git-root>/memory-bank if omitted)')
    .option('--db <path>', 'Custom path to index.sqlite')
    .option('--json', 'Output JSON')
    .action(async (options) => {
      try {
        const { root } = resolveMemoryBankRoot({ rootOption: options.root, requireExisting: true });
        const status = await getIndexStatus({ root, dbPath: options.db });
        if (options.json) {
          console.log(JSON.stringify(status));
        } else {
          console.log(
            `Memory Bank Status: ${status.index.eventCount} events, ${status.tasks.length} tasks, ${status.conflicts.length} conflicts`
          );
          if (status.latestHandoff) {
            const h = status.latestHandoff;
            console.log(
              `Focus: ${h.focus_task ?? 'none'}${h.summary ? ` — ${h.summary}` : ''}`
            );
            if (h.next.length > 0) console.log(`Next: ${h.next.join('; ')}`);
            if (h.open_questions.length > 0) console.log(`Open: ${h.open_questions.join('; ')}`);
          }
          for (const task of status.tasks) {
            const st = task.fields.status?.value ?? 'unknown';
            const title = task.fields.title?.value ?? '';
            console.log(`- ${task.id} [${st}] ${title}`.trim());
          }
          if (status.conflicts.length > 0) {
            console.log('Conflicts:');
            for (const c of status.conflicts) {
              console.log(
                `  ! ${c.state_key} (event ${c.event_id}: expected v${c.expected_version}, actual v${c.actual_version})`
              );
            }
          }
        }
      } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exitCode = 1;
      }
    });
}
