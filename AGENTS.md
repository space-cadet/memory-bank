# AGENTS.md — Memory Bank Core (`mb-core`)

Keep the root rules, memory-bank copy, mb-cli/memory-bank copy and workflow references aligned. Check packed installs when changing what new projects receive.

## Project Overview

`mb-core` is the canonical source for the Memory Bank documentation, rules, templates, agent skills, and the `@space-cadet/memory-bank` CLI (`mb-cli`). It provides:

- **Text-first Memory Bank** with Markdown files as the authoritative project knowledge store (`memory-bank/`).
- **T31 Event-Sourced CLI** (`mb-cli/`) supporting immutable event logs (`events/`), a disposable `node:sqlite` FTS5 index, and deterministic one-way Markdown rendering.
- **Canonical Rules & Protocols**: `integrated-rules-v6.12.md` (mirrored in `memory-bank/integrated-rules-v6.12.md` and bundled in `mb-cli`).
- **Agent Skills** (`skills/` and `mb-cli/templates/skills/`): `mb-init`, `mb-load`, `mb-update`, `mb-scan`, `mb-docs`, `mem-load`, `mem-update`, `mem-format`, `mem-scan`, plus `mb-text-workflow` and `mb-db-workflow`.

## Essential Commands

```bash
# Run CLI from source
cd mb-cli
node src/index.js --help
node src/index.js init --dry-run      # Preview initialization
node src/index.js init --core         # Core Markdown files + AGENTS.md + integrated-rules-v6.12.md
node src/index.js init --skills       # Install mb-* and mem-* skills into .agents/skills/
node src/index.js init --full         # Full setup (core, templates, skills, database, viewer)

# Tests & packaging checks (Node 22+ required for node:sqlite)
cd mb-cli
npm test
npm run pack:check
npm run test:packed
```

## Memory Bank Rules & Workflow

- **Authoritative rules**: Follow `memory-bank/integrated-rules-v6.12.md` (and root `integrated-rules-v6.12.md`).
- For ongoing work, consult relevant existing task and session records as needed. Missing optional records do not block work.
- **Timestamps**: Use `YYYY-MM-DD HH:MM:SS IST` (or local timezone explicitly).
- **Edit chunks**: Record edits in `memory-bank/edits/YYYY-MM-DD/<HHMMSS>-<id>.md` rather than hand-editing generated views.
- **Skills**: Use the bundled `mem-*` (text-primary) or `mb-*` (T31 event-sourced) skills in `skills/` to load, scan, format, and update Memory Bank records.

## Conventions & Safety

- Keep changes minimal and surgical; avoid introducing tool-specific config files (`.cursorrules`, `.clinerules`, `CLAUDE.md`, `.roomodes`, etc.). Project instructions live in `AGENTS.md`.
- Keep bundled skills in sync with their sources so newly initialized repos are self-contained.
- Run `npm test` in `mb-cli/` after modifying CLI commands, templates, or packaging.
- Do not commit or push changes unless explicitly requested by the user.
