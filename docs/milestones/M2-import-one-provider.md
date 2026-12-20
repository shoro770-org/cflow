# M2 Import one provider
Status: draft
Date: 2026-12-17
Owner: software architect

Slice file ([D-102](../decisions/log.md)). Facts are linked, not copied: the PRD, the [build plan](../architecture/build-plan.md), the [acceptance plan](../qa/acceptance-plan.md) and the [traceability matrix](../qa/traceability.md) stay the source.

## Goal
One provider's file can be uploaded, previewed, confirmed, deduplicated, found in an import history and undone, and the imported rows appear on the dashboard.

## User-visible outcome
The owner uploads one synthetic provider export, sees a preview with counts, duplicates and warnings, confirms, and the new rows show in the dashboard as unclassified; a second overlapping upload adds only new rows; a bad file is refused with nothing stored; an import can be undone from the history.

## Scope
In:
- Identity module with the fixed vectors (M2-01; can start during M1), parsing in a limited worker and template mapping (M2-02), the first provider template (M2-03).
- In-memory staging and preview, commit under advisory lock, first/last row and report (M2-04, M2-05).
- Import UI, import history and undo UI (M2-06, M2-07); acceptance tests S1..S10 and residue scans (M2-08).

Out:
- Classification (every imported row is unclassified, flag 0, until M3).
- Other providers (M7), template editor (M6), legacy adoption (M8-06).
- Concurrent import and stale preview cases are not gates (D-066).

## Requirements covered
FR-IMP-01..03, 05, 06, 08..13, FR-IMP-12 (identity), NFR-SEC-03, D-044, D-047, D-073, D-075.

## Architecture touched
- [ADR 0006](../architecture/adr/0006-privacy-of-uploads-and-sensitive-data.md)
- [ADR 0013](../architecture/adr/0013-transaction-id-algorithm.md)
- [ADR 0017](../architecture/adr/0017-import-pipeline.md)
- [ADR 0019](../architecture/adr/0019-card-dates-and-installments.md)
- [id-test-vectors](../architecture/id-test-vectors.md)
- [overview](../architecture/overview.md) section 3
- [data-model](../architecture/data-model.md) import_batch and transaction

## Dependencies
M1-01 and F-05 (commit), F-06 (UI), M1-04 (history table); M2-01/02 need only F-01/F-03/F-10. Real provider files are imported only after the legacy history is in through M8 and checked (D-123); the restore drill and off-site backup (F-08) follow D-116 (before data that cannot be re-created from source files). Synthetic files need neither.

## Tasks
M2-01..M2-08 in the [build plan](../architecture/build-plan.md) (each task: dependencies, PRD IDs and the done condition live there).

## Acceptance and test budget
[Acceptance plan](../qa/acceptance-plan.md) section 2, M2 table and exit extra (file-residue and log scans green, 2,000-row file under 30 seconds, mutation check of TC-ID-020 once). Journeys: TC-E2E-002..005 ([journeys](../qa/test-cases/journeys.md)). Budgets: IMP (cap 35), ID (cap 8), HIST (cap 10). Exploratory session before close ([D-099](../decisions/log.md)), charter in the acceptance plan section 3.

## UX screens
[import](../ux/screens/import.md), [import-history-undo](../ux/screens/import-history-undo.md), [global-patterns](../ux/screens/global-patterns.md)

## Risks and open questions
- Risks: R-001, R-002, R-007, R-012, R-014, R-015, R-021. ([risk register](../risks.md)).
- Decided: Max is the first provider; Isracard is the next template, in M7 (D-121, Q-091). Entry questions of the acceptance plan (QR-06 which date, QR-09 concurrency, QR-33) are decided or waived there; check their current state at entry.

## Done criteria
- Every gate case and exit extra named under Acceptance passes in CI; exit rules of [acceptance plan](../qa/acceptance-plan.md) section 1 hold (traceability regenerated, no open D1 or D2 defect, scope re-check recorded, no real data).
- Outcome notes below filled and the overview and ADRs updated.

## Outcome notes
(Filled after the milestone: what shipped, what diverged, follow-ups.)

## Changelog
- 2026-12-20: First provider decided (D-121); real provider files wait for the M8 history (D-123).
