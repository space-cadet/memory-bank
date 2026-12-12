# META-1: Memory Bank Update and Maintenance

*Created: 2025-11-13*
*Last Updated: 2026-12-12 18:18:00 IST*

**Status**: 🔄 **IN_PROGRESS**
**Priority**: high

## Details

[Details](tasks/META-1.md)

## 2026-12-12: Unify agent instructions on `AGENTS.md` and bundle `mb-*`/`mem-*` skills

- Standardized the project instruction framework on a single root `AGENTS.md` plus a self-contained `memory-bank/integrated-rules-v6.12.md` in each repository, replacing legacy tool-specific files (`.cursorrules`, `.clinerules`, `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `.windsurf/`, `.roo/`, `.roomodes`, `.claude/`, `.specify/`, `.crush/`, `.commandcode/`).
- Cleaned up `mb-core` itself (added root `AGENTS.md` and `memory-bank/integrated-rules-v6.12.md`, removed legacy `.cursorrules`, `.roomodes`, `.roo/`, and `CLAUDE.md` files).
- Bundled all seven `mb-*` and `mem-*` skills (`mb-init`, `mb-load`, `mb-update`, `mem-format`, `mem-load`, `mem-scan`, `mem-update`) into `skills/` and `mb-cli/templates/skills/`, and updated `mb init` (`--core`, `--skills`, `--full`, default) to generate root `AGENTS.md` and install `.agents/skills/` instead of `.cursorrules`.
- Verified `mb-cli` with `npm test` (`28/28` passing) and `npm run test:packed` (tarball install + `mb init --full` passing).
- Audited and rolled out the unified `AGENTS.md` + `memory-bank/integrated-rules-v6.12.md` layout across **46 repositories** total (`mb-core` + 45 personal repos across `~/code/`), migrating real project rules before deleting legacy files; archived superseded `med-docs` v1 to `~/code/archive/med-docs`. Left `agents/*` workspaces and `process-monitor` deferred. Changes left uncommitted across repos for user review.

## 2026-09-24: Faster text-primary closeout

- Aligned the global `$mem-update` instructions with the repository text workflow: targeted discovery for known session work, wider scans only when evidence is missing.
- Connected `$mem-scan` findings to `$mem-update` and the final change summary to `$commit-message` so the three-step sequence does not repeat the same analysis.
- Added a focused edit-chunk validator to check provenance, action format, paths, touched registry rows, and the session link.
- Kept Markdown and edit chunks authoritative; SQLite regeneration still requires verified backfill and round-trip equivalence.

## 2026-09-24: Follow-up measurements and multi-worktree research

- The user measured `mem-scan` at 56 seconds and `mem-update` plus `commit-message` at 3m51s; a larger session measured 1m9s plus 6m56s. These are useful observations, not yet a controlled before/after comparison.
- A MedDocs v2 three-step closeout was reported at about 40 minutes; the inspected Codex log spanned about 37.5 minutes. Investigation breadth and failed patch attempts were identified as likely contributors.
- Refined the global workflows to avoid source-tree rediscovery and repeated test or migration investigation when the scan handoff already contains the needed evidence.
- Next: collect timings from several ordinary closeouts and compare total chain time and update time separately.

## Subtasks

- [x] Update progress.md with latest task statuses (T13-T21, T3 95%, experimental notes)
- [x] Update changelog.md with November 2025 entries (T21, T20a, T20, T19, T17)
- [x] Update projectbrief.md with current features and Phase 3 expansion
- [x] Update productContext.md with T19 viewer, T13 CLI capabilities
- [x] Update .cursorrules with operational implementation guidelines
- [x] Update systemPatterns.md with Tiered Knowledge Structure and experimental patterns
- [x] Update techContext.md with web viewer and CLI implementation details
- [x] Verify database paradigm properly flagged as experimental (not production-ready)
- [x] Document adaptive format parser (T20a) integration approach
- [x] Update README.md with comprehensive project structure and status

## Dependencies

- T20
- T20a
- T21
