# Memory Bank - Sage Workspace

*Created: 2026-06-26 13:21:04 IST*
*Last Updated: 2026-12-11 10:07:17 IST*

## Overview

This is the Memory Bank for the Sage (灵剑) OpenClaw workspace.

## Active Tasks

| ID | Title | Status | Priority | Started | Dependencies | Details |
|----|-------|--------|----------|---------|--------------|---------|
| T31 | Event-Sourced Memory Bank and Disposable SQLite Index | 🔄 | HIGH | 2026-12-11 | T28, T13 | [Details](tasks/T31.md) |
| T20 | Memory Bank Database Parser | ⏸️ | MEDIUM | 2025-11-12 | - | [Details](tasks/T20.md) |
| T999 | Verification record only | 🔄 | MEDIUM | 2026-05-22 | - | [Details](tasks/T999.md) |
| T27 | Publish the Memory Bank CLI to npm | 🔄 | HIGH | 2026-08-14 | T13, T25 | [Details](tasks/T27.md) |
| T29 | Evaluate Beads and Dolt for Multi-Worktree Memory Bank Coordination | ⏸️ | HIGH | 2026-09-24 | T28, T20 | [Details](tasks/T29.md) |
| META-1 | Memory Bank Update and Maintenance | 🔄 | HIGH | 2025-11-13 | - | [Details](tasks/META-1.md) |
| T30 | Parser Generalization and Regeneration Drift Detection | ⏸️ | HIGH | 2026-09-15 | T20 | [Details](tasks/T30.md) |

## Completed Tasks

| ID | Title | Status | Priority | Started | Completed | Dependencies | Details |
|----|-------|--------|----------|---------|-----------|--------------|---------|
| T28 | Event-Backed Memory Bank Coordination | ✅ | HIGH | 2026-09-08 | 2026-09-08 | T20 | [Details](tasks/T28.md) |
| T28a | Markdown-to-Event Import | ✅ | HIGH | 2026-09-08 | 2026-09-08 | T20, T28 | [Details](tasks/T28a.md) |
| T28b | Deterministic Markdown Projection | ✅ | HIGH | 2026-09-08 | 2026-09-08 | T28a | [Details](tasks/T28b.md) |
| T28c | Parallel Merge and Conflict Simulation | ✅ | HIGH | 2026-09-08 | 2026-09-08 | T28b | [Details](tasks/T28c.md) |
| T21 | Schema v1.1 alignment - migrate sessions to short column names | ✅ | HIGH | 2026-06-26 | 2026-06-26 | - | [Details](tasks/T21.md) |

## Task Relationships

```
T21: Schema v1.1 alignment - migrate sessions to short column names
T999: Verification record only
T27: Publish the Memory Bank CLI to npm (depends on T13, T25)
T31: Event-sourced Memory Bank and disposable SQLite index (depends on T28, T13; defers T29 and pauses T20/T30)
T29: Evaluate Beads and Dolt for multi-worktree Memory Bank coordination (paused fallback; informed by T28)
T28: Event-backed coordination experiment (depends on T20)
  ├─ T28a: Markdown-to-event import
  ├─ T28b: Deterministic Markdown projection (depends on T28a)
  └─ T28c: Parallel merge and conflict simulation (depends on T28b)
T30: Parser generalization + regeneration drift detection (paused alongside T20; follow-up to 2026-09-10 regeneration incident)
```

## Status Summary

- **Active**: 4
- **Pending**: 0
- **Completed**: 5
- **Paused**: 3
- **Total**: 12
