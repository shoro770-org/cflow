# M4 Charity
Status: closed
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
- Open: Q-043 (charity chart and widget versus filters) and Q-063 (one ma'aser flag in V1) are UX questions in the UX file; the defaults are enough to build. QR-07 and QR-10 are decided or waived at entry (acceptance plan); QR-11 was decided after the close (refuse the flag on charity rows, D-118).

## Done criteria
- Every gate case and exit extra named under Acceptance passes in CI; exit rules of [acceptance plan](../qa/acceptance-plan.md) section 1 hold (traceability regenerated, no open D1 or D2 defect, scope re-check recorded, no real data).
- Outcome notes below filled and the overview and ADRs updated.

## Outcome notes
Closed 2026-12-20 (builder close-out; the coordinator reports to the owner). Tasks M4-01..M4-03 are merged to main (PRs 107, 108, 112, 113; M4-03 was split into the API, PR 112, and the UI, PR 113).

What shipped:
- Domain charity functions in exact `Micro` (base, ma'aser, extra, required, donated, remaining, running balance by month and year; the PRD worked examples as one vector table) in `packages/domain` (M4-01, PR 107).
- SQL monthly and yearly aggregates in `apps/server/src/query/charity.ts`, proven equal to the domain functions on DS-CORE and the LV1 seed with zero drift between monthly and yearly running balances (TC-CHR-039, TC-CHR-010) (M4-02, PR 108).
- The charity API (months, years, running balance, drill-down rows; TC-PERF-004) in `apps/server/src/query/charity-routes.ts` (M4-03a, PR 112).
- The charity widget on the dashboard and the charity screen with drill-down, in `apps/web/src/charity` (M4-03b, PR 113); TC-E2E-011 and TC-CHR-035 run in `e2e/tests/charity.spec.ts`. The extra-percentage setting UI (M6-03, PR 115) was built on the same aggregates.
- Close-out: the DS-CHR-OVER (April running balance -900.00 shown as overpaid) and DS-CHR-ROUND (August 20.006) steps of TC-E2E-011 run in `e2e/tests/charity-ledgers.spec.ts`; `e2e/support/launch.ts` now serves those two ledgers on ports 4182 and 4183 next to DS-CORE on 4180. The traceability matrix and tag index were regenerated with no change (190 cases, 342 ACs).

What diverged (no business rule changed; both divergences below were accepted by the owner on 2026-12-20):
- The widget big number is the running balance including the carried amount (D-108: required + carried - donated), as the charity screen shows it; The period-only remaining is shown as a smaller line. Accepted (D-119); `dashboard.md` is aligned.
- The performance seed for TC-PERF-004 is 12 months, not the 5 years the case text suggests; the bound (3 seconds) is asserted on that seed. Accepted (D-120); the case text in `audit-security-nfr.md` is aligned (2026-12-20).
- TC-CHR-035 is level E in `charity.md` but is not listed among the journeys in `journeys.md` (reviewer note); QA decides where it lives. It is implemented at level E next to TC-E2E-011.
- The opening charity balance (`setting` key `opening_charity_balance_minor`, default 0) has no editing path yet: only the SQL tests write it directly. FR-CHR-10#4 (changeable at any time, audited) needs one.

Coverage left for later milestones (tests not built, not skipped silently):
- TC-CHR-030 (reclassify and flag changes move the figures) needs the transaction edit actions of M3-04 (`transaction.classify`, `transaction.flag` exist only in the action registry) and, for row d, rules (M3-02).
- TC-CHR-021 (no action sets a balance or allocates donations; opening balance persists and is audited) needs the opening-balance edit path (the settings milestone M6, see QA Q-105 and architecture Q-104) and M3-04; the registry half alone would be a partial case, so it was not split out.
- TC-CHR-031 (charity category rows carry no flag) needs rules (M3-02) and the manual flag action (M3-04); it asserts refusal with a message (QR-11 decided, D-118).
- TC-E2E-011 mobile (read-only) and the mobile layout of the charity screen were not run.
- The exploratory session of the acceptance plan (D-099) is not done by builders; the owner runs it with the charity charter (acceptance plan section 3) in production, while production holds no real data, on an invented file the coordinator prepares, and the import is undone afterwards (D-134).

Scope re-check (R-009, acceptance-plan section 1 exit (f)), M4 close: shipped scope equals the Scope section above plus the DS-CHR e2e steps. Nothing was added beyond it; deferred to the named milestones: the extra percentage UI with preview (M6-03, now merged), the effective-date interplay (M5-05), the classification and flag actions behind TC-CHR-030/031 (M3). No new feature, screen or requirement entered V1. Drift noted: none in scope; the divergences above are UX alignment and test placement. R-009 stays accepted-by-owner; the next re-check is the M2 close.

Follow-ups:
- QA: Q-105 decided (D-127): TC-CHR-035 stays level E in `charity.md` and is listed in `journeys.md`; TC-CHR-030 and 031 are built at M3, TC-CHR-021 at M6.
- Architect: Q-104 decided (D-125): the opening charity balance is edited on the settings screen as a `setting.change`, audited with previous and new value, in an M6 follow-up task.
- UX: align the `dashboard.md` widget sketch with D-108 (done 2026-12-20, D-119).
- M3-04 and M3-02 unblock TC-CHR-030 and TC-CHR-031 (M3-02 builds the refusal of D-118); M6 unblocks TC-CHR-021.

## Changelog
- 2026-12-21: The exploratory session runs in production on an invented file before real data (D-134); charter reference corrected to section 3.
- 2026-12-20: Follow-ups Q-104 and Q-105 decided (D-125, D-127); TC-PERF-004 text aligned with D-120.
