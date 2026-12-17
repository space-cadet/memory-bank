# Event-Sourced Memory Bank and Disposable SQLite Index Plan

*Created: 2026-12-11 10:07:17 IST*
*Last Updated: 2026-12-17 14:27:52 IST*

## Context and Problem Summary

An audit of the current database implementation (`memory-bank/database/`, mirrored in `mb-cli/templates/memory-bank/database/`) identified three structural reasons the SQLite-first workflow has not succeeded in production:

1. **Split authority**: SQLite covers only the chronological layer (edits, tasks, sessions), while knowledge docs (`activeContext.md`, `implementation-details/`, `techContext.md`) remain manual Markdown. Regenerating from a partial database risks overwriting hand-edited files (as documented in T30's 2026-09-10 incident).
2. **Wrong SQLite engine for Git and concurrency**: `lib/sqlite.js` uses WASM `sql.js`, loading the entire `.db` binary into memory and rewriting it on disk. Binary `.db` files cannot merge in Git and lack real multi-process locking across concurrent agents or worktrees.
3. **Brittle backfill and heavy per-repo scaffolding**: Regex parsers (T20/T30) fail on real-world Markdown format drift across repositories, and every initialized project receives a copied `memory-bank/database/` sub-package requiring its own `pnpm install` and `mb db sync`.

T28 already validated the core mechanics needed for a zero-daemon Git-native alternative (`event-store.mjs`, `event-state.mjs`, `project-memory-bank-events.mjs`).

## Four Architectural Cuts

### 1. Separate Structured State from Knowledge Docs Permanently
- **Structured state** (tasks, dependencies, status, sessions, edit logs, decisions): stored as immutable per-event JSON files committed in Git (`memory-bank/events/<ulid>.json`). Independent writes across branches or worktrees never collide.
- **Knowledge layer** (`implementation-details/`, `techContext.md`, `productContext.md`): remains plain hand-edited Markdown. Never parsed for round-tripping or overwritten by generators.

### 2. Demote SQLite to a Gitignored Local Cache (`node:sqlite`, Not `sql.js`)
- Store the index at `memory-bank/.cache/index.sqlite` (gitignored, auto-rebuilt from `events/` whenever event hashes change).
- Replace `sql.js` with Node 22+'s built-in `node:sqlite` (zero native compilation dependencies, WAL locking, fast SQL queries, and FTS5 full-text search).

### 3. Eliminate Per-Repo `memory-bank/database/` Scaffolding
- Own the event store, SQLite indexer, projector, and viewer runtime directly inside `@space-cadet/memory-bank` (`mb-cli`).
- Project repositories contain only data (`events/`) and Markdown docs—no copied JS runtime, no per-repo `package.json`, no `pnpm install`, and no `mb db sync`.

### 4. Drop Cross-Project Round-Trip Backfill (T20 / T30)
- Use T28's loss-aware archive import ("preserve raw file + extract obvious metadata + log warnings") for legacy repos.
- Enforce strict schemas only on new forward-going events.

## Target Data Layout

```text
memory-bank/
├── events/                 # Committed, immutable per-event JSON files (structured authority)
│   └── <ulid>-<kind>.json
├── .cache/                 # Gitignored, disposable local index
│   └── index.sqlite        # Rebuilt automatically from events/ via node:sqlite + FTS5
├── implementation-details/ # Hand-edited system/subsystem architecture & design docs (never generated)
├── projectbrief.md         # Hand-edited knowledge layer (never generated)
├── techContext.md          # Hand-edited knowledge layer (never generated)
├── systemPatterns.md       # Hand-edited knowledge layer (never generated)
├── tasks.md                # One-way generated registry linking to tasks/<ID>.md
├── tasks/<ID>.md           # One-way generated per-task view (canonical text format, read-only header)
├── session_cache.md        # One-way generated cache linking to latest sessions/<date>-<period>.md
├── sessions/<date>-<p>.md  # One-way generated per-session view (canonical text format, read-only header)
└── edit_history.md         # One-way generated newest-first edit log (read-only header)
```

## Minimal Vertical Slice (T31 Spike)

1. **T31a — Event Store (`mb record` / `mb event add`)**: Writes one immutable JSON event with `expected_version` optimistic concurrency; independent fields converge and same-field collisions fail explicitly.
2. **T31b — Local Index (`mb index` / `mb query` / `mb status`)**: Incrementally builds/rebuilds `memory-bank/.cache/index.sqlite` using `node:sqlite` and exposes structured + FTS5 queries.
3. **T31c — One-Way Renderer (`mb render`)**: Deterministically renders `tasks.md`, `tasks/<ID>.md`, `session_cache.md`, `sessions/<YYYY-MM-DD>-<period>.md`, and `edit_history.md` in canonical text-based formats with local timestamps and explicit `<!-- GENERATED FROM events/ — DO NOT EDIT -->` headers so the Memory Bank remains 100% human-readable on disk even if SQLite or `mb-cli` is unavailable.
4. **T31d — Worktree & Dogfood Validation**: Test concurrent independent and conflicting writes across 2 real Git worktrees, then dogfood on `mb-core` for 1 week to compare closeout time against the META-1 text baseline (3–10 minutes).
5. **T31e — Thin MCP Server (optional/later)**: Expose the same write/query/render core as MCP tools for single-call agent closeouts.

## Boundaries and Trade-offs

- **Production remains text-first** until T31a–T31d pass validation and a separate migration decision is approved.
- **Beads/Dolt (T29) is deferred**, not rejected: per-event JSON files solve single-repo/multi-worktree Git coordination without a daemon; T29 remains a fallback only if multi-user SQL branching is later required.
- **T21 and T28 remain completed** historical records; **T30** remains preserved as paused context for the Markdown-to-SQLite regeneration incident.

## Implementation & Local Verification (2026-12-11)

- **CLI commands implemented inside `mb-cli`** (no npm deployment or version bump yet):
  - `mb event add` & `mb record` ([event.js](../../mb-cli/src/commands/event.js), [event-store.js](../../mb-cli/src/lib/event-store.js), [event-state.js](../../mb-cli/src/lib/event-state.js)): Crockford sortable IDs, atomic temp+link writes, bounded batch reads (64 files/batch to prevent macOS `EMFILE`), idempotent retries, and `expected_version` optimistic concurrency.
  - `mb index`, `mb query`, `mb status` ([index-cmd.js](../../mb-cli/src/commands/index-cmd.js), [sqlite-index.js](../../mb-cli/src/lib/sqlite-index.js)): lazy-imported `node:sqlite` (keeps non-SQLite `stderr` free of Node 22 experimental warnings), WAL mode, fingerprint-based no-op refresh, `documents` table, and FTS5 `snippet(...)` search.
  - `mb render` ([render.js](../../mb-cli/src/commands/render.js), [event-renderer.js](../../mb-cli/src/lib/event-renderer.js)): byte-for-byte deterministic one-way `tasks.md`, `session_cache.md`, and `edit_history.md` with read-only headers; never touches knowledge-layer Markdown docs.
  - `mb import` ([import.js](../../mb-cli/src/commands/import.js), [event-import.js](../../mb-cli/src/lib/event-import.js)): loss-aware archive import defaulting to **in-place** (`<root>/events/`, skipping `events/` and `.cache/`) unless `--source <dir>` is given, with an interactive verification prompt (`-y/--yes` to bypass) and pre-prompt path validation.
  - **Git-bounded root discovery** ([root-resolver.js](../../mb-cli/src/lib/root-resolver.js)): inside a Git repo/worktree (`.git` dir or file), resolves only `<git-root>/memory-bank` from any subdirectory without escaping above `.git`; outside Git, checks only `cwd/memory-bank` (never walking upward or scanning child repos). Write commands require an existing `memory-bank/` unless `--create` or an explicit `--root` is provided.
- **Verification**:
  - `npm test` in `mb-cli`: **27/27 tests passing** (unit + CLI + 2-worktree Git concurrency + import + root-resolver suites).
  - Non-destructive benchmark on the 1,002-file ArXivite fixture (`/Users/deepak/code/mb-core-test/memory-bank`): `1,591` events imported in `1.69 s` (idempotent re-run: `0` created / `1,591` duplicates), cold `node:sqlite` + FTS5 build in `493 ms` (`18.88 MB`), cached refresh `181 ms`, FTS5 queries `176–180 ms`, `mb record` `169 ms`, `mb render` `187 ms`, and 2-worktree ArXivite-scale merge in `103 ms` with `0` Git merge conflicts and explicit surfacing of a concurrent `task:META-1:status` conflict.

## Dogfood Findings — `super-chat` Parallel Trial (2026-12-12)

Set up a parallel event-sourced Memory Bank (`super-chat/memory-bank-events/`, with `.cache/` gitignored) from `super-chat/memory-bank/` using unmodified `mb-cli` (`import`, `index`, `render`, `status`, `query --search`):
- **Outcome:** `319` files imported cleanly into `445` immutable events (`42` tasks seeded, `0` duplicates, `0` conflicts); `mb status` and FTS5 `mb query --search` work across tasks, sessions, edits, and implementation docs without modifying `super-chat/memory-bank/`.
- **Findings queued for the next T31 polish pass (no `mb-cli` code changes made yet):**
  1. **Binary asset bloat on `mb import` (`event-import.js`):** `SKIP_NAMES` does not exclude `assets/` or legacy `database/`, and non-text files are stored as `raw_content_base64`. Importing `super-chat`'s `32 MB` of PNG/JPG mockups + legacy `database/` produced `46 MB` of JSON events and a `49 MB` `.cache/index.sqlite`. Candidate fix: add `--exclude` and/or store metadata + `sha256` without embedding large binary payloads in Git JSON events.
  2. **Unguarded `mb render` overwrites (`event-renderer.js` / `render.js`):** `--out` defaults to `--root` and writes `tasks.md`, `session_cache.md`, and `edit_history.md` unconditionally. On an in-place side-by-side repo, an accidental bare `mb render` would overwrite hand-edited Markdown. Candidate fix: refuse to overwrite files lacking `GENERATED_HEADER` unless `--force` is passed.
  3. **`normalizeStatus()` precedence (`event-import.js`):** `super-chat`'s `T6` (`🔄 PHASE A COMPLETE`) normalized to `completed` instead of `in_progress` because `/\bcomplet|done\b/` runs before `/\bin[_ -]?progress|active|wip\b/` and ignores partial-phase/emoji cues.
  4. **Cancelled tasks under `## Active Tasks` (`event-renderer.js`):** `renderSessionCacheMarkdown()` filters only `status !== 'completed'`, causing `cancelled` tasks (`T13`, `T17`, `T19`) to appear under `## Active Tasks`. Candidate fix: exclude `cancelled` (and optionally group `paused` separately).
  5. **Empty `edit_history.md` after archive import (`event-renderer.js`):** Historical `edits/*.md` import as `archive.recorded` (searchable via FTS5), while `edit_history.md` renders only forward-going `record.edit` events, so it initially displays `_No edits recorded yet._` until `mb record` runs. Document this explicitly for parallel adoption.

## Pilot Review & T31 Polish Pass (2026-12-12 Night)

Following independent review of both parallel pilots (`super-chat` and `soc_physics`), implemented the targeted polish pass in `mb-cli` and synced the bundled `mb-*` skills:
- **Import hygiene ([event-import.js](../../mb-cli/src/lib/event-import.js), [import.js](../../mb-cli/src/commands/import.js)):** Stopped base64-encoding binary assets (`raw_content_base64: null`, recording `source.byte_size` + `source.extension` + `sha256` instead); skipped `database/` and `database.old/` by default; added `--exclude <list>`; fixed `normalizeStatus()` to evaluate the primary status clause, treat partial-phase completion (`PHASE A COMPLETE`) as `in_progress`, and fall back to leading emojis.
- **Render safety & readability ([event-renderer.js](../../mb-cli/src/lib/event-renderer.js), [render.js](../../mb-cli/src/commands/render.js)):** Added per-file `GENERATED_HEADER` overwrite protection (atomic pre-check across `tasks.md`, `session_cache.md`, `edit_history.md`; `--force` to override); separated `## Active Tasks` and `## Paused Tasks` while excluding `cancelled`/`completed`; sorted `edit_history.md` newest-first.
- **Session continuity (`session.handoff`) & Git file capture ([event.js](../../mb-cli/src/commands/event.js)):** Added `mb handoff` (`--focus`, `--summary`, repeatable `--next`, `--open-question`, `--ref`) rendered at the top of `session_cache.md` and returned as `latestHandoff` in `mb status`, so trailing `META-1` edits no longer hijack focus. Added `--from-git` on `mb record` to capture changed working-tree files while excluding `events/` and `.cache/`.
- **Live knowledge-doc FTS5 ([sqlite-index.js](../../mb-cli/src/lib/sqlite-index.js), [index-cmd.js](../../mb-cli/src/commands/index-cmd.js)):** Upgraded local index schema (`v2`) to store `handoffs`, index live hand-edited Markdown docs (including sibling `memory-bank/` in parallel `memory-bank-events/` mode) with mtime/size fingerprinting, suppress superseded `archive.recorded` FTS duplicates, and tag FTS matches with `source` (`live` | `archive` | `event`) and `source_path`.
- **Portable `mb-*` skills:** Removed hardcoded `/Users/deepak/code/mb-core/...` fallback paths in `skills/mb-{init,load,update}/SKILL.md` and `mb-cli/templates/skills/mb-{init,load,update}/SKILL.md` and documented `mb handoff`, `--from-git`, and live-doc FTS.
- **Verification:** `npm test` (**32/32 passing**), `npm run pack:check`, and `npm run test:packed` all pass in `mb-cli/`.

## Hardening Sprint — `mb close`, `mb resolve`, `mb doctor`, and Write Validation (2026-12-12 Late Night)

Strengthened the Event-Based System (EBS) with four core operational capabilities:
- **Write-time validation ([event-validators.js](../../mb-cli/src/lib/event-validators.js)):** Validates and canonically normalizes task `status` (`pending`, `in_progress`, `paused`, `completed`, `cancelled`), `priority` (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `P0`–`P3`), and `period` (`morning`, `afternoon`, `evening`, `night`) before immutable events are written.
- **Conflict resolution ([event-state.js](../../mb-cli/src/lib/event-state.js), [event.js](../../mb-cli/src/commands/event.js)):** Added `conflict.resolved` event replay and `mb resolve` (`--event` / `--key` with `--keep-current`, `--accept-attempted`, or `--value`, plus `--note` and `--render`), clearing targeted conflicted `event_id`s without hiding future conflicts.
- **One-command session close (`mb close` in [event.js](../../mb-cli/src/commands/event.js)):** Records task updates (`--status`, `--title`, `--summary`, `--depends-on`, `--priority`) + work entry (with `--from-git`, skipping `.DS_Store`/`events/`/`.cache/`) + optional `session.handoff` (sharing auto-detected local `--period`), safely renders all views (`tasks.md`, `tasks/<ID>.md`, `session_cache.md`, `sessions/<date>-<period>.md`, `edit_history.md`) *before* refreshing `.cache/index.sqlite` so `mb doctor` stays immediately fresh.
- **Health check (`mb doctor` in [event-doctor.js](../../mb-cli/src/lib/event-doctor.js), [doctor.js](../../mb-cli/src/commands/doctor.js)):** Read-only check verifying event JSON/schema integrity, canonical fields, zero unresolved conflicts, `.gitignore` coverage for `.cache/` (canonicalizing macOS symlinks), SQLite index freshness, and concise rendered-view alignment (`--strict` exits non-zero on warnings).
- **Composable `mb-*` skills:** `mb-init`, `mb-load` (with direct Markdown fallback if CLI/SQLite is unavailable), `mb-update`, plus dedicated knowledge-layer skills `mb-scan` (read-only cross-layer ownership scan) and `mb-docs` (initializes/updates system-level knowledge docs, never creating impl docs for minor fixes), bundled in `mb-cli/src/commands/init.js` (`SKILL_DIRS`) and synced across `skills/`, `mb-cli/templates/skills/`, and `~/.agents/skills/`. Verified `npm test` (`36/36`), `npm run pack:check`, and `npm run test:packed`.

## Related Documents
- [T31 Task](../tasks/T31.md)
- [T30 Task](../tasks/T30.md)
- [T28 Event-Backed Experiment Plan](./event-backed-memory-bank-plan.md)
- [T29 Beads/Dolt Experiment Plan](./beads-dolt-experiment-plan.md)
- [T20 Database Parser Plan](./database-parser-plan.md)
