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
Closed with gaps 2026-12-20 (builder close-out; the coordinator reports to the owner). Tasks M6-01..M6-05 are merged to main (PRs 104, 110, 111, 103, 115, 114; M6-03 shipped in two PRs, 111 and 115). The status stays `draft` because the Acceptance section does not fully hold (see "Acceptance gaps"); the owner or QA moves it to `accepted` once they are closed or waived.

What shipped:
- Categories screen `/categories` over the M1-07 service: expense and income trees with transaction, rule and approved counts, add, rename, re-parent, cancel with replacement, cancelled list, reactivate, delete never-used; before/after table per year and explicit confirmation; new HTTP routes under `/api/categories` using the existing action `category.change` (M6-01; TC-CAT-003 screen part, TC-CAT-017 rows e and f).
- Provider templates editor with validation and an in-memory "test against a sample", and the memory-only action `template.validate` (M6-02; TC-IMP-057 validation half).
- Settings page `/settings`: language, direction, account opening balances (M6-03; TC-SET-003, TC-MGT-004, TC-SET-007; the pseudo-locale walk of TC-SET-001 now includes `/settings`), and the extra percentage with before/after preview, confirmation, stale-preview refusal and Google re-confirmation (TC-E2E-012 preview, cancel and confirm steps).
- User management (add, remove, reset, sign out everywhere, two-user limit) and the full-copy page with the age of the last copy (M6-04; TC-AUTH-002).
- Shared `ConfirmDialog` stating the effect size, used on the users screen; the category dialogs already showed it (M6-05; TC-MGT-006 as a component test).
- No migration and no new dependency in M6. The traceability matrix regenerated with no change (190 cases, 342 ACs).

What diverged (no business rule changed):
- There is no persistent template store (templates are code), so the editor has no Save button and no `template.change` audit entry; the "save" half of TC-IMP-057 is not built. It arrives when templates move to data.
- Categories: re-pointing a cancelled category's replacement, the flat-table toggle, search, drag and keyboard shortcuts of the UX spec are not built. The rule count in the previews is 0 until the rule table exists (M3).
- TC-E2E-020 (16-minute re-confirmation, and the same step of TC-E2E-012) is not automated: the e2e stack has no controllable clock.
- TC-SET-009 (opening charity balance) is not in M6; it belongs to M4-03.
- TC-MGT-006 is absorbed into journey TC-E2E-016, which is not yet automated; only the component test of the dialog exists.
- The users page is a minimal placement under `/settings/users` because `settings.md` has no users section.
- `template.validate` was added to the action catalog in `packages/contracts` (AUTH area).
- The `test-case-reviewer` agent was unavailable to the builders, so the new tests were not agent-reviewed.

Acceptance gaps (the gate and exit extras of the Acceptance section that are not shown passing):
- TC-E2E-020 and the 16-minute step of TC-E2E-012 (no clock control); TC-E2E-009, 015, 016 and 017 are not confirmed automated here (TC-E2E-016 certainly is not).
- TC-SET-009 (M4-03); the I18N cases other than the pseudo-locale walk; TC-MGT-005, 009, 011, TC-EXT-001, TC-CAT-010, 020, TC-APR-007, TC-AUD-009, 014 and TC-CHR-018 row c, 021, 032 were not named by any M6 task and are not confirmed.
- Exit extras: the pseudo-locale walk covers `/`, `/login` and `/settings` only (not the categories, templates and users screens); the 20-case English smoke subset was not run for this close.

Scope re-check (R-009, acceptance-plan section 1 exit (f)), M6 close: shipped scope equals the Scope section above. Nothing was added beyond it except the minimal users page placement. Not built and left out of V1 scope drift: the category UX extras listed above (they were never in the requirements). No new feature, screen or requirement entered V1. Drift noted: none in scope. R-009 stays accepted-by-owner; the next re-check is the M2 close.

Follow-ups:
- QA: Q-103 and Q-104 decided (D-127): the 16-minute steps move to TC-AUTH-005 (server, fake clock); before acceptance automate TC-E2E-016 and extend the pseudo-locale walk; TC-E2E-020, the other I18N cases and the English smoke subset go to the final acceptance.
- Architect: Q-105 decided (D-126): templates stay in code for V1; the editor is a validator with no Save button and no `template.change` audit.
- Opening charity balance edit path on the settings screen (D-125), gated by TC-CHR-021: an M6 follow-up task after M2 and M3 merge.
- UX: merge the users page into the settings screen spec (`settings.md`); decide the category extras (re-point, flat view, search, drag, shortcuts) for V1 or Later.
- Extend the pseudo-locale walk to `/categories`, `/templates` and `/settings/users`; automate TC-E2E-016 (with TC-MGT-006) and TC-E2E-020.
- M4-03 adds the opening charity balance (TC-SET-009).

## Changelog
- 2026-12-20: Follow-ups Q-103, Q-104 (QA) and Q-105 (architecture) decided (D-126, D-127); opening balance edit path added (D-125).
