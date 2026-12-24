# M5 Effective date, charts and cash-flow view
Status: draft
Date: 2026-12-17
Owner: software architect

Slice file ([D-102](../decisions/log.md)). Facts are linked, not copied: the PRD, the [build plan](../architecture/build-plan.md), the [acceptance plan](../qa/acceptance-plan.md) and the [traceability matrix](../qa/traceability.md) stay the source.

## Goal
A user can move an expense to another month with an effective date, choose the date basis for every view, and read three basic charts and a minimal cash-flow view.

## User-visible outcome
A transaction can carry an effective date with a reason; both dates are shown; the date-basis selector changes every view (matrix, charts, cash flow) and is remembered per view in the session; charity keeps the original date; installment rows get an automatic effective date; charts have hover or focus values and a text equivalent.

## Scope
In:
- Effective date set, change, clear (M5-01); date-basis selector in registry and views (M5-02).
- Three charts and the cash-flow view (M5-03, M5-04); the charity chart (FR-DASH-09 c) only for a user who tracks charity (FR-SET-07), like the widget; original-date tests (M5-05); installment automatic effective date and late-arrival warning (M5-06).

Out:
- Per-provider billing-date policy is off in V1 (Q-067); custom or smart charts and period comparison are Later.

## Requirements covered
FR-DATE-01..08, FR-DASH-08..10, ADR 0019 behavior, Q-067 and Q-069 decisions as recorded in the PRD.

## Architecture touched
- [ADR 0015](../architecture/adr/0015-money-dates-and-charity-arithmetic.md)
- [ADR 0016](../architecture/adr/0016-generic-query-layer-and-column-registry.md)
- [ADR 0019](../architecture/adr/0019-card-dates-and-installments.md)
- [overview](../architecture/overview.md) section 5

## Dependencies
M3-04 (edit path), M1-03 (registry), M4-03 (charts include charity), M2-05 (installment rows for M5-06). Starts after M10 (D-137) and after the fixes of its review are joined.

## Tasks
M5-01..M5-06 in the [build plan](../architecture/build-plan.md) (each task: dependencies, PRD IDs and the done condition live there).

## Acceptance and test budget
[Acceptance plan](../qa/acceptance-plan.md) section 2, M5 table and exit extra (TC-DATE-014 property test with random overrides on DS-LV1). Journeys: TC-E2E-013, 014 ([journeys](../qa/test-cases/journeys.md)). Budgets: DATE (cap 12), DASH shared with M1. No exploratory session ([D-099](../decisions/log.md)).

## UX screens
[transactions](../ux/screens/transactions.md), [cash-flow](../ux/screens/cash-flow.md), [dashboard](../ux/screens/dashboard.md)

## Risks and open questions
- Risks: R-021, R-009. ([risk register](../risks.md)).
- Open: QR-23 (date validity, session) and QR-28 (chart accessibility) are decided or waived at entry (acceptance plan). No new slicing question.

## Done criteria
- Every gate case and exit extra named under Acceptance passes in CI; exit rules of [acceptance plan](../qa/acceptance-plan.md) section 1 hold (traceability regenerated, no open D1 or D2 defect, scope re-check recorded, no real data).
- Outcome notes below filled and the overview and ADRs updated.

## Outcome notes
(Filled after the milestone: what shipped, what diverged, follow-ups.)

## Changelog
- 2026-12-20: Starts after M8 (D-122).
- 2026-12-24: Starts after M10 (D-137); the charity chart follows the charity choice (D-139).
