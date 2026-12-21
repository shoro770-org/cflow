# M3 Classification and approval
Status: closed
Date: 2026-12-17
Owner: software architect

Slice file ([D-102](../decisions/log.md)). Facts are linked, not copied: the PRD, the [build plan](../architecture/build-plan.md), the [acceptance plan](../qa/acceptance-plan.md) and the [traceability matrix](../qa/traceability.md) stay the source.

## Goal
Imported rows are classified by ordered rules, unclassified ones are worked through a queue, manual choices stick, and the household can approve transactions so past data is protected.

## User-visible outcome
New imports arrive classified by the household's rules; the "to classify" queue lets a user assign one or many rows (optionally creating a rule); rules can be ordered, previewed and re-applied without touching approved or manual rows; approved rows resist change unless the user chooses the explicit path; a history view shows who changed what and restores one previous value.

## Scope
In:
- Classification engine and rules CRUD and order, seeded payment-app rule (M3-01, M3-02, M3-08), classification on import for new rows (M3-03).
- Transaction edit with manual provenance, work queue, bulk assign, create-rule-from-fix (M3-04, M3-05).
- Approval with database guard and the explicit "include approved" path (M3-07), re-apply with preview (M3-06).
- History view and restore of one previous value (M3-09, D-077).

Out:
- Effective date (M5), charity (M4), categories UI (M6), bank-credit rows of banks not yet built (M7), migration rules (M8).
- Concurrent edits are not a gate (D-066).

## Requirements covered
FR-RUL-01..11, FR-APR-01..08, FR-IMP-07, FR-IMP-14, FR-HIS-01/02, FR-MGT-02, NFR-AUD-01, D-043, D-074, D-077, D-081, D-082.

## Architecture touched
- [ADR 0009](../architecture/adr/0009-audit-trail.md)
- [ADR 0011](../architecture/adr/0011-testing-strategy.md)
- [overview](../architecture/overview.md) sections 4 and 5
- [data-model](../architecture/data-model.md) rule, audit_entry and the approved guard

## Dependencies
M2-05 (commit to wire classification into), M1-04, F-05. Increments inside the slice: (a) engine, rules, classification on import; (b) edit, queue, bulk; (c) approval and re-apply; (d) history and restore. Each increment is a mergeable step.

## Tasks
M3-01..M3-09 in the [build plan](../architecture/build-plan.md) (each task: dependencies, PRD IDs and the done condition live there).

## Acceptance and test budget
[Acceptance plan](../qa/acceptance-plan.md) section 2, M3 table and exit extra (TC-APR-007: no automatic process changes an approved row, including the direct-request bypass of TC-EXT-001). Journeys: TC-E2E-006, 007, 008, 019 ([journeys](../qa/test-cases/journeys.md)). Budgets: RUL (cap 20), APR (cap 12), AUD (cap 5), HIST shared with M2. Exploratory session before close ([D-099](../decisions/log.md)).

## UX screens
[work-queue](../ux/screens/work-queue.md), [rules](../ux/screens/rules.md), [approval](../ux/screens/approval.md), [transactions](../ux/screens/transactions.md), [global-patterns](../ux/screens/global-patterns.md)

## Risks and open questions
- Risks: R-003, R-016, R-020. ([risk register](../risks.md)).
- Open: Q-UX-02 (approve while classifying), Q-UX-03 (default of the ma'aser flag when classifying by hand) shape the queue screen; defaults are in the UX file. QR-03 residual (which list first) is decided or waived at entry. This slice is the largest after M8; if it runs long, split at the increment boundaries without renumbering tasks.

## Done criteria
- Every gate case and exit extra named under Acceptance passes in CI; exit rules of [acceptance plan](../qa/acceptance-plan.md) section 1 hold (traceability regenerated, no open D1 or D2 defect, scope re-check recorded, no real data).
- Outcome notes below filled and the overview and ADRs updated.

## Outcome notes
Closed 2026-12-21 (close-out by a builder thread; the coordinator reports to the owner). Tasks M3-01..M3-09 are merged to main: PRs 123 (classification engine), 129 (rules and the D-118 refusal), 132 (classify on import), 119 and 122 (transaction edit and drawer), 139 and 151 (work queue server and screen), 135 and 138 (re-apply), 131 and 150 (approval server and web), 141 and 153 (rule-order preview and rules screen), 130 and 152 (history, restore, rule and category history), 133 (route wiring, TC-MONEY-007), 147, 149, 156 (follow-ups, TC-E2E-019, D-132).

What shipped:
- Pure classification engine with the system rules, kinds and refund derivation (M3-01); two ordered rule lists with CRUD and move in one transaction, seeded payment-app rules, the charity-category refusal (M3-02); classification of new rows on import (M3-03).
- Transaction edit with manual provenance, optional reason, notes and row history (M3-04); the details drawer; clearing the manual mark (added in this close-out, see below).
- Work queue: server side, bulk assignment, rule match count, the screen with classify strip, undo, bulk, rule from a row, keyboard (M3-05).
- Re-apply with preview that equals the result, protected manual and approved rows, and the explicit "include approved" option (M3-06).
- Approval by single row, selection, period and import batch, with the database guard and the web screens (M3-07).
- Rules screen: order, sort as a view, tags, tester, history, re-apply (M3-08); history view and restore of one previous value (M3-09).
- Journeys TC-E2E-006, 007, 008 and 019 run in CI.

Close-out changes (this PR, found by the gate check):
- Clearing the manual mark (FR-RUL-11#3) had an action name but no code. Added `POST /api/transactions/:id/clear-manual-mark` and its service; TC-RUL-031 now has a test. An approved row is refused when the rules would make it Unclassified.
- The re-apply with "include approved" did not recognise a rule whose target is an Unclassified category (the seeded "bit" rule) as "would become Unclassified" for an approved row, so such a row would have hit the database guard instead of being skipped. Fixed; covered by a new test under TC-APR-007.
- TC-APR-015 got its test (category, flag and notes of an approved row; the Unclassified refusal and the success after unapproving). The effective-date step of that case needs M5-01 and is tested there.
- TC-CHR-030 had no test (earlier notes said it did; only comments mentioned it); it now has one on DS-CHR-A and DS-CORE (rows a to e). TC-RUL-015 had tests but was missing from `automated-cases.txt`. All four cases are now listed with TC-RUL-031 and TC-APR-015.

Gate cases: every case of the M3 table that is V1 and unconditional now has an automated test listed in `automated-cases.txt`. Not automated, by design: TC-APR-022 (NON-V1, D-066), TC-RUL-014 (waits for QR-19), TC-RUL-028 (covered by the journeys), TC-RUL-038 (exercised at M8). The exit extra (TC-APR-007: no automatic process changes an approved row, including the direct-request bypass of TC-EXT-001) passes.

What diverged (no business rule changed): the leftovers below were named in PRs 150, 151 and 153 and are not needed by any gate case; the owner can promote any of them.

Exit rules (acceptance plan section 1): traceability regenerated (see M2); no open D1 or D2 defect known; no real data; overview refreshed (clearing the manual mark, re-apply skip).

Scope re-check (R-009, exit (f)), M3 close: shipped scope equals the Scope section above, plus the clear-manual-mark path that FR-RUL-11#3 already required. No new feature, screen or requirement entered V1. R-009 stays accepted-by-owner; the next re-check is the M8 close.

Open at close, accepted by the close-out: the exploratory session before close (D-099, 60 minutes) has not run; it is folded into the owner's real-data checks after M8, as for M2, and must happen before the first real classified data is relied on. The owner is asked to confirm this in the pull request.

Follow-ups, all moved to Later (decision by the close-out, one line: they are conveniences, none gates M8 or any V1 acceptance case):
- Rules and categories screens: restore of a previous value and the history panels (the server endpoints exist, PR 152).
- Work queue: the `?` shortcut help, "classify similar" after creating a rule, recent chips, big-queue banner, "approve the month" when the queue is empty, bulk undo.
- Approval: key A shortcut, who and when approved, link skipped rows to the queue, "approve the month" in the overview.
- Re-apply dialog screen and its error-code strings; "show transactions" after an import opens the current month (imported rows are often hidden).
- QA: TC-PERF-002 uses a bank file; check whether refunds are counted as expense in the totals.
- 2026-12-21: Closed (M3 close-out); Outcome notes written, scope re-check recorded.
