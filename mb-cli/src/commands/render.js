import { renderMarkdownViews } from '../lib/event-renderer.js';
import { resolveMemoryBankRoot } from '../lib/root-resolver.js';

export function renderCommand(program) {
  program
    .command('render')
    .description('Deterministically render one-way Markdown views (tasks.md, session_cache.md, edit_history.md) from events/')
    .option('--root <dir>', 'Memory Bank root directory (auto-detects <git-root>/memory-bank if omitted)')
    .option('--out <dir>', 'Output directory for rendered Markdown views (defaults to --root)')
    .option('-f, --force', 'Overwrite existing Markdown files even if they lack the generated header')
    .option('--json', 'Output JSON')
    .action(async (options) => {
      try {
        const { root } = resolveMemoryBankRoot({ rootOption: options.root, requireExisting: true });
        const result = await renderMarkdownViews({
          root,
          outDir: options.out,
          force: Boolean(options.force)
        });
        if (options.json) {
          console.log(JSON.stringify(result));
        } else {
          console.log(
            `Rendered ${result.files.length} one-way Markdown view(s) from ${result.eventCount} event(s) into ${result.outDir}`
          );
        }
      } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exitCode = 1;
      }
    });
}
