# Acceptance plan: milestones M1-M10 and the V1 acceptance run

Status: draft
Date: 2026-12-17
Owner: QA lead

For each milestone: entry checks, the tests that gate it (case ids from `test-cases/` and `id-algorithm-test-vectors.md`), exit criteria, and what is deliberately deferred. The final section describes the V1 acceptance run, including the migration reconciliation against the legacy sheet. The milestone outline is PRD section 8; the Architect's task sequencing is `architecture/build-plan.md` (Phase F, M1-M9; M10 has its own slice file) and this plan adds the gates to it.

## 1 Gate rules (apply to every milestone)

1. **Entry.** The previous milestone is closed; the PRD, decision log and architecture documents the milestone depends on are `accepted`; the open questions that block the milestone (column "Blocks" in the [architecture](../architecture/open-questions.md), [product](../product/open-questions.md), [QA](open-questions.md) and [UX](../ux/open-questions.md) open-questions files) are resolved or explicitly waived by the owner in writing (a decision-log entry); the synthetic seed and fixtures it needs exist.
2. **Exit (all must hold).** (a) Every gate case listed for the milestone passes in CI on the built application; (b) the regression set of section 4 passes; (c) no open defect of severity D1 or D2 (test-strategy.md section 6) unless the owner waives a D2 in writing; (d) `traceability.md` regenerated: every AC the milestone owns has at least one passing firm case, and every remaining gap is listed with a reason; (e) the milestone's outcome notes are written and the architecture overview/ADRs updated; (f) a scope re-check against R-009 is recorded; (g) no real data, credential or file name appears in the repository, logs or test output (G0 scan clean).
3. **Progressive gating.** An AC that depends on a later milestone (for example FR-DASH-05#1 needs migration, FR-DASH-07 needs charity, FR-DASH-03/04 need the date basis) is tested for the part that exists and re-tested when its dependency lands; the matrix records both runs.
4. **Conditional cases.** A case tagged `[PROPOSED]` or `[BLOCKED]` gates a milestone only after the decision it depends on is recorded; until then it runs as informational and failures are reported but do not block.
5. **Exploratory session.** One time-boxed exploratory session (about 60 minutes, charter below) by QA or the owner before closing M2, M3, M4, M7, M8 and M9 only (milestones that move money or data, D-099), and M10, which came later and moves all existing data; findings become cases or defects.

### Workflow and test selection (owner rules of 2026-12-16)

- Every change lives on a branch and reaches main only through a pull request that the owner approves; nobody merges without that approval.
- During development a pull request runs the SELECTED tests (always-run smoke and golden set plus the areas the change touches) as defined in `test-impact-selection.md`; a FULL run is required before merging to main and for every release candidate. Milestone gates (section 2) are full runs.
- The PR checklist of `test-impact-selection.md` section 7 is part of every pull request.

## 2 Gate cases per milestone

Case ranges are inclusive; "(part)" means only the sub-behavior that exists at that milestone.

### Phase F (Foundation, before M1; build plan F-01..F-08)

| Gate | Cases |
|---|---|
| F-04 auth done | TC-AUTH-001, TC-AUTH-002, TC-PRIV-001, TC-PRIV-002, TC-SEC-001, TC-SEC-002, TC-SEC-006, TC-SEC-007, TC-SEC-008 |
| F-05 actions and audit base | TC-EXT-001, TC-EXT-002, TC-AUD-004, TC-AUD-014; TC-E2E-001 (each user on their own data set) |
| F-06 web shell | TC-SET-001 (setup of the pseudo-locale), TC-I18N-001 (login screen baseline), TC-E2E-015 |
| F-03 logging | TC-SEC-009, TC-SEC-010 (skeleton with canaries) |
| F-08 backups (gate before ANY real file is uploaded) | TC-BAK-001, TC-BAK-002 (restore drill into a clean environment), TC-IMP-050, TC-BAK-005, TC-BAK-006, TC-HOST-001, TC-HOST-002, TC-HOST-003 |
| F-09 test selection, F-10 money module, F-07/F-11 release rehearsal | TC-PLAT-005; TC-MONEY-001, TC-MONEY-002; TC-HOST-006 |
| M2-01 may start now | TC-ID-020, TC-ID-021 (pure functions) |

Exit of F: auth, audit and backup gates green; the production-like CI job is green on the synthetic seed; CI runs G0-G2 (test-strategy.md section 7).

### M1 Ledger and dashboard core (FR-DASH-01..07, FR-XC, FR-CAT)

Entry: QR-21 and QR-22 are decided as built in M1 (D-128) (QR-11 decided 2026-12-20: charity rows are refused the flag, D-118; QR-01 resolved 2026-12-16: re-parenting applies to all rows; QR-02 category cancel/delete/rename is decided, D-056, and its cases are no longer blocked); DS-CORE and the seed loader exist.

| Area | Cases |
|---|---|
| Dashboard | TC-DASH-001, 005, 007, 010, 014, 015; TC-DASH-018 (indicator rows a to c; reclassification rows at M3) |
| Cross-cutting | TC-XC-001 (views existing at M1), TC-XC-005, TC-E2E-010 |
| Categories | TC-CAT-001, 003 (service part: rename, re-parent preview), 005, 006, 010, 013, 017 (rows a to d), 020, 021 |
| Data typing | TC-AI-001, TC-AI-002 (schema part), TC-MONEY-001 |
| Seed | TC-PERF-005 (including the LV1+ overlay, D-111) |
| Baseline measurement | TC-PERF-001 (informational, 5,000-row seed) |

Deferred: TC-DASH-017 (M8), TC-E2E-011 widget (M4), TC-DASH-024, 026, the effective-basis steps of TC-E2E-010 and TC-E2E-013, 014 (M5), TC-CAT-003 screen part and TC-CAT-017 rows e, f (at M6; domain rules at M3), TC-XC-001 row f (M5).
Exit extra: the generated column-registry test lists every column of every M1 view with a sort and a filter; the oracle comparison of TC-DASH-005 runs on DS-CORE and DS-LV1 (N=5,000) with zero differences.

### M2 Import one provider (Max, D-121)

Entry: QR-06 (which date), QR-09 (concurrency), QR-33 decided or waived (file rules, normalization and the undo warning are decided: D-073, D-075); a trimmed synthetic copy of the real Max layout exists (D-121). Real provider files are imported only after the M8 history is in and checked (D-123).

| Area | Cases |
|---|---|
| Card dates, installments, precision (first card provider) | TC-IMP-008 (row d8), TC-IMP-061, TC-IMP-028 (row d), TC-IMP-030 (row d), TC-IMP-077 (TC-IMP-066, 071, 075 at M7 for Isracard and Max) |
| Upload, template, preview | TC-IMP-001, 003, 004, 007 (Cal), 008 (Cal rows), 012, 015, 028, 030, 039, 057 (template edit, if M6 is not needed), 081 |
| Dedupe and identity | TC-IMP-016, TC-IMP-021 (the duplicate-untouched parts that exist); TC-ID-001, 018, 020, 021, 028, 032 |
| History and undo | TC-HIST-001, 007, 008, 009, 015, 019, 020; TC-HIST-006 (the approved list is added at M3) |
| File handling (D-073) | TC-IMP-078 (per provider: M7), TC-IMP-003, 081; TC-IMP-015 and TC-IMP-050 carry the encoding and 15-minute rules |
| No retention | TC-IMP-050, TC-IMP-070 (M7), TC-AUD-004, TC-IMP-003 (upload limits), TC-SEC-005, TC-SEC-009, TC-SEC-010 (full) |
| Negative | folded into their areas (D-091): TC-IMP-030 (rows e to g), TC-IMP-081, TC-IMP-008 (rows n2, d9), TC-IMP-012, TC-IMP-039, TC-DASH-007, TC-E2E-002, TC-DATE-029 |
| Performance | TC-PERF-002 |

Classification at M2: until M3 every imported row is stored as unclassified with flag 0 (no rules yet); TC-IMP-021, TC-IMP-025 and TC-IMP-007 (category fields) are gated at M3 for their classification parts.
Exit extra: the file-residue and log scans (canary procedure) are green; a 2,000-row file imports in under 30 seconds; the mutation check of TC-ID-020 has been run once.

### M3 Classification and approval (FR-RUL, FR-APR)

Entry: QR-03 residual (OQ-10, which list first) decided or waived; the rule and approval semantics are decided (D-074, D-081, D-082) and the audit scope is decided (D-077).

| Area | Cases |
|---|---|
| Rules | TC-RUL-001, 002, 010, 012, 014, 015, 018, 024, 028, 031, 033, 036, 037 (TC-RUL-038 is exercised at M8 with the migration) |
| Classification on import | TC-IMP-007, TC-IMP-021, TC-IMP-025 (full), TC-IMP-040 (card-credit rows; bank-credit rows at M7), TC-E2E-006, TC-ID-018 |
| Approval | TC-APR-004, 007, 010, 015, 022, 026; TC-E2E-008; TC-HIST-006, TC-HIST-007 (approved rows listed); TC-DASH-018 (rows d, e) |
| Audit and history | TC-AUD-004, TC-AUD-009, TC-AUD-014 (completed progressively as each audited kind lands, D-086), TC-AUD-011 (row d at M6 with category cancel) |
| Negative | folded into their areas (D-091): TC-APR-022, TC-RUL-001 (row u1), TC-EXT-001, TC-SEC-005, TC-CAT-017 (row b) |
| Charity carried over from M4 | TC-CHR-030 (with M3-04), TC-CHR-031 (with M3-02; asserts the refusal of D-118) (D-127) |

Exit extra: TC-APR-007 (no automatic process changes an approved row; property run on 5,000 rows with 30% approved) passes, including the direct-request bypass of TC-EXT-001.

### M4 Charity (FR-CHR, FR-DASH-07)

Entry: QR-07 (negative base), QR-10 (widget scope) decided or waived; QR-11 (charity category) is decided (refuse, D-118); QR-04 is resolved (no rounding, exact arithmetic, 2026-12-16) but ADR 0015 and the PRD must be amended first; display of exact values (OQ-9) decided.

| Area | Cases |
|---|---|
| Calculation | TC-CHR-001, 007, 010, 015, 018, 024, 032, 039 (TC-CHR-030 and 031 gate at M3, TC-CHR-021 at M6, D-127), TC-CAT-005, TC-CAT-013, TC-MONEY-001, TC-MONEY-002 (TC-E2E-012 gates at M6 where the setting UI lives; the arithmetic of a changed percentage is tested here with a configuration value) |
| Widget | TC-E2E-011, TC-CHR-035 (after QR-10) |
| Performance | TC-PERF-004 |
| Cross-check | SQL aggregates equal the domain functions on DS-CORE and DS-LV1 (TC-CHR-039) |

Exit extra: every figure of fixtures/README sections 2.5 and 3 reproduced; TC-CHR-010 and TC-CHR-039 show zero drift between monthly and yearly running balances.

### M5 Effective date, charts, cash-flow view (FR-DATE, FR-DASH-08..10)

Entry: QR-23 (date validity, session), QR-10, QR-28 (chart accessibility) decided or waived.

| Area | Cases |
|---|---|
| Effective date and installments | TC-DATE-001, 006, 014, 022, 029, 030; TC-APR-004 (row c) |
| Date basis in views | TC-E2E-010, TC-DASH-001 (rows e to g), TC-XC-001 (row f) |
| Charts | TC-DASH-024, 026, 028; TC-I18N-003 |
| Cash flow | TC-E2E-013, TC-DASH-001 (row g) |
| Interactions | TC-CHR-015, TC-ID-018, TC-MIG-005 row f (later at M8) |

Exit extra: property test TC-DATE-014 (totals equal under both bases when both dates are inside the period) passes on DS-LV1 with random overrides.

### M6 Management page and settings (FR-MGT, FR-SET)

Entry: QR-24 (accounts), QR-28, QR-31 decided or waived.

| Area | Cases |
|---|---|
| Management | TC-MGT-004, 005, 006, 009, 011; TC-EXT-001 (value limits) |
| Categories (UI) | TC-CAT-003, 010, 017, 020; TC-APR-007 (cancelled category) |
| Settings and language | TC-SET-001, 002, 003, 004, 005, 007, 009; TC-I18N-001, 002, 003, 005, 006 |
| Extra percentage and opening balance | TC-CHR-018 (row c), 021 (with the opening-balance edit path, D-125), 032; TC-SET-009; TC-E2E-012 |
| Templates | TC-IMP-057 |
| Audit | TC-AUD-014, TC-AUD-009 |
| Full copy | TC-E2E-020 (at the final acceptance, D-127) |
| Negative | folded into their areas (D-091): TC-RUL-002 (row f), TC-E2E-015 |

Exit extra: pseudo-locale walk through every screen finds no unmarked text; the English test catalog passes the 20-case smoke subset.

Before M6 is accepted (D-127): TC-E2E-016 (with TC-MGT-006) is automated and the pseudo-locale walk covers the categories, templates and users screens. TC-E2E-020, the I18N cases beyond the walk and the 20-case English smoke subset run at the final acceptance and are listed in its report. The 16-minute re-confirmation is proven by TC-AUTH-005 (server level, fake clock), not by the journeys.

### M7 Remaining providers (each gated by its sample, Q-007)

Per provider (Discount, Poalei, Isracard, Max; Amex is not a provider, D-071): TC-IMP-001, 007, 008 (the provider's rows), 012 (card with foreign currency), 015, 066 and 071 (Isracard, Max), 081; for banks TC-IMP-040 (bank-credit rows) and TC-E2E-006; for cards TC-ID-001 row m (installments) and TC-ID-018 (reference) decided before the provider's first real import; repeat TC-ID-001 (rows a to k and g, xlsx twin) with the provider's real layout copy.
Entry per provider: a structure-only synthetic copy of the real layout (test-data.md section 1 rule 3), QR-06 and the identity profile decided (ADR 0013 D1 to D5).
Exit per provider: all of the above pass; the provider is listed as "accepted" in the acceptance matrix; a provider without a sample stays "not started" and does not block M8 or M9 (the final acceptance report names it).

### M8 Migration of 2026 (FR-MIG)

Entry: the migration details are decided (D-080 to D-085: in-app upload, replacement of the legacy payment-app rules, dropped-provider rows as history, sheet totals including unclassified rows and, for now, internal transfers, the owner-run compatibility check); the owner knows how the sheet stores refunds and the date column (OQ-4); the in-app admin upload exists (no real data through builder sessions).

| Area | Cases |
|---|---|
| Migration | TC-MIG-001, 005, 008, 011, 012, 019, 025, 027, 029, 033, 034 (TC-MIG-025 is a document and process check) |
| Dependent | TC-RUL-038, TC-DASH-017, TC-DASH-015 (matrix) against DS-LEGACY |
| Owner run | TC-MIG-017 (section 5 below) |

Exit: synthetic reconciliation reports zero differences; planted differences are detected exactly; the owner's real run is complete (section 5) or scheduled with a date; if some provider samples are missing, TC-MIG-011 is re-run for them when their templates land.

### M10 User isolation (NFR-PRIV-01, NFR-BAK-02; runs before M5, D-137)

Entry: M8 is built; its close-out may still be open (exception, `milestones/README.md`). The review findings of the ten pull requests are fixed and joined.

| Area | Cases |
|---|---|
| Separation | TC-PRIV-002, TC-PRIV-006 to TC-PRIV-009; TC-E2E-001, TC-E2E-021 |
| The move of the existing data | TC-PRIV-010, TC-HOST-006 |
| Copies, delete and restore of one user | TC-BAK-002, TC-BAK-007, TC-BAK-008 |
| Users and roles | TC-AUTH-007, TC-AUTH-008, TC-HOST-007 |
| New for a second user | TC-MGT-012, TC-SET-010, TC-SEC-011 |

Exit: one FULL run on the joined branches is green; after the owner's release the checks of the operations runbook section 8 ("After") are recorded with date and pass or fail, no amounts; the second current user is deleted (D-143).
Closing M10 is not a permission to invite: the first invitation has its own gate, the owner's check (NFR-HOST-01#6, TC-HOST-002).

### M9 Hardening and household acceptance

| Area | Cases |
|---|---|
| Security | TC-SEC-001 to TC-SEC-003, TC-SEC-005 to TC-SEC-010, TC-PRIV-001 to TC-PRIV-008, TC-BAK-007, TC-AUTH-004 to TC-AUTH-006, TC-HOST-005, TC-AI-003, TC-AUD-014; a full secret/dependency scan; the independent review of NFR-SEC-02 recorded |
| Performance | TC-PERF-001 to TC-PERF-004 in the production-like CI job (production image, throwaway database; trend compared run to run) |
| Backup | TC-BAK-001, 002, 003, 005, 006; TC-IMP-050 (backup row) (full restore drill, timed) |
| Platform | TC-PLAT-001 to TC-PLAT-004 on Chrome, desktop and mobile viewport (D-094, D-095); supported mobile is Chrome on Android, iPhone is not tested (D-104) |
| Whole product | the complete regression set (section 4) on Chrome (D-094); the household walk-through (section 6) |

Exit: section 6 sign-off.

### Scope notes from the owner's decisions of 2026-12-16 (D-066 to D-068, D-071)

- Cases for concurrent imports, stale previews and concurrent edits (TC-IMP-039 to TC-APR-022, TC-ID-032) are not V1 acceptance gates (D-066); they run as exploratory or engineering checks and never block a milestone.
- Security cases beyond NFR-SEC-01..03 and NFR-AUTH-01 (TC-SEC-006 to TC-SEC-008) are engineering checks, not gates (D-067). The session lifetime, the re-confirmation for sensitive actions, HTTPS with HSTS and the throttling of ADR 0022 became acceptance criteria NFR-AUTH-01#4 to #6 (D-069) and are tested by TC-AUTH-004 to TC-AUTH-006.
- No recovery-point or recovery-time numbers are tested (D-068); the restore drill still gates real data.
- Amex is not a provider (D-071): its fixture became `imp-cal-b.csv`, a second Cal card.
- Real-structure cases for Isracard and Max (TC-IMP-066 to TC-IMP-075) belong to M7 for those two providers; the first provider (M2) is Max (D-121); Cal's real sample structure is not yet in `reference/import-formats.md`.

## 3 Exploratory charters (money and data milestones only, D-099)

| Milestone | Charter |
|---|---|
| M1 | (no session, D-099) Break totals: odd periods, empty months, huge amounts, refund-only categories, sorting and filtering combinations. |
| M2 | Break the import: odd files, back/forward/reload during preview, two browsers, interrupted network, double clicks. |
| M3 | Break classification: rules that shadow each other, edits during a re-apply, approvals mixed with manual rows, credits of every kind. |
| M4 | Break the charity numbers: months with unusual flags, refunds across months, overpayments, opening balance changes, values with many decimals (nothing may be rounded). Where: production while it holds no real data, on an invented file the coordinator prepares, with that import undone at the end (D-134). |
| M5 | (no session, D-099) Break the dates: year ends, overrides across years, bases switched mid-task, charity next to the cash-flow view. |
| M6 | (no session, D-099) Break settings and categories: rename, re-parent, delete in use with approved rows, language and direction mid-task. |
| M7 | Per provider: real-layout oddities (blank lines, totals rows, notes columns, installments). |
| M8 | Break the migration: re-runs, edits between runs, quirky sheets. |
| M9 | Act as the household for a whole month of use; try to leak data. |
| M10 | Sign in as a second, invented user and try to reach the first one: addresses copied from the first user, the back button, exports, search, an import of the same file. Then the operator's page. Where: a local or CI database with invented data, or production before anyone else is invited. |

## 4 Regression set

- After every milestone: all gate cases of earlier milestones that are marked P0 or P1 run on every CI build (the "fast regression", target under 10 minutes running in parallel on Chrome, D-094); P2/P3 cases run nightly.
- The golden set of `test-impact-selection.md` section 5 is never skipped. It replaces the former money core (merged into it by D-091; the generator `qa/tools/generate-qa-indexes.py` holds the list and tags each case `G`).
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

Preconditions: M1 to M10 closed (or a provider explicitly deferred by the owner), D1/D2 defects zero, section 5 passed, backup drill passed, security review recorded.

1. **Automated:** the full suite on the release candidate on Chrome, desktop and mobile viewport (D-094; Chrome on desktop and Android is the supported browser, D-095, D-104; iPhone is not tested); traceability regenerated: 100% of PRD ids with a case, no AC without a passing firm case, every remaining gap listed and accepted by the owner.
2. **Non-functional:** performance cases within bounds in the production-like CI job; migration rehearsal from the previous release schema passes; control totals equal before and after the real deploy; restore drill timed; outbound-connection recording clean; secret scan clean.
3. **Owner acceptance (no staging copy, D-060):** Part A before the deploy: the owner reviews the pull request's screenshots/videos of the key flows on synthetic data and the green FULL result. Part B after the owner presses the deploy button: the checklist below on production, read-only checks first (sign in, dashboard, control total on the status page), then one safe action per changed feature; actions that write real data are done only after the pre-release backup exists and are reversible by the app's own undo. The full walk-through (60 to 90 minutes, the owner; the last step also a second user) is run once for V1:
   - owner uploads one card file and one bank file; reads the preview; confirms; undoes one by mistake and re-imports (with the reason field empty once and filled once);
   - owner classifies from the work queue (single and bulk), creates a rule from a fix, approves a month;
   - owner changes a rule, previews and re-applies, checks that approved rows stayed, then explicitly includes approved with the preview;
   - owner reads the dashboard for a month and for the year: totals by category, matrix, charts, unclassified count; compare three numbers by hand with the source;
   - charity: read required, donated, remaining and the carried balance; change the extra percentage, read the preview, cancel; set an opening balance and see the effect;
   - cash flow: give the month-end salary an effective date and see it move in the cash-flow view and not in the charity;
   - settings: switch language/direction and back; read mixed Hebrew/Latin descriptions;
   - a second user signs in, sees an empty data set of their own and nothing of the owner's, and the owner sees nothing of theirs (D-136).
4. **Sign-off:** the owner signs the acceptance record: each walk-through step marked pass/fail with comments; the list of deferred items (Later scope) acknowledged; known gaps listed. A fail on any step involving money, data loss or privacy blocks V1.

## Changelog

- 2026-12-15: Initial draft (QA lead).
- 2026-12-16: Open-item references now point to the per-role open-questions files (decentralized questions model).
- 2026-12-16: Gates extended for round 2 (MONEY, HOST, AUTH, installments, adoption, category cancellation).
- 2026-12-16: Staging replaced by the production-like CI job and the owner acceptance checklist (D-060, ADR 0014).
- 2026-12-17: Synced with PRD D-072 to D-085: cases for the 49 uncovered criteria, legacy payment-app replacement (D-082), dropped-provider rows (D-083), sheet totals (D-084), owner-run compatibility check (D-085), whole-word switch (D-081); milestone tables extended.
- 2026-12-17: Tested browsers are Chrome only, desktop and mobile viewport (D-094); supported browsers unchanged pending Q-084.
- 2026-12-17: Owner answers Q-084 to Q-088 applied (D-095 to D-099).
- 2026-12-17: Gate rows for F-07, F-09, F-10, F-11 and M1-01/02/07 added (QA M1 pass): TC-PLAT-005, TC-MONEY-001/002, TC-HOST-006, TC-CAT-003 (service part), TC-CAT-020, TC-CAT-024, TC-PERF-005.
- 2026-12-17: Platform wording: supported mobile is Chrome on Android only, iPhone expected to work, not tested (D-104).
- 2026-12-20: QR-11 decided (refuse the flag on charity rows, D-118); M1 and M4 entry lines updated.
- 2026-12-20: Owner decisions D-121 to D-128: M2 provider is Max; real provider files after the M8 history; QR-21 and QR-22 decided as built; TC-CHR-030/031 gate at M3 and TC-CHR-021 at M6; M6 gaps split between now and the final acceptance.
- 2026-12-21: M4 charter: the session runs in production on an invented file before real data, import undone afterwards (D-134).
- 2026-12-24: M10 section, exploratory charter and precondition added (review of M10).
