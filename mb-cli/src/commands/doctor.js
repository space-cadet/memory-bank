import { runDoctor } from '../lib/event-doctor.js';
import { resolveMemoryBankRoot } from '../lib/root-resolver.js';

export function doctorCommand(program) {
  program
    .command('doctor')
    .description('Verify event integrity, conflicts, .gitignore coverage, SQLite index freshness, and rendered views')
    .option('--root <dir>', 'Memory Bank root directory (auto-detects <git-root>/memory-bank if omitted)')
    .option('--out <dir>', 'Rendered Markdown view directory to check (defaults to --root)')
    .option('--db <path>', 'Custom path to index.sqlite')
    .option('--strict', 'Exit non-zero if any warnings are reported')
    .option('--json', 'Output JSON')
    .action(async (options) => {
      try {
        const { root } = resolveMemoryBankRoot({ rootOption: options.root, requireExisting: true });
        const report = await runDoctor({
          root,
          outDir: options.out,
          dbPath: options.db
        });

        const failed = !report.ok || (Boolean(options.strict) && report.summary.warn > 0);
        if (options.json) {
          console.log(JSON.stringify(report));
        } else {
          console.log(
            `Memory Bank Doctor (${report.root}): ${report.summary.pass} pass, ${report.summary.warn} warn, ${report.summary.fail} fail`
          );
          for (const check of report.checks) {
            const badge = check.status === 'pass' ? 'OK' : check.status === 'warn' ? 'WARN' : 'FAIL';
            console.log(`  [${badge}] ${check.id}: ${check.message}`);
          }
        }
        if (failed) {
          process.exitCode = 1;
        }
      } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exitCode = 1;
      }
    });
}
