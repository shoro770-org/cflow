Status: accepted
Date: 2026-12-17
Owner: coordinator

# Coordination status

Live status of the work the coordinator is running, so a new or compacted coordinator session can continue from the same point without reading old conversations. **Only the coordinator edits this file** (sub-sessions report to the coordinator, never write here). Keep every line short: a few words per task. Rules: [guidelines/coordinator.md](../guidelines/coordinator.md) section 4.8.

Status values: `planned`, `in progress`, `waiting for owner`, `blocked`, `in review` (PR open), `done`.

Last updated by the coordinator: 2026-12-17

## Active tasks

| ID | Task (few words) | Role / session | Branch / PR | Status | Next step / note |
|----|------------------|----------------|-------------|--------|------------------|
| T-001 | Add coordinator status file (this file, guideline 4.8) | coordinator | `coordinator/session-status-file` | waiting for owner | pushed; owner decides whether to open a PR (HARNESS critical topic: needs `## Critical topics` section) |

## Waiting for owner

Mirror of the one-line summary the coordinator gives each turn: Architect (n), QA (n), Product (n), UX (n) (from each `open-questions.md`), plus pending PR approvals.

- nothing recorded yet

## Merge order (dependent PRs)

- none

## Done (keep the last ~10; delete older lines)

| ID | Task | Role / session | Result (PR or file) | Date |
|----|------|----------------|---------------------|------|

## Changelog
- 2026-12-17: First version (coordinator session-status file).
