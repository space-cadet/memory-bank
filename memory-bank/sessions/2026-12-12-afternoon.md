# Session 2026-12-12 - Afternoon
*Created: 2026-12-12 16:43:07 IST*
*Last Updated: 2026-12-12 16:43:07 IST*

## Focus Task
T31: Event-Sourced Memory Bank and Disposable SQLite Index (T31d dogfooding)

## Work Completed
- Onboarded `super-chat` to a parallel side-by-side event-sourced Memory Bank (`super-chat/memory-bank-events/`, with `memory-bank-events/.cache/` gitignored) using unmodified `mb-cli` (`import`, `index`, `render`, `status`, `query --search`).
- Verified end-to-end import and indexing on a second real-world repository: `319` files → `445` immutable JSON events, `42` tasks seeded, `0` conflicts, working FTS5 full-text snippets across tasks, sessions, edits, and implementation docs.
- Recorded five concrete dogfood findings in `memory-bank/implementation-details/event-sourced-sqlite-index-plan.md` and `memory-bank/tasks/T31.md`:
  1. Binary asset base64 bloat in `mb import` (`46 MB` `events/` + `49 MB` `.cache/index.sqlite` from `32 MB` of `assets/` images and legacy `database/`).
  2. Unguarded default `--out` overwrites in `mb render` when run against a hand-edited text Memory Bank.
  3. `normalizeStatus()` precedence misclassifying `PHASE A COMPLETE` (`T6`) as `completed` instead of `in_progress`.
  4. `renderSessionCacheMarkdown()` listing `cancelled` tasks (`T13`, `T17`, `T19`) under `## Active Tasks`.
  5. Post-import `edit_history.md` starting empty because archived `edits/*.md` emit `archive.recorded` rather than `record.edit`.

## Decisions
- Keep `mb-cli` code untouched during the initial parallel dogfood phase in `super-chat`; address the surfaced polish items together once parallel dogfooding validates the workflow.
- Use a separate `memory-bank-events/` directory in `super-chat` for safety while both text-based and event-based Memory Banks run side by side.

## Next Steps
- Continue dogfooding `mb record`, `mb index`, `mb query`, and `mb render` in `super-chat/memory-bank-events/` alongside regular text Memory Bank updates to collect closeout timing and ergonomic feedback.
- Batch-fix the five surfaced `mb-cli` items (`--exclude`/metadata-only binaries, `mb render` overwrite guard, `normalizeStatus()` ordering, `session_cache.md` cancelled-task filter, and `mb resolve` evaluation) before committing/publishing.
