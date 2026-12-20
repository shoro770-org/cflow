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
| M2-06 | Fix PR 109 (import UI) | builder | PR 109 | in progress | CI red; owns `he.json`, `en.json`, `docs/architecture/overview.md`, `apps/web/src/features/import/**` |
| M2-07a | Import history and undo (server) | builder | PR 116 | in review | CI red (TC-IMP-028 timeout); owns `apps/server/src/http/app.ts`, `scripts/select-tests/automated-cases.txt`, history/undo files |
| M3-02 | Rules schema and server rules module | builder | new branch | in progress | Only DB-migration task; `app.ts`, locales, `overview.md`, `automated-cases.txt` edits deferred to the end |

## Planned next

- M2: M2-07b, then M2-08, then M2 close.
- M3: M3-03, M3-05..M3-09; M3-07 (DB change) after M3-02; M3-05, M3-06, M3-08 need M3-02.
- M8 right after M3 (D-121..D-128: history first, before provider files); M5 after M3; M7 as samples arrive.

## Waiting for owner

- M4 exploratory session (60 minutes).
- The [OWNER] blanks in `docs/architecture/migration-spec.md` (M8-00).
- Remaining provider samples for the M7 open points (M7 slice file).

## Merge order (dependent PRs)

1. PR 109
2. PR 116 (updated from main)
3. M3-02

## Follow-ups

- `automated-cases.txt` line for the Q-100 case (after PR 116).
- Q-102: code-area-map HARNESS PR.
- Code: TC-E2E-010 range expects 120.00; Q-103 server fake-clock case; Q-104 opening charity balance settings screen.
- Docs still on the old milestone order: MVP goal file, build plan, traceability.

## Done (keep the last ~10; delete older lines)

| ID | Task | Role / session | Result (PR or file) | Date |
|----|------|----------------|---------------------|------|
| D-129 | Legacy-sheet structure, invented fixtures | docs | PR 126 (0a6f042) | 2026-12-20 |
| D-121..D-128 | Owner decisions; M8 right after M3 | coordinator | PR 125 | 2026-12-20 |
| D-118..D-120 | Owner decisions; M4 closed | coordinator | PR 124 | 2026-12-20 |
| M3-01 | Domain classification engine | builder | PR 123 | 2026-12-20 |
| M3-04b | Transaction details drawer (web) | builder | PR 122 | 2026-12-20 |
| M3-04a | Transaction edit service and history | builder | PR 119 | 2026-12-20 |
| M4 | Close-out | builder | PR 118 | 2026-12-20 |
| M6 | Close-out | builder | PR 117 | 2026-12-20 |
| M2-01..M2-05 | Identity, parsing, Max template, staging, commit | builder | PRs 98-101, 105 | 2026-12-20 |
| M1 | Close-out | builder | PR 97 | 2026-12-20 |

## Changelog
- 2026-12-17: First version (coordinator session-status file).
- 2026-12-20: M1 tasks done, M2 planned, active and merge-order sections cleared (builder, M1 close).
- 2026-12-20: M6 tasks done (builder, M6 close).
- 2026-12-20: M4 tasks done (M4 close, PR 118).
- 2026-12-20: Rewritten to the current state: M2-06 fix, M2-07a, M3-02 active with file ownership; planned next, merge order, follow-ups; M2 planned row and M1-close line removed.
