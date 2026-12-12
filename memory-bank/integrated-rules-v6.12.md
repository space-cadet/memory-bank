# Memory Bank records v6.12

*Last Updated: 2026-12-12 20:58:27 IST*

These conventions cover project records. See AGENTS.md for project-specific work and verification.

## 1. Context and scope

Read the relevant parts of activeContext.md, session_cache.md and tasks.md when continuity matters. Follow task, session and implementation links as needed. Check current files and Git state when notes may be stale. Missing optional records do not block work.

### 1.5 Session records

Create the session record when needed during an update. Append new decisions and findings, refresh current fields and preserve earlier entries. Keep the cache concise and link to the session.

### 1.6 Authorization

A request to implement a change covers necessary edits, corrections, checks and associated recordkeeping. A Memory Bank update includes creating needed records for the agreed work. Keep review-only requests read-only. Ask when a consequential choice remains unresolved or the goal would materially change. Preserve unrelated work. Commit, push, publish or deploy only with user authorization.

## 3. Record ownership

Use the repository's established source of truth. In a text workflow, Markdown and edit chunks are authoritative. A database directory alone does not establish ownership. For event or database workflows use the designated writer and regenerate only from verified current data. Keep experiments separate from live records.

Use project-relative links and timestamps with timezone (YYYY-MM-DD HH:MM:SS IST by default). Follow local schemas. The templates below are examples for text projects.

## 6.5 Memory Bank update workflow

For a requested update or a project handoff, use existing session evidence and update only records whose facts changed.

1. Capture the time, branch and full commit SHA.
2. Update the relevant task and changed registry fields. Preserve local task IDs and status conventions.
3. Put durable technical details in implementation notes. Distinguish verified results, proposals and open questions.
4. Record decisions, work and checks in the session as described in section 1.5.
5. Refresh the cache and active context where focus or next steps changed.
6. Record significant errors or milestones when useful. Skip routine command retries.
7. For text projects using edit chunks, follow section 4.8. Refresh generated history only with a generator that reads the authoritative records.
8. Verify changed links and entries. Report remaining work and provide a commit message when requested using the project's format.
