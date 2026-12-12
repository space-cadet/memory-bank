---
name: mem-update
description: Update a repository Memory Bank using its current rules, source of truth, and templates.
---

# mem-update

A direct request to update the Memory Bank authorizes the records needed for that update. Ask the user only when a genuinely new task or design decision needs their choice. Follow the repository's current rules and source of truth; do not assume every project uses the same storage mode.

## 1. Identify the current workflow

Find `integrated-rules-v6.12.md` and `memory-bank/templates/` in the project or installed CLI package. Read sections 1.5, 1.6, and 6.5 once if unfamiliar. If `skills/mb-text-workflow/SKILL.md` exists, use its fast path for a text-primary Memory Bank. A `memory-bank/database/` directory alone does not establish that SQLite is authoritative.

## 2. Fast path for known session work

If a Memory Bank scan ran earlier in this task, use its task IDs, inspected files, source-change summary, proposed record changes, Memory Bank profile, and rules/template paths as the update plan. Check only for changes since that scan. Do not repeat task, implementation, rules, or template searches unless the handoff is incomplete or conflicting. Treat the scan's source evidence as sufficient; inspect source again only to resolve a specific documentation fact. If the handoff says the applicable rules were checked, do not reread them.

When this session already identifies its task ID, changed files, and outcome, do not repeat a full Memory Bank scan. Read `activeContext.md`, `session_cache.md`, the relevant task file, and today's session file if present. Search the task registry and implementation docs by task ID or component only as needed. Capture one current timestamp with timezone and the source branch and commit.

Prepare one short file plan and concise record deltas before writing. Group changes with stable, verified anchors into a small number of related patches; do not put every task, session, cache, registry, and history edit into one brittle all-or-nothing patch. Read each target section once. If a patch fails, reread only the rejected file sections and retry those changes; do not restart the scan or reread source diffs. Update only records whose facts changed: task progress, registry fields, durable implementation knowledge, session log, live cache, and relevant context or error records. Avoid copying the same narrative into every file. Preserve existing session content.

Create exactly one canonical edit chunk for this closeout in `memory-bank/edits/YYYY-MM-DD/` with `source_branch`, `source_commit`, a `#### HH:MM:SS TZ - TaskID: Description` header, and `- Action \`relative/path\` - Description` bullets. `edit_history.md` is a generated view of edit chunks. Refresh the view using the project's generator when available; never make a direct history entry without a chunk.

Validate the changed files once with `git diff --check` and, when present, `node mb-cli/scripts/validate-memory-update.mjs --chunk memory-bank/edits/YYYY-MM-DD/FILE.md --root .`. Otherwise check the registry row, chunk format, and session link directly. If a commit-message workflow follows, pass along the final changed paths, central task IDs, source/test scope, validation result, and known follow-ups. Generate the message only when requested or when committing. Do not run a full test suite for a documentation-only update.

## 3. Discovery when work is unclear

Use broader discovery only after context loss, agent handoff, missing records, or conflicting evidence. Compare Git changes since the last recorded update with recent edit chunks and session notes. Search matching task and implementation files. Expand to a full-bank scan only if targeted searches cannot establish ownership or completeness. Then perform the fast-path update.

## Safety

Text remains authoritative in text-primary projects. Do not run `mb update` or `mb workflow --regenerate` against an incomplete SQLite backfill: regeneration can replace historical Markdown with incomplete database content. DB-native regeneration needs verified backfill and round-trip equivalence first. Use absolute paths for file operations and project-relative paths in edit chunks.
