---
name: mb-update
description: Record session work, task updates, and session handoffs into the T31 event-sourced Memory Bank, refresh the SQLite index, and render views safely.
---

# mb-update

Record completed work, task state transitions, and session handoffs as immutable T31 events, refresh the disposable SQLite index, and re-render one-way Markdown views.

## 1. Resolve CLI and Event Root

- CLI resolution (in order; requires Node 22+):
  1. Project-local CLI (`npx --no-install mb` or `./node_modules/.bin/mb`)
  2. `mb` on `PATH` (verify T31 support with `mb status --help`)
  3. Configured local checkout (`node "$MB_CLI_PATH"` if set, or `node ./mb-cli/src/index.js` inside `mb-core`)
  4. If no compatible CLI is available, stop and tell the user.
- Event root detection:
  1. If `<repo>/memory-bank-events/events/` exists → use `--root memory-bank-events`.
  2. Else if `<repo>/memory-bank/events/` exists → use `--root memory-bank`.
  3. Else → stop and tell the user no event-sourced Memory Bank exists (suggest `/mb-init`).

## 2. Gather Change Context

- If the session already identifies the task ID, summary, status change, and modified files, use them directly (skip broad discovery).
- Otherwise inspect `git status --short` and `git diff --stat`, and check `mb status --root <root>` to confirm the task ID and current status.
- Determine the local period (`morning`, `afternoon`, `evening`, `night`) in IST (or the project's timezone).
- Prefer `--from-git` on `mb record` when working in a clean/scoped Git working tree so modified tests and source files are not missed; pass explicit `--files "Action:path,..."` when unrelated working-tree changes should be excluded.

## 3. Preferred One-Command Close (`mb close`)

Record work, optional task updates, optional session handoff, index refresh, and safe view rendering in a single command (canonical statuses: `pending`, `in_progress`, `paused`, `completed`, `cancelled`; canonical priorities: `CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `P0`–`P3`):
```bash
mb close --root <root> \
  --task <TASK_ID> \
  --description "<concise summary of work done>" \
  --from-git \
  --period <morning|afternoon|evening|night> \
  [--files "Modified:path/one.ts,Created:path/two.ts"] \
  [--status <in_progress|completed|paused|pending|cancelled>] \
  [--title "<title>"] \
  [--priority <CRITICAL|HIGH|MEDIUM|LOW>] \
  [--focus <NEXT_OR_CURRENT_TASK_ID>] \
  [--handoff-summary "<concise state summary>"] \
  [--next "<next intended action>"] \
  [--open-question "<unresolved question or blocker>"] \
  [--ref "<path/to/knowledge-doc.md>"] \
  [--out memory-bank/.generated]
```
(`--next`, `--open-question`, and `--ref` are repeatable. For in-place side-by-side `memory-bank/`, pass `--out memory-bank/.generated` or `--no-render`; `mb close` automatically skips overwriting hand-maintained files lacking `<!-- GENERATED FROM events/ — DO NOT EDIT -->`.)

## 4. Granular Commands, Conflict Resolution & Health Checks

Use standalone commands when recording individual transitions without a full close:
```bash
mb record --root <root> --task <TASK_ID> --description "<summary>" --from-git
mb handoff --root <root> --focus <TASK_ID> --summary "<summary>" --next "<step>"
mb event add --root <root> --type <task|session|decision> --id <ENTITY_ID> --field <field> --value "<value>"
mb index --root <root>
mb render --root <root> [--out memory-bank/.generated]
```

- **Optimistic concurrency & conflict resolution:** Never pass `--force-write` or `--force` silently. If `mb status` or `mb doctor` reports an active conflict, ask the user and resolve it explicitly via:
  ```bash
  mb resolve --root <root> --event <CONFLICT_EVENT_ID> (--keep-current | --accept-attempted | --value "<val>") --note "<reason>" --render
  ```
- **Health check:** Run `mb doctor --root <root>` to verify event integrity, zero unresolved conflicts, `.gitignore` coverage for `.cache/`, index freshness, and rendered view alignment.

## 5. Knowledge Layer & Parallel-Mode Reminder

- T31 never edits knowledge-layer Markdown (`memory-bank/implementation-details/`, `techContext.md`, `systemPatterns.md`, `activeContext.md`). Update those directly when durable technical knowledge changed.
- In parallel mode (`memory-bank-events/`), `/mb-update` does not touch the text-based `memory-bank/`; remind the user if they also want `/mem-update` run to keep the text Memory Bank in sync.
