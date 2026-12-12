---
kind: edit_chunk
id: 234000-T31-close-resolve-doctor
created_at: 2026-12-12 23:40:00 IST
task_ids: [T31]
source_branch: main
source_commit: dca18ec2a5927c9df93b607cb890069335946e4f
---

#### 23:40:00 IST - T31: Add mb close, mb resolve, mb doctor, and write-time validation
- Created `mb-cli/src/lib/event-validators.js` - Enforced canonical task statuses, priorities, and session periods before writing immutable events
- Modified `mb-cli/src/lib/event-state.js` - Added `conflict.resolved` event replay and `parseStateKey()` to clear targeted conflicts without hiding future ones
- Modified `mb-cli/src/lib/event-renderer.js` - Exported `buildRenderedViews()` and tagged hand-maintained overwrite errors with `E_HAND_MAINTAINED`
- Modified `mb-cli/src/lib/sqlite-index.js` - Added read-only `checkIndexFreshness()` helper for `mb doctor`
- Created `mb-cli/src/lib/event-doctor.js` - Implemented read-only checks for event JSON/schema integrity, active conflicts, `.gitignore` coverage, index freshness, and rendered view drift
- Created `mb-cli/src/commands/doctor.js` - Added `mb doctor` CLI command with `--strict` and `--json` support
- Modified `mb-cli/src/commands/event.js` - Added write-time validation, one-command `mb close` (record + handoff + index + safe render), and `mb resolve` (`--keep-current`, `--accept-attempted`, `--value`)
- Modified `mb-cli/src/index.js` - Registered `doctor` command and updated T31 command comments
- Modified `skills/mb-init/SKILL.md` - Updated verification step to use `mb doctor`
- Modified `skills/mb-load/SKILL.md` - Documented `mb resolve` and `mb doctor` for conflict handling and store diagnostics
- Modified `skills/mb-update/SKILL.md` - Made `mb close` the primary one-command closeout and documented `mb resolve` and `mb doctor`
- Modified `mb-cli/templates/skills/mb-init/SKILL.md` - Synced bundled `mb-init` template
- Modified `mb-cli/templates/skills/mb-load/SKILL.md` - Synced bundled `mb-load` template
- Modified `mb-cli/templates/skills/mb-update/SKILL.md` - Synced bundled `mb-update` template
- Modified `mb-cli/test/t31d-worktree.test.js` - Extended 2-worktree conflict test with `mb resolve --accept-attempted --render` and `mb doctor --strict`
- Created `mb-cli/test/t31g-close-resolve-doctor.test.js` - Added unit and CLI tests for write-time validation, `mb close`, `mb resolve`, and `mb doctor` (`36/36` tests passing)
- Modified `memory-bank/implementation-details/event-sourced-sqlite-index-plan.md` - Documented EBS hardening sprint (`mb close`, `mb resolve`, `mb doctor`, validation) and verification
- Modified `memory-bank/tasks/T31.md` - Updated related files and logged hardening sprint progress
- Modified `memory-bank/activeContext.md` - Updated T31 status and next steps after hardening sprint
- Modified `memory-bank/session_cache.md` - Updated live T31 context and next session focus
- Modified `memory-bank/sessions/2026-12-12-evening.md` - Appended T31 hardening sprint entry
- Created `memory-bank/edits/2026-12-12/234000-T31-close-resolve-doctor.md` - Added canonical edit chunk for EBS hardening sprint
- Modified `memory-bank/edit_history.md` - Refreshed generated edit history view with 2026-12-12 META-1 and T31 chunks
