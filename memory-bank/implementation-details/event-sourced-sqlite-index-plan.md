# Event-Sourced Memory Bank and Disposable SQLite Index Plan

*Created: 2026-12-11 10:07:17 IST*
*Last Updated: 2026-12-11 10:07:17 IST*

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
├── implementation-details/ # Hand-edited knowledge layer (never generated)
├── techContext.md          # Hand-edited knowledge layer (never generated)
├── productContext.md       # Hand-edited knowledge layer (never generated)
├── tasks.md                # One-way generated view (read-only header)
├── session_cache.md        # One-way generated view (read-only header)
└── edit_history.md         # One-way generated view (read-only header)
```

## Minimal Vertical Slice (T31 Spike)

1. **T31a — Event Store (`mb record` / `mb event add`)**: Writes one immutable JSON event with `expected_version` optimistic concurrency; independent fields converge and same-field collisions fail explicitly.
2. **T31b — Local Index (`mb index` / `mb query` / `mb status`)**: Incrementally builds/rebuilds `memory-bank/.cache/index.sqlite` using `node:sqlite` and exposes structured + FTS5 queries.
3. **T31c — One-Way Renderer (`mb render`)**: Deterministically renders `tasks.md`, `session_cache.md`, and `edit_history.md` with explicit `<!-- GENERATED FROM events/ — DO NOT EDIT -->` headers.
4. **T31d — Worktree & Dogfood Validation**: Test concurrent independent and conflicting writes across 2 real Git worktrees, then dogfood on `mb-core` for 1 week to compare closeout time against the META-1 text baseline (3–10 minutes).
5. **T31e — Thin MCP Server (optional/later)**: Expose the same write/query/render core as MCP tools for single-call agent closeouts.

## Boundaries and Trade-offs

- **Production remains text-first** until T31a–T31d pass validation and a separate migration decision is approved.
- **Beads/Dolt (T29) is deferred**, not rejected: per-event JSON files solve single-repo/multi-worktree Git coordination without a daemon; T29 remains a fallback only if multi-user SQL branching is later required.
- **T21 and T28 remain completed** historical records; **T30** remains preserved as paused context for the Markdown-to-SQLite regeneration incident.

## Related Documents
- [T31 Task](../tasks/T31.md)
- [T30 Task](../tasks/T30.md)
- [T28 Event-Backed Experiment Plan](./event-backed-memory-bank-plan.md)
- [T29 Beads/Dolt Experiment Plan](./beads-dolt-experiment-plan.md)
- [T20 Database Parser Plan](./database-parser-plan.md)
