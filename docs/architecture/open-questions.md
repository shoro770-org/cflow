# Architecture open questions

Status: draft
Date: 2026-12-17
Owner: architect

Waiting for owner: 0

**How to answer.** Write your answer in the `Answer` column of the row. Answer in free language: `OK` accepts the recommended default, or write your own words; any clear intent is an answer, and the owning session restates its interpretation in the decision record if the wording was not exact. Several rows may be answered in one pass, but there is no blanket default: unmarked rows are NOT approved; "all recommended defaults except ..." is also valid for rows that have a default. The owning session (this file's owner) then updates the affected docs, records the decision in [decisions/log.md](../decisions/log.md), and deletes the row. A row is deleted only after the docs are updated and the decision is logged. There is no Q&A archive. One question lives in exactly one file; other roles refer to it by ID.

| ID | Question | Recommended default | Blocks | Details | Answer |
|----|----------|---------------------|--------|---------|--------|
| Q-102 | `code-area-map.md` has no row for paths that shipped in M1: `apps/server/src/query/dashboard.ts` (map says `dashboard/**`), `apps/web/src/dashboard/**`, `apps/web/src/table/**` (map says `features/<area>/**` and `components/data-table/**`). Align the map or the code? | Align the map to the code (add `apps/web/src/dashboard/**` = DASH, `apps/web/src/table/**` = XC); until then these paths select FULL, which is safe but slow. A change to the map is a HARNESS PR. | Test selection precision only | [Q-102](#q-102) | Decided (D-124): add the paths to the map. The row stays until the HARNESS PR that changes `code-area-map.md` merges; then delete it. |

## Details

Context for the rows above. Answer in the table, not here. Exit criteria for the whole phase: [phase-closure.md](phase-closure.md).


## Changelog
- 2026-12-16: Created from the former central questions file (decentralized model).
- 2026-12-16: Merged main's owner decisions: Q-025..Q-029 and Q-040 answered (D-050, D-060, D-051, D-052, D-061, D-059) and removed; Q-007 details added; free-language answers allowed.
- 2026-12-16: Merged main round 3: Q-072 and Q-073 added.
- 2026-12-16: Architect (migration, recovery, sign-in): ADR 0022 proposals attached to Q-072 and Q-073; new Q-076 (adoption thresholds) and Q-077 (migration specification confirmations).
- 2026-12-16: Architect sync: Q-031 (answered by D-052, NFR-BAK-01), Q-054 (decided in ADR 0016), Q-061 (decided in ADR 0011), Q-076 and Q-077 (architect decisions, ADR 0021 and migration-spec) removed; Q-072 and Q-073 rewritten with the ADR 0022 options; architect input added to Q-042 and Q-047.
- 2026-12-16: Owner answers handled: Q-007 and Q-012 (samples received, D-065), Q-042 (postponed, D-066), Q-047 (not V1, D-067), Q-072 (not V1, D-068), Q-073 (accepted, D-069) removed.
- 2026-12-17: Architect phase closure: Q-031, Q-054, Q-061 (already decided: D-052, ADR 0016, ADR 0011) and Q-077 (D-011, FR-IMP-10/13) removed; Q-076 kept with details; Q-089 (accept baseline) and Q-090 (form of the next phase) added; exit criteria in `phase-closure.md`.
- 2026-12-17: Q-076, Q-089 and Q-090 answered by the owner (accepted the recommended defaults): recorded as D-100, D-101, D-102 and removed; the baseline is accepted and the architect phase is closed.
- 2026-12-17: Milestone slicing: Q-091 (first provider), Q-092 (when M8 runs), Q-093 (first real file) added.
- 2026-12-20: Q-102 added at the M1 close (map paths versus shipped code).
- 2026-12-20: Q-104 added at the M4 close (edit path for the opening charity balance).
- 2026-12-20: Q-105 added at the M6 close (templates store).
- 2026-12-20: Owner answers: Q-091, Q-092, Q-093, Q-104, Q-105 recorded as D-121, D-122, D-123, D-125, D-126 and removed; Q-102 decided (D-124), row kept until the code-area map PR merges.
