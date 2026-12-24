# M7 Remaining providers
Status: draft
Date: 2026-12-17
Owner: software architect

Slice file ([D-102](../decisions/log.md)). Facts are linked, not copied: the PRD, the [build plan](../architecture/build-plan.md), the [acceptance plan](../qa/acceptance-plan.md) and the [traceability matrix](../qa/traceability.md) stay the source.

## Goal
Every remaining provider the household uses can be imported, each as its own small slice gated by its sample.

## User-visible outcome
For each provider whose sample exists (Isracard, Max; Discount and Poalei Agudat Israel as samples arrive; Cal if it is not first) the owner can import a real-structure file with correct dates, amounts, installments and credit handling. A provider without a sample stays "not started" and blocks nothing.

## Scope
In:
- One template and its tests per provider: Discount and bank-credit refunds (M7-01), Poalei (M7-02), Isracard (M7-03), Max (M7-04); identity-profile decision per provider (ADR 0013 D1..D5).

Out:
- Amex (not a provider, D-071); automatic bank pull (Later, ADR 0005).

## Requirements covered
FR-IMP-01..03, 07..09, 12, 14, per provider; D-065, D-071.

## Architecture touched
- [ADR 0013](../architecture/adr/0013-transaction-id-algorithm.md)
- [ADR 0017](../architecture/adr/0017-import-pipeline.md)
- [ADR 0019](../architecture/adr/0019-card-dates-and-installments.md)
- [import formats](../reference/import-formats.md)

## Dependencies
M2-03 (engine and first template), M3-03 (bank-credit classification); each provider also needs its sample (Q-007, D-065). M7 starts after M8: real provider files come only after the legacy history is in (D-122, D-123). M7-01/02 and M7-03/04 are independent (P).

## Tasks
M7-01..M7-04 in the [build plan](../architecture/build-plan.md) (each task: dependencies, PRD IDs and the done condition live there).

## Acceptance and test budget
[Acceptance plan](../qa/acceptance-plan.md) section 2, M7 (per-provider list, entry and exit). Journeys: none new; TC-E2E-002 is repeated per provider only if the template changes parsing. Budgets: IMP and ID shared with M2. Exploratory session per provider ([D-099](../decisions/log.md)).

## UX screens
[import](../ux/screens/import.md), [provider-templates](../ux/screens/provider-templates.md)

## Risks and open questions
- Risks: R-001, R-002, R-014, R-015, R-025. ([risk register](../risks.md)).
- Samples: Isracard and Max (2026-12-16); Cal, Discount and Poalei (2026-12-20). Every provider now has a sample: structure in [import formats](../reference/import-formats.md), structure-only fixtures in the [fixtures README](../qa/fixtures/README.md) sections 11 and 12.
- Follow-up kept from the night log of 2026-12-21: the template of one bank must switch off the reference check, because its references repeat. The log calls it "Bank Hapoalim", which is not a provider here; it probably means Poalei Agudat Israel (M7-02). NOT verified: check it against the sample.
- The build plan has no task for Cal yet: add one before this slice starts.
- Decided: M2 builds Max (D-121); this slice starts with Isracard (M7-03), then Discount, Poalei and Cal as their samples arrive (owner inputs, Q-007). M2-03 already built the Max template; M7-04 keeps what is left for Max (for example its identity profile).

## Done criteria
- Every gate case and exit extra named under Acceptance passes in CI; exit rules of [acceptance plan](../qa/acceptance-plan.md) section 1 hold (traceability regenerated, no open D1 or D2 defect, scope re-check recorded, no real data).
- Outcome notes below filled and the overview and ADRs updated.

## Outcome notes
(Filled after the milestone: what shipped, what diverged, follow-ups.)

## Changelog
- 2026-12-20: Starts after M8; M2 built Max, Isracard comes first here (D-121, D-122).
- 2026-12-20: Samples for Cal, Discount and Poalei received; all five providers have one.
- 2026-12-24: Two follow-ups moved here from `coordination/status.md` (review of M10).
