---
name: mb-docs
description: Initialize or surgically update hand-edited knowledge-layer Markdown docs (projectbrief, techContext, systemPatterns, implementation-details) in a T31 Memory Bank.
---

# mb-docs

Initialize or maintain the **knowledge layer** of a T31 Memory Bank (`memory-bank/projectbrief.md`, `productContext.md`, `techContext.md`, `systemPatterns.md`, `implementation-details/`, and optional `activeContext.md`).

Can be invoked directly by the user, called by `/mb-init` on fresh repositories, or called by `/mb-update` when durable technical knowledge changed.

## Why This Layer Matters

T31 events (`events/`) only capture terse operational state (task status, edit summaries, handoffs). The **knowledge layer**—especially `memory-bank/implementation-details/`—is the durable technical memory (*how and why* the system works) that `mb index` live-indexes into FTS5 for future `/mb-load` sessions. Leaving implementation docs stale or missing breaks continuity across sessions.

## Boundary Rules (Non-Negotiable)

- **Never** edit `events/`, `.cache/`, or one-way generated views (`tasks.md`, `session_cache.md`, `edit_history.md` containing `<!-- GENERATED FROM events/ — DO NOT EDIT -->`). Operational state belongs exclusively to `/mb-update` and the `mb` CLI.
- **Do not duplicate operational state** (`tasks`, `session_cache`, `edit_history`) inside knowledge docs. In pure T31 repos, `mb handoff` + `session_cache.md` own operational focus and next steps, so `activeContext.md` is optional and should only hold durable cross-cutting reasoning if used at all.
- **In parallel mode (`memory-bank-events/`):** Knowledge docs live in `<repo>/memory-bank/`. Update only knowledge-layer files (`projectbrief.md`, `productContext.md`, `techContext.md`, `systemPatterns.md`, `implementation-details/`); do not touch legacy text-primary `tasks.md`, `session_cache.md`, `edit_history.md`, or `edits/` unless the user explicitly asked for `/mem-update`.

## Mode 1: Initialize Knowledge Layer (Fresh Repo)

Use when `<repo>/memory-bank/` does not yet have core knowledge docs (or when invoked by `/mb-init` on a fresh project):

1. Inspect the repository's existing ground truth (`README.md`, `AGENTS.md`, `package.json` / `pyproject.toml` / `Cargo.toml`, top-level directory layout).
2. Create the minimal knowledge-layer set under `memory-bank/` (skip any file that already exists unless the user asked to refresh it):
   - `memory-bank/projectbrief.md` — goals, scope, non-goals, and core requirements.
   - `memory-bank/techContext.md` — languages, frameworks, runtime requirements, build/test commands, and key dependencies.
   - `memory-bank/systemPatterns.md` — high-level architecture, module boundaries, and key design conventions.
   - `memory-bank/implementation-details/` — create directory only when there is a concrete design/plan doc to place in it.
   - Optionally `memory-bank/productContext.md` if product/UX context is distinct from `projectbrief.md`.
3. Keep each file concise and grounded in verified repository facts (no boilerplate placeholders).

## Mode 2: Surgical Update (Ongoing Work)

Use when invoked directly after code/design changes or called by `/mb-update`:

1. **Use an existing `/mb-scan` handoff if available.** Otherwise, check `git status --short` / `git diff --stat` and (if an event store exists) run `mb query --root <root> --search "<topic>" --limit 10` to locate the exact existing doc(s) in `memory-bank/`.
2. **Update or create docs only when system-level or durable technical knowledge changed:**
   - **System/subsystem architecture, design plans, specs, or major evaluations** → `memory-bank/implementation-details/<topic>.md` (or a topic subdirectory when a subsystem has multiple docs).
     - `implementation-details/` documents the **architecture and design of the system as a whole** (and its major subsystems)—**never** create new impl docs for minor bug fixes, routine maintenance, or small localized changes (those belong in `events/` via `/mb-update`).
     - **Update an existing doc** when architecture, contracts, schemas, invariants, or active design-plan findings evolve.
     - **Create a new doc** only for a new subsystem, major architectural feature, protocol/CLI spec, or multi-session design plan that does not fit an existing doc. (Ask the user only if scope or naming is genuinely ambiguous.)
   - **Architecture, module boundaries, or invariants** → `memory-bank/systemPatterns.md`
   - **Stack, runtime, dependencies, or build/test commands** → `memory-bank/techContext.md`
   - **Scope or core requirements** → `memory-bank/projectbrief.md`
   - **Skip** for minor bug fixes, routine maintenance, typos, or localized changes with no architectural or contract impact.
3. **Keep edits surgical:** Preserve existing structure and timestamps (`YYYY-MM-DD HH:MM:SS <TZ>`). Do not rewrite unrelated sections.

## 3. Re-index & Return Paths for `/mb-update`

- If called standalone (not inside `/mb-update`) and a T31 event store exists (`memory-bank-events/events/` or `memory-bank/events/`), refresh the local FTS5 index so the updated live Markdown docs are immediately searchable:
  ```bash
  mb index --root <root>
  ```
- Report the exact relative paths created or updated (e.g., `memory-bank/techContext.md`, `memory-bank/implementation-details/foo.md`).
- When called from `/mb-update`, pass those paths into `mb close ... --ref <path>` so `latestHandoff.references` links them and `mb close` re-indexes them automatically.
