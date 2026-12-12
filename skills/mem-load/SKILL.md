---
name: mem-load
description: Load Memory Bank context relevant to the current work from recent activity and references.
---

# mem-load

# Memory Load Workflow (mem-load)

## Purpose
Load relevant memory bank files by analyzing recent activity and context to determine which implementation docs are needed.

## Loading Logic

### Step 1: Load Core Context Files
Read `memory-bank/activeContext.md` and `memory-bank/session_cache.md` using the file-access method available in the current environment.

### Step 2: Identify Most Recent Activity
Analyze the loaded context to determine:
- **Current Task**: Which task ID is marked as active focus
- **Recent Session**: Which session file has the most recent timestamp
- **Last Updated**: Which task or session files were modified most recently

### Step 3: Load Recent Task/Session Files
Based on the analysis from Step 2:

Load the current task file if a task ID is identified, and the most recent session file from the project's session directory.

### Step 4: Determine Implementation Docs to Load
Based on the task and session context:

**Load these implementation docs if referenced or relevant:**
- Any implementation-detail files mentioned in task file
- Any files referenced in session working state
- Technical context if implementation approach unclear

Use the available file-access method to read implementation details referenced by the task or session, plus technical or architecture context only when needed.

## Decision Logic

```
START
├─ Load activeContext.md + session_cache.md
├─ Identify current task ID and recent session file
├─ Load current task file + recent session file
├─ Check for implementation doc references
│  ├─ References found → Load those specific docs
│  └─ No references → Load based on task type
│     ├─ Implementation task → Load techContext.md
│     ├─ Architecture task → Load systemPatterns.md
│     └─ Other task → No additional docs needed
└─ Complete loading
```

## Loading Commands

### Core Load (Always)
Read `memory-bank/activeContext.md` and `memory-bank/session_cache.md` using the file-access method available in the current environment.

### Contextual Load (Based on analysis)
Read the current task, recent session, and only the implementation documents they reference or that the work requires.
