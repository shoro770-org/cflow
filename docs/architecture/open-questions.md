# Architecture open questions

Status: draft
Date: 2026-12-17
Owner: architect

Waiting for owner: 3

**How to answer.** Write your answer in the `Answer` column of the row. Answer in free language: `OK` accepts the recommended default, or write your own words; any clear intent is an answer, and the owning session restates its interpretation in the decision record if the wording was not exact. Several rows may be answered in one pass, but there is no blanket default: unmarked rows are NOT approved; "all recommended defaults except ..." is also valid for rows that have a default. The owning session (this file's owner) then updates the affected docs, records the decision in [decisions/log.md](../decisions/log.md), and deletes the row. A row is deleted only after the docs are updated and the decision is logged. There is no Q&A archive. One question lives in exactly one file; other roles refer to it by ID.

| ID | Question | Recommended default | Blocks | Details | Answer |
|----|----------|---------------------|--------|---------|--------|
| Q-091 | Which provider does M2 build first: Max (sample structure already in `reference/import-formats.md`) or Cal (acceptance plan's earlier recommendation, no real structure yet)? | Max first, then Isracard; Cal when its sample arrives (M7). | M2-03 and the M2 gate cases (provider rows) | [Q-091](#q-091) | |
| Q-092 | Should M8 (migration of 2026) run early, right after M3, so the household validates on real history sooner? | No: keep it after M4; M8-01..M8-04 may start earlier only if the owner has filled the migration spec (M8-00) by then. | Order of M5..M8 | [Q-092](#q-092) | |
| Q-093 | When may the first real file be uploaded? | After the F-08 restore drill passes and M3 is closed, so the first real import already arrives classified. | Start of real-data use (M2 close wording) | [Q-093](#q-093) | |
| Q-102 | `code-area-map.md` has no row for paths that shipped in M1: `apps/server/src/query/dashboard.ts` (map says `dashboard/**`), `apps/web/src/dashboard/**`, `apps/web/src/table/**` (map says `features/<area>/**` and `components/data-table/**`). Align the map or the code? | Align the map to the code (add `apps/web/src/dashboard/**` = DASH, `apps/web/src/table/**` = XC); until then these paths select FULL, which is safe but slow. A change to the map is a HARNESS PR. | Test selection precision only | [Q-102](#q-102) | |
| Q-104 | The setting `opening_charity_balance_minor` (FR-CHR-10#4: changeable at any time, audited) is read by the charity queries but has no edit path: M6-03 built the extra percentage and per-account opening balances only. Which task adds it? | Add it to the settings screen as one more `setting.change` (audit with previous and new value) in an M6 follow-up task; TC-CHR-021 gates it. | TC-CHR-021 (M6) | [Q-104](#q-104) | |
| Q-105 | M6-02 shipped a templates editor that cannot save: templates are code and there is no template store. Build a persistent store (with a `template.change` audit) in V1, or keep templates in code until a provider needs an owner edit? | Keep templates in code for V1 (the editor stays a validator and sample tester); add the store when M7 needs owner-edited templates. | Save button and `template.change` audit of FR-MGT-03 | [Q-105](#q-105) | |

## Details

Context for the rows above. Answer in the table, not here. Exit criteria for the whole phase: [phase-closure.md](phase-closure.md).


### Q-091
The build plan recommends Max first because its sample structure is documented; the acceptance plan still names Cal as the first provider but has no real Cal structure. The choice changes only the first template (M2-03) and which provider rows the M2 gate cases use.

### Q-092
The PRD note says M8 may run earlier. Early migration finds real-history surprises sooner (R-004) but needs the owner's time for M8-00 and a safe private environment, and competes with charity and dates work. Default: after M4.

### Q-093
Decision D-050 already requires the backup restore drill before any real file. This question only asks whether to wait for classification too. Waiting avoids a large manual classification backlog; going earlier gives real feedback sooner but the real rows would sit unclassified until M3.

### Q-104
Found at the M4 close. The value defaults to 0 and only SQL tests write it today. `docs/product/PRD.md` FR-CHR-10 allows the manual opening charity balance, so this is a missing path, not a new rule.
### Q-105
Found at the M6 close. FR-IMP-04 and FR-MGT-03 mention editing and saving; the slice built validation and the in-memory sample test only, because the M2-03 template is data in code.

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
