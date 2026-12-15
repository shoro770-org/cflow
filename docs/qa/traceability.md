# Requirements traceability matrix

Status: draft
Date: 2026-12-15
Owner: QA lead

Maps every requirement id and every acceptance criterion (AC) of `product/PRD.md` to test cases. ACs are numbered in document order under their requirement (`FR-IMP-06#3` = third AC under FR-IMP-06). Generated from the `Req:` line of every case in `test-cases/` and `id-algorithm-test-vectors.md`; regenerate whenever a case is added or its `Req:` changes. A case marked B depends on an owner/architecture decision that blocks its expected result; P follows a proposal not yet confirmed; M is manual. "Firm" coverage means at least one automated, non-blocked, non-proposed case.

## 1 Summary

- Test cases: **402** (P0: 218, P1: 131, P2: 49, P3: 4). Levels counted per case (a case may have several): unit 55, integration 225, end-to-end 239, manual 13.
- Cases per area: AI 3, APR 24, AUD 8, BAK 4, CAT 16, CHR 38, DASH 34, DATE 21, EXT 4, HIST 22, I18N 7, ID 35, IMP 57, MGT 8, MIG 21, NEG 20, PERF 4, PLAT 4, PRIV 3, RUL 36, SEC 10, SET 8, XC 15.
- Requirement ids in the PRD: **98**; with at least one case: **98** (100%); with at least one firm case: 98 (100%).
- Acceptance criteria: **201**; with at least one case: **201** (100%); with at least one firm case: 200 (100%); covered only by blocked, proposed or manual cases: 1.
- Business rules BR-01..BR-28: all mapped in section 4.

## 2 Requirement and acceptance-criterion matrix

Flag column: `F` = firm coverage exists; `C` = only conditional (blocked/proposed/manual) coverage; `-` = none.

| Id | Requirement / acceptance criterion | Flag | Test cases |
|---|---|:-:|---|
| **FR-DASH-01** | Totals by category | F | TC-DASH-001, TC-DASH-002, TC-DASH-003, TC-DASH-005, TC-DASH-016, TC-DASH-032, TC-DASH-034 |
| FR-DASH-01#1 | category totals are net: a refund row reduces the expense total of the category it is classified into, and... | F | TC-DASH-003, TC-DASH-032 |
| FR-DASH-01#2 | for a test dataset, per-category totals equal the sum of the listed transactions (refunds counted negativel... | F | TC-DASH-005, TC-DASH-034 |
| **FR-DASH-02** | Period selection | F | TC-DASH-006, TC-DASH-007, TC-DASH-008, TC-DASH-009, TC-DASH-031, TC-NEG-008, TC-NEG-020 |
| FR-DASH-02#1 | a transaction dated on a range boundary is included exactly once. | F | TC-DASH-007, TC-DASH-008, TC-DASH-009 |
| **FR-DASH-03** | Filter | F | TC-DASH-010, TC-DASH-011, TC-DASH-012, TC-DASH-013 |
| FR-DASH-03#1 | filters combine with AND; clearing filters restores the full period view. | F | TC-DASH-013 |
| **FR-DASH-04** | Sort and group | F | TC-DASH-014, TC-DASH-015 |
| FR-DASH-04#1 | group subtotals sum to the overall total of the filtered set. | F | TC-DASH-015 |
| **FR-DASH-05** | Month-by-category view | F | TC-DASH-016, TC-DASH-017, TC-MIG-014 |
| FR-DASH-05#1 | matches the per-category per-month totals of the legacy sheet for migrated 2026 data (links FR-MIG-02). | F | TC-DASH-017, TC-MIG-014 |
| **FR-DASH-06** | Unclassified indicator | F | TC-DASH-018, TC-DASH-019, TC-RUL-019 |
| FR-DASH-06#1 | count equals the number of transactions with category "unclassified" in the period. | F | TC-DASH-018, TC-DASH-019, TC-RUL-019 |
| **FR-DASH-07** | Charity widget | F | TC-CHR-020, TC-CHR-035, TC-CHR-036, TC-DASH-020 |
| **FR-DASH-08** | Date basis in the dashboard | F | TC-DASH-021, TC-DASH-022, TC-DATE-011 |
| FR-DASH-08#1 | the active date basis is visible next to the period selector in every dashboard view. | F | TC-DASH-021 |
| **FR-DASH-09** | Basic charts (V1; split accepted, D-030) | F | TC-DASH-024, TC-DASH-025, TC-DASH-026, TC-DASH-027, TC-DASH-028, TC-I18N-003, TC-PLAT-004 |
| FR-DASH-09#1 | every chart value equals the corresponding table total for the same filters and date basis. | F | TC-DASH-024, TC-DASH-025 |
| FR-DASH-09#2 | charts respond to the dashboard filters (FR-DASH-03) and the date basis (FR-DASH-08); internal transfers ar... | F | TC-DASH-027 |
| FR-DASH-09#3 | each chart shows exact values on hover/focus and has a text/table equivalent, so it is readable without col... | F | TC-DASH-028, TC-I18N-003, TC-PLAT-004 |
| **FR-DASH-10** | Cash-flow view (V1, minimal; accepted, D-031) | F | TC-DASH-022, TC-DASH-029, TC-DASH-030 |
| FR-DASH-10#1 | with invented data, a salary received on 31 March and given the effective date 1 April appears in April's i... | F | TC-DASH-022, TC-DASH-029 |
| FR-DASH-10#2 | internal transfers are excluded (FR-CAT-04) and refunds are netted (D-018). | F | TC-DASH-030 |
| **FR-IMP-01** | File upload | F | TC-ID-023, TC-IMP-001, TC-IMP-002, TC-IMP-003, TC-IMP-015 |
| FR-IMP-01#1 | both formats are accepted for every provider; unsupported types are rejected with a clear message and no da... | F | TC-ID-023, TC-IMP-001, TC-IMP-002, TC-IMP-003, TC-IMP-015 |
| **FR-IMP-02** | Provider selection | F | TC-IMP-004, TC-IMP-005, TC-IMP-006, TC-IMP-033, TC-NEG-009 |
| FR-IMP-02#1 | upload cannot proceed without a confirmed provider; if auto-detect is wrong the user can change it before i... | F | TC-IMP-004, TC-IMP-005, TC-IMP-006, TC-IMP-033 |
| **FR-IMP-03** | Per-provider template | F | TC-ID-030, TC-IMP-007, TC-IMP-008, TC-IMP-009, TC-IMP-010, TC-IMP-011, TC-IMP-012, TC-IMP-013, TC-IMP-014, TC-IMP-015, TC-NEG-005, TC-NEG-006, TC-NEG-007 |
| FR-IMP-03#1 | a trimmed sample file per provider imports into the unified format with correct date, amount sign/type and... | F | TC-ID-030, TC-IMP-007, TC-IMP-008, TC-IMP-009, TC-IMP-010, TC-IMP-011, TC-IMP-012, TC-IMP-013, TC-IMP-014, TC-IMP-015, TC-NEG-005, TC-NEG-006, TC-NEG-007 |
| **FR-IMP-04** | Templates are editable data | F | TC-IMP-057, TC-IMP-058, TC-MGT-003 |
| FR-IMP-04#1 | changing a column mapping affects the next import only; past data is unchanged. | F | TC-IMP-057, TC-MGT-003 |
| **FR-IMP-05** | Preview before commit | F | TC-IMP-028, TC-IMP-051, TC-IMP-053, TC-NEG-001, TC-NEG-018 |
| FR-IMP-05#1 | nothing is written to the ledger until the user confirms; cancel leaves the ledger unchanged. | F | TC-IMP-028, TC-IMP-051, TC-IMP-053, TC-NEG-018 |
| **FR-IMP-06** | Dedupe | F | TC-DATE-010, TC-ID-001, TC-ID-002, TC-ID-035, TC-IMP-016, TC-IMP-017, TC-IMP-018, TC-IMP-021, TC-IMP-022, TC-IMP-023, TC-IMP-024, TC-IMP-039, TC-NEG-010 |
| FR-IMP-06#1 | importing the same file twice adds zero rows the second time; importing two overlapping files adds only the... | F | TC-ID-001, TC-ID-002, TC-IMP-016, TC-IMP-017, TC-IMP-039, TC-NEG-010 |
| FR-IMP-06#2 | two genuinely distinct rows with identical date, amount and description within one file are both kept (see... | F | TC-ID-035, TC-IMP-018 |
| FR-IMP-06#3 | a row detected as a duplicate is skipped and the existing record is left completely untouched: its category... | F | TC-IMP-021 |
| FR-IMP-06#4 | a duplicate whose existing record was manually classified, or was left "unclassified" by the early payment-... | F | TC-IMP-021, TC-IMP-022 |
| FR-IMP-06#5 | the import report lists the number of duplicates skipped (and, per row, the matching existing transaction I... | F | TC-IMP-023 |
| FR-IMP-06#6 | a skipped duplicate keeps its effective date and approval state unchanged. | F | TC-DATE-010, TC-IMP-024 |
| **FR-IMP-12** | Deterministic transaction ID | F | TC-DATE-003, TC-HIST-009, TC-ID-001, TC-ID-002, TC-ID-003, TC-ID-004, TC-ID-005, TC-ID-006, TC-ID-007, TC-ID-008, TC-ID-009, TC-ID-010, TC-ID-011, TC-ID-012, TC-ID-013, TC-ID-014, TC-ID-015, TC-ID-016, TC-ID-017, TC-ID-019, TC-ID-020, TC-ID-021, TC-ID-022, TC-ID-023, TC-ID-024, TC-ID-025, TC-ID-026, TC-ID-027, TC-ID-028, TC-ID-029, TC-ID-030, TC-ID-031, TC-ID-032, TC-ID-033, TC-ID-034, TC-ID-035, TC-IMP-016, TC-IMP-018, TC-IMP-019, TC-IMP-020, TC-IMP-029, TC-IMP-039, TC-MIG-011, TC-MIG-021, TC-NEG-010, TC-NEG-011 |
| FR-IMP-12#1 | importing the same transaction again (same file, an overlapping file, or a later export) always produces th... | F | TC-ID-001, TC-ID-002, TC-ID-008, TC-ID-009, TC-ID-010, TC-ID-011, TC-ID-019, TC-ID-025, TC-ID-027, TC-ID-034, TC-IMP-016, TC-IMP-039, TC-MIG-011, TC-NEG-010, TC-NEG-011 |
| FR-IMP-12#2 | two genuinely different transactions never share an ID, including two with identical amount, merchant and d... | F | TC-ID-004, TC-ID-012, TC-ID-015, TC-ID-016, TC-ID-017, TC-ID-022, TC-ID-030, TC-ID-031, TC-ID-032, TC-ID-035, TC-IMP-018 |
| FR-IMP-12#3 | the ID of a transaction is identical whatever the file name, the order of rows in the file, the order of im... | F | TC-DATE-003, TC-ID-003, TC-ID-010, TC-ID-013, TC-ID-014, TC-ID-021, TC-ID-023, TC-ID-029, TC-MIG-021 |
| FR-IMP-12#4 | a file containing two identical rows adds two transactions; re-importing that file adds none. | F | TC-HIST-009, TC-ID-004, TC-ID-005, TC-ID-024, TC-IMP-018, TC-IMP-029 |
| FR-IMP-12#5 | a later overlapping file containing only one of the two identical rows adds none. | F | TC-ID-006, TC-IMP-019 |
| FR-IMP-12#6 | a file containing three identical rows imported after a file with two of them adds exactly one transaction. | F | TC-ID-007, TC-ID-033, TC-IMP-020 |
| FR-IMP-12#7 | the algorithm is documented, and automated tests with fixed inputs assert fixed expected IDs, so that any c... | F | TC-ID-020, TC-ID-026 |
| **FR-IMP-13** | Undo an import | F | TC-APR-019, TC-HIST-005, TC-HIST-006, TC-HIST-007, TC-HIST-008, TC-HIST-009, TC-HIST-010, TC-HIST-011, TC-HIST-012, TC-HIST-013, TC-HIST-014, TC-HIST-015, TC-HIST-016, TC-HIST-017, TC-HIST-018, TC-HIST-020, TC-HIST-021, TC-ID-024, TC-NEG-015 |
| FR-IMP-13#1 | the warning lists each manually modified row of the batch individually (not only a count), plus the total n... | F | TC-HIST-006, TC-HIST-017, TC-HIST-018 |
| FR-IMP-13#2 | nothing is removed without explicit confirmation; cancelling leaves the ledger unchanged. | F | TC-HIST-007, TC-NEG-015 |
| FR-IMP-13#3 | after the undo, none of the batch's transactions remain, and the batch is marked "undone" in the import his... | F | TC-HIST-008, TC-HIST-013, TC-HIST-014, TC-HIST-016, TC-HIST-020 |
| FR-IMP-13#4 | re-importing the correct file afterwards works normally: its rows are treated as new, and nothing is skippe... | F | TC-HIST-009, TC-ID-024 |
| FR-IMP-13#5 | undo affects only the chosen batch; transactions of other batches are untouched. | F | TC-HIST-010, TC-HIST-015 |
| FR-IMP-13#6 | the warning also lists individually which rows of the batch are approved (FR-APR-01); approved rows are rem... | F | TC-APR-019, TC-HIST-006, TC-HIST-021 |
| FR-IMP-13#7 | the undo screen offers a text field for the reason for the cancellation; the reason is optional and is stor... | F | TC-HIST-011 |
| FR-IMP-13#8 | after the undo, the batch's history entry remains, marked "undone", and keeps its file name, start/end date... | F | TC-HIST-012 |
| FR-IMP-13#9 | the undone entry's reason is visible in the import history and the history stays filterable and sortable by... | F | TC-HIST-005, TC-HIST-011 |
| **FR-IMP-14** | Classifying bank credits | F | TC-CAT-013, TC-IMP-040, TC-IMP-041, TC-IMP-042, TC-IMP-043, TC-IMP-044, TC-IMP-045, TC-IMP-046, TC-IMP-048, TC-MIG-015, TC-RUL-014 |
| FR-IMP-14#1 | a bank credit with "זיכוי" in the description and no other rule match is stored as a refund (type expense,... | C | TC-IMP-041, TC-IMP-045 |
| FR-IMP-14#2 | a bank credit described only as "זכות" with no "זיכוי" wording and no expense-side rule match is stored as... | F | TC-IMP-042, TC-IMP-046 |
| FR-IMP-14#3 | a bank credit with no "זיכוי" wording that a rule or the user classifies into an expense-side category is s... | F | TC-CAT-013, TC-IMP-043 |
| FR-IMP-14#4 | a card credit is stored as a refund. | F | TC-IMP-040 |
| FR-IMP-14#5 | a credit that no rule resolves lands in "unclassified" for manual handling and follows the user's choice (i... | F | TC-IMP-044 |
| **FR-IMP-07** | Classification on import | F | TC-IMP-013, TC-IMP-021, TC-IMP-025, TC-IMP-026, TC-IMP-027, TC-RUL-006 |
| FR-IMP-07#1 | every newly added row ends with a category and a flag value. | F | TC-IMP-025, TC-IMP-027 |
| FR-IMP-07#2 | the classification step runs only on the set of newly added rows; skipped duplicates are not passed to it. | F | TC-IMP-021, TC-IMP-025 |
| FR-IMP-07#3 | a new row that matches no rule is stored with category "unclassified"; no category is guessed or suggested... | F | TC-IMP-013, TC-IMP-026, TC-RUL-006 |
| **FR-IMP-08** | Unified row | F | TC-APR-001, TC-DASH-003, TC-IMP-010, TC-IMP-027, TC-IMP-034, TC-IMP-035, TC-IMP-036, TC-IMP-037, TC-IMP-038, TC-IMP-040, TC-IMP-047, TC-MIG-018, TC-NEG-003, TC-NEG-004, TC-NEG-008 |
| FR-IMP-08#1 | no stored row has a negative amount or a missing field in this list (notes may be empty; the import-batch r... | F | TC-IMP-010, TC-IMP-027, TC-IMP-034, TC-IMP-035, TC-MIG-018, TC-NEG-003, TC-NEG-004 |
| FR-IMP-08#2 | a credit row that refunds an expense (for example a card credit, or a bank credit classified as an expense-... | F | TC-DASH-003, TC-IMP-038, TC-IMP-040, TC-IMP-047 |
| FR-IMP-08#3 | every stored row can be traced to the import batch that created it. | F | TC-IMP-036, TC-MIG-018 |
| FR-IMP-08#4 | a newly imported row has no effective date (empty) and is unapproved. | F | TC-APR-001, TC-IMP-037 |
| **FR-IMP-09** | Error handling | F | TC-IMP-030, TC-IMP-031, TC-IMP-032, TC-IMP-033, TC-NEG-001, TC-NEG-002, TC-NEG-009 |
| FR-IMP-09#1 | the import summary lists all skipped rows; the valid rows are still importable after the user confirms. | F | TC-IMP-030, TC-IMP-031, TC-IMP-032, TC-IMP-033 |
| **FR-IMP-10** | Import history | F | TC-HIST-001, TC-HIST-002, TC-HIST-003, TC-HIST-004, TC-HIST-012, TC-HIST-016, TC-HIST-019, TC-HIST-022, TC-IMP-036, TC-IMP-054, TC-IMP-055, TC-SEC-010 |
| FR-IMP-10#1 | history lists every committed import with those fields. | F | TC-HIST-001, TC-HIST-016 |
| FR-IMP-10#2 | selecting a batch lists the transactions that carry its batch reference. | F | TC-HIST-002, TC-IMP-036 |
| FR-IMP-10#3 | a batch that has been undone is marked "undone" in the history, keeps all its metadata and shows the reason... | F | TC-HIST-012, TC-HIST-022 |
| FR-IMP-10#4 | each history entry shows the file name, the earliest and latest transaction date found in the file, and the... | F | TC-HIST-001, TC-HIST-004 |
| FR-IMP-10#5 | each history entry shows the first and the last transaction of the file in full as parsed from the file (da... | F | TC-HIST-003 |
| FR-IMP-10#6 | only the fields listed above are kept from the file; no other row, no raw file content and no file copy is... | F | TC-IMP-055 |
| FR-IMP-10#7 | the file name is stored only in the import history record and never appears in logs or error messages (file... | F | TC-HIST-019, TC-IMP-054, TC-SEC-010 |
| **FR-IMP-11** | No retention of uploaded files | F | TC-AUD-005, TC-BAK-004, TC-HIST-019, TC-IMP-050, TC-IMP-051, TC-IMP-052, TC-IMP-053, TC-IMP-054, TC-IMP-056, TC-NEG-018, TC-SEC-009, TC-SEC-010 |
| FR-IMP-11#1 | after import, cancel or failure, no copy of the uploaded file exists in application storage, backups of app... | F | TC-BAK-004, TC-IMP-050, TC-IMP-051, TC-IMP-052, TC-IMP-056 |
| FR-IMP-11#2 | the only data derived from a file that is kept is the transactions imported and the metadata fields of FR-I... | F | TC-IMP-050 |
| FR-IMP-11#3 | logs and error messages never contain file contents or the file name, only row numbers and reasons. | F | TC-AUD-005, TC-HIST-019, TC-IMP-054, TC-SEC-009, TC-SEC-010 |
| FR-IMP-11#4 | a failed or abandoned upload leaves no residue after the transient step times out. | F | TC-IMP-053, TC-NEG-018 |
| **FR-CAT-01** | Two-level categories | F | TC-CAT-001, TC-CAT-013, TC-CAT-014 |
| FR-CAT-01#1 | a sub category belongs to exactly one parent; every transaction references an existing sub category. | F | TC-CAT-001 |
| **FR-CAT-02** | Sub-to-parent mapping | F | TC-CAT-003 |
| FR-CAT-02#1 | re-parenting a sub category updates dashboard grouping for all its transactions. | F | TC-CAT-003 |
| **FR-CAT-03** | Reserved categories | F | TC-CAT-005, TC-CAT-012, TC-NEG-015 |
| FR-CAT-03#1 | attempts to delete them are refused with a message. | F | TC-CAT-005, TC-NEG-015 |
| **FR-CAT-04** | Internal transfers | F | TC-CAT-006, TC-CAT-007, TC-CAT-008, TC-CAT-009, TC-CHR-004, TC-DASH-004 |
| FR-CAT-04#1 | for a test set with a card-bill debit and its itemized card transactions, totals count only the itemized tr... | F | TC-CAT-006, TC-CAT-008, TC-DASH-004 |
| **FR-CAT-05** | Safe delete | F | TC-APR-021, TC-CAT-010, TC-CAT-011, TC-NEG-019 |
| FR-CAT-05#1 | the user is told how many transactions/rules use it and can reassign them in one step. | F | TC-APR-021, TC-CAT-010, TC-NEG-019 |
| **FR-RUL-01** | Rule structure | F | TC-IMP-045, TC-IMP-046, TC-RUL-005 |
| FR-RUL-01#1 | an income transaction is only matched against income rules and an expense only against expense rules. | F | TC-IMP-045, TC-IMP-046, TC-RUL-005 |
| **FR-RUL-02** | Matching | F | TC-IMP-026, TC-NEG-013, TC-RUL-001, TC-RUL-002, TC-RUL-003, TC-RUL-004, TC-RUL-006, TC-RUL-009, TC-RUL-012, TC-RUL-036 |
| FR-RUL-02#1 | with rules [A: "shop", B: "shop x"] a description "SHOP X ltd" gets A's category; reordering B above A chan... | F | TC-RUL-001, TC-RUL-002 |
| FR-RUL-02#2 | a transaction that matches no rule is classified "unclassified" automatically; there is no guessing at this... | F | TC-IMP-026, TC-RUL-006 |
| **FR-RUL-03** | Rule editing | F | TC-MGT-002, TC-NEG-014, TC-NEG-019, TC-RUL-002, TC-RUL-007, TC-RUL-008, TC-RUL-013, TC-RUL-033 |
| FR-RUL-03#1 | saved order is exactly what the user set and is used on the next classification run. | F | TC-RUL-002, TC-RUL-007 |
| **FR-RUL-04** | Payment-app rule | F | TC-RUL-010, TC-RUL-011, TC-RUL-012, TC-RUL-013, TC-RUL-014 |
| FR-RUL-04#1 | a description matching both this rule and a later keyword rule is "unclassified". | F | TC-RUL-010, TC-RUL-011 |
| **FR-RUL-05** | Manual classification sticks | F | TC-IMP-021, TC-IMP-022, TC-NEG-016, TC-RUL-015, TC-RUL-016, TC-RUL-017, TC-RUL-027, TC-RUL-032 |
| FR-RUL-05#1 | after a manual change, re-importing an overlapping file and re-applying all rules leave that transaction un... | F | TC-RUL-015 |
| FR-RUL-05#2 | re-importing a file that contains a manually classified transaction (category, flag or notes set by the use... | F | TC-IMP-021, TC-RUL-016 |
| FR-RUL-05#3 | re-importing a file that contains a transaction matched by the early "bit"/"paybox" rule and since classifi... | F | TC-IMP-022 |
| FR-RUL-05#4 | user-entered notes are never overwritten by an import or a rule run. | F | TC-NEG-016, TC-RUL-017 |
| FR-RUL-05#5 | explicit user overrides of any automatic classification are covered by FR-RUL-11. | F | TC-RUL-027 |
| **FR-RUL-06** | Unclassified work queue | F | TC-DASH-018, TC-DASH-019, TC-RUL-018, TC-RUL-019, TC-RUL-020, TC-RUL-021 |
| FR-RUL-06#1 | assigning a category removes the row from the queue immediately; the queue count matches FR-DASH-06. | F | TC-DASH-018, TC-DASH-019, TC-RUL-019 |
| FR-RUL-06#2 | assigning a category from the queue (single or bulk) never asks for a reason (D-039). | F | TC-RUL-021 |
| **FR-RUL-07** | Create rule from a manual fix | F | TC-RUL-022 |
| FR-RUL-07#1 | a created rule appears in the rules list at the chosen position. | F | TC-RUL-022 |
| **FR-RUL-08** | Retroactive correction per transaction | F | TC-CHR-038, TC-DASH-033, TC-MGT-005, TC-RUL-023 |
| FR-RUL-08#1 | change is saved, marked manual, and reflected in the dashboard and charity figures. | F | TC-CHR-038, TC-DASH-033, TC-RUL-023 |
| **FR-RUL-09** | Re-apply rules to selection | F | TC-MGT-005, TC-RUL-024, TC-RUL-025 |
| FR-RUL-09#1 | result summary shows how many were changed, unchanged and skipped as manual; no manual transaction changes. | F | TC-RUL-024 |
| **FR-RUL-10** | Rule preview | F | TC-MGT-005, TC-RUL-024, TC-RUL-026 |
| FR-RUL-10#1 | preview count equals the number actually changed on confirm. | F | TC-RUL-024, TC-RUL-026 |
| **FR-RUL-11** | Manual override of any automatic category | F | TC-APR-015, TC-HIST-018, TC-NEG-012, TC-NEG-016, TC-RUL-015, TC-RUL-021, TC-RUL-027, TC-RUL-028, TC-RUL-029, TC-RUL-030, TC-RUL-031, TC-RUL-032 |
| FR-RUL-11#1 | a user can change the category and flag of any single transaction regardless of how it was classified; the... | F | TC-RUL-027, TC-RUL-032 |
| FR-RUL-11#2 | a manual override is never overwritten by a later import, rule edit, re-apply or any other automatic proces... | F | TC-RUL-015 |
| FR-RUL-11#3 | the user can clear the manual mark of a transaction; its classification then follows the current rules agai... | F | TC-HIST-018, TC-RUL-031 |
| FR-RUL-11#4 | an override of an approved transaction follows FR-APR-06. | F | TC-APR-015, TC-RUL-027 |
| FR-RUL-11#5 | when the user overrides an automatic category, a reason field is offered; it is optional (רשות) and the ove... | F | TC-RUL-028 |
| FR-RUL-11#6 | no reason is asked for when the previous category is "unclassified": assigning a category to an unclassifie... | F | TC-RUL-021, TC-RUL-029 |
| FR-RUL-11#7 | a reason, when given, is stored with the audit entry (NFR-AUD-01) and shown with the transaction's classifi... | F | TC-RUL-030 |
| **FR-CHR-01** | Flag | F | TC-CHR-002, TC-CHR-003, TC-CHR-006, TC-CHR-038 |
| FR-CHR-01#1 | flag is stored per transaction and set by rule or manually; unflagged transactions never enter the base. | F | TC-CHR-002, TC-CHR-003, TC-CHR-006, TC-CHR-038 |
| **FR-CHR-02** | Base and ma'aser | F | TC-CHR-001, TC-CHR-004, TC-CHR-005, TC-CHR-006, TC-CHR-024, TC-CHR-027, TC-CHR-028, TC-CHR-034, TC-CHR-036, TC-IMP-048, TC-NEG-006 |
| FR-CHR-02#1 | with invented data of flagged income 10,000 and flagged expenses 2,000, base = 8,000 and ma'aser due = 800;... | F | TC-CHR-001, TC-CHR-004 |
| FR-CHR-02#2 | a refund of a flagged expense reduces the flagged expenses deducted from the base (net flagged expenses); w... | F | TC-CHR-005, TC-CHR-006, TC-CHR-028, TC-IMP-048 |
| **FR-CHR-03** | Extra percentage | F | TC-CHR-001, TC-CHR-012, TC-CHR-013, TC-CHR-024, TC-CHR-032 |
| FR-CHR-03#1 | with the invented base of 8,000 and extra = 10, extra due = 800 and total required = 1,600 (20% of the base). | F | TC-CHR-001 |
| FR-CHR-03#2 | changing the percentage in settings changes extra due and total required; the value applies to all periods... | F | TC-CHR-012 |
| FR-CHR-03#3 | because changing the percentage recalculates every period, the system shows a preview of the effect on past... | F | TC-CHR-012, TC-CHR-013 |
| **FR-CHR-04** | Required, donated, remaining | F | TC-CHR-008, TC-CHR-009, TC-CHR-010, TC-CHR-024, TC-CHR-033, TC-DASH-020 |
| FR-CHR-04#1 | with invented figures total required 1,600 and donated 300, remaining = 1,300. | F | TC-CHR-008, TC-CHR-033 |
| FR-CHR-04#2 | when donated exceeds required, remaining is shown as a negative/"overpaid" amount. | F | TC-CHR-009 |
| FR-CHR-04#3 | the ma'aser and extra portions, when displayed, sum to the total required; donated is never displayed per p... | F | TC-CHR-010, TC-CHR-024 |
| **FR-CHR-05** | Donated is computed | F | TC-CHR-007, TC-CHR-029, TC-CHR-030, TC-CHR-031, TC-IMP-048, TC-RUL-023 |
| FR-CHR-05#1 | reclassifying a transaction into/out of the charity category changes donated accordingly. | F | TC-CHR-030, TC-RUL-023 |
| FR-CHR-05#2 | with invented donations of 300 and a refund of 100 in the charity category, donated = 200. | F | TC-CHR-007, TC-IMP-048 |
| **FR-CHR-06** | (withdrawn) Allocation of donations | F | TC-CHR-011 |
| FR-CHR-06#1 | no screen, calculation or setting allocates donations between ma'aser and extra. | F | TC-CHR-011 |
| **FR-CHR-07** | Flags are rule-level | F | TC-RUL-034 |
| FR-CHR-07#1 | two rules in the same category can have different flags and both are honored. | F | TC-RUL-034 |
| **FR-CHR-08** | Charity period | F | TC-CHR-014, TC-CHR-015, TC-CHR-016, TC-CHR-025, TC-CHR-035, TC-DATE-017, TC-NEG-020 |
| FR-CHR-08#1 | required and donated both use the same period. | F | TC-CHR-014 |
| FR-CHR-08#2 | the year runs 1 January to 31 December. | F | TC-CHR-015 |
| FR-CHR-08#3 | charity period assignment uses the transaction's original date, never the effective date (FR-DATE-06, D-041). | F | TC-CHR-016, TC-DATE-017 |
| **FR-CHR-09** | Drill-down | F | TC-CHR-017 |
| FR-CHR-09#1 | the list totals equal the displayed figures. | F | TC-CHR-017 |
| **FR-CHR-10** | Cumulative carry-over balance | F | TC-CHR-018, TC-CHR-019, TC-CHR-020, TC-CHR-021, TC-CHR-022, TC-CHR-023, TC-CHR-025, TC-CHR-026, TC-CHR-033, TC-CHR-037, TC-DASH-020, TC-DASH-026 |
| FR-CHR-10#1 | with invented figures, year A required 1,600 and donated 1,000, and year B required 1,000 and donated 1,000... | F | TC-CHR-018, TC-CHR-025, TC-CHR-033, TC-CHR-037 |
| FR-CHR-10#2 | an overpayment in one month reduces the remaining-to-donate of following months and years. | F | TC-CHR-019 |
| FR-CHR-10#3 | the dashboard shows both the period figures and the running balance carried in from before the period. | F | TC-CHR-020, TC-DASH-020 |
| FR-CHR-10#4 | the carried balance is derived from the ledger (no manual balance edits), except for an optional manual ope... | F | TC-CHR-021, TC-CHR-023 |
| FR-CHR-10#5 | setting an opening charity balance changes the running balance of every later period by exactly that amount. | F | TC-CHR-022 |
| **FR-MGT-01** | Categories | F | TC-CAT-002, TC-MGT-001 |
| FR-MGT-01#1 | changes take effect in the dashboard without a restart or redeploy. | F | TC-CAT-002, TC-MGT-001 |
| **FR-MGT-02** | Rules | F | TC-MGT-002, TC-RUL-007, TC-RUL-035 |
| FR-MGT-02#1 | finding a rule by keyword returns all rules containing it. | F | TC-MGT-002, TC-RUL-035 |
| **FR-MGT-03** | Provider templates | F | TC-IMP-057, TC-IMP-058, TC-MGT-003 |
| **FR-MGT-04** | Settings | F | TC-MGT-004 |
| FR-MGT-04#1 | each setting persists across sessions. | F | TC-MGT-004 |
| **FR-MGT-05** | Retroactive correction tools | F | TC-MGT-005 |
| **FR-MGT-06** | Change safety | F | TC-CAT-011, TC-MGT-006, TC-MGT-007 |
| FR-MGT-06#1 | confirming dialog shows the number of affected rows/rules. | F | TC-CAT-011, TC-MGT-006 |
| **FR-MIG-01** | Import 2026 history | F | TC-MIG-001, TC-MIG-002, TC-MIG-003, TC-MIG-004, TC-MIG-015, TC-MIG-017, TC-MIG-019, TC-MIG-020 |
| FR-MIG-01#1 | transaction count and date range match the source. | F | TC-MIG-001, TC-MIG-017, TC-MIG-019, TC-MIG-020 |
| FR-MIG-01#2 | migration transfers the data as it is: each transaction keeps the classification it has in the sheet, and t... | F | TC-MIG-002, TC-MIG-003 |
| FR-MIG-01#3 | history is not reclassified; the bank-credit rule of FR-IMP-14 applies to new imports going forward only. | F | TC-MIG-002, TC-MIG-015 |
| FR-MIG-01#4 | migrated classified transactions arrive approved; transactions that are unclassified in the sheet arrive un... | F | TC-MIG-004 |
| **FR-MIG-02** | Totals reconciliation | F | TC-DATE-016, TC-MIG-005, TC-MIG-006, TC-MIG-007, TC-MIG-014, TC-MIG-017 |
| FR-MIG-02#1 | a reconciliation report shows source vs migrated totals per category and month with zero differences, or li... | F | TC-MIG-005, TC-MIG-006, TC-MIG-014, TC-MIG-017 |
| FR-MIG-02#2 | the reconciliation always compares on the original-date basis, regardless of the user's date-basis selectio... | F | TC-DATE-016, TC-MIG-007 |
| **FR-MIG-03** | Rules and mapping migration | F | TC-MIG-008, TC-MIG-009, TC-MIG-010 |
| FR-MIG-03#1 | classifying a set of source descriptions with the migrated rules gives the same category as the source for... | F | TC-MIG-008, TC-MIG-009 |
| FR-MIG-03#2 | rules and the sub-to-parent mapping migrate as they are, apart from the agreed clean-up of exact duplicates... | F | TC-MIG-008, TC-MIG-010 |
| **FR-MIG-06** | (withdrawn) Refund rules migrate as refunds | F | TC-MIG-016 |
| FR-MIG-06#1 | migration produces no per-rule refund/income verdicts, no special report listing of such rules, and no refu... | F | TC-MIG-016 |
| **FR-MIG-04** | Migration dedupe | F | TC-ID-011, TC-MIG-011, TC-MIG-021 |
| FR-MIG-04#1 | importing a 2026 provider file after migration adds only rows not already present. | F | TC-ID-011, TC-MIG-011, TC-MIG-021 |
| **FR-MIG-05** | Re-runnable safely | F | TC-MIG-012, TC-MIG-013 |
| FR-MIG-05#1 | second run adds zero rows. | F | TC-MIG-012, TC-MIG-013 |
| **FR-SET-01** | Language setting | F | TC-SET-001, TC-SET-002 |
| FR-SET-01#1 | adding a second language requires no change to feature logic. | F | TC-SET-001, TC-SET-002 |
| **FR-SET-02** | Direction | F | TC-I18N-001, TC-I18N-002, TC-I18N-003, TC-I18N-005, TC-I18N-007, TC-NEG-017, TC-SET-003, TC-XC-014 |
| FR-SET-02#1 | with direction switched, layout mirrors and tables/columns/icons remain correct. | F | TC-I18N-001, TC-I18N-002, TC-I18N-003, TC-I18N-005, TC-NEG-017, TC-SET-003, TC-XC-014 |
| **FR-SET-03** | Number, date and currency formatting | F | TC-I18N-004, TC-I18N-006, TC-IMP-012, TC-SET-004 |
| FR-SET-03#1 | dates display per locale; amounts show consistent decimals. | F | TC-I18N-004, TC-I18N-006, TC-SET-004 |
| **FR-SET-04** | Mixed-direction text | F | TC-I18N-004, TC-NEG-003, TC-SET-005 |
| FR-SET-04#1 | sample mixed descriptions render with correct order. | F | TC-I18N-004, TC-NEG-003, TC-SET-005 |
| **FR-SET-06** | Optional opening balances | F | TC-CHR-022, TC-CHR-023, TC-MGT-008, TC-SET-006, TC-SET-007 |
| FR-SET-06#1 | the opening balances cover both per-account balances and the opening charity balance; all default to zero a... | F | TC-CHR-022, TC-CHR-023, TC-SET-006 |
| FR-SET-06#2 | with no setting, every account's opening balance is zero and nothing in V1 depends on it. | F | TC-SET-006 |
| FR-SET-06#3 | an opening balance can be set and edited per bank account and per card and persists. | F | TC-MGT-008, TC-SET-006 |
| FR-SET-06#4 | opening balances never alter income/expense totals, category totals or the charity base. | F | TC-SET-007 |
| **FR-SET-05** | Settings are data | F | TC-MGT-004, TC-SET-008 |
| **FR-DATE-01** | Original and effective date | F | TC-DATE-001, TC-DATE-002, TC-DATE-003, TC-DATE-004, TC-DATE-005, TC-DATE-019, TC-DATE-020, TC-DATE-021, TC-I18N-006, TC-NEG-015 |
| FR-DATE-01#1 | setting an effective date leaves the original date unchanged; clearing it restores the original as the date... | F | TC-DATE-001, TC-DATE-002 |
| FR-DATE-01#2 | the original date field cannot be edited by the user. | F | TC-DATE-003, TC-NEG-015 |
| FR-DATE-01#3 | with invented data, a salary dated 31 March with effective date 1 April keeps 31 March as its original date. | F | TC-DATE-001 |
| FR-DATE-01#4 | setting or clearing an effective date changes no amount, category, flag or ID. | F | TC-DATE-004 |
| FR-DATE-01#5 | when the user sets or changes an effective date, a field to enter the reason for the change is offered; the... | F | TC-DATE-005 |
| **FR-DATE-02** | Both dates visible and distinguished | F | TC-DATE-006, TC-DATE-007, TC-DATE-008 |
| FR-DATE-02#1 | a row with an override shows both dates with a visible text marker (not color alone) that identifies the ef... | F | TC-DATE-006 |
| FR-DATE-02#2 | a row without an override shows no override marker. | F | TC-DATE-007 |
| FR-DATE-02#3 | wherever an effective date appears, it is labelled as an effective date and the original date of the same t... | F | TC-DATE-006 |
| FR-DATE-02#4 | the reason entered for the effective date is shown next to the two dates (for example in the row or its det... | F | TC-DATE-008 |
| **FR-DATE-03** | Identity uses the original date only | F | TC-DATE-004, TC-DATE-009, TC-DATE-010, TC-ID-018, TC-IMP-024 |
| FR-DATE-03#1 | setting, changing or clearing an effective date never changes the transaction's ID. | F | TC-DATE-004, TC-DATE-009, TC-ID-018 |
| FR-DATE-03#2 | re-importing a file that contains an overridden transaction skips it as a duplicate and leaves the override... | F | TC-DATE-010, TC-ID-018, TC-IMP-024 |
| **FR-DATE-04** | Date-basis selector | F | TC-DASH-021, TC-DASH-022, TC-DASH-023, TC-DASH-029, TC-DATE-011, TC-DATE-012, TC-DATE-013, TC-DATE-014, TC-XC-008 |
| FR-DATE-04#1 | with basis = effective, the period filter, sort by date and group by month use the effective date; with bas... | F | TC-DASH-022, TC-DATE-012, TC-XC-008 |
| FR-DATE-04#2 | the selector is available wherever a date filter, date sort or month grouping exists, and the active basis... | F | TC-DASH-021, TC-DATE-011 |
| FR-DATE-04#3 | over a period that contains both dates of every overridden transaction, totals are identical under both bas... | F | TC-DASH-023, TC-DATE-014 |
| **FR-DATE-05** | Month-by-category matrix and legacy reconciliation under each basis | F | TC-DATE-015, TC-DATE-016, TC-MIG-007 |
| FR-DATE-05#1 | with basis = effective, a transaction with an override appears in the matrix column of its effective month. | F | TC-DATE-015 |
| FR-DATE-05#2 | the reconciliation report gives the same result whatever the user's current date-basis selection and ignore... | F | TC-DATE-016, TC-MIG-007 |
| **FR-DATE-06** | Charity uses the original date | F | TC-CHR-016, TC-DATE-017 |
| FR-DATE-06#1 | a transaction dated 31 December with an effective date in January counts in the December/year-end charity p... | F | TC-CHR-016, TC-DATE-017 |
| **FR-DATE-07** | Traceability | F | TC-AUD-002, TC-DATE-005, TC-DATE-018 |
| FR-DATE-07#1 | the previous effective date is visible after a change. | F | TC-DATE-018 |
| FR-DATE-07#2 | the reason given when the effective date was set or changed is stored with the audit entry and visible afte... | F | TC-DATE-005, TC-DATE-018 |
| **FR-APR-01** | Approved state | F | TC-APR-001, TC-APR-002, TC-APR-003, TC-APR-016, TC-APR-023, TC-IMP-037, TC-NEG-015 |
| FR-APR-01#1 | a newly imported row is unapproved. | F | TC-APR-001, TC-IMP-037 |
| FR-APR-01#2 | the approval state is shown on every transaction list and is filterable and sortable (FR-XC-01). | F | TC-APR-002 |
| FR-APR-01#3 | an attempt to approve an "unclassified" transaction is refused with a message. | F | TC-APR-003, TC-APR-016, TC-NEG-015 |
| **FR-APR-02** | How a transaction becomes approved | F | TC-APR-004, TC-APR-005, TC-APR-006, TC-APR-023, TC-APR-024 |
| FR-APR-02#1 | a bulk approval shows how many transactions will be approved and how many are skipped because they are uncl... | F | TC-APR-005 |
| FR-APR-02#2 | skipped unclassified rows do not block the approval of the rest of the scope. | F | TC-APR-006 |
| **FR-APR-03** | Default protection | F | TC-APR-007, TC-APR-008, TC-APR-009, TC-APR-021, TC-APR-022, TC-CAT-003, TC-CAT-004, TC-CAT-015, TC-MGT-006, TC-NEG-015, TC-RUL-033 |
| FR-APR-03#1 | after editing a rule and re-applying rules to a selection containing approved and unapproved rows, only una... | F | TC-APR-007, TC-RUL-033 |
| FR-APR-03#2 | after a sub category is re-parented, approved transactions keep the parent category stored on them, and una... | F | TC-APR-008, TC-CAT-003, TC-CAT-004 |
| FR-APR-03#3 | no automatic process changes the category, parent category or flag of an approved transaction. | F | TC-APR-007, TC-APR-009, TC-APR-022, TC-NEG-015 |
| **FR-APR-04** | Explicit application to approved history | F | TC-APR-010, TC-APR-011, TC-APR-012, TC-CAT-016 |
| FR-APR-04#1 | without the explicit option no approved transaction changes. | F | TC-APR-010, TC-APR-012 |
| FR-APR-04#2 | the preview count equals the number of approved transactions actually changed on confirm. | F | TC-APR-010, TC-CAT-016 |
| FR-APR-04#3 | cancelling leaves every approved transaction unchanged. | F | TC-APR-011, TC-CAT-016 |
| **FR-APR-05** | Unapprove | F | TC-APR-013, TC-APR-014 |
| FR-APR-05#1 | after unapproving, a subsequent re-apply of rules can change those transactions. | F | TC-APR-013 |
| FR-APR-05#2 | approving and unapproving are audited. | F | TC-APR-014 |
| **FR-APR-06** | Direct edits are explicit choices | F | TC-APR-015, TC-APR-016, TC-DATE-021 |
| FR-APR-06#1 | the editing screen shows that the transaction is approved. | F | TC-APR-015 |
| FR-APR-06#2 | the previous values are recorded and visible after the edit. | F | TC-APR-015 |
| **FR-APR-07** | Migration | F | TC-APR-017, TC-MIG-004, TC-MIG-013 |
| FR-APR-07#1 | after migration, no rule edit or re-apply changes a migrated classified transaction unless the user chooses... | F | TC-APR-017, TC-MIG-004, TC-MIG-013 |
| **FR-APR-08** | Import and undo | F | TC-APR-018, TC-APR-019, TC-HIST-006, TC-HIST-008, TC-HIST-021, TC-IMP-024 |
| FR-APR-08#1 | a re-import never changes the approval state of an existing transaction. | F | TC-APR-018, TC-IMP-024 |
| FR-APR-08#2 | undo removes approved rows only after explicit confirmation. | F | TC-APR-019, TC-HIST-006, TC-HIST-008, TC-HIST-021 |
| **FR-APR-09** | Settings that change past figures | F | TC-APR-020, TC-CHR-012, TC-CHR-013 |
| FR-APR-09#1 | the preview shows, per affected period, the required amount before and after. | F | TC-APR-020, TC-CHR-012 |
| FR-APR-09#2 | cancelling leaves the percentage unchanged. | F | TC-APR-020, TC-CHR-013 |
| **FR-XC-01** | Every displayed field is filterable and sortable | F | TC-APR-002, TC-AUD-007, TC-CAT-007, TC-DASH-011, TC-DASH-013, TC-HIST-005, TC-MGT-008, TC-XC-001, TC-XC-002, TC-XC-003, TC-XC-004, TC-XC-006, TC-XC-007, TC-XC-008, TC-XC-009, TC-XC-010, TC-XC-011, TC-XC-012, TC-XC-013, TC-XC-014, TC-XC-015 |
| FR-XC-01#1 | for every displayed column, the user can sort ascending and descending and set a filter suitable to its typ... | F | TC-APR-002, TC-AUD-007, TC-CAT-007, TC-HIST-005, TC-MGT-008, TC-XC-001, TC-XC-002, TC-XC-003, TC-XC-008, TC-XC-009, TC-XC-010, TC-XC-011, TC-XC-012, TC-XC-013, TC-XC-014 |
| FR-XC-01#2 | filters on several fields combine with AND, and clearing them restores the full list. | F | TC-DASH-013, TC-XC-004, TC-XC-015 |
| FR-XC-01#3 | a field added to a view later is filterable and sortable too; the only exceptions are non-data controls (su... | F | TC-XC-001, TC-XC-006 |
| FR-XC-01#4 | computed fields (for example amount sign effect, running balance) are filterable and sortable. | F | TC-XC-007 |
| **FR-XC-02** | Totals follow the filtered set | F | TC-DASH-005, TC-DASH-034, TC-XC-005, TC-XC-013 |
| FR-XC-02#1 | after any filter change the displayed totals equal the sum of the visible rows. | F | TC-DASH-005, TC-DASH-034, TC-XC-005, TC-XC-013 |
| **NFR-PRIV-01** | Privacy | F | TC-PRIV-001, TC-PRIV-002, TC-PRIV-003, TC-SEC-006, TC-SEC-007, TC-SEC-008, TC-SEC-009 |
| NFR-PRIV-01#1 | access requires authentication; unauthenticated requests return no data. | F | TC-PRIV-001, TC-PRIV-002 |
| **NFR-SEC-01** | No shared static secret | F | TC-SEC-001, TC-SEC-002, TC-SEC-006 |
| NFR-SEC-01#1 | security review confirms no secret in source or client bundle; credentials are rotatable. | F | TC-SEC-001, TC-SEC-002 |
| **NFR-SEC-02** | Secrets unreachable by AI | F | TC-AI-003, TC-SEC-003 |
| NFR-SEC-02#1 | no credential appears in repository, logs, prompts, docs, or AI-readable config; an architecture review ver... | F | TC-SEC-003 |
| **NFR-SEC-03** | Uploaded files | F | TC-IMP-003, TC-IMP-050, TC-IMP-052, TC-IMP-055, TC-SEC-004, TC-SEC-005 |
| NFR-SEC-03#1 | malformed or oversized files are rejected without side effects. | F | TC-IMP-003, TC-SEC-004, TC-SEC-005 |
| NFR-SEC-03#2 | no uploaded file persists after processing, including on parse failure. | F | TC-IMP-050, TC-IMP-052 |
| NFR-SEC-03#3 | after processing, the only file-derived data kept is the import-history metadata of FR-IMP-10 (which includ... | F | TC-IMP-055 |
| **NFR-PERF-01** | Performance | F | TC-PERF-001, TC-PERF-002, TC-PERF-003, TC-PERF-004 |
| NFR-PERF-01#1 | measured on a representative dataset. | F | TC-PERF-001, TC-PERF-002 |
| **NFR-BAK-01** | Backup and recovery | F | TC-BAK-001, TC-BAK-002, TC-BAK-003, TC-BAK-004, TC-HIST-022 |
| NFR-BAK-01#1 | a restore test recovers the ledger, rules, categories and settings. | F | TC-BAK-002, TC-HIST-022 |
| **NFR-AUD-01** | Change traceability | F | TC-APR-014, TC-AUD-001, TC-AUD-002, TC-AUD-003, TC-AUD-004, TC-AUD-005, TC-AUD-006, TC-AUD-007, TC-AUD-008, TC-DATE-018, TC-HIST-012, TC-NEG-012, TC-RUL-030 |
| NFR-AUD-01#1 | the previous category of a transaction can be seen after a change. | F | TC-AUD-001, TC-AUD-007 |
| NFR-AUD-01#2 | changes to classification, flags, notes, effective dates, approval state and import undo record who, when a... | F | TC-APR-014, TC-AUD-001, TC-AUD-002, TC-AUD-004, TC-DATE-018, TC-HIST-012 |
| NFR-AUD-01#3 | where the user gave a reason (undo of an import, effective date change, override of an automatic category),... | F | TC-AUD-003, TC-RUL-030 |
| **NFR-USE-01** | Desktop-sized screens first | F | TC-PLAT-003, TC-PLAT-004 |
| NFR-USE-01#1 | all V1 screens are usable at desktop-sized browser windows. | F | TC-PLAT-003 |
| **NFR-PLAT-01** | Web application, nothing to install | F | TC-I18N-007, TC-PLAT-001, TC-PLAT-002 |
| NFR-PLAT-01#1 | every V1 function works in a browser with no installation step on the user's device. | F | TC-PLAT-001 |
| NFR-PLAT-01#2 | the supported browsers and minimum versions are listed in the architecture overview and the V1 acceptance r... | F | TC-I18N-007, TC-PLAT-001, TC-PLAT-002 |
| **NFR-EXT-01** | Permission-ready design | F | TC-AUD-008, TC-EXT-001, TC-EXT-002, TC-EXT-003, TC-EXT-004 |
| NFR-EXT-01#1 | every user action (for example import, undo import, classify, approve, change rules, change settings, set e... | F | TC-EXT-001, TC-EXT-002 |
| NFR-EXT-01#2 | audit entries record which user performed each action (NFR-AUD-01). | F | TC-AUD-008, TC-EXT-004 |
| NFR-EXT-01#3 | in V1 both users hold all actions, and no V1 screen depends on a permission being absent. | F | TC-EXT-003 |
| **NFR-AI-01** | AI-ready data | F | TC-AI-001, TC-AI-002, TC-AI-003, TC-PRIV-003 |
| NFR-AI-01#1 | categories, flags, dates (original and effective), amounts and types are stored in consistent, typed fields... | F | TC-AI-001 |
| NFR-AI-01#2 | history is retained and manual/automatic classification provenance and approval state are recorded per tran... | F | TC-AI-002 |
| NFR-AI-01#3 | no AI function exists in V1; nothing in V1 sends financial data to an AI provider. | F | TC-AI-003, TC-PRIV-003 |
| **NFR-I18N-01** |  | F | TC-I18N-001, TC-SET-001 |

Requirements without an acceptance criterion in the PRD (FR-DASH-07, FR-MGT-03, FR-MGT-05, FR-SET-05, NFR-I18N-01) are covered at requirement level by the cases listed on their rows.

## 3 Coverage gaps (explicit)

### 3.1 Acceptance criteria with no case

None: every AC has at least one case.

### 3.2 Acceptance criteria covered only by conditional cases (blocked, proposed or manual)

These ACs cannot yet gate a milestone with a firm automated test. For each, the reason and what releases it.

| AC | Cases | Reason | Released by |
|---|---|---|---|
| FR-IMP-14#1 | TC-IMP-041, TC-IMP-045 | expected result blocked by an open decision; follows a proposed rule | owner/Architect decision (see prd-review.md) |

### 3.3 Requirements whose cases are mostly conditional

None.

### 3.4 Behaviors the PRD does not state, tested by QA proposal

Cases tagged `[PROPOSED]` or `[BLOCKED]` mirror the findings QR-01..QR-33 of `prd-review.md`. They are not coverage of a PRD criterion until the PRD (or the owner) states the rule; they are listed here so that no one mistakes a passing proposal case for accepted behavior.

### 3.5 Things no test case can prove

- Real-layout parsing for Isracard, Amex and Max (Q-007): cases run on invented layouts; the real-layout copies must be added when samples exist (M7).
- Migration against the owner's real sheet (TC-MIG-017) and ID compatibility of migrated rows with real exports: only the owner can run them, results recorded as pass/fail with counts.
- Subjective RTL/readability judgments are reduced to reviewed golden images and a checklist, but a human review at first approval is unavoidable.
- Absence claims (no secret in history, no third-party egress) are sampled by scans and recordings; they reduce risk, they do not prove absence.

## 4 Business rules (BR) and decisions

| BR | Mapped requirements | Cases that cite the BR directly | Coverage via mapped requirements |
|---|---|---|---|
| BR-01 | FR-CHR-01 | TC-CHR-003 | 4 cases; firm |
| BR-02 | FR-CHR-02, FR-CHR-03 | TC-CHR-001, TC-SET-008 | 14 cases; firm |
| BR-03 | FR-CHR-05 | TC-CHR-007, TC-CHR-029, TC-CHR-031 | 6 cases; firm |
| BR-04 | FR-CHR-07 | TC-CHR-002, TC-RUL-034 | 1 cases; firm |
| BR-05 | FR-RUL-01, FR-RUL-02 | TC-RUL-001, TC-RUL-005, TC-RUL-036 | 13 cases; firm |
| BR-06 | FR-RUL-04 | TC-RUL-010 | 5 cases; firm |
| BR-07 | FR-RUL-05 |  | 8 cases; firm |
| BR-08 | FR-CAT-04 | TC-CAT-006, TC-DASH-004 | 6 cases; firm |
| BR-09 | superseded by BR-21 (D-020); stale text, see QR-27 |  | n/a |
| BR-10 | FR-IMP-02, FR-IMP-03 |  | 18 cases; firm |
| BR-11 | FR-IMP-03 | TC-IMP-008, TC-IMP-009 | 13 cases; firm |
| BR-12 | FR-MIG-01, FR-MIG-02 | TC-MIG-017, TC-MIG-020 | 13 cases; firm |
| BR-13 | FR-MGT-01, FR-MGT-02, FR-MIG-03 |  | 8 cases; firm |
| BR-14 | FR-CHR-03 |  | 5 cases; firm |
| BR-15 | FR-IMP-06, FR-IMP-07 |  | 18 cases; firm |
| BR-16 | FR-CHR-04 |  | 6 cases; firm |
| BR-17 | FR-CHR-08, FR-CHR-10 |  | 18 cases; firm |
| BR-18 | FR-CAT-04 | TC-CAT-009, TC-CHR-004, TC-DASH-004 | 6 cases; firm |
| BR-19 | FR-DASH-01, FR-IMP-08, FR-IMP-14, FR-CHR-02, FR-CHR-05 | TC-CHR-005, TC-DASH-003, TC-IMP-040 | 46 cases; firm |
| BR-20 | FR-IMP-11 |  | 12 cases; firm |
| BR-21 | FR-IMP-12 |  | 46 cases; firm |
| BR-22 | FR-IMP-13 |  | 19 cases; firm |
| BR-23 | FR-SET-06 |  | 5 cases; firm |
| BR-24 | FR-IMP-14 |  | 11 cases; firm |
| BR-25 | FR-DATE-01, FR-DATE-03, FR-DATE-04 |  | 23 cases; firm |
| BR-26 | FR-APR-03, FR-APR-04 | TC-APR-009 | 15 cases; firm |
| BR-27 | FR-IMP-07, FR-RUL-02, FR-RUL-11 | TC-IMP-026 | 26 cases; firm |
| BR-28 | FR-XC-01 |  | 21 cases; firm |

Decisions D-001..D-042 are traced through the requirements they changed (each `Decision` line of the log names its FR ids); cases cite D-ids directly where the decision is the oracle (for example D-018 refunds, D-020 IDs, D-032 re-parenting, D-033 extra percentage, D-041 charity date, D-042 optional reasons).

## 5 Cases without a PRD criterion (QA-added)

Cases whose `Req:` cites only a risk, a decision or a requirement without a specific AC are intentional additions: negative tests (TC-NEG-*), direct-request bypass tests, concurrency, and the proposals above.

## Changelog

- 2026-12-15: Initial draft, generated from the case files (QA lead).
