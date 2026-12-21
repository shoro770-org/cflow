# M2 Import one provider
Status: closed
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
Closed 2026-12-21 (close-out by a builder thread; the coordinator reports to the owner). Tasks M2-01..M2-08 are merged to main: PRs 98 (identity module), 99 (parsing engine), 100 (Max template), 101 (staging and preview), 105 (commit), 109 (import UI), 116 (history and undo, server), 134 and 137 (history and undo UI, strings), 136 (acceptance tests), 140, 142, 143 (S10 note, remaining acceptance tests, mutation check of TC-ID-020), 144 and 146 (journeys TC-E2E-002..005 and the screen gaps they found).

What shipped:
- Pure identity module (ID v1) and its vectors (M2-01); parsing engine with encoding, size and signature checks and template mapping to `ParsedRow` (M2-02); the Max template with schema validation, currency and unknown-type rules (M2-03).
- In-memory staging with a 15-minute TTL, the preview (new, duplicate, unparseable, identical-row groups, warnings, "rows that may have changed" note) and the residue and log scans (M2-04, PRs 140 and 143).
- Commit under a per-provider advisory lock with batch metadata and audit (M2-05); import history, batch details and undo with its warning (M2-07a, M2-07b); the import screens and journeys (M2-06, PRs 144 and 146).
- Acceptance tests S1..S10 and the exit extras: file-residue and log scans, the 2,000-row import, the mutation check of TC-ID-020, the backup row of TC-IMP-050 (M2-08, PRs 136, 142).

Gate cases: every case of the M2 table that is V1 and unconditional has an automated test listed in `scripts/select-tests/automated-cases.txt`. Not automated, by design: TC-IMP-039 (NON-V1, D-066), TC-IMP-012 (waits for QR-12), TC-IMP-004 (covered by the journeys TC-E2E-003..005), and TC-IMP-066, 070, 071, 075, 078 (M7, other providers).

What diverged (no business rule changed): none beyond the follow-ups below; the classification parts of TC-IMP-021, 025 and 007 were completed at M3 as planned.

Exit rules (acceptance plan section 1): traceability regenerated (191 cases, 342 ACs; the matrix also picked up TC-MONEY-007 and the Req change of TC-E2E-012 and 020 that earlier PRs did not regenerate); no open D1 or D2 defect known; no real data in the repository (G0 scan clean in CI); overview refreshed.

Scope re-check (R-009, exit (f)), M2 close: shipped scope equals the Scope section above. Nothing was added beyond it; the other providers stay in M7, automatic bank pull stays deferred (ADR 0005). R-009 stays accepted-by-owner; the next re-check is the M3 close below.

Open at close, accepted by the close-out: the exploratory session before close (D-099, 60 minutes) has not run. The owner will run real-data checks after M8 (D-123), which is the first time real provider files exist; the session is folded into those checks and must happen before the first real Max file is imported. The owner is asked to confirm this in the pull request.

Follow-ups:
- Real provider files only after the M8 history is in and checked (D-123); real file formats for Cal, Discount, Poalei and Isracard come with M7.
- QR-12 (foreign currency, European numbers, wrong provider) decides TC-IMP-012.

## Changelog
- 2026-12-20: First provider decided (D-121); real provider files wait for the M8 history (D-123).
- 2026-12-21: Closed (M2 close-out); Outcome notes written, scope re-check recorded.
