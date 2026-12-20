# M1 Ledger and dashboard core
Status: closed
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
Closed 2026-12-20 (builder close-out; the coordinator reports to the owner). Tasks M1-01..M1-07 are merged to main (PRs 88, 89, 92, 93, 94, 95, 96); the E2E workflow fix is in PR 96.

What shipped:
- Schema and invariants for provider, account, category (with `category_resolved`), transaction, import_batch (minimal) and setting; reserved categories; `deriveTypeAndRefund` in `packages/domain` (M1-01).
- Synthetic seed generator over the LV1 overlay (M1-02); column registry, query-spec builder and the rows, totals, groups and values endpoints (M1-03); generic `DataTable` with type-aware filters, sort, totals and paging (M1-04).
- Dashboard aggregates API and the dashboard UI: period selector, filters, drill-down, month-by-category matrix, unclassified indicator, charity widget placeholder (M1-05, M1-06).
- Category service with audit: rename, re-parent with preview, cancel with replacement, reactivate, delete never-used (M1-07; PR 93 touches RULES because cancelling retargets rules).
- TC-E2E-010 runs against the seed (desktop). The traceability matrix regenerated with no change (190 cases, 342 ACs).

What diverged (no business rule changed):
- `provider.name_he` holds English placeholders until the owner-approved Hebrew labels exist.
- `deriveTypeAndRefund` has no test-case ID; Q-100 proposes one with a vector table.
- The seed copy row (i mod 50 = 49) is an expense.
- `apps/server` depends on `@cflow/domain` (it was not listed before).
- The text filter uses `lower()` until the ADR 0013 normalization fills `description_norm` (M2).
- Only the ledger view is registered in the column registry; the other views arrive with their milestones.
- Running balance = opening balance + credits - debits in (original date, id) order, unaffected by filters (owner confirmed). Amounts of a filtered view are the sums of the rows shown (owner confirmed). The unclassified indicator follows the period only.
- `DataTable` pages on the server (50 rows) instead of virtualizing; group subtotals are a list. The charity widget is a placeholder. The unclassified link opens Transactions filtered (the work queue is M3).
- TC-E2E-010: the case text says 500.00 after the 2026-01-15..2026-02-15 range, but 500.00 is the whole-year figure (the range gives 120.00); the test uses year 2026. Q-101 asks QA to clarify.
- The `e2e` workspace was missing from `pnpm-workspace.yaml`, so the E2E CI job had been a silent no-op since F0; fixed in PR 96.

Coverage left for later milestones: TC-XC-001 row f and the TC-DASH effective-basis rows (M5); TC-DASH-018 rows d and e (M3); TC-CAT-017 row a is covered only by the database refusing a direct insert until M2/M3 add the other paths. The mobile run of TC-E2E-010 and the phone layout were not tested. The `test-case-reviewer` agent was unavailable to the builders, so test cases were not agent-reviewed.

Scope re-check (R-009, acceptance-plan section 1 exit (f)), M1 close: shipped scope equals the Scope section above. Nothing was added beyond it; deferred to the named later milestones: charity values (M4), date basis and charts (M5), categories UI (M6), imports (M2), work queue (M3). No new feature, screen or requirement entered V1. The F0 close moved its re-check and traceability regeneration to this entry check; both are done here (no F0 scope drift: F-01..F-11 only). Drift noted: none in scope; the divergences above are implementation details. R-009 stays accepted-by-owner; the next re-check is the M2 close.

Follow-ups:
- QA: Q-100 (case for `deriveTypeAndRefund`), Q-101 (TC-E2E-010 figure): decided (D-127): new case TC-MONEY-007; TC-E2E-010 expects 120.00 for the range. Open: list TC-MONEY-007 in `automated-cases.txt`, and switch the TC-E2E-010 test from year 2026 to the range.
- Architect: Q-102 (code-area map lacks the paths of the M1 query, dashboard and table code): decided (D-124), the map change is a HARNESS follow-up PR.
- QR-21 and QR-22: decided as built (D-128).
- Owner-approved Hebrew provider names; fill `description_norm` with the ADR 0013 normalization (M2) and switch the text filter to it.
- M2 and M3 add the remaining paths for TC-CAT-017 row a; M5 adds the effective-basis rows.

## Changelog
- 2026-12-20: Follow-ups Q-100, Q-101, Q-102 decided (D-124, D-127); QR-21 and QR-22 decided as built (D-128).
