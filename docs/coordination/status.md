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
| T-002 | Close the architect phase: gaps, exit criteria, consolidated owner questions, recommendation for the next phase (epics/stories or other) | architect / session_01BopGAGajSXjpfQ6rG4EeVW | `architect/phase-closure` | in progress | wait for the milestone report |
| T-003 | Research: lean test cases (focus/skip rubric, agentic control, E2E plan); model Opus 5.5 | QA / session_01BopGAJKEbRDCR91FBHj7iy | `qa/lean-testing-research` | in progress | QA applying lean changes; queued follow-up: Chrome-only ruling (desktop+mobile, devices on demand) in docs/tests, plus over-reach review as owner questions; then write test cases and E2E (HARNESS critical topic if PR) |
| T-004 | UX: key components list and 4 style directions with mockups | UX / session_01BopGAKUn6XikPLvBhUofTN | `ux/style-directions` | in progress | wait for the report; owner picks a direction; then requirements |

## Waiting for owner

Architect (5), QA (4: Q-080..Q-083, on branch, not yet merged), Product (0), UX (7); no PR approvals pending.

## Merge order (dependent PRs)

- none

## Done (keep the last ~10; delete older lines)

| ID | Task | Role / session | Result (PR or file) | Date |
|----|------|----------------|---------------------|------|
| T-001 | Coordinator status file and guideline 4.8 | coordinator | PR 42 (merged) | 2026-12-17 |

## Changelog
- 2026-12-17: First version (coordinator session-status file).
- 2026-12-17: Started T-002 to T-004; T-001 moved to Done.
