---
name: mem-scan
description: Perform a read-only, targeted Memory Bank ownership and gap analysis for the current work.
---

# mem-scan

This is a read-only analysis step. It identifies where the current work belongs in the Memory Bank and produces a compact handoff for a follow-up update. Do not change Memory Bank files during the scan. If the user requests both scan and update, carry the handoff directly into the update in the same task.

## 1. Identify the work

Use the user's requested scope and the current session's known source changes. In one pass, check `git status --short`, changed paths, and a diff summary; include relevant untracked files. Prefer the current session notes, existing edit chunks, commit summaries, and task-owned records to reconstruct work. Read changed source or test files only when the session evidence and diff summary do not explain a behavior that must be recorded. This is an ownership scan, not a source-code review: do not rerun tests, reconstruct migrations, or inspect every changed implementation file merely to restate the change. Distinguish source changes, tests, releases, and acceptance evidence. Do not infer that every changed file needs a separate Memory Bank record.

## 2. Find the owner

Read `memory-bank/tasks.md`, `activeContext.md`, and `session_cache.md`. Search `memory-bank/tasks/`, `implementation-details/`, and recent sessions by the work's task IDs and component names. Read matching files only. Expand the search when ownership is ambiguous, documentation conflicts, or a task truly appears absent. A full-bank scan is the exception, not the routine starting point.

Prefer an existing task that covers the work. Recommend a new task or implementation document only when the existing records cannot hold it clearly. Avoid numeric relevance scores and broad recommendation matrices without evidence.

## 3. Return a reusable handoff

Keep the handoff in the conversation, concise enough for a follow-up update to use without rescanning:

- Work covered, including relevant source paths and evidence.
- Memory Bank profile (text-primary or verified DB-native), canonical rules path, and template path when known.
- Existing task IDs and exact Memory Bank files that need changes.
- New file or task proposals, with the reason each is needed.
- Files inspected and any unresolved ambiguity. State which rules/templates were checked so a follow-up update can reuse that result.
- The Git status/diff state used for the scan, so a later update can check only what changed since.

Mark findings as recommendations. If the user requested only a scan, stop after the read-only report. If an update was also requested, proceed using the handoff. If approval is genuinely needed for a new task or design choice, ask about that specific choice; do not request blanket approval for ordinary record updates already authorized by the user's request.

## 4. Verification

Check task IDs and referenced paths in the handoff. Leave edit-chunk and format validation to the update workflow; do not repeat the update workflow's validation during the scan. If an update follows, the scan handoff is complete once it names the owner, evidence source, exact target records, and unresolved facts.
