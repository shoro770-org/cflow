# M8 Migration of 2026
Status: draft
Date: 2026-12-17
Owner: software architect

Slice file ([D-102](../decisions/log.md)). Facts are linked, not copied: the PRD, the [build plan](../architecture/build-plan.md), the [acceptance plan](../qa/acceptance-plan.md) and the [traceability matrix](../qa/traceability.md) stay the source.

## Goal
The 2026 history from the legacy sheet is in the app with the same totals, classified rows approved, and later imports adopting migrated rows instead of duplicating them.

## User-visible outcome
The owner uploads the legacy sheet inside the app (no real data through builder sessions), sees a clean-up report of rules and mapping, runs the history migration as a `migration` batch, and gets a reconciliation report equal to the sheet by sub-category and month on the original-date basis; the compatibility check and the adoption step make later imports match legacy rows.

## Scope
In:
- Migration specification filled in by the owner (M8-00), legacy reader, rule/mapping migration, history migration, reconciliation (M8-01..M8-04).
- Owner-run compatibility check and description profile hook (M8-05), adoption step in the import preview (M8-06, ADR 0021).

Out:
- Any real migrated data in the repository or in builder sessions; the owner's real run is private (acceptance plan section 5).

## Requirements covered
FR-MIG-01..05, 07, FR-APR-07, FR-DATE-05, ADR 0013, D-080..D-085, D-100.

## Architecture touched
- [ADR 0013](../architecture/adr/0013-transaction-id-algorithm.md)
- [ADR 0021](../architecture/adr/0021-adoption-matching-rules.md)
- [migration-spec](../architecture/migration-spec.md)
- [overview](../architecture/overview.md) section 3

## Dependencies
M2-02, M2-05, M3-02, M3-07, M8-00 (owner input). M8 runs right after M3 closes, before M5 and M7 (D-122). M8-05 runs for the providers whose templates exist at M8 (Max) and is re-run for each M7 provider when its template lands.

## Tasks
M8-00..M8-06 in the [build plan](../architecture/build-plan.md) (each task: dependencies, PRD IDs and the done condition live there).

## Acceptance and test budget
[Acceptance plan](../qa/acceptance-plan.md) section 2 (M8) and section 5 (owner real run, numbers only recorded). Journey: TC-E2E-018 ([journeys](../qa/test-cases/journeys.md)). Budgets: MIG (cap 18; one oracle case per dataset). Exploratory session before close ([D-099](../decisions/log.md)).

## UX screens
[migration](../ux/screens/migration.md), [import](../ux/screens/import.md)

## Risks and open questions
- Risks: R-004, R-013, R-025. ([risk register](../risks.md)).
- Decided: M8 runs right after M3 (D-122, Q-092); the legacy history is the first real data in the app, and real provider files come only after it is in and checked (D-123, Q-093). M8-00 needs the owner to fill the `[OWNER]` blanks of the migration spec (counts and structure only, never amounts or descriptions). The data sheet's columns and formats arrived on 2026-12-20 ([migration-spec](../architecture/migration-spec.md) section 2.1, fixture `legacy-sheet-real.csv`). M8-00 status (2026-12-20): the remaining blanks are filled from a reading of the legacy code (structure only); a few defaults are marked [ASSUMED, owner to confirm] in the spec and wait for the owner's confirmation.

## Done criteria
- Every gate case and exit extra named under Acceptance passes in CI; exit rules of [acceptance plan](../qa/acceptance-plan.md) section 1 hold (traceability regenerated, no open D1 or D2 defect, scope re-check recorded, no real data).
- Outcome notes below filled and the overview and ADRs updated.

## Outcome notes
(Filled after the milestone: what shipped, what diverged, follow-ups.)

## Changelog
- 2026-12-20: Runs right after M3, before M5 and M7; the history is the first real data (D-122, D-123).
- 2026-12-20: The legacy data sheet's structure recorded (migration-spec section 2.1).
