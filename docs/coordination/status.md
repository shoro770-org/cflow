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
| T-008 | Align QA and architecture text with D-104 (overview s.10, ADR 0010, acceptance plan, TC-PLAT-001/002) | QA / session_01BopGAJaTdW74WcbzHx8efh | `qa/align-d104` | in progress | wait for report and PR (HARNESS-adjacent) |
| T-007 | Architect: milestone slice files M1-M9 | architect / session_01BopGALgy6kPE9J2zu9yfhG | `architect/milestone-slices` | in progress | wait for report and PR |
| T-009 | Align after UX decisions: Product (FR-CHR-04, FR-DASH-03/04/06/09, FR-MGT-04), QA (TC-DASH-011/012/015/026, TC-CHR-035/036) | product + QA | not started | planned | start with the MVP/goal session (Product) and the next QA session |

## Waiting for owner

Architect (0), QA (0), Product (Q-089 answered, being recorded), UX (7 answered, being recorded), Product (0), UX (7); no PR approvals pending.

## Merge order (dependent PRs)

- none yet (architect and product PRs are independent; architect first if both open)

## Done (keep the last ~10; delete older lines)

| ID | Task | Role / session | Result (PR or file) | Date |
|----|------|----------------|---------------------|------|
| T-004 | UX: style A, owner decisions D-105..D-110 | UX | PR 64 | 2026-12-17 |
| T-005 | Product: Q-089 recorded as D-104, NFR-PLAT-01 | product | PR 61 | 2026-12-17 |
| T-002 | Architect phase closure | architect | PR 57 | 2026-12-17 |
| T-006 | Hebrew in test cases | harness | PR 59 | 2026-12-17 |
| T-003 | QA lean testing, Chrome-only | QA | PRs 52, 54, 55, 58, 60 | 2026-12-17 |
| T-001 | Coordinator status file and guideline 4.8 | coordinator | PR 42 (merged) | 2026-12-17 |

## Changelog
- 2026-12-17: First version (coordinator session-status file).
- 2026-12-17: Started T-002 to T-004; T-001 moved to Done.
