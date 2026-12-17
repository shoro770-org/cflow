Status: accepted
Date: 2026-12-17
Owner: coordinator

# Coordination status

Live status of the work the coordinator is running, so a new or compacted coordinator session can continue from the same point without reading old conversations. **Only the coordinator edits this file** (sub-sessions report to the coordinator, never write here). Keep every line short: a few words per task. Rules: [guidelines/coordinator.md](../guidelines/coordinator.md) section 4.8.

Status values: `planned`, `in progress`, `waiting for owner`, `blocked`, `in review` (PR open), `done`.

Last updated by the coordinator: 2026-12-17 (after sub-sessions started)

## Active tasks

| ID | Task (few words) | Role / session | Branch / PR | Status | Next step / note |
|----|------------------|----------------|-------------|--------|------------------|
| T-001 | Add coordinator status file (this file, guideline 4.8) | coordinator | `coordinator/session-status-file` | waiting for owner | pushed; owner decides whether to open a PR (HARNESS critical topic: needs `## Critical topics` section) |
| T-002 | Define MVP + write docs/product/goal.md | Product / session_01BopGAKbB5A4jZu6fCYpDyu | `product/mvp-goal` | in progress | report expected; then owner confirms the MVP cut |
| T-003 | F0 + M1 test cases and E2E journeys | QA / session_01BopGAJ9ctxy5QzKopcZwxS | `qa/m1-test-cases` | in progress | depends on PR #63 merging first |
| T-004 | Builder: project setup and F0/M1 (ADR 0001, 0012, CI) | none yet | - | blocked | no builder role guide; needs new-role.md process, and PR #63 merged |
| T-005 | UX style directions | UX / session_01BopGAKUn6XikPLvBhUofTN | `ux/style-directions` (PR #64) | in progress | merge conflict being resolved by UX; 7 owner decisions waiting |
| T-006 | Architect milestone slices | Architect | `architect/milestone-slices` (PR #63) | in review | owner merge, CI not yet checked |
| T-007 | D-104 alignment (QA) | QA | `qa/align-d104` (PR #62) | in review | owner merge |

## Waiting for owner

Mirror of the one-line summary the coordinator gives each turn: Architect (n), QA (n), Product (n), UX (n) (from each `open-questions.md`), plus pending PR approvals.

- UX (7); Architect (0), QA (0), Product (0)
- PRs to review: #61 merged; #62, #63, #64 open

## Merge order (dependent PRs)

1. #63 (architect milestone slices)
2. #62 (D-104 QA alignment, independent)
3. #64 (UX, after its conflict is resolved)
4. then T-003 QA PR (depends on #63)

## Done (keep the last ~10; delete older lines)

| ID | Task | Role / session | Result (PR or file) | Date |
|----|------|----------------|---------------------|------|

## Changelog
- 2026-12-17: Added T-002 to T-007 (Product MVP and QA M1 sessions started; builder blocked); merge order recorded.
- 2026-12-17: First version (coordinator session-status file).
