---
name: mb-load
description: Load project status, session handoff, active tasks, recent edits, and FTS5-matched context from the T31 event-sourced Memory Bank.
---

# mb-load

Load current project state, session handoff, and task context from the T31 event-sourced Memory Bank (`events/` + local `node:sqlite` FTS5 index).

## 1. Resolve CLI and Event Root

- CLI resolution (in order; requires Node 22+):
  1. Project-local CLI (`npx --no-install mb` or `./node_modules/.bin/mb`)
  2. `mb` on `PATH` (verify T31 support with `mb status --help`)
  3. Configured local checkout (`node "$MB_CLI_PATH"` if set, or `node ./mb-cli/src/index.js` inside `mb-core`)
  4. **Resilience fallback:** If no compatible CLI is available or SQLite fails, do **not** block—read the rendered Markdown views directly (`session_cache.md`, `tasks.md`, `tasks/<ID>.md`, latest `sessions/*.md`) plus knowledge-layer docs (`projectbrief.md`, `techContext.md`, `systemPatterns.md`, `implementation-details/`).
- Event root detection:
  1. If `<repo>/memory-bank-events/events/` exists → use `--root memory-bank-events`.
  2. Else if `<repo>/memory-bank/events/` exists → omit `--root` (Git-bounded auto-detection to `<git-root>/memory-bank`).
  3. Else → stop and tell the user no event-sourced Memory Bank was found (suggest `/mb-init`).

## 2. Load Structured Status & Session Handoff

Run `status` first (auto-refreshes `.cache/index.sqlite` if `events/` or live Markdown docs changed):
```bash
mb status --root <root> --json
```

Extract:
- **`latestHandoff`** (if present): current focus task, summary, intended next actions, open questions/blockers, and referenced docs
- Active (`in_progress`, `pending`), paused, and cancelled tasks (keep them distinct)
- Recent `record.edit` entries
- **Unresolved conflicts** — flag these prominently if `conflicts.length > 0` (resolvable via `mb resolve --event <id> --keep-current|--accept-attempted|--value <val>`)

Run `mb doctor --root <root>` if store integrity, `.gitignore` coverage, or view freshness looks suspicious.

## 3. Targeted FTS5 & Task Queries (When Focused)

If the user asked about a specific task, feature, bug, or topic, query the index directly instead of scanning all Markdown files:
```bash
mb query --root <root> --search "<keywords>" --limit 15
mb query --root <root> --type task --id <TASK_ID>
mb query --root <root> --type task --status in_progress
```

FTS5 results include `source` (`live`, `archive`, or `event`) and `source_path`. Live Markdown docs in `memory-bank/` automatically supersede stale `archive.recorded` snapshots; if an `archive` hit appears for a path that now has a newer document on disk, open the live file rather than relying on archived text.

## 4. Load Knowledge Docs on Demand

T31 stores structured state and handoffs in `events/`, while the **knowledge layer** (`memory-bank/implementation-details/`, `techContext.md`, `systemPatterns.md`, `activeContext.md`) remains hand-edited Markdown.
- Read any files listed in `latestHandoff.references` plus only the specific hand-edited knowledge docs referenced by the active task or FTS5 hits.
- In parallel mode (`memory-bank-events/`), if `latestHandoff` is absent or older than `memory-bank/activeContext.md`, skim `memory-bank/activeContext.md` for newer reasoning or open questions.

## 5. Report Concisely

Summarize:
1. Current focus, next steps, and open questions (from `latestHandoff` + recent edits, plus any unresolved conflicts)
2. Active and paused tasks grouped cleanly
3. Relevant knowledge docs or FTS5 hits loaded for the user's question
