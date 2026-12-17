#!/usr/bin/env node

import { Command } from 'commander';
import { readFileSync } from 'node:fs';
import { initCommand } from './commands/init.js';
import { dbCommand } from './commands/db.js';
import { taskCommand } from './commands/task.js';
import { sessionCommand } from './commands/session.js';
import { updateCommandExport } from './commands/update.js';
import { eventCommand } from './commands/event.js';
import { indexCommand } from './commands/index-cmd.js';
import { renderCommand } from './commands/render.js';
import { importCommand } from './commands/import.js';
import { doctorCommand } from './commands/doctor.js';

import { workflowCommandStandalone } from './commands/db.js';

const packageMetadata = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8')
);

const program = new Command();

program
  .name('mb')
  .description('Memory Bank CLI')
  .version(packageMetadata.version);

program
  .command('init')
  .description('Initialize a new Memory Bank project')
  .option('-f, --force', 'Override all existing files')
  .option('-d, --dry-run', 'Show what would be created without making any changes')
  .option('--full', 'Initialize all components (equivalent to --force)')
  .option('--core', 'Initialize only core files (tasks.md, session_cache.md, AGENTS.md, etc.)')
  .option('--events', 'Initialize T31 event-sourced Memory Bank (events/, .gitignore for .cache/, knowledge docs, AGENTS.md)')
  .option('--templates', 'Initialize only template files')
  .option('--skills', 'Initialize only agent skills (.agents/skills/mb-* and mem-*)')
  .option('--database', 'Initialize only database files and migration scripts')
  .option('--setup-viewer', 'Initialize only viewer files (server + UI)')
  .option('--skip-existing', 'Initialize only missing files (default behavior)')
  .option('--interactive', 'Interactive setup menu')
  .addHelpText('after', `
Examples:
  mb init                      # Initialize new or update existing memory bank
  mb init --dry-run            # Preview changes without making them
  mb init --interactive        # Step-by-step interactive setup
  mb init --core               # Initialize only core files
  mb init --events             # Initialize T31 event-sourced Memory Bank (fresh repo)
  mb init --database --setup-viewer  # Initialize database + viewer
  mb init --full               # Reinitialize everything
  mb init --dry-run --full     # Preview full reinitialization
  
When a memory bank already exists:
  - Without flags: Shows available options and exits
  - With flags: Initializes only specified components, skipping existing files
  - With --force: Overwrites all specified components
  - With --interactive: Interactive menu to choose what to do
  
Components:
  core: Essential memory bank files (tasks.md, projectbrief.md, AGENTS.md, etc.)
  events: T31 event-sourced store (events/, .cache/ gitignore, knowledge docs, AGENTS.md)
  templates: File templates in memory-bank/templates/
  skills: Agent skills (mb-* and mem-*) in .agents/skills/
  database: SQLite setup, database files, and parser scripts
  viewer: Web viewer server and UI files
  
Dry Run:
  - Use --dry-run with any flags to preview changes
  - Shows what files would be created/overwritten
  - Does not make any actual changes
`)
  .action(initCommand);

// Register db command
dbCommand(program);

// Register task command
taskCommand(program);

// Register session command
sessionCommand(program);

// Register update command
updateCommandExport(program);

// Register T31 event store commands (event, record, handoff, close, resolve)
eventCommand(program);

// Register T31b local node:sqlite index commands (index, query, status)
indexCommand(program);

// Register T31c one-way Markdown renderer (render)
renderCommand(program);

// Register T31 loss-aware archive importer (import)
importCommand(program);

// Register T31 health check command (doctor)
doctorCommand(program);

// Register workflow command (top-level alias for db workflow)
program
  .command('workflow')
  .description('Record session work and/or regenerate markdown files (DB-native)')
  .option('--record', 'Record work into the database (default if no action flag is given)')
  .option('--regenerate', 'Rewrite markdown files from the current database state')
  .option('--task <id>', 'Task being worked on (required with --record)')
  .option('--description <text>', 'Brief description of work done (required with --record)')
  .option('--files <list>', 'Comma-separated file changes: action:path,action:path')
  .option('--status <status>', 'New task status: in_progress, completed, paused')
  .option('--period <period>', 'Session period: morning, afternoon, evening, night', 'morning')
  .option('--output <dir>', 'Directory to write markdown files (default: memory-bank/)')
  .option('--db <path>', 'Path to memory_bank.db')
  .addHelpText('after', `
Examples:
  mb workflow --task T1 --description "Implemented feature X"
  mb workflow --record --regenerate --task T2 --description "Fixed bug" --files "Modified:src/index.js,Created:lib/util.js" --status completed
  mb workflow --regenerate
  mb workflow --record --task T3 --description "Refactored code" --period afternoon

This command uses the DB-native workflow:
  1. With record mode, inserts edit entry + file modifications into SQLite
  2. With record mode, updates task status and session state
  3. With regenerate mode, rewrites markdown from the current DB state

Requires: memory-bank/database/lib/ with workflow.js, sqlite.js, inserts.js, regenerate.js
Set up with: mb init --database
`)
  .action(workflowCommandStandalone);

program.parse();
