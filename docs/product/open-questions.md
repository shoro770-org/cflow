# Product (PRD) open questions

Status: draft
Date: 2026-12-16
Owner: product/PRD owner

Waiting for owner: 20

**How to answer.** Write your answer in the `Answer` column of the row. Answer in free language: `OK` accepts the recommended default, or write your own words; any clear intent is an answer, and the owning session restates its interpretation in the decision record if the wording was not exact. Several rows may be answered in one pass, but there is no blanket default: unmarked rows are NOT approved; "all recommended defaults except ..." is also valid for rows that have a default. The owning session (this file's owner) then updates the affected docs, records the decision in [decisions/log.md](../decisions/log.md), and deletes the row. A row is deleted only after the docs are updated and the decision is logged. There is no Q&A archive. One question lives in exactly one file; other roles refer to it by ID.

| ID | Question | Recommended default | Blocks | Details | Answer |
|----|----------|---------------------|--------|---------|--------|
| Q-030 | Data policy: sessions see only invented data (ADR 0005, 0017) | Confirm as written | - | [Q-030](#q-030) | |
| Q-033 | Legacy and provider sample rows for the ID compatibility check (FR-MIG-07, D-048, R-013) | Owner runs the check (FR-MIG-07) | M8-05; R-013 | [Q-033](#q-033) | |
| Q-036 | Direct edit that would unclassify an approved row (FR-APR-01) | Refuse: "unapprove first" | - | [Q-036](#q-036) | |
| Q-037 | Meaning of first and last transaction of a file (FR-IMP-10) | First and last data rows in file order | - | [Q-037](#q-037) | |
| Q-038 | Search order of lists for a credit (FR-RUL-01, FR-IMP-14) | Income list first, then expense list; first match wins | - | - | |
| Q-041 | Legacy sheet: refunds, transfers, totals (FR-MIG-01, FR-MIG-02, R-004); questions in `architecture/migration-spec.md` section 5 | Owner confirms from the sheet; mapping goes in the migration spec | Migration spec; R-004 | [Q-041](#q-041) | |
| Q-044 | Category kind versus type; charity category identity (QR-11) | Fixed internal marker; no ma'aser flag on it | - | [Q-044](#q-044) | |
| Q-045 | File handling gaps (QR-12) | Add a requirement; limits of at least 10 MB and 20,000 rows | - | [Q-045](#q-045) | |
| Q-046 | Normalized description in the PRD (QR-13) | Summarize ADR 0013 in the PRD and require the same normalization for the ID, search and rule matching | - | [Q-046](#q-046) | |
| Q-048 | Audit scope, history view, restore action (QR-15, P-12, Q-UX-04) | Extend NFR-AUD-01, add history view and restore action in V1 | Q-UX-04 (ux/open-questions.md) | [Q-048](#q-048) | |
| Q-050 | Undo gaps (QR-18) | Warn about skipped duplicates; undo any batch at any time | - | [Q-050](#q-050) | |
| Q-051 | "bit"/"paybox" seeded rule: label and protection (QR-19, P-07). Whole-word matching is decided (D-062) | "System rule" label; moving or deleting it needs explicit confirmation | - | [Q-051](#q-051) | |
| Q-052 | Rule edit semantics (QR-20) | Edits never change existing rows; manual, then approved, then unchanged | - | [Q-052](#q-052) | |
| Q-055 | Date-only semantics, effective-date range, session (QR-23) | Date-only; within 12 months; session until logout | - | [Q-055](#q-055) | |
| Q-056 | Accounts as a managed entity (QR-24, P-04) | Add FR-MGT-07 (list, nickname, provider, active flag, opening balance); never display account numbers | - | [Q-056](#q-056) | |
| Q-057 | First tracked period; export time zone (QR-25, with Q-037) | First tracked month = month of the earliest transaction; export time stored as written; first and last transaction in file order (Q-037) | - | [Q-057](#q-057) | |
| Q-058 | Migration details (QR-26, P-11) | Define in the migration spec; owner loads via in-app upload | Migration spec | [Q-058](#q-058) | |
| Q-062 | Validation gaps (QR-31) | One line each; amount, description, direction, ID immutable | - | [Q-062](#q-062) | |
| Q-074 | May you also mark your own rules as "whole word", and what happens on migration to the legacy sheet's own "bit"/"paybox" rules, which are plain substrings (FR-RUL-02, FR-MIG-03, D-062)? | Yes, a per-rule "whole word" option; on migration the legacy payment-app rules are replaced by the seeded whole-word rule and listed in the clean-up report | Migration spec; rules screen | [Q-074](#q-074) | |
| Q-078 | Is Amex still a V1 provider, now that no Amex sample is needed (D-065)? | Yes: Amex stays a V1 provider; its template is built and checked at the first real import preview (FR-IMP-04) | Amex template | [Q-078](#q-078) | |

## Details

Context for the rows above. Answer in the table, not here.

### Q-030
Confirm the data policy: Claude sessions only ever see invented data; the real 2026 history is loaded by the owner through an in-app upload; only small anonymized sample exports are shared for templates. (ADR 0005, 0017)

### Q-033
To check that migrated rows will dedupe against later exports, a few trimmed legacy-sheet rows and the matching rows from the provider file are needed (see the sample list). Now a PRD requirement: FR-MIG-07, an owner-run compatibility check (D-048). Blocks M8-05. (R-013)

### Q-036
QA finding QR-32 (S3) Approval invariants

- **Where:** FR-APR-01/06, FR-RUL-11.
- **Problems:** can a direct edit set an approved row to "unclassified" (the Architect refuses: "unapprove first")? Can the manual mark be cleared on an approved row (FR-RUL-11 AC#3 vs APR-03)? Does a bulk approve of a period use the original date (FR-APR-02 says yes) while the dashboard period may be on the effective basis (UX P-09)?
- **Fix:** state the invariant "an approved row is never unclassified" and the answers. Tests TC-APR-016/024.

### Q-037
Smaller QA note (QA PRD review, section 4): FR-IMP-10 AC "each history entry shows the first and the last transaction in full (date, amount, description, provider/account or card, reference when present)": the reference is a per-row identifier from the provider; keep it only in the history snapshot (it is not part of the ID by default); confirm it is not sensitive enough to exclude.

### Q-041
How does the legacy sheet represent refunds and internal transfers (negative amount, credit column, income row), and do its monthly totals include internal transfers and unclassified rows? PROPOSED DEFAULT: the owner confirms from the sheet; the migration specification records the mapping to (type, refund indicator) before migration (FR-MIG-01, FR-MIG-02). Related: R-004.

QA finding QR-08 (S1) Reconciliation basis and the legacy representation

- **Where:** FR-MIG-02, FR-DASH-05 AC, FR-MIG-01, FR-CAT-04, FR-IMP-08.
- **Problems:**
  1. "per-category per-month totals equal those in the existing sheet" does not say how the sheet represents refunds (negative amounts? a credit column? as income?), nor whether its category totals include internal transfers and unclassified rows. If the legacy sheet counts a refund as positive income, cflow's net totals will legitimately differ and "zero differences" fails for a good reason.
  2. FR-DASH-05 AC (matrix equals the legacy sheet) conflicts with FR-CAT-04 (internal transfers excluded from dashboard category totals): either the matrix shows an internal-transfer row or the AC cannot hold.
  3. FR-IMP-08 requires an amount >= 0 plus type and refund indicator on every stored row; the PRD does not say how a legacy row becomes (type, refund indicator) when the sheet has a signed amount.
- **Fix:** define the reconciliation exactly: key = (sub category, calendar month of the original date); value = signed net sum (income positive, expense positive, refund negative), computed identically on both sides; internal transfer and unclassified rows are included in the report; the dashboard matrix shows or omits internal transfers by a documented rule; add the legacy-to-unified mapping (sign/columns -> type, refund indicator) to FR-MIG-01 as an AC with the quirks the owner knows (R-004). The final acceptance run is executed by the owner on real data (acceptance-plan.md). OQ-4.

### Q-044
(QR-11): Category kind versus transaction type and the identity of the charity category. PROPOSED DEFAULT: the charity category is identified by a fixed internal marker, not by name; it rejects the ma'aser flag; a debit cannot be moved into an income-side category; a credit follows D-043.

QA finding QR-11 (S2) Category kind versus transaction type; the charity category's identity

- **Where:** FR-CAT-01/03, FR-CHR-05, FR-IMP-14#3, PRD section 7 (category has "kind (income/expense)").
- **Problems:** nothing forbids an income-type row in an expense category or a non-credit expense in an income category; "the charity category" is singular but sub categories under a "Charity" parent may be created; whether it can be renamed or re-parented; whether a rule may give it a flag (FR-CHR-05 says it carries none); "unclassified" and "internal transfer" structure (parent+sub?) is unspecified; "unclassified" has no kind.
- **Fix:** add ACs: "the charity category is identified by a fixed internal marker, not by name; its name can change; it can have no sub categories other than itself / (or) all sub categories of the charity parent count as donated (choose one); a row's type and the kind of its category never contradict (a credit moved to an expense-side category becomes a refund; a debit cannot be moved to an income category); the charity category rejects the flag". Tests TC-CAT-012/013, TC-CHR-031.

### Q-045
(QR-12): File handling gaps (encoding, delimiter, sign convention, foreign currency, size and row limits, timeout, zero-amount rows). PROPOSED DEFAULT: add a file-handling requirement; per-provider details go to `reference/import-formats.md`; limits of at least 10 MB and 20,000 rows; ADR 0017 already decides several points.

QA finding QR-12 (S2) Input-format gaps

- **Where:** FR-IMP-01/03/05, NFR-SEC-03.
- **Missing (each needs a stated rule, otherwise tests cannot assert):** text encoding of CSV (UTF-8, BOM, Windows-1255) and delimiter; thousands separators, decimal comma, parentheses and trailing minus; sign convention per provider; xlsx date and number cells; foreign-currency rows (which amount); the provider's own category column (ignored?); size and row limits; the transient-file timeout; what a mismatched provider produces (all rows unparseable, or a warning) and an upper bound of unparseable rows before blocking the import; zero-amount rows.
- **Fix:** add a "file handling" requirement listing these rules (the Architect's ADR 0017 already decides several: BOM, strict UTF-8 then Windows-1255, 15-minute transient holding of the upload); move the per-provider ones to `reference/import-formats.md`. QA proposes limits of at least 10 MB and 20,000 rows. Tests TC-IMP-012..015, 033, 053, TC-SEC-004.

Smaller QA note (QA PRD review, section 4): FR-IMP-05 sample size and the timeout are unspecified.

### Q-046
QA finding QR-13 (S2) "Normalized description" is undefined

- **Where:** FR-IMP-12, FR-RUL-02.
- **Problem:** the ID and the rule matching both depend on it; without a definition, two builders differ. ADR 0013 defines one (NFKC, remove invisible marks and Hebrew points, map quotes/dashes, collapse whitespace, lower-case).
- **Fix:** promote the ADR's contract (or a summary) into the PRD as the definition, including "the same normalization is used for ID, search and rule matching" and the accepted consequence that descriptions differing only in case/spacing are the same transaction. Tests TC-ID-010, TC-NEG-013.

### Q-048
(QR-15, P-12, Q-UX-04): Audit scope, a screen to view the trail, retention after undo, and a "restore previous value" action. PROPOSED DEFAULT: extend the NFR-AUD-01 list, add a history view, keep audit entries after an undo (ids and changed values only), and add the restore action in V1.

QA finding QR-15 (S2) Audit scope, access and retention

- **Where:** NFR-AUD-01, FR-DATE-07, FR-RUL-11.
- **Problems:** the list omits rule, category, template, setting (extra percentage changes every past figure), opening-balance and account changes, import commit, and user/security events; no requirement defines a screen to view the trail ("the previous category can be seen" - where?); "to allow undoing mistakes" implies a revert feature that has no AC; audit entries of rows removed by an import undo must survive (the Architect keeps them with no foreign key) while FR-IMP-11 limits what is retained.
- **Fix:** extend NFR-AUD-01's list; add an FR for the history view (fields, filters); state retention ("kept after undo, contains ids and changed values only"); either add a revert AC or reword "to allow undoing mistakes" to "to see". Tests TC-AUD-001..008. UX P-12 / Q-UX-04.

UX finding P-12 Whole-product "undo" expectations (NFR-AUD-01)

The audit trail records previous values "to allow undoing mistakes", but no requirement defines a user-facing restore action. Proposed fix: add FR "Restore a previous value from the history" (single field), which also enables the undo toast of Q-UX-04.

### Q-050
(QR-18): Undo gaps. PROPOSED DEFAULT: the warning also says how many of the batch's rows were skipped as duplicates in later files, lists effective-date overrides individually, and any batch can be undone at any time.

QA finding QR-18 (S2) Undo semantics gaps

- **Where:** FR-IMP-13, FR-APR-08.
- **Problems:** (1) overlapping batches: undoing the older batch removes rows that a newer batch skipped as duplicates, so the newer file's data silently disappears; (2) the warning lists modified (category, flag, notes) and approved rows but not rows with an effective-date override; (3) whether any batch can be undone regardless of later activity; (4) a batch with 0 added rows; (5) double undo.
- **Fix:** add ACs: "the warning states how many of the batch's rows were also present in later files (skipped there as duplicates)"; list effective-date overrides individually; define undo of any batch at any time; define the 0-row batch. Tests TC-HIST-015/016/014.

### Q-051
QA finding QR-19 (S3) The "bit"/"paybox" rule as a plain substring

- **Where:** FR-RUL-04, D-006, FR-RUL-02.
- **Problem:** case-insensitive substring "bit" matches "Orbit", "habit", "debit" (a bank's own wording such as "debit"), "Bitan"; "Card bill debit" would be unclassified instead of an internal transfer because the early rule wins. Also unspecified: is the seeded rule in the income list too (incoming payment-app credits), may it be moved or deleted (FR-RUL-03 versus "ahead of all other rules"), and does the migrated rule set (which presumably contains its own "bit" rule) duplicate it or keep it first (FR-MIG-03 "in their current order").
- **Fix:** whole-word matching for the two seeded rules is decided (D-062); still to state: the list scope, whether the rules are locked, and how migration merges them (see Q-074). Tests TC-RUL-010..014. UX P-07. OQ-6.

UX finding P-07 The early "bit"/"paybox" rule: editable or not? (FR-RUL-04, FR-RUL-03)

The seeded rule is "ahead of all other rules", but every rule is editable and reorderable. Unspecified: may it be deleted or moved? Proposed fix: it is a normal rule with a "system rule" label; moving or deleting it needs a level 2 confirmation restating its purpose (as designed). If the owner wants it locked, say so in FR-RUL-04.

### Q-052
(QR-20): Rule semantics. PROPOSED DEFAULT: rule edits never change existing rows; clearing the manual mark re-classifies at once and is audited; a flag-only edit marks the row manual; precedence manual, then approved, then unchanged.

QA finding QR-20 (S3) Rule semantics gaps

- **Where:** FR-RUL-03/05/09/11, FR-APR-03.
- **Problems:** (1) do rule edits retroactively change existing unapproved rows, or only new imports and explicit re-apply? FR-APR-03 ("they affect only new and unapproved transactions") reads as automatic; FR-RUL-09 makes re-apply an explicit action; (2) clearing the manual mark: does the category change at once or at the next re-apply; (3) a flag-only manual change: does it make the row manual; (4) re-apply summary: a row that is both manual and approved is counted once, where; (5) whitespace-only keyword, duplicate keywords within a list, keyword normalization; (6) refund row's own flag (a flagged refund of a flagged expense depends on the refund's own rule match).
- **Fix:** state each in the relevant FR. Proposal: rule edits never change existing rows; clear-mark re-classifies at once and is audited; flag-only edits mark the row manual; precedence manual > approved > unchanged. Tests TC-RUL-008/031/032/033, TC-RUL-024.

### Q-055
(QR-23): Date-only semantics, valid range of an effective date, the meaning of "session", and Hebrew date/number formats. PROPOSED DEFAULT: dates are date-only; an effective date within 12 months of the original; "session" is until logout.

QA finding QR-23 (S3) Dates, locale, effective-date validity

- **Where:** FR-DATE-01/04, FR-SET-03, FR-DASH-02.
- **Problems:** transaction dates are date-only without time zone (not stated); no rule for an effective date before the original, equal to it, or years away; "remembered per view during the session" - session = browser tab, login, or until logout; the Hebrew date and number display formats (day/month order, separators, minus sign, currency symbol and position) are not specified, so "per locale" cannot be asserted.
- **Fix:** state date-only semantics; allowed effective-date range (for example within 12 months of the original); define "session"; list the display formats in the design. Tests TC-DATE-013/020, TC-SET-004, TC-NEG-020.

### Q-056
QA finding QR-24 (S3) Accounts are not specified

- **Where:** FR-IMP-03 ("card/account identifier"), FR-SET-06 (opening balance per bank account and card), FR-DASH-03 (filter by provider/account), data model.
- **Problem:** no requirement creates, names, lists or merges accounts; how a new identifier in a file is handled (create account or reject) is open; opening balances need an accounts screen.
- **Fix:** add a short FR-ACC set (create from first import, rename, the mapping of file identifiers, no merging in V1). UX P-04. Tests TC-MGT-008, TC-SET-006.

UX finding P-04 Accounts are missing from the PRD's UI scope (FR-IMP-02/03, FR-SET-06)

Opening balances (FR-SET-06) and the Architect's import design (account chosen on upload, ADR 0017) assume the household's accounts and cards exist as named things, but no requirement says where they are created, renamed or deactivated, or that a nickname is shown instead of a number. Proposed fix: add a small requirement "FR-MGT-07 Accounts and cards: list, nickname, provider, active flag, opening balance", shown in Settings. The UX specs already place a nickname per account in the Import screen and an accounts table in Settings. Account and card numbers are never displayed, in full or in part.

### Q-057
QA finding QR-25 (S3) First/last row, first tracked period, export time

- **Where:** FR-IMP-10, FR-CHR-10.
- **Problems:** "first and last transaction of the file" - file order or date order? "export date and time (if known)" - which providers, which time zone; "optional opening balance before the first tracked period" - what is the first tracked period (month of the earliest transaction? the first month with data? the first import?).
- **Fix:** define: file order (the Architect uses file order); naive timestamp as in the file; first tracked month = month of the earliest transaction in the ledger. Tests TC-HIST-003/004, TC-CHR-018.

### Q-058
(QR-26, P-11): Migration details (what counts as a duplicate rule, re-run policy, whether the migration batch appears in the history, rows outside 2026, how the migration data reaches the app). PROPOSED DEFAULT: define each in the migration specification; the owner loads the data through an in-app upload (Q-030, ADR 0017); no real data in builder sessions.

QA finding QR-26 (S3) Migration details

- **Where:** FR-MIG-01..05, FR-IMP-08 AC#1.
- **Problems:** "duplicates" in FR-MIG-03 (same keyword and target? case-insensitive? same list only?); "re-runnable" when the sheet changed or the user edited migrated rows; whether the migration batch appears in the import history and can be undone; FR-IMP-08 says the import-batch reference is "empty only for migrated rows, which carry a migration-batch reference instead" (self-contradictory wording); rows outside 2026; the match of descriptions and exports.
- **Fix:** define each; state the real-data run policy (owner-run, no real data in builder sessions, record only pass/fail and counts). Tests TC-MIG-008/012/013/018/020.

UX finding P-11 How does migration data reach the app? (FR-MIG-01..03)

The wizard needs a defined input: files exported from the legacy sheets, or a prepared dataset. Unspecified in the PRD and a UX dependency (the first step of the wizard). Proposed fix: the Architect defines it; the UX wizard follows the same file-preview pattern as the import.

### Q-062
(QR-31): Validation gaps (zero amounts, extra percentage range, opening-balance sign and maximum, immutable fields). PROPOSED DEFAULT: one line each in the relevant requirement; amount, description, direction and ID immutable.

QA finding QR-31 (S4) Validation gaps

- Zero-amount rows (FR-IMP-08); extra percentage range, decimals and maximum (FR-CHR-03); opening balance sign and maximum (FR-SET-06); which fields are immutable besides the original date (amount, description, direction, ID: QA assumes immutable; FR-DATE-01 only states the date); text filter semantics; "החזר" wording.
- **Fix:** one line each in the relevant FR. Tests TC-NEG-004/005/006, TC-CHR-032, TC-DATE-003.

### Q-074
The two seeded payment-app keywords now match whole words only (D-062). Two things are not decided. (1) Whether you may also mark your own rules as whole word; recommended yes, a simple per-rule switch, off by default. (2) The legacy sheet probably has its own "bit" and "paybox" rules; they are plain substrings and would still catch words such as "orbit", and migration transfers rules as they are (FR-MIG-03, D-012). Recommended: replace the legacy payment-app rules with the seeded whole-word rule and list the replacement in the clean-up report; every other rule migrates as it is. Blocks the migration specification.

### Q-078
The owner earlier decided that all six providers are in V1 (D-010, D-070) and later said no Amex sample is needed and to remove Amex from the sample list (D-065). I read this as: Amex stays a V1 provider, with no sample requested; the first real Amex file is shown in the import preview and the template is edited until it is right (FR-IMP-04). The other reading, that Amex is dropped from V1, would remove it from the providers list, the templates and the tests. Please answer yes or no.

## Changelog
- 2026-12-16: Created from the former central questions file (decentralized model).
- 2026-12-16: Q-034 answered (D-058) and removed; free-language answers allowed.
- 2026-12-16: Merged main round 3: Q-051 narrowed (D-062); Q-074 added.
- 2026-12-16: Q-078 added (Amex status after D-065).
