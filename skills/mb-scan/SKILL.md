---
name: mb-scan
description: Read-only ownership and knowledge-doc gap scan across the T31 event-sourced layer and hand-edited knowledge-layer Markdown.
---

# mb-scan

Perform a fast, read-only ownership and staleness scan for the current work across both layers of a T31 Memory Bank:
1. **Operational layer** (`events/` + `.cache/index.sqlite`): tasks, status transitions, edits, and session handoffs (owned by `/mb-update`).
2. **Knowledge layer** (`memory-bank/projectbrief.md`, `productContext.md`, `techContext.md`, `systemPatterns.md`, `implementation-details/`, and optional `activeContext.md`): durable architecture, tech stack, patterns, and design docs (owned by `/mb-docs`).

Do not modify any files or write any events during a scan. Produce a compact, reusable handoff that `/mb-update` and/or `/mb-docs` can execute directly without rescanning.

## 1. Resolve CLI and Event Root

- CLI resolution (in order; requires Node 22+):
  1. Project-local CLI (`npx --no-install mb` or `./node_modules/.bin/mb`)
  2. `mb` on `PATH` (verify T31 support with `mb status --help`)
  3. Configured local checkout (`node "$MB_CLI_PATH"` if set, or `node ./mb-cli/src/index.js` inside `mb-core`)
- Event root detection:
  1. If `<repo>/memory-bank-events/events/` exists → `--root memory-bank-events` (knowledge docs live in `<repo>/memory-bank/`).
  2. Else if `<repo>/memory-bank/events/` exists → `--root memory-bank` (knowledge docs live in `<repo>/memory-bank/`).
  3. Else → note that no T31 event store exists yet (suggest `/mb-init`).

## 2. Inspect Work & Current State

1. **Git scope:** Run `git status --short` and `git diff --stat` (plus any known session changes). Do not rerun tests or read every changed source file just to restate the diff.
2. **Operational state:** Run `mb status --root <root> --json` to see `latestHandoff`, active/paused tasks, recent edits, and any unresolved conflicts.
3. **Targeted FTS5 lookup:** If task ownership or affected knowledge docs are not obvious, query the local index instead of scanning all Markdown files:
   ```bash
   mb query --root <root> --search "<component or topic>" --limit 15
   ```
   Check `source` (`live`, `archive`, `event`) and `source_path` in the hits; prefer `live` Markdown files in `memory-bank/`.

## 3. Classify What Needs Updating

Split findings cleanly into two buckets:
- **Operational (`/mb-update`):**
  - Existing task ID (prefer an existing task over proposing a new one), proposed status/priority/title change, concise work summary, `--from-git` vs. explicit `--files`, and next handoff focus/steps.
  - Any unresolved conflicts from `mb status` that need `mb resolve`.
- **Knowledge Layer (`/mb-docs`):**
  - **Crucial:** T31 events only record terse *what* happened; `memory-bank/implementation-details/` and core knowledge docs (`projectbrief.md`, `techContext.md`, `systemPatterns.md`) record *how and why* the system works and are live-indexed by FTS5 for future `/mb-load` sessions.
  - Check `memory-bank/implementation-details/` (and FTS5 `live` hits) against the session's work:
    - **Purpose:** `implementation-details/` documents **system- and subsystem-level architecture, design plans, specifications, and major technical decisions**—not individual bug fixes, small tweaks, or per-task changelogs (those belong in `events/`).
    - **Update an existing doc** when work changes system/subsystem architecture, data models/schemas, CLI/API contracts, invariants, or adds milestone findings to an active design plan.
    - **Propose creating a new `implementation-details/<topic>.md`** (or topic subdirectory) **only** for a new subsystem, major architectural initiative, protocol/spec, or multi-session design plan that does not fit an existing doc. Never create a new impl doc for minor fixes, routine maintenance, or isolated changes.
    - **State `None needed`** for minor bug fixes, routine maintenance, formatting/typos, or localized changes that do not alter system architecture or contracts.
  - Flag missing core knowledge docs on fresh repos (`projectbrief.md`, `techContext.md`, `systemPatterns.md`).

## 4. Return a Reusable Handoff

Return a concise summary containing:
- **Event root & knowledge root** detected
- **Work covered** (key changed paths and Git state used)
- **Operational handoff (for `/mb-update`)**: task ID, status, description, handoff fields, and any conflicts
- **Knowledge-doc handoff (for `/mb-docs`)**: exact files to create/update with brief deltas, or `None needed`
- **Ambiguities / decisions needed** (only if a genuinely new task or design choice needs user input)

If the user asked only for a scan, stop here. If `/mb-update` or `/mb-docs` invoked this scan (or the user requested scan + update), pass this handoff straight into the next step.
