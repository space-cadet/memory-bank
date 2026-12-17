---
name: mb-init
description: Initialize or onboard a repository into the T31 event-sourced Memory Bank (parallel memory-bank-events/ or in-place memory-bank/events/).
---

# mb-init

Set up the T31 event-sourced Memory Bank (`events/` + gitignored `.cache/index.sqlite` + one-way rendered Markdown views) for the current repository.

## 1. Resolve the `mb` CLI

Resolve in order (requires Node 22+ for built-in `node:sqlite`):
1. Project-local CLI (`npx --no-install mb` or `./node_modules/.bin/mb`)
2. `mb` on `PATH` (verify T31 support with `mb status --help`)
3. Configured local checkout (`node "$MB_CLI_PATH"` if set, or `node ./mb-cli/src/index.js` inside `mb-core`)
4. If no compatible CLI is available, stop and tell the user to install `@space-cadet/memory-bank` or set `MB_CLI_PATH`.

## 2. Choose the Event Root

Check the repository root for existing `memory-bank/` and `memory-bank-events/`:

- **Parallel mode (default when `memory-bank/` already exists):** Use `--root memory-bank-events`. Keeps the existing hand-edited text Memory Bank completely untouched.
- **In-place side-by-side mode (only if user explicitly requests it):** Use `memory-bank/` (`events/` + `.cache/`), and always pass `--out memory-bank/.generated` to `mb render` while hand-edited Markdown remains authoritative.
- **Fresh project (no `memory-bank/` exists):** First run `/mb-docs` (Mode 1: Initialize Knowledge Layer) to scaffold and seed `memory-bank/projectbrief.md`, `techContext.md`, and `systemPatterns.md`, then bootstrap `memory-bank/events/` with `mb event add --create ...`, `mb record --create ...`, or `mb handoff --create ...`.

If `memory-bank-events/` already exists, report its current `mb status` instead of re-initializing unless the user asked to re-import (`mb import` is idempotent).

## 3. Update `.gitignore`

Ensure the disposable SQLite cache is ignored before indexing:
- Parallel mode: add `memory-bank-events/.cache/` to `.gitignore`.
- In-place mode: add `memory-bank/.cache/` (and `memory-bank/.generated/` if untracked views are desired) to `.gitignore`.

## 4. Import, Index, Render, and Verify

`mb import` skips legacy `database/` directories automatically, records non-text/binary files as lightweight metadata + `sha256` (no base64 payload bloat), and accepts `--exclude <dir1,dir2>` for additional exclusions.

For an existing `memory-bank/` in **parallel mode**:
```bash
mb import --source memory-bank --root memory-bank-events --yes
mb index --root memory-bank-events
mb render --root memory-bank-events
mb doctor --root memory-bank-events
```

For **in-place side-by-side mode** (`mb render` refuses to overwrite hand-maintained files lacking the generated header unless `--force` is passed):
```bash
mb import --yes
mb index
mb render --out memory-bank/.generated
mb doctor --out memory-bank/.generated
```

## 5. Report Summary

Report:
- Event root path and `.gitignore` entry added
- Files imported, events created/duplicates, tasks seeded, and conflict count
- Disk size of `events/` and `.cache/`
- Any status-normalization edge cases or warnings spotted in `tasks.md`
