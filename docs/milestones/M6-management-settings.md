# M6 Management page and settings
Status: draft
Date: 2026-12-17
Owner: software architect

Slice file ([D-102](../decisions/log.md)). Facts are linked, not copied: the PRD, the [build plan](../architecture/build-plan.md), the [acceptance plan](../qa/acceptance-plan.md) and the [traceability matrix](../qa/traceability.md) stay the source.

## Goal
The household manages categories, templates, settings and users from the app itself instead of through seed data or builders.

## User-visible outcome
Categories can be added, renamed, re-parented (with before/after preview), cancelled with replacement and reactivated; the extra percentage changes with a preview and confirmation; language and direction switch; account opening balances are editable; templates can be edited and tested against a sample in memory; users can be managed and a full copy downloaded; destructive actions state their effect size.

## Scope
In:
- Categories management UI over the M1-07 service (M6-01), templates editor (M6-02), settings with extra percentage, language, opening balances (M6-03), user management and full-copy download (M6-04), destructive confirmations (M6-05).

Out:
- New provider templates (M7); permissions beyond the two-user allow-list (Later).

## Requirements covered
FR-MGT-01, 03..07, FR-CAT-02..05 (UI), FR-SET-01..05, FR-APR-09, FR-CHR-03 (extra percentage), FR-IMP-04, NFR-BAK-01, D-045, D-046, D-056, D-088.

## Architecture touched
- [ADR 0004](../architecture/adr/0004-authentication-and-access-control.md)
- [ADR 0008](../architecture/adr/0008-backups-and-recovery.md)
- [ADR 0018](../architecture/adr/0018-category-lifecycle-and-derived-parent.md)
- [ADR 0022](../architecture/adr/0022-recovery-targets-and-sign-in-parameters.md)
- [overview](../architecture/overview.md) section 12

## Dependencies
M1-07, M2-03, M4-02, F-04, F-06. Increments are independent and can ship separately (categories, settings, templates, users).

## Tasks
M6-01..M6-05 in the [build plan](../architecture/build-plan.md) (each task: dependencies, PRD IDs and the done condition live there).

## Acceptance and test budget
[Acceptance plan](../qa/acceptance-plan.md) section 2, M6 table and exit extra (pseudo-locale walk finds no unmarked text; 20-case English smoke subset). Journeys: TC-E2E-009, 012, 015, 016, 017, 020 ([journeys](../qa/test-cases/journeys.md)). Budgets: MGT, SET, I18N, CAT (shared), AUD. No exploratory session ([D-099](../decisions/log.md)).

## UX screens
[categories](../ux/screens/categories.md), [settings](../ux/screens/settings.md), [provider-templates](../ux/screens/provider-templates.md), [global-patterns](../ux/screens/global-patterns.md)

## Risks and open questions
- Risks: R-019, R-020. ([risk register](../risks.md)).
- Open: QR-24 (accounts), QR-28 and QR-31 are decided or waived at entry. Q-UX-04 (undo-last-change button) is UX and does not block.

## Done criteria
- Every gate case and exit extra named under Acceptance passes in CI; exit rules of [acceptance plan](../qa/acceptance-plan.md) section 1 hold (traceability regenerated, no open D1 or D2 defect, scope re-check recorded, no real data).
- Outcome notes below filled and the overview and ADRs updated.

## Outcome notes
(Filled after the milestone: what shipped, what diverged, follow-ups.)
