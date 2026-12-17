# Changelog

## 0.1.0 - 2026-12-17

- Added event-sourced Memory Bank commands (`mb event`, `mb record`, `mb handoff`, `mb close`, `mb resolve`, `mb index`, `mb query`, `mb status`, `mb render`, `mb import`, `mb doctor`) backed by immutable per-event JSON files and a disposable `node:sqlite` FTS5 index (Node 22+ required for `node:sqlite` commands).
- Added deterministic one-way Markdown rendering for `tasks.md`, `tasks/<ID>.md`, `session_cache.md`, `sessions/<YYYY-MM-DD>-<period>.md`, and `edit_history.md` with local timezone timestamps and overwrite guards.
- Standardized project instructions on `AGENTS.md` + `integrated-rules-v6.12.md` and bundled all 9 `mb-*` and `mem-*` agent skills (`mb-init`, `mb-load`, `mb-update`, `mb-scan`, `mb-docs`, `mem-load`, `mem-update`, `mem-format`, `mem-scan`) into `mb init --skills`.

## 0.1.0-beta.1 - 2026-08-14

- Prepared the Memory Bank CLI for its first public npm prerelease.
- Added npm package metadata, artifact allowlisting, and MIT licensing.
- Documented the Markdown-first workflow and optional SQLite setup.
