---
kind: edit_chunk
id: 220400-T31-polish-handoff-live-fts
created_at: 2026-12-12 22:04:00 IST
task_ids: [T31]
source_branch: main
source_commit: dca18ec2a5927c9df93b607cb890069335946e4f
---

#### 22:04:00 IST - T31: Implement pilot polish pass, session handoff, and live-doc FTS5
- Modified `mb-cli/src/lib/event-import.js` - Replaced base64 binary payloads with metadata/size/sha256, skipped `database/` by default, added `--exclude` support, and fixed `normalizeStatus()` precedence and partial-phase handling
- Modified `mb-cli/src/commands/import.js` - Exposed `--exclude <list>` option on `mb import`
- Modified `mb-cli/src/lib/event-renderer.js` - Added atomic per-file `GENERATED_HEADER` overwrite protection, `session.handoff` rendering, Active/Paused/Cancelled task grouping, and newest-first `edit_history.md` ordering
- Modified `mb-cli/src/commands/render.js` - Added `-f, --force` flag for explicit overwrite override on `mb render`
- Modified `mb-cli/src/commands/event.js` - Added `mb handoff` (`session.handoff` events) and `--from-git` changed-file capture on `mb record`
- Modified `mb-cli/src/lib/sqlite-index.js` - Upgraded index schema to v2 with `handoffs` table, live Markdown knowledge-doc indexing superseding stale archives, and `source`/`source_path` FTS5 metadata
- Modified `mb-cli/src/commands/index-cmd.js` - Displayed live-doc counts, FTS5 hit origins, and `latestHandoff` summary in `mb index`, `mb query`, and `mb status`
- Modified `mb-cli/src/index.js` - Updated T31 command registration comments
- Modified `skills/mb-init/SKILL.md` - Replaced hardcoded local CLI path with portable resolution and documented binary/render safety
- Modified `skills/mb-load/SKILL.md` - Replaced hardcoded CLI path and documented `latestHandoff` and live-vs-archive FTS5 resolution
- Modified `skills/mb-update/SKILL.md` - Replaced hardcoded CLI path and documented `mb handoff`, `--from-git`, and render safety
- Modified `mb-cli/templates/skills/mb-init/SKILL.md` - Synced bundled `mb-init` template with `skills/mb-init/SKILL.md`
- Modified `mb-cli/templates/skills/mb-load/SKILL.md` - Synced bundled `mb-load` template with `skills/mb-load/SKILL.md`
- Modified `mb-cli/templates/skills/mb-update/SKILL.md` - Synced bundled `mb-update` template with `skills/mb-update/SKILL.md`
- Modified `mb-cli/test/t31a-event-store.test.js` - Added test for `mb record --from-git` file capture and cache exclusion
- Modified `mb-cli/test/t31b-sqlite-index.test.js` - Added test for `mb handoff` status/FTS and live Markdown superseding stale archives in parallel mode
- Modified `mb-cli/test/t31c-render.test.js` - Added test for render overwrite guard, handoff focus preservation, task grouping, and newest-first edit history
- Modified `mb-cli/test/t31e-import.test.js` - Added test for metadata-only binary import, default `database/` skip, `--exclude`, and `normalizeStatus()` edge cases
- Modified `memory-bank/implementation-details/event-sourced-sqlite-index-plan.md` - Documented `super-chat`/`soc_physics` pilot review and T31 polish pass (`32/32` tests + packed install passing)
- Modified `memory-bank/tasks/T31.md` - Logged T31 polish pass progress and verification results
- Modified `memory-bank/activeContext.md` - Updated T31 current focus and next steps
- Modified `memory-bank/session_cache.md` - Updated T31 live context and next session focus
- Modified `memory-bank/sessions/2026-12-12-evening.md` - Appended T31 polish pass summary
- Created `memory-bank/edits/2026-12-12/220400-T31-polish-handoff-live-fts.md` - Added canonical edit chunk for T31 polish pass
