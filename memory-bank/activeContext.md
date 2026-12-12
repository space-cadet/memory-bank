# Active Context

*Last Updated: 2026-12-12 18:18:00 IST*

## Current Tasks
1. **[T31]**: Event-Sourced Memory Bank and Disposable SQLite Index (HIGH priority)
   - Status: 🔄 IN PROGRESS
   - Current Focus: Architecture plan recorded (`implementation-details/event-sourced-sqlite-index-plan.md`); ready for T31a vertical slice
   - Boundary: Production Memory Bank remains text-first until T31a–T31d pass worktree testing and 1-week dogfooding
   - Next: Implement T31a immutable per-event JSON store + `expected_version` checks directly inside `mb-cli`

2. **[T29]**: Evaluate Beads and Dolt for Multi-Worktree Memory Bank Coordination (HIGH priority)
   - Status: ⏸️ PAUSED
   - Current Focus: Deferred as an optional fallback while T31 (zero-daemon per-event JSON files) is built
   - Boundary: Revisit only if multi-user SQL branching becomes necessary

3. **[T28]**: Event-Backed Memory Bank Coordination (HIGH priority)
   - Status: ✅ COMPLETED
   - Current Focus: Experiment closed; findings promoted into T31
   - Boundary: Historical record; production remains text-first until T31 is validated
   - Recent Achievement: Imported, projected, round-tripped, and tested concurrent event behavior

4. **[T20] / [T30]**: Memory Bank Database Parser & Regeneration Drift Detection (MEDIUM/HIGH priority)
   - Status: ⏸️ PAUSED
   - Current Focus: Markdown-to-SQLite parser round-tripping and drift detection paused under T31
   - Recent Achievement: T28a validated loss-aware archive import on the ArXivite fixture, which replaces brittle regex round-tripping for legacy repos

5. **[T13]**: Implement Memory Bank CLI (HIGH priority)
   - Status: 🔄 IN PROGRESS
   - Current Focus: Shift runtime ownership into `mb-cli` under T31 instead of scaffolding copied `memory-bank/database/` packages
   - Recent Achievement: Fresh-project DB workflow bootstrap and completion paths verified
   - Next: Integrate T31a–T31c (`mb record`, `mb index`, `mb query`, `mb render`) directly in `mb-cli`

5. **[T27]**: Publish the Memory Bank CLI to npm (HIGH priority)
   - Status: 🔄 IN PROGRESS
   - Current Focus: `0.1.0-beta.1` is published and accepted; dist-tag cleanup is blocked by npm permission, while the GitHub Actions runtime update is CI-green
   - Dependencies: T13 CLI functionality and T25 clean-install/package lessons
   - Next: Obtain dist-tag management permission, then gather prerelease feedback before stable release

6. **[META-1]**: Memory Bank Update and Maintenance (HIGH priority)
   - Status: 🔄 IN PROGRESS
   - Current Focus: Unified `AGENTS.md` + `integrated-rules-v6.12.md` standard, bundled `mb-*`/`mem-*` skills in `mb-cli init`, and fast text-primary closeout workflow
   - Recent Achievement: Standardized 46 repos (including `mb-core`) on root `AGENTS.md` + `memory-bank/integrated-rules-v6.12.md`, bundled 7 `mb-*`/`mem-*` skills into `mb-cli init` (`28/28` tests + packed install passing), and archived `med-docs` v1 to `~/code/archive/med-docs`
   - Next: Review and commit unified `AGENTS.md` changes across repos; benchmark ordinary closeouts against T31d dogfooding

7. **[T25]**: Standalone Node Package (Browser-First) (HIGH priority)
   - Status: ✅ COMPLETED
   - Current Focus: Hold completed packaging work steady

8. **[T17]**: Maintenance and Upkeep of Integrated Rules (MEDIUM priority)
   - Status: 🔄 IN PROGRESS
   - Current Focus: Rules documentation v6.12 alignment

9. **[T22]**: AdminJS Database Management Interface (HIGH priority)
   - Status: ❌ CANCELLED (2025-11-22)
   - Reason: Excessive complexity/dependency hell. Shelved in favor of extending T19.

## Completed Tasks (Recent)
1. **[T21]**: Schema v1.1 Alignment
   - Status: ✅ COMPLETED (2026-06-26)
   - Output: Canonical schema, libraries, parsers, commands, templates, and tests aligned

2. **[T19 Phase 2 Refactor]**:
   - Status: ✅ COMPLETED (2025-11-22)
   - Output: Modular Viewer architecture

## Implementation Focus - Current Session (T28 Closeout)

- ✅ Copied a filtered ArXivite Memory Bank fixture to `/Users/deepak/code/mb-core-test/memory-bank/`
- ✅ Defined T28a import, T28b projection, and T28c concurrency-test stages
- ✅ Inventoried 1,002 files and defined the first versioned event envelope
- ✅ Completed T28a semantic import and initial retry/conflict behavior tests
- ✅ Completed deterministic projection and semantic round trips
- ✅ Completed parallel update, retry, duplicate, and contradiction behavior tests

## Historical Database Work (T21)
**Phase F.1: Schema consistency fix (2026-06-25 night):**
- ✅ Canonical schema.sql updated to v1.1 naming
- ✅ All lib files aligned (inserts.js, workflow.js, regenerate.js)
- ✅ Parser files aligned (parse-tasks.js, parse-sessions.js)
- ✅ CLI commands aligned (task.js, session.js)
- ✅ Templates synced from canonical
- ✅ Test data aligned (test-schema.js, generate-test-data.js)
- ✅ Documentation created (schema-protocol-reference.md, schema-audit-2026-06-25.md)
- ✅ Stale server-package/ deleted
- ✅ init-schema.js verification passed (10 tables, 23 indexes)
- ⬜ Downstream repo propagation (10 projects)
- ⬜ Record-only mode implementation
- ⬜ Backfill tool adaptation

## Next Steps
- Start T31a: build immutable per-event JSON store + `expected_version` checks directly in `mb-cli`
- Build T31b (`node:sqlite` gitignored index + FTS5 queries) and T31c (one-way `mb render` for generated Markdown views)
- Run T31d: 2-worktree Git concurrency test and 1-week `mb-core` dogfood benchmark against META-1 timings
- Keep T29 (Beads/Dolt) paused as a fallback and keep T20/T30 Markdown-to-SQLite parser backfill paused
- Do not migrate the production text-first Memory Bank until T31a–T31d succeed

## Current Decisions
1. **T31 is the active database/storage path**: immutable per-event JSON files in Git for structured state, gitignored local `node:sqlite` cache (replacing `sql.js`), runtime owned by `mb-cli`, and untouched Markdown for knowledge docs
2. **T29 (Beads/Dolt) and T20/T30 (regex backfill & regeneration drift) are paused**: zero-daemon event files avoid server/sync overhead and legacy repos use T28's loss-aware archive import
3. **T21 and T28 remain completed** historical records
4. **Text stays primary until T31 dogfooding validates faster, safer closeouts**
5. **No code changes until design validated** — document first, patch later
6. **Setup Wizard as Default**: All new projects see wizard first
7. **Skip Wizard for Existing**: Auto-detect initialized projects, skip to viewer
8. **Modular Architecture**: setup.js is standalone module, non-breaking
9. **No CLI Required**: Complete no-CLI workflow now possible
10. **Security First**: All paths validated, directory traversal prevented
11. **Backward Compatible**: mb init CLI still works, produces same results

## System Status
- **Database**: ✅ Operational in canonical repo and verified in Cloudy workspace
- **Insert/Regenerate Libs**: ✅ Canonical and generated-project workflow paths pass tests
- **CLI (T13)**: ✅ Fresh-project DB workflow bootstrap and verification path runs
- **Viewer (T19)**: ✅ Modular, Bug-free (Read-only mode)
- **Editor (T19)**: ✅ DB management, edit_history import, tasks/sessions/session_cache import
- **Setup Wizard (T19)**: ✅ Complete 4-step initialization flow
- **Template Creation**: ✅ All core files auto-generated
- **Management UI**: 🔄 Write capabilities pending (Phase 3 Part 2)
