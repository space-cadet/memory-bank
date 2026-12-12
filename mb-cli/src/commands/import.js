import { existsSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { importMemoryBankToEvents } from '../lib/event-import.js';
import { confirmPrompt } from '../lib/prompts.js';
import { resolveMemoryBankRoot } from '../lib/root-resolver.js';

function isDir(dirPath) {
  try {
    return existsSync(dirPath) && statSync(dirPath).isDirectory();
  } catch {
    return false;
  }
}

export function importCommand(program) {
  program
    .command('import')
    .description('Loss-aware archive import of an existing Markdown memory-bank/ into immutable T31 events/ (in-place by default)')
    .option('--source <dir>', 'External Markdown memory-bank directory to import (omit to import in-place from detected memory-bank/)')
    .option('--root <dir>', 'Target Memory Bank root directory (auto-detects <git-root>/memory-bank if omitted)')
    .option('--project <id>', 'Project identifier (defaults to parent folder name of source)')
    .option('--exclude <list>', 'Comma-separated directory or path prefixes to exclude from import')
    .option('-y, --yes', 'Skip interactive verification prompt')
    .option('--json', 'Output JSON summary')
    .action(async (options) => {
      try {
        const { root: targetRoot } = resolveMemoryBankRoot({
          rootOption: options.root,
          requireExisting: !options.source
        });
        const sourceRoot = options.source ? resolve(options.source) : targetRoot;
        const inPlace = targetRoot === sourceRoot;

        // Validate paths before prompting the user
        if (!inPlace && targetRoot.startsWith(`${sourceRoot}${sep}`)) {
          throw new Error('Target --root cannot be nested inside --source.');
        }
        if (!isDir(sourceRoot)) {
          throw new Error(`Source directory not found: ${sourceRoot}`);
        }

        if (!options.yes) {
          const out = options.json ? process.stderr : process.stdout;
          out.write(`\nImport mode: ${inPlace ? 'in-place' : 'external'}\n`);
          out.write(`Source:      ${sourceRoot} (read-only; existing files will not be modified)\n`);
          out.write(`Target:      ${resolve(targetRoot, 'events')}\n`);
          const confirmed = await confirmPrompt('Proceed with import? (yes/no): ', { stream: out });
          if (!confirmed) {
            if (options.json) {
              console.log(JSON.stringify({ cancelled: true, inPlace, source: sourceRoot, root: targetRoot }));
            } else {
              console.log('Import cancelled.');
            }
            return;
          }
        }

        const exclude = options.exclude
          ? String(options.exclude)
              .split(',')
              .map((entry) => entry.trim())
              .filter(Boolean)
          : [];
        const report = await importMemoryBankToEvents({
          source: sourceRoot,
          root: targetRoot,
          projectId: options.project,
          exclude
        });
        if (options.json) {
          console.log(JSON.stringify(report));
        } else {
          console.log(
            `Imported ${report.filesRead} files (${report.inPlace ? 'in-place' : 'external'}) from ${report.source} into ${report.root}/events`
          );
          console.log(
            `Events: ${report.eventsCreated} created, ${report.eventsDuplicate} duplicates | Tasks seeded: ${report.tasksSeeded} | Warnings: ${report.warningsCount}`
          );
        }
      } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exitCode = 1;
      }
    });
}
