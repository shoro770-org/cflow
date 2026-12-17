# M9 Hardening and household acceptance
Status: draft
Date: 2026-12-17
Owner: software architect

Slice file ([D-102](../decisions/log.md)). Facts are linked, not copied: the PRD, the [build plan](../architecture/build-plan.md), the [acceptance plan](../qa/acceptance-plan.md) and the [traceability matrix](../qa/traceability.md) stay the source.

## Goal
V1 is safe, fast enough and accepted by the household: backups restore, security review is done, performance meets the NFRs, and the whole acceptance matrix is complete.

## User-visible outcome
A timed full restore drill passes; the security review and scans are recorded; the 10,000-row seed and 2,000-row file meet NFR-PERF-01; the full regression set passes on Chrome at both viewports and both desktop sizes; the owner signs off a household walk-through.

## Scope
In:
- M9-01..M9-05 of the build plan.

Out:
- New features; anything found is a defect or a Later item.

## Requirements covered
NFR-SEC-01..03, NFR-PRIV-01..02, NFR-BAK-01, NFR-PERF-01, NFR-PLAT-01 (D-095), NFR-AUTH-01, NFR-USE-01 (accessibility pass), as listed in [traceability](../qa/traceability.md).

## Architecture touched
- [ADR 0008](../architecture/adr/0008-backups-and-recovery.md)
- [ADR 0014](../architecture/adr/0014-environments-and-deployment.md)
- [ADR 0020](../architecture/adr/0020-test-impact-selection-and-ci-mechanics.md)
- [ADR 0022](../architecture/adr/0022-recovery-targets-and-sign-in-parameters.md)

## Dependencies
All earlier slices that exist; M7 providers without samples are listed as "not started" in the acceptance report.

## Tasks
M9-01..M9-05 in the [build plan](../architecture/build-plan.md) (each task: dependencies, PRD IDs and the done condition live there).

## Acceptance and test budget
[Acceptance plan](../qa/acceptance-plan.md) section 2 (M9) and sections 4 and 6 (regression set and household sign-off). Journeys: the full set TC-E2E-001..020 on Chrome, desktop and mobile viewport (D-094, D-096, D-098). Heavy runs follow [D-097](../decisions/log.md). Exploratory session: act as the household for a month ([D-099](../decisions/log.md)).

## UX screens
All screens, accessibility pass.

## Risks and open questions
- Risks: R-009 (final scope check), R-010, R-018, R-023, R-026, R-028. ([risk register](../risks.md)).
- Open: Chrome on mobile means Chrome on Android only ([D-104](../decisions/log.md)). No open slicing question.

## Done criteria
- Every gate case and exit extra named under Acceptance passes in CI; exit rules of [acceptance plan](../qa/acceptance-plan.md) section 1 hold (traceability regenerated, no open D1 or D2 defect, scope re-check recorded, no real data).
- Outcome notes below filled and the overview and ADRs updated.

## Outcome notes
(Filled after the milestone: what shipped, what diverged, follow-ups.)
