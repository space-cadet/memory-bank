---
kind: edit_chunk
id: meta-1-agents-md-and-skills-unification-20261212-181800
created_at: 2026-12-12 18:18:00 IST
task_ids: [META-1]
source_branch: main
source_commit: 3836e3166e03eb9e789f47d4d5f0a5e898d7821b
---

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
