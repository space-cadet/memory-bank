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

## 2. Gather Change Context & Knowledge-Doc Check

- If a `/mb-scan` handoff already exists in this session, reuse its task ID, summary, status change, modified files, and knowledge-doc targets directly.
- Otherwise, if the session already identifies the task ID, summary, status change, and modified files, use them directly (skip broad discovery); if ownership or doc impact is unclear, run `/mb-scan` first.
- `--period` auto-detects from local clock time (`morning`, `afternoon`, `evening`, `night`) if omitted.
- Prefer `--from-git` on `mb record` / `mb close` when working in an uncommitted/scoped Git working tree (`.DS_Store`, `events/`, and `.cache/` are skipped automatically); if work was already committed, pass explicit `--files "Action:path,..."`.
- **Knowledge layer gate (for architectural/design work):** Events record *what* happened (including minor fixes and routine edits); `implementation-details/` and core knowledge docs document **system/subsystem architecture, contracts, and design plans** (live-indexed by FTS5). Before running `mb close`, check whether this session changed system architecture, contracts, schemas, or an active design plan. If yes, run `/mb-docs` (Mode 2) *first*—updating an existing doc, or creating a new `implementation-details/` doc only for a new subsystem/major initiative (never for minor fixes)—then pass every created/updated doc path via `--ref <path>` into `mb close` so `mb index` re-indexes it and `latestHandoff.references` links it.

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
  [--summary "<task goal/description>"] \
  [--depends-on "<T28, T13>"] \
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

- The `mb` CLI never edits knowledge-layer Markdown (`memory-bank/implementation-details/`, `techContext.md`, `systemPatterns.md`, `projectbrief.md`). Use `/mb-docs` (or `/mb-scan` → `/mb-docs`) when durable technical knowledge changed, and link updated paths via `mb close --ref <path>`.
- In parallel mode (`memory-bank-events/`), `/mb-update` does not touch the text-based `memory-bank/` operational files (`tasks.md`, `session_cache.md`, `edit_history.md`, `edits/`); remind the user if they also want `/mem-update` run to keep the text Memory Bank in sync.
