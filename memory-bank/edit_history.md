# Edit History

*Last Updated: 2026-12-12 18:18:00 IST*

---

## 2026-12-12

#### 18:18:00 IST - META-1: Unify agent instructions on AGENTS.md and bundle mb/mem skills in mb-cli
- Created `AGENTS.md` - Added unified root agent guide for `mb-core` consolidating commands, rules, and skill layout
- Created `memory-bank/integrated-rules-v6.12.md` - Mirrored canonical v6.12 rules inside `mb-core/memory-bank/` for self-containment
- Deleted `.cursorrules` - Removed legacy root Cursor rules file
- Deleted `.roomodes` - Removed legacy Roo modes configuration
- Deleted `.roo/` - Removed legacy Roo system prompt files
- Deleted `memory-bank/.cursorrules` - Removed legacy Memory Bank Cursor rules (migrated into `AGENTS.md`)
- Deleted `memory-bank/CLAUDE.md` - Removed legacy Claude guide (migrated into `AGENTS.md`)
- Deleted `memory-bank/database/CLAUDE.md` - Removed legacy database Claude guide
- Deleted `mb-cli/memory-bank/.cursorrules` - Removed legacy CLI Memory Bank Cursor rules
- Deleted `mb-cli/templates/memory-bank/.cursorrules` - Stopped shipping `.cursorrules` template
- Deleted `examples/app-dash/.cursorrules` - Removed legacy example Cursor rules
- Deleted `examples/spin_network_app/.cursorrules` - Removed legacy example Cursor rules
- Created `skills/mb-init/SKILL.md` - Bundled `mb-init` skill in `mb-core`
- Created `skills/mb-load/SKILL.md` - Bundled `mb-load` skill in `mb-core`
- Created `skills/mb-update/SKILL.md` - Bundled `mb-update` skill in `mb-core`
- Created `skills/mem-format/SKILL.md` - Bundled `mem-format` skill in `mb-core`
- Created `skills/mem-load/SKILL.md` - Bundled `mem-load` skill in `mb-core`
- Created `skills/mem-scan/SKILL.md` - Bundled `mem-scan` skill in `mb-core`
- Created `skills/mem-update/SKILL.md` - Bundled `mem-update` skill in `mb-core`
- Created `mb-cli/templates/skills/` - Bundled all 7 `mb-*` and `mem-*` skills into the `mb-cli` npm package templates
- Modified `mb-cli/src/commands/init.js` - Replaced `.cursorrules` generation with root `AGENTS.md` and added `--skills` / default `.agents/skills/` installation
- Modified `mb-cli/src/index.js` - Documented `AGENTS.md` under `--core` and added `--skills` option on `mb init`
- Modified `mb-cli/src/lib/writers.js` - Replaced `writeCursorrulesFile` with `writeAgentsMdFile` and updated generated `README.md` references
- Modified `mb-cli/memory-bank/README.md` - Replaced `.cursorrules` references with root `AGENTS.md`
- Modified `mb-cli/test/cli.test.js` - Added assertions for `AGENTS.md`, absence of `.cursorrules`, and bundled `mb-*`/`mem-*` skills (`28/28` passing)
- Modified `mb-cli/scripts/test-packed-install.mjs` - Verified packed tarball installs `AGENTS.md`, `integrated-rules-v6.12.md`, and `.agents/skills/` without `.cursorrules`
- Modified `memory-bank/tasks/META-1.md` - Logged `mb-core` changes, 46-repo `AGENTS.md` standardization rollout, and `med-docs` v1 archival
- Created `memory-bank/sessions/2026-12-12-evening.md` - Recorded evening standardization session, verification, and deferred items
- Modified `memory-bank/session_cache.md` - Linked `sessions/2026-12-12-evening.md` and updated `META-1` context
- Modified `memory-bank/activeContext.md` - Updated `META-1` current focus and recent achievement
- Created `memory-bank/edits/2026-12-12/181800-META-1-agents-md-and-skills-unification.md` - Added canonical edit chunk for this closeout
- Modified `memory-bank/edit_history.md` - Refreshed generated history view with the 2026-12-12 META-1 entry

## 2026-12-11

#### 10:07:17 IST - T31: Record event-sourced Memory Bank and disposable SQLite index plan
- Created `memory-bank/tasks/T31.md` - Opened T31 with subtasks T31a–T31e for event-sourced state and disposable `node:sqlite` indexing inside `mb-cli`
- Created `memory-bank/implementation-details/event-sourced-sqlite-index-plan.md` - Documented the four architectural cuts, target data layout, minimal spike, and migration boundaries
- Created `memory-bank/sessions/2026-12-11-morning.md` - Recorded the database architecture audit, decisions, and next steps
- Modified `memory-bank/tasks/T30.md` - Preserved remote parser-drift task and marked it paused alongside T20 while T31 is evaluated
- Modified `memory-bank/tasks/T29.md` - Paused Beads/Dolt evaluation as an optional fallback while T31 is prioritized
- Modified `memory-bank/tasks/T20.md` - Paused cross-project round-trip Markdown backfill in favor of T28 loss-aware archive import
- Modified `memory-bank/tasks/T13.md` - Recorded direction shift to own the event/index runtime directly inside `mb-cli`
- Modified `memory-bank/tasks.md` - Registered T31, marked T30, T29, and T20 paused, and updated task relationships and counts
- Modified `memory-bank/activeContext.md` - Set T31 as active focus and updated decisions and next steps
- Modified `memory-bank/session_cache.md` - Linked `sessions/2026-12-11-morning.md` and updated active/paused task focus
- Modified `memory-bank/systemPatterns.md` - Added the T31 event-sourced state and disposable SQLite index architecture pattern
- Created `memory-bank/edits/2026-12-11/100717-T31-event-sourced-sqlite-plan.md` - Added the canonical edit chunk for this closeout
- Modified `memory-bank/edit_history.md` - Refreshed the generated history view

## 2026-09-24

#### 15:41:13 IST - META-1: Record workflow measurements and coordination experiment plan
- Modified `memory-bank/tasks/META-1.md` - Added measured closeout timings and remaining benchmark work
- Modified `memory-bank/sessions/2026-09-24-night.md` - Recorded follow-up timings, candidate research, and experiment status
- Created `memory-bank/tasks/T29.md` - Opened a bounded Beads/Dolt multi-worktree evaluation
- Created `memory-bank/implementation-details/beads-dolt-experiment-plan.md` - Specified test stages, recovery checks, and decision thresholds
- Modified `memory-bank/implementation-details/beads-comparison.md` - Added current candidate assessment and references
- Modified `memory-bank/tasks.md` - Registered T29 and updated task counts
- Modified `memory-bank/activeContext.md` - Added T29 focus and next steps
- Modified `memory-bank/session_cache.md` - Added the planned evaluation and timing follow-up
- Modified `memory-bank/edit_history.md` - Refreshed the generated history view

#### 01:17:41 IST - META-1: Shorten routine Memory Bank updates
- Modified `skills/mb-text-workflow/SKILL.md` - Added targeted discovery and conditional record updates
- Created `mb-cli/scripts/validate-memory-update.mjs` - Added focused edit-chunk and record validation
- Modified `memory-bank/tasks/META-1.md` - Recorded the workflow improvement and remaining timing check
- Modified `memory-bank/tasks.md` - Registered the existing META-1 task
- Modified `memory-bank/activeContext.md` - Updated the current maintenance focus
- Modified `memory-bank/session_cache.md` - Linked the current session and next measurement step
- Created `memory-bank/sessions/2026-09-24-night.md` - Recorded the review and implementation outcome
- Modified `memory-bank/edit_history.md` - Refreshed the generated history view

## 2026-09-08

#### 17:15:16 IST - T28: Synchronize closeout records
- Modified `memory-bank/tasks.md` - Moved the completed T28 task family into the completed registry and refreshed counts
- Modified `memory-bank/tasks/T20.md` - Recorded the completed ArXivite fixture test and retained open generic parser work
- Modified `memory-bank/activeContext.md` - Removed stale T28 planning and round-trip next steps
- Modified `memory-bank/progress.md` - Removed duplicate open T28 checklist items and recorded the final experimental status
- Modified `memory-bank/systemPatterns.md` - Recorded immutable event files as the candidate and shared JSONL as export-only
- Modified `memory-bank/implementation-details/database-update-workflow-plan.md` - Added the T28 result without changing the SQLite design history
- Modified `memory-bank/implementation-details/event-backed-memory-bank-plan.md` - Corrected stale interim wording
- Modified `memory-bank/sessions/2026-09-08-afternoon.md` - Corrected the session header and initial status wording
- Created `memory-bank/edits/2026-09-08/171516-T28-memory-bank-cleanup.md` - Added the canonical edit chunk
- Modified `memory-bank/edit_history.md` - Added the generated-view entry

#### 16:55:56 IST - T28: Complete projection and concurrency experiment
- Created `mb-cli/scripts/project-memory-bank-events.mjs` - Added deterministic source and Markdown projections
- Created `mb-cli/scripts/event-store.mjs` - Added immutable per-event JSON storage
- Created `mb-cli/test/event-projection.test.js` - Covered byte-stable views and round-trip preservation
- Created `mb-cli/test/event-store.test.js` - Covered independent writes, retries, and ID collisions
- Modified `mb-cli/test/event-import.test.js` - Covered order-independent updates and status, ownership, and decision conflicts
- Modified `memory-bank/tasks/T28.md` - Recorded recommendation and experiment completion
- Modified `memory-bank/tasks/T28b.md` - Marked projection and round-trip acceptance complete
- Modified `memory-bank/tasks/T28c.md` - Marked concurrency acceptance complete
- Modified `memory-bank/tasks.md` - Updated T28 task-family status
- Modified `memory-bank/implementation-details/event-backed-memory-bank-plan.md` - Recorded projection, concurrency, and recommendation evidence
- Modified `memory-bank/activeContext.md` - Closed the experiment without changing production behavior
- Modified `memory-bank/progress.md` - Recorded the final T28 outcome
- Modified `memory-bank/session_cache.md` - Updated the completed experiment state
- Modified `memory-bank/sessions/2026-09-08-afternoon.md` - Appended closeout evidence
- Created `memory-bank/edits/2026-09-08/165556-T28-projection-concurrency-closeout.md` - Added the canonical edit chunk
- Modified `memory-bank/edit_history.md` - Added the generated-view entry

#### 16:48:10 IST - T28a: Complete semantic event import
- Created `mb-cli/scripts/event-state.mjs` - Added a small resolver for retry and conflict tests
- Modified `mb-cli/scripts/import-memory-bank-events.mjs` - Added observed task-link and decision events
- Modified `mb-cli/test/event-import.test.js` - Added semantic import and conflict behavior tests
- Modified `memory-bank/tasks/T28a.md` - Marked semantic import acceptance complete
- Modified `memory-bank/tasks/T28.md` - Recorded T28a completion and T28b handoff
- Modified `memory-bank/tasks.md` - Marked T28a completed in the registry
- Modified `memory-bank/implementation-details/event-backed-memory-bank-plan.md` - Recorded event counts and state rules
- Modified `memory-bank/activeContext.md` - Set T28b as the next focus
- Modified `memory-bank/progress.md` - Recorded completed import work and projection handoff
- Modified `memory-bank/session_cache.md` - Updated the current session state
- Modified `memory-bank/sessions/2026-09-08-afternoon.md` - Appended semantic-import evidence
- Created `memory-bank/edits/2026-09-08/164810-T28a-semantic-import.md` - Added the canonical edit chunk
- Modified `memory-bank/edit_history.md` - Added the generated-view entry

#### 16:35:22 IST - T28a: Add read-only event import evidence
- Created `mb-cli/scripts/import-memory-bank-events.mjs` - Added a separate-output JSONL importer with stable event IDs and source preservation
- Created `mb-cli/test/event-import.test.js` - Covered source safety, non-text preservation, and output-folder rejection
- Modified `memory-bank/tasks/T28a.md` - Recorded importer, report, and repeatability results
- Modified `memory-bank/implementation-details/event-backed-memory-bank-plan.md` - Added first-import findings and remaining work
- Modified `memory-bank/activeContext.md` - Set relationship and decision extraction as the next action
- Modified `memory-bank/progress.md` - Recorded successful file-level import coverage
- Modified `memory-bank/session_cache.md` - Updated the current T28a state
- Modified `memory-bank/sessions/2026-09-08-afternoon.md` - Appended importer evidence
- Created `memory-bank/edits/2026-09-08/163522-T28a-read-only-import.md` - Added the canonical edit chunk
- Modified `memory-bank/edit_history.md` - Added the generated-view entry

#### 16:26:03 IST - T28a: Record fixture inventory and event envelope
- Modified `memory-bank/implementation-details/event-backed-memory-bank-plan.md` - Added fixture findings and the first loss-aware event envelope
- Modified `memory-bank/tasks/T28a.md` - Marked inventory and event-envelope design complete
- Modified `memory-bank/activeContext.md` - Set importer implementation as the next action
- Modified `memory-bank/progress.md` - Recorded T28a design progress
- Modified `memory-bank/session_cache.md` - Updated the current T28a state
- Modified `memory-bank/sessions/2026-09-08-afternoon.md` - Appended the inventory findings
- Created `memory-bank/edits/2026-09-08/162603-T28a-fixture-inventory.md` - Added the canonical edit chunk
- Modified `memory-bank/edit_history.md` - Added the generated-view entry

#### 16:09:24 IST - T28: Record event-backed Memory Bank experiment
- Created `memory-bank/tasks/T28.md` - Added the event-backed coordination parent task
- Created `memory-bank/tasks/T28a.md` - Added the Markdown-to-event import stage
- Created `memory-bank/tasks/T28b.md` - Added the deterministic projection stage
- Created `memory-bank/tasks/T28c.md` - Added the parallel merge and conflict stage
- Created `memory-bank/implementation-details/event-backed-memory-bank-plan.md` - Added the canonical experiment plan
- Modified `memory-bank/tasks/T20.md` - Linked parser work to the ArXivite fixture and T28a
- Modified `memory-bank/tasks.md` - Registered T20 and the T28 task family
- Modified `memory-bank/activeContext.md` - Set T28 as the current experiment focus
- Modified `memory-bank/session_cache.md` - Recorded the T28 planning session and next action
- Modified `memory-bank/progress.md` - Added T28 progress and retained T21 as completed
- Modified `memory-bank/systemPatterns.md` - Added the experimental event-backed pattern
- Modified `memory-bank/implementation-details/database-update-workflow-plan.md` - Linked the alternative T28 evaluation
- Created `memory-bank/sessions/2026-09-08-afternoon.md` - Recorded the approved planning session
- Created `memory-bank/edits/2026-09-08/160924-T28-event-backed-plan.md` - Added the canonical edit chunk
- Modified `memory-bank/edit_history.md` - Added the generated-view entry for this update

## 2026-08-14

#### 14:58:28 IST - T27: Beta release session closeout
- Modified `mb-cli/.github/workflows/mb-cli.yml` - Updated GitHub Actions to Node 24-compatible action runtimes while retaining Node 20 package testing
- Modified `memory-bank/tasks/T27.md` - Recorded beta publication, CI acceptance, remaining dist-tag permission issue, and stable-release follow-up
- Modified `memory-bank/implementation-details/npm-package-publication.md` - Updated publication evidence and retained release limitations
- Modified `memory-bank/activeContext.md` - Refreshed T27 current focus and next steps
- Modified `memory-bank/progress.md` - Replaced stale prerelease checklist with published-beta status
- Modified `memory-bank/session_cache.md` - Pointed cache to the completed evening session and refreshed current T27 state
- Modified `memory-bank/sessions/2026-08-14-evening.md` - Appended CI follow-up and session closeout
- Modified `memory-bank/tasks.md` - Refreshed registry timestamp
- Modified `memory-bank/edit_history.md` - Added this closeout audit entry

## 2026-06-26

#### 13:21:04 IST - T21: Completed schema v1.1 alignment: migrated sessions table to short column names (date, period, focus), fixed task_items updated→last_updated, updated all JS source files, templates, tests, and server code. Regenerated markdown. Committed and pushed.
- Modified `mb-cli/src/commands/task.js` - Modified mb-cli/src/commands/task.js
- Modified `mb-cli/src/commands/session.js` - Modified mb-cli/src/commands/session.js
- Modified `mb-cli/src/commands/db.js` - Modified mb-cli/src/commands/db.js
- Modified `memory-bank/database/schema.sql` - Modified memory-bank/database/schema.sql
- Modified `memory-bank/database/lib/inserts.js` - Modified memory-bank/database/lib/inserts.js
- Modified `memory-bank/database/lib/workflow.js` - Modified memory-bank/database/lib/workflow.js
- Modified `memory-bank/database/lib/regenerate.js` - Modified memory-bank/database/lib/regenerate.js
- Modified `memory-bank/database/parse-sessions.js` - Modified memory-bank/database/parse-sessions.js
- Modified `memory-bank/database/test-schema.js` - Modified memory-bank/database/test-schema.js
- Modified `memory-bank/database/test-workflow.js` - Modified memory-bank/database/test-workflow.js
- Modified `memory-bank/database/server.js` - Modified memory-bank/database/server.js
- Modified `memory-bank/database/public/js/ui.js` - Modified memory-bank/database/public/js/ui.js
- Modified `memory-bank/database/generate-test-data.js` - Modified memory-bank/database/generate-test-data.js
- Modified `memory-bank/database/memory_bank.db` - Modified memory-bank/database/memory_bank.db
- Modified `memory_bank.db` - Modified memory_bank.db


## 2026-05-22

#### 19:23:50 IST - T999: Verification record only
