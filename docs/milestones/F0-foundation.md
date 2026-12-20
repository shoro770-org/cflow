# F0 Foundation (Phase F, before M1)
Status: closed
Date: 2026-12-17
Owner: software architect

Slice file ([D-102](../decisions/log.md)). Facts are linked, not copied: the PRD, the [build plan](../architecture/build-plan.md), the [acceptance plan](../qa/acceptance-plan.md) and the [traceability matrix](../qa/traceability.md) stay the source.

## Goal
A deployed, signed-in, audited, backed-up empty application that builders can extend: repo and CI, database layer, server, sign-in, action catalog and audit, web shell, deployment, backup and restore drill, test selection, exact money module.

## User-visible outcome
The owner signs in with Google on the production URL and sees an empty Hebrew RTL shell (English LTR switch works); a stranger is refused; the owner can deploy and roll back by button; a restore drill has passed. No ledger data yet.

## Scope
In:
- All Phase F tasks F-01..F-11 of the build plan (F-10 money module, F-09 test selection and F-11 production-like CI included).
- Allow-listed sign-in and sessions (ADR 0004, 0022), action catalog and append-only audit base, backup export and restore drill.

Out:
- Any ledger table beyond what the tasks need (M1), any import (M2).
- Staging copy and custom domain (D-060, D-061).

## Requirements covered
NFR-PRIV-01, NFR-AUTH-01 (#1..#6, D-069), NFR-EXT-01, NFR-AUD-01 (base), NFR-SEC-01, NFR-BAK-01, NFR-HOST-01, NFR-PLAT-01, FR-SET-02..05 (shell part), NFR-I18N via the shell, NFR-MONEY (money module, F-10).

## Architecture touched
- [ADR 0001](../architecture/adr/0001-technology-stack.md)
- [ADR 0002](../architecture/adr/0002-hosting-and-deployment.md)
- [ADR 0004](../architecture/adr/0004-authentication-and-access-control.md)
- [ADR 0008](../architecture/adr/0008-backups-and-recovery.md)
- [ADR 0009](../architecture/adr/0009-audit-trail.md)
- [ADR 0011](../architecture/adr/0011-testing-strategy.md)
- [ADR 0014](../architecture/adr/0014-environments-and-deployment.md)
- [ADR 0015](../architecture/adr/0015-money-dates-and-charity-arithmetic.md)
- [ADR 0020](../architecture/adr/0020-test-impact-selection-and-ci-mechanics.md)
- [ADR 0022](../architecture/adr/0022-recovery-targets-and-sign-in-parameters.md)
- [overview](../architecture/overview.md) sections 1, 8, 9, 11

## Dependencies
None (starts the project). F-01 first; F-02, F-03, F-06 in parallel; F-04, F-05; F-07, F-08 before any real file; F-09 and F-10 only need F-01.

## Tasks
F-01..F-11 in the [build plan](../architecture/build-plan.md) (each task: dependencies, PRD IDs and the done condition live there).

## Acceptance and test budget
Gate cases per task: [acceptance plan](../qa/acceptance-plan.md) section 2, "Phase F" table (auth, actions and audit, web shell, logging, backups). Journeys: TC-E2E-001 (sign in, refuse a stranger, sign out) and the baseline of TC-E2E-015 ([journeys](../qa/test-cases/journeys.md)). Test budgets: AUTH, SEC, PRIV, HOST, BAK, EXT, AUD are small areas that keep their size ([lean testing](../qa/lean-testing-research.md) section 3.2). Exit: auth, audit and backup gates green; production-like CI job green on the seed.

## UX screens
[global-patterns](../ux/screens/global-patterns.md) (shell, RTL/LTR, login). No other screen.

## Risks and open questions
- Risks: R-005, R-010, R-011, R-018, R-022, R-023, R-024, R-028. ([risk register](../risks.md)).
- Open: Owner inputs, not questions: Google OAuth client set-up (ADR 0004 items marked NOT verified, confirmed when F-04 starts); the owner enters production secrets; provider terms re-read at F-07 (R-010). F-08 is the GATE before any real file is uploaded ([D-050](../decisions/log.md)).

## Done criteria
- Every gate case and exit extra named under Acceptance passes in CI; exit rules of [acceptance plan](../qa/acceptance-plan.md) section 1 hold (traceability regenerated, no open D1 or D2 defect, scope re-check recorded, no real data).
- Outcome notes below filled and the overview and ADRs updated.

## Outcome notes
Closed 2026-12-20 by the owner's instruction (chat).

What shipped: F-01 to F-11 are merged to main and CI is green. The owner deployed the production service on Render (manual deploy); `/health` returns `ok` and the owner signs in with Google and sees the empty Hebrew RTL shell. TC-E2E-001 is merged (sign-in, refused stranger, sign-out).

What diverged:
- The off-site encrypted backup is deferred (D-114); the first deploy used `ALLOW_RELEASE_WITHOUT_BACKUP=true`. The first deploy attempt failed only because the variable value was not exactly `true`; it was corrected in the host settings.
- Owner waivers, 2026-12-20 (chat): the first restore drill (TC-BAK-002) and the re-read of the Render and Neon terms (TC-HOST-002) are moved to later; both stay required before the first real file (D-050, D-114). The "Backup trigger" workflow keeps failing daily until the off-site backup exists; this is accepted.
- The formal exit items not done in this close: traceability regeneration, the R-009 scope re-check record, and an overview/ADR refresh. They move to the M1 entry check.

Follow-ups: restore drill and terms re-read before the first real file; off-site backup and a passing restore from it before the first real import, then remove the flag (D-114); the owner to check the off-site backup on real data after the first real import.
