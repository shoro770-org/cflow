# Acceptance plan: milestones M1-M9 and the V1 acceptance run

Status: draft
Date: 2026-12-17
Owner: QA lead

For each milestone: entry checks, the tests that gate it (case ids from `test-cases/` and `id-algorithm-test-vectors.md`), exit criteria, and what is deliberately deferred. The final section describes the V1 acceptance run, including the migration reconciliation against the legacy sheet. The milestone outline is PRD section 8; the Architect's task sequencing is `architecture/build-plan.md` (Phase F, M1-M9) and this plan adds the gates to it.

## 1 Gate rules (apply to every milestone)

1. **Entry.** The previous milestone is closed; the PRD, decision log and architecture documents the milestone depends on are `accepted`; the open questions that block the milestone (column "Blocks" in the [architecture](../architecture/open-questions.md), [product](../product/open-questions.md), [QA](open-questions.md) and [UX](../ux/open-questions.md) open-questions files) are resolved or explicitly waived by the owner in writing (a decision-log entry); the synthetic seed and fixtures it needs exist.
2. **Exit (all must hold).** (a) Every gate case listed for the milestone passes in CI on the built application; (b) the regression set of section 4 passes; (c) no open defect of severity D1 or D2 (test-strategy.md section 6) unless the owner waives a D2 in writing; (d) `traceability.md` regenerated: every AC the milestone owns has at least one passing firm case, and every remaining gap is listed with a reason; (e) the milestone's outcome notes are written and the architecture overview/ADRs updated; (f) a scope re-check against R-009 is recorded; (g) no real data, credential or file name appears in the repository, logs or test output (G0 scan clean).
3. **Progressive gating.** An AC that depends on a later milestone (for example FR-DASH-05#1 needs migration, FR-DASH-07 needs charity, FR-DASH-03/04 need the date basis) is tested for the part that exists and re-tested when its dependency lands; the matrix records both runs.
4. **Conditional cases.** A case tagged `[PROPOSED]` or `[BLOCKED]` gates a milestone only after the decision it depends on is recorded; until then it runs as informational and failures are reported but do not block.
5. **Exploratory session.** One time-boxed exploratory session (about 60 minutes, charter below) by QA or the owner before closing M2, M3, M4, M7, M8 and M9 only (milestones that move money or data, D-099); findings become cases or defects.

### Workflow and test selection (owner rules of 2026-12-16)

- Every change lives on a branch and reaches main only through a pull request that the owner approves; nobody merges without that approval.
- During development a pull request runs the SELECTED tests (always-run smoke and golden set plus the areas the change touches) as defined in `test-impact-selection.md`; a FULL run is required before merging to main and for every release candidate. Milestone gates (section 2) are full runs.
- The PR checklist of `test-impact-selection.md` section 7 is part of every pull request.

## 2 Gate cases per milestone

Case ranges are inclusive; "(part)" means only the sub-behavior that exists at that milestone.

### Phase F (Foundation, before M1; build plan F-01..F-08)

| Gate | Cases |
|---|---|
| F-04 auth done | TC-AUTH-001, TC-AUTH-002, TC-AUTH-003, TC-PRIV-001, TC-PRIV-002, TC-SEC-001, TC-SEC-002, TC-SEC-006, TC-SEC-007, TC-SEC-008 |
| F-05 actions and audit base | TC-EXT-001, TC-EXT-002, TC-EXT-003, TC-AUD-004, TC-AUD-008 |
| F-06 web shell | TC-SET-001 (setup of the pseudo-locale), TC-I18N-001 (login screen baseline), TC-I18N-002 |
| F-03 logging | TC-SEC-009, TC-SEC-010 (skeleton with canaries) |
| F-08 backups (gate before ANY real file is uploaded) | TC-BAK-001, TC-BAK-002 (restore drill into a clean environment), TC-BAK-004, TC-BAK-005, TC-BAK-006, TC-HOST-001, TC-HOST-002, TC-HOST-003 |
| M2-01 may start now | TC-ID-020, TC-ID-021, TC-ID-010, TC-ID-016, TC-ID-017, TC-ID-029 (pure functions) |

Exit of F: auth, audit and backup gates green; the production-like CI job is green on the synthetic seed; CI runs G0-G2 (test-strategy.md section 7).

### M1 Ledger and dashboard core (FR-DASH-01..07, FR-XC, FR-CAT)

Entry: QR-11, QR-21, QR-22 decided or waived (QR-01 resolved 2026-12-16: re-parenting applies to all rows; QR-02 category cancel/delete/rename is decided, D-056, and its cases are no longer blocked); DS-CORE and the seed loader exist.

| Area | Cases |
|---|---|
| Dashboard | TC-DASH-001, 002, 003, 004, 005, 006, 007, 008, 010, 011, 012, 013, 014, 015, 016, 031, 032, 034; TC-DASH-018 (indicator count; the link target is stubbed until M3) |
| Cross-cutting | TC-XC-001 (views existing at M1), 002, 003, 004, 005, 006, 007, 009, 010, 011, 012, 013, 015 |
| Categories | TC-CAT-001, 002 (domain), 005, 006, 007, 008, 009, 010, 011, 013, 014 |
| Data typing | TC-AI-001, TC-AI-002 (schema part) |
| Baseline measurement | TC-PERF-001 (informational, 5,000-row seed) |

Deferred: TC-DASH-017 (M8), 019 (M3), 020 (M4), 021-030 (M5), TC-CAT-003/004/012/015/016 (UI at M6; domain rules at M3), TC-XC-008 (M5).
Exit extra: the generated column-registry test lists every column of every M1 view with a sort and a filter; the oracle comparison of TC-DASH-005 runs on DS-CORE and DS-LV1 (N=5,000) with zero differences.

### M2 Import one provider (recommended: Cal)

Entry: QR-06 (which date), QR-09 (concurrency), QR-33 decided or waived (file rules, normalization and the undo warning are decided: D-073, D-075); a trimmed synthetic copy of the real Cal layout exists (or the invented layout is accepted as a stand-in and recorded).

| Area | Cases |
|---|---|
| Card dates, installments, precision (first card provider) | TC-IMP-059 to TC-IMP-065 (TC-IMP-066 to TC-IMP-076 at M7 for Isracard and Max) |
| Upload, template, preview | TC-IMP-001, 002, 003, 004, 005, 006, 007 (Cal), 009 (Cal), 010, 011 (if the layout has a preamble), 014, 015, 028, 029, 030, 031, 032, 033, 034, 035, 036, 037, 038, 039, 057, 058 (template edit, if M6 is not needed) |
| Dedupe and identity | TC-IMP-016, 017, 018, 019, 020, 021 (the duplicate-untouched parts that exist), 023, 024 (part); TC-ID-001 to TC-ID-010, 013 to 019, 021 to 025, 027 to 036; TC-ID-020 |
| History and undo | TC-HIST-001 to TC-HIST-005, 007 to 014, 016 to 020, 022, 023; TC-HIST-006 and 021 (the approved list is added at M3) |
| File handling (D-073) | TC-IMP-078 (per provider: M7), TC-IMP-079, 080, 081; TC-IMP-015 and TC-IMP-053 carry the encoding and 15-minute rules |
| No retention | TC-IMP-050 to TC-IMP-056, TC-AUD-005, TC-SEC-004, TC-SEC-005, TC-SEC-009, TC-SEC-010 (full) |
| Negative | TC-NEG-001, 002, 003, 005, 006, 007, 009, 010, 011, 018, 020 |
| Performance | TC-PERF-002 |

Classification at M2: until M3 every imported row is stored as unclassified with flag 0 (no rules yet); TC-IMP-021/022/025/026/027 are gated at M3 for their classification parts.
Exit extra: the file-residue and log scans (canary procedure) are green; a 2,000-row file imports in under 30 seconds; the mutation check of TC-ID-020 has been run once.

### M3 Classification and approval (FR-RUL, FR-APR)

Entry: QR-03 residual (OQ-10, which list first) decided or waived; the rule and approval semantics are decided (D-074, D-081, D-082) and the audit scope is decided (D-077).

| Area | Cases |
|---|---|
| Rules | TC-RUL-001 to TC-RUL-039 (TC-RUL-038 is exercised at M8 with the migration) |
| Classification on import | TC-IMP-021 to TC-IMP-027 (full), TC-IMP-040, TC-IMP-043 to TC-IMP-048 (card credits; bank credits at M7), TC-ID-019 |
| Approval | TC-APR-001 to TC-APR-007, 009 to 015, 016, 018, 019, 022, 023, 026; TC-HIST-006, TC-HIST-021 (approved rows listed); TC-DASH-018 (link), TC-DASH-019, TC-DASH-033 |
| Audit and history | TC-AUD-001, 002, 003, 006, 007, 008, 009, 010, 011, 012 (TC-AUD-013 at M6 with category cancel; TC-AUD-014 is completed progressively as each audited kind lands, D-086) |
| Negative | TC-NEG-012, 013, 015, 016, 019 |

Exit extra: TC-APR-009 (no automatic process changes an approved row; property run on 5,000 rows with 30% approved) passes, including the direct-request bypass of TC-NEG-015.

### M4 Charity (FR-CHR, FR-DASH-07)

Entry: QR-07 (negative base), QR-10 (widget scope), QR-11 (charity category) decided or waived; QR-04 is resolved (no rounding, exact arithmetic, 2026-12-16) but ADR 0015 and the PRD must be amended first; display of exact values (OQ-9) decided.

| Area | Cases |
|---|---|
| Calculation | TC-CHR-001 to TC-CHR-011, 014 to 031, 033, 034, 036 to 043, TC-CAT-021, TC-CAT-022, TC-MONEY-001 to TC-MONEY-006 (TC-CHR-012/013 gate at M6 where the setting UI lives; the arithmetic of a changed percentage is tested here with a configuration value) |
| Widget | TC-DASH-020, TC-CHR-035 (after QR-10) |
| Performance | TC-PERF-004 |
| Cross-check | SQL aggregates equal the domain functions on DS-CORE and DS-LV1 (TC-CHR-026) |

Exit extra: every figure of fixtures/README sections 2.5 and 3 reproduced; TC-CHR-026 shows zero drift between monthly and yearly running balances.

### M5 Effective date, charts, cash-flow view (FR-DATE, FR-DASH-08..10)

Entry: QR-23 (date validity, session), QR-10, QR-28 (chart accessibility) decided or waived.

| Area | Cases |
|---|---|
| Effective date and installments | TC-DATE-001 to TC-DATE-030, TC-APR-025 |
| Date basis in views | TC-DASH-021, 022, 023, TC-XC-008, TC-APR-024 |
| Charts | TC-DASH-024, 025, 026, 027, 028; TC-I18N-003 |
| Cash flow | TC-DASH-029, TC-DASH-030 |
| Interactions | TC-CHR-016, TC-ID-018, TC-MIG-007 (later at M8) |

Exit extra: property test TC-DATE-014 (totals equal under both bases when both dates are inside the period) passes on DS-LV1 with random overrides.

### M6 Management page and settings (FR-MGT, FR-SET)

Entry: QR-24 (accounts), QR-28, QR-31 decided or waived.

| Area | Cases |
|---|---|
| Management | TC-MGT-001 to TC-MGT-011; TC-NEG-021 |
| Categories (UI) | TC-CAT-003, 004, 010 to 012, 015, 017 to 020; TC-APR-008, TC-APR-021 |
| Settings and language | TC-SET-001 to TC-SET-008, TC-I18N-001 to TC-I18N-006 |
| Extra percentage | TC-CHR-012, 013, 022, 023, 032; TC-SET-009; TC-APR-020 |
| Templates | TC-IMP-057, TC-IMP-058 |
| Audit | TC-AUD-006, TC-AUD-007 |
| Full copy | TC-BAK-003 |
| Negative | TC-NEG-014, TC-NEG-017 |

Exit extra: pseudo-locale walk through every screen finds no unmarked text; the English test catalog passes the 20-case smoke subset.

### M7 Remaining providers (each gated by its sample, Q-007)

Per provider (Discount, Poalei, Isracard, Max; Amex is not a provider, D-071): TC-IMP-001, 002, 007, 008 (Discount) or 009 (others), 010, 011, 012 (card with foreign currency), 013 (provider category column), 014, 015; for banks TC-IMP-041, 042, 043, 044, 045, 046, 047; for cards TC-ID-012 (installments) and TC-ID-027 (reference) decided before the provider's first real import; repeat TC-ID-001 to TC-ID-009 with the provider's real layout copy; TC-ID-023 (xlsx twin).
Entry per provider: a structure-only synthetic copy of the real layout (test-data.md section 1 rule 3), QR-06 and the identity profile decided (ADR 0013 D1 to D5).
Exit per provider: all of the above pass; the provider is listed as "accepted" in the acceptance matrix; a provider without a sample stays "not started" and does not block M8 or M9 (the final acceptance report names it).

### M8 Migration of 2026 (FR-MIG)

Entry: the migration details are decided (D-080 to D-085: in-app upload, replacement of the legacy payment-app rules, dropped-provider rows as history, sheet totals including unclassified rows and, for now, internal transfers, the owner-run compatibility check); the owner knows how the sheet stores refunds and the date column (OQ-4); the in-app admin upload exists (no real data through builder sessions).

| Area | Cases |
|---|---|
| Migration | TC-MIG-001 to TC-MIG-016, 018 to 036 (TC-MIG-036 is a document and process check) |
| Dependent | TC-RUL-038, TC-DASH-017, TC-ID-011, TC-DATE-016, TC-APR-017, TC-DASH-016 against DS-LEGACY |
| Owner run | TC-MIG-017 (section 5 below) |

Exit: synthetic reconciliation reports zero differences; planted differences are detected exactly; the owner's real run is complete (section 5) or scheduled with a date; if some provider samples are missing, TC-MIG-011/TC-ID-011 are re-run for them when their templates land.

### M9 Hardening and household acceptance

| Area | Cases |
|---|---|
| Security | TC-SEC-001 to TC-SEC-010, TC-PRIV-001 to TC-PRIV-005, TC-AUTH-004 to TC-AUTH-006, TC-HOST-005, TC-AI-003, TC-EXT-004; a full secret/dependency scan; the independent review of NFR-SEC-02 recorded |
| Performance | TC-PERF-001 to TC-PERF-004 in the production-like CI job (production image, throwaway database; trend compared run to run) |
| Backup | TC-BAK-001 to TC-BAK-004 (full restore drill, timed) |
| Platform | TC-PLAT-001 to TC-PLAT-004, TC-I18N-007 on Chrome, desktop and mobile viewport (D-094, D-095) |
| Whole product | the complete regression set (section 4) on Chrome (D-094); the household walk-through (section 6) |

Exit: section 6 sign-off.

### Scope notes from the owner's decisions of 2026-12-16 (D-066 to D-068, D-071)

- Cases for concurrent imports, stale previews and concurrent edits (TC-IMP-039, TC-NEG-010 to TC-NEG-012, TC-APR-022, TC-ID-025) are not V1 acceptance gates (D-066); they run as exploratory or engineering checks and never block a milestone.
- Security cases beyond NFR-SEC-01..03 and NFR-AUTH-01 (TC-SEC-006 to TC-SEC-008) are engineering checks, not gates (D-067). The session lifetime, the re-confirmation for sensitive actions, HTTPS with HSTS and the throttling of ADR 0022 became acceptance criteria NFR-AUTH-01#4 to #6 (D-069) and are tested by TC-AUTH-004 to TC-AUTH-006.
- No recovery-point or recovery-time numbers are tested (D-068); the restore drill still gates real data.
- Amex is not a provider (D-071): its fixture became `imp-cal-b.csv`, a second Cal card.
- Real-structure cases for Isracard and Max (TC-IMP-066 to TC-IMP-076) belong to M7 for those two providers; Cal remains the recommended first provider (M2), and its real sample structure is not yet in `reference/import-formats.md`.

## 3 Exploratory charters (money and data milestones only, D-099)

| Milestone | Charter |
|---|---|
| M1 | (no session, D-099) Break totals: odd periods, empty months, huge amounts, refund-only categories, sorting and filtering combinations. |
| M2 | Break the import: odd files, back/forward/reload during preview, two browsers, interrupted network, double clicks. |
| M3 | Break classification: rules that shadow each other, edits during a re-apply, approvals mixed with manual rows, credits of every kind. |
| M4 | Break the charity numbers: months with unusual flags, refunds across months, overpayments, opening balance changes, values with many decimals (nothing may be rounded). |
| M5 | (no session, D-099) Break the dates: year ends, overrides across years, bases switched mid-task, charity next to the cash-flow view. |
| M6 | (no session, D-099) Break settings and categories: rename, re-parent, delete in use with approved rows, language and direction mid-task. |
| M7 | Per provider: real-layout oddities (blank lines, totals rows, notes columns, installments). |
| M8 | Break the migration: re-runs, edits between runs, quirky sheets. |
| M9 | Act as the household for a whole month of use; try to leak data. |

## 4 Regression set

- After every milestone: all gate cases of earlier milestones that are marked P0 or P1 run on every CI build (the "fast regression", target under 10 minutes running in parallel on Chrome, D-094); P2/P3 cases run nightly.
- The money core is never skipped: TC-DASH-001, 003, 004, 005, 015, 016; TC-CHR-001, 005, 007, 008, 018, 019, 024, 025, 026, 033, 039; TC-IMP-016 to TC-IMP-021; TC-ID-001 to TC-ID-009, 020; TC-APR-009; TC-HIST-006 to TC-HIST-009.
- Every fixed defect adds a case to its area (or extends one) and the case id is recorded in the defect note.
- Mutation check: once per milestone, QA (or the builder) deliberately breaks one critical rule (for example drop the refund sign, round anything to 2 decimals, ignore the approved flag, use the effective date for charity, include the reference in the ID) and confirms that at least one case fails; surviving mutants become new cases.

## 5 M8 and final acceptance: real migration run (owner, private environment)

This run uses the owner's real legacy sheet. It is executed by the owner (or a session the owner has attached to private storage), never by a builder session, and nothing from it is committed: the record kept in the repository is limited to date, application version, pass/fail per step and the NUMBER of differences.

Requirement-level definition of the reconciliation (final wording depends on QR-08):

- **Source side:** the legacy sheet's data for 2026, read as the sheet shows it: for each (sub category, calendar month of the transaction's original date) the signed net sum, with expenses and income counted as the sheet counts them, refunds negative on the expense side, internal transfers and unclassified rows included.
- **Migrated side:** the same (sub category, month) sums computed from the migrated ledger on the original-date basis, ignoring effective dates and the date-basis selector (FR-MIG-02#2, FR-DATE-05#2).
- **Pass:** transaction count equals the sheet's; earliest and latest dates equal the sheet's; every (sub category, month) difference is exactly 0.00; the clean-up report lists every removed rule; classification parity of the migrated rules holds for every row whose sheet classification came from a rule; approved/unapproved counts equal (classified rows approved, unclassified unapproved).
- **If differences exist:** each is listed (category, month, source, migrated, difference) and explained by a documented legacy quirk (R-004); the owner accepts or rejects each in writing; a difference without an explanation fails the run.

Steps:

| Step | Action | Pass criterion |
|---|---|---|
| A1 | Run the full synthetic suite on the release candidate in the production-like CI job (FULL, Chrome, desktop and mobile viewport, D-094) | all gate cases and the regression set green |
| A2 | Owner uploads the legacy sheet through the in-app admin upload (production or a private copy) | upload accepted; no file retained afterwards (TC-IMP-050 style check) |
| A3 | Read the migration summary | count and date range equal the sheet's (FR-MIG-01#1) |
| A4 | Open the reconciliation report | zero differences, or each listed and explained (FR-MIG-02#1) |
| A5 | Switch the dashboard basis to effective, set an effective date on one migrated row, re-run the report | report unchanged (FR-MIG-02#2) |
| A6 | Compare the month-by-category matrix with the sheet for three months chosen by the owner | equal under the documented treatment of internal transfers (FR-DASH-05#1) |
| A7 | Run the migration again | 0 rows added (FR-MIG-05#1) |
| A8 | Import one real provider file that overlaps migrated months for each provider whose template exists | only new rows are added; duplicates equal the overlap; the preview shows no "format mismatch" warning (FR-MIG-04#1, ADR 0013 D6/R-013) |
| A9 | Classify the migrated descriptions with the migrated rules (the app's own check) | parity for every rule-derived row (FR-MIG-03#1) |
| A10 | Rule edit plus re-apply on all rows | no migrated classified row changes (FR-APR-07#1) |
| A11 | Record the result | date, version, pass/fail per step, number of differences; no amounts |

## 6 V1 acceptance run (household acceptance)

Preconditions: M1 to M9 closed (or a provider explicitly deferred by the owner), D1/D2 defects zero, section 5 passed, backup drill passed, security review recorded.

1. **Automated:** the full suite on the release candidate on Chrome, desktop and mobile viewport (D-094; Chrome is the supported browser, D-095); traceability regenerated: 100% of PRD ids with a case, no AC without a passing firm case, every remaining gap listed and accepted by the owner.
2. **Non-functional:** performance cases within bounds in the production-like CI job; migration rehearsal from the previous release schema passes; control totals equal before and after the real deploy; restore drill timed; outbound-connection recording clean; secret scan clean.
3. **Owner acceptance (no staging copy, D-060):** Part A before the deploy: the owner reviews the pull request's screenshots/videos of the key flows on synthetic data and the green FULL result. Part B after the owner presses the deploy button: the checklist below on production, read-only checks first (sign in, dashboard, control total on the status page), then one safe action per changed feature; actions that write real data are done only after the pre-release backup exists and are reversible by the app's own undo. The full walk-through (60 to 90 minutes, owner and spouse) is run once for V1:
   - owner uploads one card file and one bank file; reads the preview; confirms; undoes one by mistake and re-imports (with the reason field empty once and filled once);
   - spouse classifies from the work queue (single and bulk), creates a rule from a fix, approves a month;
   - owner changes a rule, previews and re-applies, checks that approved rows stayed, then explicitly includes approved with the preview;
   - both read the dashboard for a month and for the year: totals by category, matrix, charts, unclassified count; compare three numbers by hand with the source;
   - charity: read required, donated, remaining and the carried balance; change the extra percentage, read the preview, cancel; set an opening balance and see the effect;
   - cash flow: give the month-end salary an effective date and see it move in the cash-flow view and not in the charity;
   - settings: switch language/direction and back; read mixed Hebrew/Latin descriptions;
   - spouse repeats an action as the other user and checks who is recorded in the history.
4. **Sign-off:** the owner signs the acceptance record: each walk-through step marked pass/fail with comments; the list of deferred items (Later scope) acknowledged; known gaps listed. A fail on any step involving money, data loss or privacy blocks V1.

## Changelog

- 2026-12-15: Initial draft (QA lead).
- 2026-12-16: Open-item references now point to the per-role open-questions files (decentralized questions model).
- 2026-12-16: Gates extended for round 2 (MONEY, HOST, AUTH, installments, adoption, category cancellation).
- 2026-12-16: Staging replaced by the production-like CI job and the owner acceptance checklist (D-060, ADR 0014).
- 2026-12-17: Synced with PRD D-072 to D-085: cases for the 49 uncovered criteria, legacy payment-app replacement (D-082), dropped-provider rows (D-083), sheet totals (D-084), owner-run compatibility check (D-085), whole-word switch (D-081); milestone tables extended.
- 2026-12-17: Tested browsers are Chrome only, desktop and mobile viewport (D-094); supported browsers unchanged pending Q-084.
- 2026-12-17: Owner answers Q-084 to Q-088 applied (D-095 to D-099).
