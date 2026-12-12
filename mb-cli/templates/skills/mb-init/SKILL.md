---
name: mb-init
description: Initialize or onboard a repository into the T31 event-sourced Memory Bank (parallel memory-bank-events/ or in-place memory-bank/events/).
---

# mb-init

Set up the T31 event-sourced Memory Bank (`events/` + gitignored `.cache/index.sqlite` + one-way rendered Markdown views) for the current repository.

## 1. Resolve the `mb` CLI

- Use `mb` if available on `PATH`.
- Otherwise invoke `node /Users/deepak/code/mb-core/mb-cli/src/index.js`.
- Requires Node 22+ for built-in `node:sqlite`.

## 2. Choose the Event Root

Check the repository root for existing `memory-bank/` and `memory-bank-events/`:

- **Parallel mode (default when `memory-bank/` already exists):** Use `--root memory-bank-events`. Keeps the existing hand-edited text Memory Bank completely untouched.
- **In-place side-by-side mode (only if user explicitly requests it):** Use `memory-bank/` (`events/` + `.cache/`), and always pass `--out memory-bank/.generated` to `mb render` while hand-edited Markdown remains authoritative.
- **Fresh project (no `memory-bank/` exists):** Use `memory-bank/` and bootstrap with `mb event add --create ...` or `mb record --create ...`.

If `memory-bank-events/` already exists, report its current `mb status` instead of re-initializing unless the user asked to re-import (import is idempotent).

## 3. Update `.gitignore`

Ensure the disposable SQLite cache is ignored before indexing:
- Parallel mode: add `memory-bank-events/.cache/` to `.gitignore`.
- In-place mode: add `memory-bank/.cache/` (and `memory-bank/.generated/` if untracked views are desired) to `.gitignore`.

## 4. Import, Index, Render, and Verify

For an existing `memory-bank/` in **parallel mode**:
```bash
mb import --source memory-bank --root memory-bank-events --yes
mb index --root memory-bank-events
mb render --root memory-bank-events
mb status --root memory-bank-events
```

For **in-place side-by-side mode**:
```bash
mb import --yes
mb index
mb render --out memory-bank/.generated
mb status
```

## 5. Report Summary

Report:
- Event root path and `.gitignore` entry added
- Files imported, events created/duplicates, tasks seeded, and conflict count
- Disk size of `events/` and `.cache/` (flag if binary assets inflated `events/`)
- Any notable status-normalization edge cases spotted in `tasks.md`
