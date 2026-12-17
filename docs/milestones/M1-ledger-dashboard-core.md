# M1 Ledger and dashboard core
Status: draft
Date: 2026-12-17
Owner: software architect

Slice file ([D-102](../decisions/log.md)). Facts are linked, not copied: the PRD, the [build plan](../architecture/build-plan.md), the [acceptance plan](../qa/acceptance-plan.md) and the [traceability matrix](../qa/traceability.md) stay the source.

## Goal
The household can open the dashboard on a synthetic ledger and read totals by category for any period, with drill-down, filter, sort and group on every displayed field.

## User-visible outcome
With the seed loaded (about 5,000 invented transactions) both users see the overview: totals by category (refunds netted, transfers excluded), a month-by-category matrix, an unclassified indicator, and a transactions table whose every column filters and sorts. Categories exist but are managed only through seed data (UI in M6).

## Scope
In:
- Schema for provider, account, category, transaction, import_batch (minimal), setting; invariants and triggers; reserved categories (M1-01).
- Synthetic seed generator (M1-02), column registry and query builder (M1-03), generic DataTable (M1-04).
- Dashboard aggregates and UI (M1-05, M1-06), including the unclassified link and a charity widget placeholder.
- Category service (M1-07): rename, re-parent with preview, cancel with replacement, reactivate, delete never-used; service and audit only, no management UI.

Out:
- Charity values (M4), date basis and charts (M5), categories UI (M6), any import (M2).
- Phone layout beyond viewing sign-in, dashboard and the charity widget (D-096).

## Requirements covered
FR-DASH-01..07, FR-XC-01/02, FR-CAT-01..05 (service level), FR-IMP-08 (batch shape), D-043, D-045, D-046.

## Architecture touched
- [ADR 0003](../architecture/adr/0003-database-and-data-model-approach.md)
- [ADR 0015](../architecture/adr/0015-money-dates-and-charity-arithmetic.md)
- [ADR 0016](../architecture/adr/0016-generic-query-layer-and-column-registry.md)
- [ADR 0018](../architecture/adr/0018-category-lifecycle-and-derived-parent.md)
- [data-model](../architecture/data-model.md) sections 1-5 (category, transaction, derived values)
- [overview](../architecture/overview.md) sections 1 and 4

## Dependencies
Foundation (F-02, F-05, F-06, F-10). Internal order: M1-01..03 serial, then M1-04/05/07 in parallel, then M1-06.

## Tasks
M1-01..M1-07 in the [build plan](../architecture/build-plan.md) (each task: dependencies, PRD IDs and the done condition live there).

## Acceptance and test budget
[Acceptance plan](../qa/acceptance-plan.md) section 2, M1 table (dashboard, cross-cutting, categories, data typing, baseline measurement) and its exit extra: the generated column-registry test and the oracle comparison on DS-CORE and DS-LV1 with zero differences. Journey: TC-E2E-010 ([journeys](../qa/test-cases/journeys.md)). Budgets: DASH (cap 15), XC (cap 4), CAT (cap 10, shared with M6), MONEY. No exploratory session ([D-099](../decisions/log.md)).

## UX screens
[dashboard](../ux/screens/dashboard.md), [transactions](../ux/screens/transactions.md), [global-patterns](../ux/screens/global-patterns.md); categories screen belongs to M6.

## Risks and open questions
- Risks: R-009 (scope re-check at close), R-019, R-020, R-027. ([risk register](../risks.md)).
- Open: Q-UX-01 (visual style), Q-043 (charity chart and widget versus filters), Q-053 (overlapping filters, mixed totals) are UX questions that shape the dashboard screens; defaults are in the UX file and do not block the data layer. Slicing question Q-091 (first provider) does not touch M1.

## Done criteria
- Every gate case and exit extra named under Acceptance passes in CI; exit rules of [acceptance plan](../qa/acceptance-plan.md) section 1 hold (traceability regenerated, no open D1 or D2 defect, scope re-check recorded, no real data).
- Outcome notes below filled and the overview and ADRs updated.

## Outcome notes
(Filled after the milestone: what shipped, what diverged, follow-ups.)
