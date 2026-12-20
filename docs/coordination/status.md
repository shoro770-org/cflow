Status: accepted
Date: 2026-12-17
Owner: coordinator

# Coordination status

Live status of the work the coordinator is running, so a new or compacted coordinator session can continue from the same point without reading old conversations. **Only the coordinator edits this file** (sub-sessions report to the coordinator, never write here). Keep every line short: a few words per task. Rules: [guidelines/coordinator.md](../guidelines/coordinator.md) section 4.8.

Status values: `planned`, `in progress`, `waiting for owner`, `blocked`, `in review` (PR open), `done`.

Last updated by the coordinator: 2026-12-20

## Active tasks

| ID | Task (few words) | Role / session | Branch / PR | Status | Next step / note |
|----|------------------|----------------|-------------|--------|------------------|
| M2 | Import one provider (M2-01..M2-08) | - | - | planned | Starts in a new coordinator session with the M2 slice file |

## Waiting for owner

- The M1 close PR (`builder/M1-close`): docs only, owner brief inside.
- Open questions: QA Q-100, Q-101, Q-105 (QA answers); architect Q-102 (HARNESS change if accepted), Q-104 (opening charity balance edit path). TC-CHR-021, 030, 031 wait on M3/M6 (see the M4 slice file).

## Merge order (dependent PRs)

- none

## Done (keep the last ~10; delete older lines)

| ID | Task | Role / session | Result (PR or file) | Date |
|----|------|----------------|---------------------|------|
| M1 | Close-out: traceability, R-009 re-check, outcome notes, docs check | builder | `builder/M1-close` | 2026-12-20 |
| M6-01 | Categories management UI and routes | builder | PR 104 | 2026-12-20 |
| M6-02 | Provider templates editor (validate, sample test) | builder | PR 110 | 2026-12-20 |
| M6-03 | Settings: language, direction, opening balances; extra percentage | builder | PRs 111, 115 | 2026-12-20 |
| M6-04 | User management and full copy | builder | PR 103 | 2026-12-20 |
| M6-05 | Destructive-action confirmations | builder | PR 114 | 2026-12-20 |
| M6 | Close-out: outcome notes, R-009 re-check, Q-103..Q-105 | builder | `builder/M6-close` | 2026-12-20 |
| M4-01 | Domain charity functions | builder | PR 107 | 2026-12-20 |
| M4-02 | SQL charity aggregates | builder | PR 108 | 2026-12-20 |
| M4-03 | Charity API and widget, charity screen | builder | PRs 112, 113 | 2026-12-20 |
| M4 | Close-out: outcome notes, R-009 re-check, OVER/ROUND E2E steps | builder | PR 118 | 2026-12-20 |

## Changelog
- 2026-12-17: First version (coordinator session-status file).
- 2026-12-20: M1 tasks done, M2 planned, active and merge-order sections cleared (builder, M1 close).
- 2026-12-20: M6 tasks done (builder, M6 close).
- 2026-12-20: M4 tasks done (M4 close, PR 118).
