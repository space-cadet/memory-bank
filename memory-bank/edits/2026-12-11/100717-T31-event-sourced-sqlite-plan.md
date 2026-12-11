---
kind: edit_chunk
id: t31-event-sourced-sqlite-plan-20261211-100717
created_at: 2026-12-11 10:07:17 IST
task_ids: [T31, T30, T29, T20, T13]
source_branch: main
source_commit: 0f4c40b63616290dfe332bf48e61042b9a686e5b
---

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
