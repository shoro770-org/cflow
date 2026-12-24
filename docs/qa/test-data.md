# cflow test data specification

Status: draft
Date: 2026-12-15
Owner: QA lead

Specification of the synthetic datasets used by every test case in `test-cases/`. The small fixtures themselves are plain-text files in `fixtures/`, with their expected outcomes in `fixtures/README.md` (read that file together with this one).

## 1 Data policy (applies to every environment and every session)

1. **Synthetic only.** Tests, fixtures, screenshots, logs and reports contain invented data. Never real transactions, balances, merchants tied to real spending, account or card numbers (even partial), personal names, or real export files, including trimmed or "anonymized by hand" copies of a real file. Use "owner" and "spouse" for the two users.
2. **Placeholders, not numbers.** Account and card identifiers in fixtures are labels (disc-main, CARD-A). Never a digit sequence that looks like an account, card or ID.
3. **Real-layout samples.** When the owner supplies trimmed samples for Isracard and Max (Q-007, Q-012; the real layouts are described in `reference/import-formats.md`), the builder derives a *structure-only* synthetic copy: keep the preamble lines, header words, column order, delimiters, date format and sign conventions; replace every value with invented ones; then delete the original. Only the synthetic copy may enter the repo.
4. **Real-data runs stay outside the repo.** The final migration reconciliation against the legacy sheet and any other check on the owner's real data is executed by the owner (or by a session the owner attached to private storage) in the private environment. Its result is recorded as pass/fail plus the *number* of differences, never as totals, and never committed. A failing run is diagnosed on a synthetic reproduction that reproduces the quirk without the data.
5. **Secrets.** No credential, token or key in any fixture, test configuration, log or report. Test accounts use throwaway credentials generated per environment and never reused.
6. **Canaries.** To prove "nothing is kept / nothing is logged", tests plant unique invented strings (canaries) such as `CANARY-FILENAME-7QX`, `CANARY-MERCHANT-4ZK`, and then scan storage, backups, logs and error output. Canaries are random-looking invented words, not personal data.
7. **Sensitive-data check.** `scripts/check-docs-sensitive.sh` runs before every commit of docs; test code and fixtures are also scanned by the CI gate G0 (see test-strategy.md).

## 2 Dataset catalog

| Dataset | Files | Used for |
|---|---|---|
| DS-CORE | `ds-core-ledger.csv` (33 rows) | Dashboard, period, filter, sort, group, matrix, refunds, internal transfers, unclassified indicator, effective date, cash-flow view, charity widget, extra-percentage preview |
| DS-RULES | `ds-rules.csv`, `ds-rules-descriptions.csv` | Rule matching, order, case, payment-app rule, classification on import, re-apply |
| DS-CHR-A / B | `ds-chr-a.csv`, `ds-chr-b.csv` | PRD charity examples exactly (base, ma'aser, extra, refunds, donated) |
| DS-CHR-CARRY | `ds-chr-carry.csv` | Carry-over across years (PRD example) and opening balance |
| DS-CHR-OVER | `ds-chr-carry.csv` + `ds-chr-carry-over-addon.csv` | Overpayment carried forward |
| DS-CHR-ROUND | `ds-chr-round.csv` | Exact arithmetic: no rounding at any step, month and year agree (owner decision 2026-12-16) |
| DS-BOUND | `ds-bound-ledger.csv` | Range boundaries included exactly once |
| DS-DATE | `ds-date-boundary.csv` | Year boundary, effective date versus original date for charity (D-041) |
| DS-APR | `ds-apr-ledger.csv` | Approval matrix and protected re-apply |
| IMP-* | `imp-*.csv` | Provider-style files for upload, parse, preview, dedupe, history, undo, credits, payment apps, bad rows |
| DS-LEGACY | `legacy-sheet-2026.csv`, `legacy-rules.csv`, `legacy-mapping.csv`; `legacy-sheet-dropped-provider.csv` (TC-MIG-034 only) | Migration and reconciliation |
| DS-BIDI | `bidi-descriptions.txt` | Mixed Hebrew/Latin/digit display |
| DS-LV1 | generator spec in `fixtures/README.md` section 8 | Volume, performance, stress |
| DS-GEN | recipes in `fixtures/README.md` section 9 | xlsx twins, encodings, renamed and canary files, malformed files |

## 3 Tricky-set matrix (every item the brief names, and where it lives)

| Tricky case | Dataset / file | Tested by |
|---|---|---|
| Identical rows on one day | `imp-ident-2.csv` | TC-IMP-016, TC-ID-001 |
| Overlapping exports | `imp-ovl-1.csv` + `imp-ovl-2.csv` | TC-IMP-016, TC-ID-001 |
| Partial export (cut mid-day) | `imp-ident-2.csv` then `imp-ident-1.csv` | TC-IMP-016, TC-ID-001 |
| Three identical rows after two | `imp-ident-2.csv` then `imp-ident-3.csv` | TC-IMP-016, TC-ID-001 |
| Order independence | `imp-ovl-1.csv` vs `imp-ovl-1-shuffled.csv` | TC-ID-001 |
| First-match rule order | DS-RULES M01..M03, M09, M14 | TC-RUL-001 |
| Case-insensitive matches | DS-RULES M04..M07, M16, M18 | TC-RUL-001 |
| Payment-app rule forcing unclassified | DS-RULES M08..M11, `imp-payapp.csv` | TC-RUL-010, TC-RUL-012, TC-RUL-014 |
| Refunds and credits | DS-CORE C15, C20; `imp-cal-a.csv`; `imp-cal-b.csv`; `imp-credits-bank.csv` | TC-DASH-001, TC-IMP-040, TC-CHR-001, TC-CHR-007 |
| Internal transfers | DS-CORE C08, C21; DS-CHR-A H07..H09 | TC-CAT-006, TC-CHR-001 |
| Year boundary | `imp-year-boundary.csv`, DS-DATE | TC-DASH-007, TC-CHR-015 |
| Effective date overrides | DS-CORE C27, DS-DATE E02 | TC-DATE-001, TC-E2E-013, TC-DATE-014, TC-DASH-001, TC-E2E-013 |
| Approved versus unapproved rows | DS-APR | TC-APR-* |
| Large volumes | DS-LV1 | TC-PERF-001..003 |
| Wrong/unparseable rows | `imp-bad.csv` | TC-IMP-030, TC-IMP-012 |
| Date formats per provider | `imp-discount-a.csv` vs `imp-poalei-a.csv` | TC-IMP-008 |
| Foreign currency, installments | `imp-isracard-a.csv`, `imp-install-m1/m2.csv` | TC-IMP-012, TC-ID-001 |
| Normalization variants | `imp-variants-cal.csv` | TC-ID-020 |

## 4 Loading conventions for builders

- **Ledger seed load.** A test-only privileged loader reads a `ds-*.csv`, creates each row in the unified format, assigns IDs through the product's own ID function, creates the categories of the taxonomy (fixtures/README.md section 1) if missing, and records a synthetic "seed" batch (not an import). The loader must not run classification and must not require the import feature (so ledger tests do not depend on the import tests).
- **Rule seed load.** `ds-rules.csv` loads into the two ordered lists exactly in `position` order.
- **Settings.** Unless a case says otherwise: extra percentage 10 for `owner` (0 for a new user, D-147), opening charity balance 0, all opening balances 0, language Hebrew, direction RTL, date basis original.
- **Isolation.** Every test case starts from an empty, freshly created data store plus the datasets named in its Preconditions. No test relies on data left by another test. Time is controlled (a settable clock) wherever "now", transient-file timeouts or default periods matter.
- **Users.** Two test users: `owner` and `spouse` (invented accounts), each with their own data set (D-136). The fixtures are loaded into the data set of `owner`; `spouse` starts empty and appears only in cases about sign-in, user management and isolation. No case has two users on one data set.

## 5 Expected values

Every number in a test case is taken from the "expected outcomes" next to the fixture, or is derived in the case itself with the working shown. Where the requirement is silent or contradictory and a number depends on a proposed rule, the case is marked `[PROPOSED: QR-nn]` and may not gate a milestone until the owner or the Architect confirms the rule (see acceptance-plan.md section 2).

## 6 Canary scan procedure (used by TC-IMP-050, TC-IMP-070, TC-HIST-019, TC-SEC-*)

1. Generate a unique canary per run (for example `CANARY-` plus 8 random letters).
2. Upload a fixture whose file name and one description contain different canaries (`CANARY-FILE-...`, `CANARY-DESC-...`).
3. After the scenario (success, failure, cancel, timeout) scan: application storage (database dump, object storage, temp directories), the latest backup artifact, application logs, error responses and the browser-visible error messages.
4. Expected: the description canary exists only as the description of the imported transactions (and nowhere else); the file-name canary exists only in the import-history record; neither appears in logs or error output; for a cancelled or failed upload neither the file contents nor the file-name canary exists anywhere after the timeout.

## Changelog

- 2026-12-15: Initial draft (QA lead).
