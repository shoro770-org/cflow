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
| T-002 | Architect: renumber own decisions to D-100+, align ADR 0010/0020/0014/0011 and overview with D-094..D-097, open PR (HARNESS) | architect / session_01BopGAGajSXjpfQ6rG4EeVW | `architect/phase-closure` | in progress | wait for report; then milestone slice files (D-096 old numbering) in a separate session |
| T-003 | QA lean testing and Chrome-only | QA / session_01BopGAJKEbRDCR91FBHj7iy | PRs 52, 54 (merged) | done | next: write lean test cases and E2E journeys (new task when owner says) |
| T-004 | UX: key components and 4 style directions with mockups | UX / session_01BopGAKUn6XikPLvBhUofTN | `ux/style-directions` | in progress | wait for report; owner picks a direction |
| T-005 | Product: align PRD NFR-PLAT-01 and NFR-USE-01 with D-095, D-096 | product / session_01BopGAJA9Pi2pcCRsRvg9LJ | `product/browser-nfr-alignment` | in progress | wait for report and PR |
| T-006 | Allow Hebrew in test cases/data (English-only check + CI + guidelines); owner decision | architect-harness / new session | `harness/hebrew-in-test-cases` | in progress | wait for report and PR (HARNESS; owner verifies the exemption paths) |

## Waiting for owner

Architect (0), QA (0), Product (0), UX (7), Product (0), UX (7); no PR approvals pending.

## Merge order (dependent PRs)

- none yet (architect and product PRs are independent; architect first if both open)

## Done (keep the last ~10; delete older lines)

| ID | Task | Role / session | Result (PR or file) | Date |
|----|------|----------------|---------------------|------|
| T-001 | Coordinator status file and guideline 4.8 | coordinator | PR 42 (merged) | 2026-12-17 |

## Changelog
- 2026-12-17: First version (coordinator session-status file).
- 2026-12-17: Started T-002 to T-004; T-001 moved to Done.
