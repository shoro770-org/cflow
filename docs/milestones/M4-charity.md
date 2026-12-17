# M4 Charity
Status: draft
Date: 2026-12-17
Owner: software architect

Slice file ([D-102](../decisions/log.md)). Facts are linked, not copied: the PRD, the [build plan](../architecture/build-plan.md), the [acceptance plan](../qa/acceptance-plan.md) and the [traceability matrix](../qa/traceability.md) stay the source.

## Goal
The household sees how much charity is required, donated and remaining, per month and per year, with an exact running balance.

## User-visible outcome
The charity widget on the dashboard and the charity screen show required (base, ma'aser, extra), donated, remaining and running balance by month and year with drill-down to the rows; overpayment shows as a negative remaining; no value is rounded; the opening balance is a setting.

## Scope
In:
- Domain charity functions in exact integer `Micro` with the PRD worked examples (M4-01), SQL aggregates proven equal to the domain functions on the seed (M4-02), API and widget with drill-down (M4-03).
- The extra percentage and opening balance as configuration values (editable UI is M6).

Out:
- Changing the extra percentage in the UI with preview (M6-03, TC-E2E-012).
- Effective-date interplay (M5-05).

## Requirements covered
FR-CHR-01..05, 08..10, FR-DASH-07, D-016, D-044, D-053.

## Architecture touched
- [ADR 0015](../architecture/adr/0015-money-dates-and-charity-arithmetic.md)
- [overview](../architecture/overview.md) section 6
- [data-model](../architecture/data-model.md) setting

## Dependencies
M1-05 (aggregates), F-10 (money). M4-01 can start any time after F-10. Charity base depends on classified and flagged rows, so a useful demo needs M3 data (or the seed).

## Tasks
M4-01..M4-03 in the [build plan](../architecture/build-plan.md) (each task: dependencies, PRD IDs and the done condition live there).

## Acceptance and test budget
[Acceptance plan](../qa/acceptance-plan.md) section 2, M4 table and exit extra (every figure of the fixtures reproduced, zero drift between monthly and yearly running balances). Journey: TC-E2E-011 ([journeys](../qa/test-cases/journeys.md)). Budgets: CHR (cap 15; worked examples as one vector table), MONEY. Exploratory session before close ([D-099](../decisions/log.md)).

## UX screens
[charity](../ux/screens/charity.md), [dashboard](../ux/screens/dashboard.md)

## Risks and open questions
- Risks: R-021 (late installments change closed years), R-027 (long decimals confuse readers). ([risk register](../risks.md)).
- Open: Q-043 (charity chart and widget versus filters) and Q-063 (one ma'aser flag in V1) are UX questions in the UX file; the defaults are enough to build. QR-07, QR-10, QR-11 are decided or waived at entry (acceptance plan).

## Done criteria
- Every gate case and exit extra named under Acceptance passes in CI; exit rules of [acceptance plan](../qa/acceptance-plan.md) section 1 hold (traceability regenerated, no open D1 or D2 defect, scope re-check recorded, no real data).
- Outcome notes below filled and the overview and ADRs updated.

## Outcome notes
(Filled after the milestone: what shipped, what diverged, follow-ups.)
