# M3 Classification and approval
Status: draft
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
(Filled after the milestone: what shipped, what diverged, follow-ups.)
