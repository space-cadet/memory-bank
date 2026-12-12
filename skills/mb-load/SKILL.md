---
name: mb-load
description: Load project status, active tasks, recent edits, and FTS5-matched context from the T31 event-sourced Memory Bank.
---

# mb-load

Load current project state and task context from the T31 event-sourced Memory Bank (`events/` + local `node:sqlite` FTS5 index).

## 1. Resolve CLI and Event Root

- CLI: use `mb` if on `PATH`, else `node /Users/deepak/code/mb-core/mb-cli/src/index.js`.
- Event root detection:
  1. If `<repo>/memory-bank-events/events/` exists → use `--root memory-bank-events`.
  2. Else if `<repo>/memory-bank/events/` exists → omit `--root` (Git-bounded auto-detection to `<git-root>/memory-bank`).
  3. Else → stop and tell the user no event-sourced Memory Bank was found (suggest `/mb-init`).

## 2. Load Structured Status

Run `status` first (auto-refreshes `.cache/index.sqlite` if `events/` changed):
```bash
mb status --root <root> --json
```

Extract:
- Active/in-progress, paused, and pending tasks (note: check for `cancelled` tasks separately)
- Recent `record.edit` entries
- **Unresolved conflicts** — flag these prominently if `conflicts.length > 0`

## 3. Targeted FTS5 & Task Queries (When Focused)

If the user asked about a specific task, feature, bug, or topic, query the index directly instead of scanning all Markdown files:
```bash
mb query --root <root> --search "<keywords>" --limit 15
mb query --root <root> --type task --id <TASK_ID>
mb query --root <root> --type task --status in_progress
```

## 4. Load Knowledge Docs on Demand

T31 stores structured state and archived snapshots in `events/`, while the **knowledge layer** (`memory-bank/implementation-details/`, `techContext.md`, `systemPatterns.md`, `activeContext.md`) remains hand-edited Markdown.
- Read only the specific hand-edited knowledge docs referenced by the active task or FTS5 snippets.
- In parallel mode (`memory-bank-events/`), note if `memory-bank/activeContext.md` has newer context than the last event recorded in `memory-bank-events/`.

## 5. Report Concisely

Summarize:
1. Active focus and recent edits (plus any unresolved conflicts)
2. Pending / in-progress tasks grouped cleanly
3. Relevant knowledge docs or FTS5 hits loaded for the user's question
