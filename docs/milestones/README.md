# Milestone slices
Status: draft
Date: 2026-12-17
Owner: software architect

One end-to-end slice per file ([D-102](../decisions/log.md)). The epic is the milestone goal, each story is a task of the [build plan](../architecture/build-plan.md); requirements, test cases and journeys are referenced by ID, never copied. Template: [CONVENTIONS](../CONVENTIONS.md). Test budgets and journeys follow the lean-testing decisions D-089 to D-099 ([lean testing](../qa/lean-testing-research.md)).

## Index and dependency order

| Slice | File | Needs (must be closed or started) | Can run in parallel with |
|-------|------|-----------------------------------|--------------------------|
| F0 Foundation | [F0-foundation.md](F0-foundation.md) | none | M2-01 pure functions (after F-01) |
| M1 Ledger and dashboard core | [M1-ledger-dashboard-core.md](M1-ledger-dashboard-core.md) | F0 (F-02, F-05, F-06, F-10) | M2-01, M2-02, M4-01 |
| M2 Import one provider | [M2-import-one-provider.md](M2-import-one-provider.md) | M1 (M1-01, M1-04); real provider files only after the M8 history (D-123); F-08 timing per D-116 | M4 |
| M3 Classification and approval | [M3-classification-approval.md](M3-classification-approval.md) | M2-05 | M4 |
| M4 Charity | [M4-charity.md](M4-charity.md) | M1-05, F-10 | M2, M3 |
| M5 Effective date, charts, cash flow | [M5-effective-date-charts-cashflow.md](M5-effective-date-charts-cashflow.md) | M3-04, M4-03, M2-05; starts after M10 (D-137) | M6, M7 |
| M6 Management and settings | [M6-management-settings.md](M6-management-settings.md) | M1-07, M2-03, M4-02, F-04 | M5, M7 |
| M7 Remaining providers | [M7-remaining-providers.md](M7-remaining-providers.md) | M2-03, M3-03, plus each provider's sample; starts after M8 (D-122) | M5, M6, M10 |
| M8 Migration of 2026 | [M8-migration-2026.md](M8-migration-2026.md) | M3 closed (D-122); M2-02, M2-05, M3-02, M3-07, M8-00 (owner input); M8-05 re-run per M7 provider | M6 |
| M10 User isolation | [M10-user-isolation.md](M10-user-isolation.md) | M8 built; runs before M5 (D-137) | M7 |
| M9 Hardening | [M9-hardening.md](M9-hardening.md) | all that exist | none |

Critical path: F0, M1, M2, M3, M8, M10, M5; M7 can start any time after M8, also beside M10, and M6 runs alongside (M4 branched off earlier). M8 runs right after M3 so the first real data is the legacy history (D-122, D-123); real provider files come only after it. F0 is not in the PRD outline (build plan Phase F); it is a slice because nothing is deployable without it.

## Rules for every slice

- A builder reads only accepted docs and stops when reality diverges (fix the doc first, then the code).
- Slices are mergeable in increments of build-plan tasks; a slice closes only when its acceptance section holds (acceptance plan section 1) and the scope re-check of R-009 is recorded.
- M10 is an exception to the rule that the previous milestone is closed first: it started when M8 was built, because the owner asked for it right away (D-137). The close-out of M8 stays open in `coordination/status.md`.
- Exploratory sessions only before M2, M3, M4, M7, M8, M9 (D-099) and M10, which moves all existing data. Heavy CI runs follow D-097.
- Slicing questions Q-091 to Q-093 are decided: Max first, Isracard next in M7 (D-121); M8 right after M3 (D-122); the legacy history is the first real data (D-123).

## Changelog
- 2026-12-17: Created (architect): ten slice files from the accepted build plan.
- 2026-12-20: Order changed by the owner: M8 runs right after M3, before M5 and M7 (D-122, D-123); first provider decided (D-121).
- 2026-12-21: M2 and M3 closed (Outcome notes in their files).
- 2026-12-22: M10 user isolation added, before M5 (D-137).
- 2026-12-24: M7 may run beside M10; M10 started before the close-out of M8 (review of M10).
