---
name: mb-update
description: Record session work and task updates into the T31 event-sourced Memory Bank, refresh the SQLite index, and render views safely.
---

# mb-update

Record completed work and task state transitions as immutable T31 events, refresh the disposable SQLite index, and re-render one-way Markdown views.

## 1. Resolve CLI and Event Root

- CLI: use `mb` if on `PATH`, else `node /Users/deepak/code/mb-core/mb-cli/src/index.js`.
- Event root detection:
  1. If `<repo>/memory-bank-events/events/` exists → use `--root memory-bank-events`.
  2. Else if `<repo>/memory-bank/events/` exists → use `--root memory-bank`.
  3. Else → stop and tell the user no event-sourced Memory Bank exists (suggest `/mb-init`).

## 2. Gather Change Context

- If the session already identifies the task ID, summary, status change, and modified files, use them directly (skip broad discovery).
- Otherwise inspect `git status --short` and `git diff --stat`, and check `mb status --root <root>` to confirm the task ID and current status.
- Determine the local period (`morning`, `afternoon`, `evening`, `night`) in IST (or the project's timezone).
- Format changed files as project-relative `Action:path` pairs (`Created`, `Modified`, `Deleted`), comma-separated.

## 3. Write Immutable Events

Record work (and optional task field updates) in one command:
```bash
mb record --root <root> \
  --task <TASK_ID> \
  --description "<concise summary of work done>" \
  --files "Modified:path/one.ts,Created:path/two.ts" \
  --period <morning|afternoon|evening|night> \
  [--status <in_progress|completed|paused|pending|cancelled>] \
  [--title "<title>"] \
  [--priority <CRITICAL|HIGH|MEDIUM|LOW>]
```

For standalone field updates (decisions, task metadata fixes, or non-task entities):
```bash
mb event add --root <root> \
  --type <task|session|decision> \
  --id <ENTITY_ID> \
  --field <field> \
  --value "<value>"
```

- **Optimistic concurrency:** Never pass `--force-write` silently. If a `VersionConflict` occurs, inspect `mb status --root <root>` and ask the user before forcing.

## 4. Refresh Index, Render Safely, and Verify

```bash
mb index --root <root>
```

**Render safety check (mandatory):**
- If `<root>` is `memory-bank-events` (or another dedicated event directory), run:
  ```bash
  mb render --root <root>
  ```
- If `<root>` is `memory-bank`, check the first line of `memory-bank/tasks.md` first. Only render directly into `memory-bank` if it begins with `<!-- GENERATED FROM events/ — DO NOT EDIT -->`. Otherwise render to a separate directory so hand-edited Markdown is never overwritten:
  ```bash
  mb render --root memory-bank --out memory-bank/.generated
  ```

Verify state and zero conflicts:
```bash
mb status --root <root>
```

## 5. Knowledge Layer & Parallel-Mode Reminder

- T31 never edits knowledge-layer Markdown (`memory-bank/implementation-details/`, `techContext.md`, `systemPatterns.md`). Update those directly when durable technical knowledge changed.
- In parallel mode (`memory-bank-events/`), `/mb-update` does not touch the text-based `memory-bank/`; remind the user if they also want `/mem-update` run to keep the text Memory Bank in sync.
