# PRD review for testability

Status: draft
Date: 2026-12-15
Owner: QA lead

Review of `product/PRD.md` (accepted) and `decisions/log.md` for testability: every place where an acceptance criterion is ambiguous, untestable, contradictory or missing, with a proposed fix. QA does not change requirements: each item below is a proposal for the parent and the owner. The PRD has 98 requirement ids and 201 acceptance criteria; most are directly testable and the worked numbers in FR-CHR are very good. The problems cluster around: money rounding, credits and refunds, categories versus approved protection, migration and reconciliation, provider file details, and security/NFR measurability.

## 1 Severity scale

| Level | Meaning |
|---|---|
| S1 Critical | A correct expected result cannot be written, or two parts of the PRD contradict, in a way that affects money, data integrity or the final acceptance. Must be resolved before the milestone that implements it. |
| S2 High | A real behavior is unspecified or risky; a builder would have to guess; wrong guesses lose data or distort figures. Resolve before the milestone; QA marks affected cases `[PROPOSED]` or `[BLOCKED]`. |
| S3 Medium | Ambiguity that causes rework or disputes but not wrong money by itself. Resolve by the end of the milestone. |
| S4 Low | Wording, edge validation, or documentation gaps. |

`Related` links point to other sessions' notes: `P-nn` are the UX designer's PRD issues (`ux/open-questions.md`), `Q-0nn`/`ADR` are the Architect's.

## 1b Status after the owner decisions of 2026-12-16

The owner answered through the coordinator. Effects on this review (the PRD itself still has to be amended; QA lists the amendments, it does not edit the PRD):

| Item | Status | Owner decision and what the PRD must change |
|---|---|---|
| QR-01 | Resolved | (c) Re-parenting a sub category ALWAYS applies to all its transactions, approved included. Amend FR-APR-03#2, D-032 and the FR-APR-03 text "re-parent"; FR-CAT-02#1 stands as written. Split-parent cases removed (TC-CAT-004, TC-APR-008 rewritten, TC-CAT-016 retired). |
| QR-02 | Blocked | (d) Category delete/rename is under redesign (cancel from now on with a replacement category used for reports). Cases TC-CAT-002 (rename), 010, 011, 012, 015, TC-APR-021, TC-NEG-019 (category part), TC-MGT-001 (rename/remove) are [BLOCKED] until the redesign is accepted. |
| QR-03 | Resolved (residual) | (a) The KIND of the category decides credit versus refund; a matching rule wins; an unmatched credit is unclassified with a provisional wording hint. Residual open: do provisional credits count in income/expense totals before classification (OQ-10), and which list is searched first when a credit matches both. |
| QR-04 | Resolved | (b) NO rounding ever: exact arithmetic everywhere. ADR 0015 (round half-up per month) must be changed accordingly; the PRD needs the exact-arithmetic NFR; ADR/PRD wording "total required = 20% of the base" is now exactly true. Open: how exact values are displayed (OQ-9). |
| QR-05 | Resolved (verification remains) | (f)(g) The legacy sheet stored refunds and internal transfers as rows; migrated rows get IDs from the same algorithm as imports; the provider reference is optional and not part of the ID (FR-IMP-12 wording to be amended). The owner-run check on real data stays (A8 of the acceptance plan). |
| QR-06 | Partly resolved | (e) The card date is the PURCHASE date. Installments are still under design (Architect proposal pending): TC-ID-012 and the install fixtures stay [BLOCKED]. |
| QR-07, 08 | Open | Negative base (OQ-3) and the reconciliation definition (OQ-4, partly answered: refunds and internal transfers are rows in the sheet) are still open. |
| others | Unchanged | See section 2. |

## 1c Status after the PRD round of 2026-12-16 (D-043 to D-061, ADR 0013/0015/0018/0019/0020)

The PRD now states most of what this review asked for. QA re-checked the new text and regenerated the traceability: 279 acceptance criteria, all with a case (additions in TC-CAT, TC-IMP, TC-MIG, TC-DATE, TC-CHR, TC-MONEY, TC-HOST, TC-AUTH).

| Item | Now | Remaining testability notes |
|---|---|---|
| QR-01 re-parent | Closed: FR-CAT-02 (D-045): all transactions, one parent, preview per year, audit | none |
| QR-02 delete/reassign, merge | Closed: FR-CAT-05 (D-046, D-056): cancel with replacement, chains, rules retargeted, delete only if never used, no merge | none |
| QR-03 credits | Closed: FR-IMP-14 decision table (D-043), search order income then expense (Q-038) | unclassified credits count provisionally (answers OQ-10) |
| QR-04 rounding | Closed: NFR-MONEY-01 (D-044), display option A (D-053), `amount_precision` | extra percentage at most two decimals (D-054) |
| QR-05 migrated IDs | Closed in design: FR-MIG-04, FR-MIG-07 compatibility check and adoption (D-048, D-049, D-057) | the adoption "looser comparison" is not defined in the PRD: QA asks the Architect for the exact comparison so cases can assert it; fixtures use obvious near-matches only |
| QR-06 card date, installments | Closed: D-047, D-059, FR-DATE-08 | real provider layouts (Q-007) remain the only unknown |
| QR-07 negative base | Closed: FR-CHR-02#3 (D-058) | none |
| QR-08 reconciliation | Mostly closed: FR-MIG-02 lists transfers, refunds and unclassified separately; FR-MIG-01#6 requires a written sign mapping | the migration specification (Q-041) does not exist yet: TC-MIG-025 is manual until it does |
| QR-16 full copy / backup | Mostly closed: NFR-BAK-01 (D-052) | RPO/RTO still not stated |
| QR-14 security | Partly: NFR-AUTH-01 (Google sign-in, allow-list), NFR-HOST-01 gates | session lifetime, transport and throttling are in ADR 0004 but not in the PRD |
| Others (QR-09..13, 15, 17..33) | Unchanged unless a round-2 item touches them | see section 2 |

Owner questions answered in this round: OQ-3 (negative base allowed), OQ-9 (display option A), OQ-10 (unclassified credits count provisionally), OQ-11 (installments decided), OQ-12 (category cancel/replace decided). Still open: OQ-4b (partly answered: the report lists transfers and unclassified separately), OQ-5 (NFR-BAK-01 keeps "retrieve a full copy", treated as yes), OQ-6 (whole-word "bit"/"paybox"), OQ-8 (charity widget on a custom range).

## 1d Owner answers of 2026-12-16 (round 3)

- **OQ-6 = yes:** the seeded payment-app rules "bit" and "paybox" match WHOLE WORDS only ("Orbit", "debit", "Bitan" are not caught). QA's boundary definition (to be confirmed by the PRD/Architect): a boundary is any character that is not a letter or digit in any script, or the start or end of the text; case-insensitive; letters or digits touching the keyword (including a Hebrew letter next to Latin "bit") remove the boundary. Cases TC-RUL-011/012/037 and fixtures M10, M11, M23 to M33. QR-19 is resolved for the matching; still open: whether a user-created rule can opt into whole-word matching (TC-RUL-037), whether the seeded rules also exist in the income list (TC-RUL-014), and how the migrated legacy "bit"/"paybox" rules (plain substring in the sheet) merge with the seeded whole-word ones (TC-RUL-038, blocked).
- **OQ-8 = yes:** the charity widget on a custom dashboard range shows the whole month or year containing it, labelled. QR-10 is resolved for the widget; still open: the period shown when a range spans several months (QA proposes the calendar year) or two years (TC-CHR-035 [PROPOSED]).

## 2 Summary table

| ID | Sev | Topic | PRD location | Blocks (milestone) |
|---|---|---|---|---|
| QR-01 | S1 | Re-parenting: "all transactions" versus "approved keep their parent" | FR-CAT-02, FR-APR-03, D-032, FR-DASH-01 | M1/M3/M6 |
| QR-02 | S2 | Delete-and-reassign a used category versus approved protection; "merge" undefined | FR-CAT-05, FR-APR-03 | M1/M6 |
| QR-03 | S1 | Classification of credits and refunds is circular and contradictory | FR-IMP-14, FR-RUL-01, BR-19, FR-IMP-08 | M3/M7 |
| QR-04 | S1 | Money precision, rounding and month/year consistency undefined | FR-CHR-02..04, FR-CHR-10, FR-SET-03 | M4 |
| QR-05 | S2 | Migrated rows may not dedupe against later provider files | FR-MIG-04, FR-IMP-12 | M8 |
| QR-06 | S1 | Which date is "the date" on cards; installments; silent loss by identical-attribute collapse | FR-IMP-03, FR-IMP-12, R-007 | M7 |
| QR-07 | S2 | Negative base, negative required, flagged refund exceeding expenses | FR-CHR-02, FR-CHR-10 | M4 |
| QR-08 | S1 | Reconciliation basis, legacy representation of refunds, and FR-DASH-05 versus FR-CAT-04 | FR-MIG-02, FR-DASH-05, FR-MIG-01 | M8 |
| QR-09 | S2 | Concurrency and stale preview | FR-IMP-05, FR-IMP-06, FR-IMP-12 | M2 |
| QR-10 | S2 | Charity widget and chart (c) versus dashboard filters, custom range and date basis | FR-DASH-07, FR-DASH-09, FR-CHR-08, FR-DATE-06 | M4/M5 |
| QR-11 | S2 | Category kind versus transaction type; identity and rules of the charity category | FR-CAT-01/03, FR-CHR-05, FR-IMP-14 | M1/M4 |
| QR-12 | S2 | Input-format gaps: encoding, delimiter, sign convention, foreign currency, limits, timeout | FR-IMP-01/03/05, NFR-SEC-03 | M2/M7 |
| QR-13 | S2 | "Normalized description" and matching text are not defined | FR-IMP-12, FR-RUL-02 | M2/M3 |
| QR-14 | S2 | Security NFRs are thin and unmeasurable | NFR-PRIV-01, NFR-SEC-01..03 | F, M9 |
| QR-15 | S2 | Audit scope, access to the trail, retention after undo | NFR-AUD-01, FR-DATE-07 | M3 |
| QR-16 | S3 | Backup: "full copy" versus export being Later; RPO/RTO | NFR-BAK-01, 3.2 | M9 |
| QR-17 | S3 | Performance NFR lacks reference environment and statistic | NFR-PERF-01 | M9 |
| QR-18 | S2 | Undo semantics gaps: overlapping batches, effective dates, order | FR-IMP-13, FR-APR-08 | M2 |
| QR-19 | S3 | "bit"/"paybox" as plain substring; list scope; seeded rule position | FR-RUL-04, D-006 | M3 |
| QR-20 | S3 | Rule semantics: automatic retro-effect, clear manual mark timing, flag-only manual, summary precedence | FR-RUL-03/05/09/11, FR-APR-03 | M3 |
| QR-21 | S3 | Overlapping filter values; "total" of mixed sets; indicator scope | FR-DASH-03/04/06 | M1 |
| QR-22 | S3 | Filter/sort semantics: collation, empty values, ties, text matching, ordered lists | FR-XC-01 | M1 |
| QR-23 | S3 | Dates and locale formats, effective-date validity, "session" | FR-DATE-01/04, FR-SET-03 | M5/M6 |
| QR-24 | S3 | Accounts as an entity are not specified | FR-IMP-03, FR-SET-06, FR-DASH-03 | M2/M6 |
| QR-25 | S3 | First/last row of a file, "first tracked period", export time | FR-IMP-10, FR-CHR-10 | M2/M4 |
| QR-26 | S3 | Migration details: duplicates, re-run, migration batch, out-of-year rows | FR-MIG-01..05, FR-IMP-08 | M8 |
| QR-27 | S3 | Stale or inconsistent text; ACs that belong to a later milestone | BR-09, FR-MIG-04, 7, FR-APR-03, 8 | all |
| QR-28 | S3 | No accessibility or minimum-window criteria; subjective RTL criteria | NFR-USE-01, FR-SET-02/04, FR-DASH-09 | M5/M6 |
| QR-29 | S3 | "Mainstream desktop browsers" is not a list | NFR-PLAT-01, D-040 | M9 |
| QR-30 | S3 | NFR-EXT-01 and NFR-AI-01 need a design hook to be testable | NFR-EXT-01, NFR-AI-01 | F |
| QR-31 | S4 | Value validation gaps (zero amount, extra %, opening balance sign, immutable fields) | FR-IMP-08, FR-CHR-03, FR-SET-06 | various |
| QR-32 | S3 | Approval invariants: approved to unclassified, approve/clear interplay | FR-APR-01/06, FR-RUL-11 | M3 |
| QR-33 | S3 | R-007 mitigation has no acceptance criterion | R-007, FR-IMP-05/12 | M2 |

## 3 Findings

### QR-01 (S1) Re-parenting: two criteria contradict
- **Where:** FR-CAT-02 AC "re-parenting a sub category updates dashboard grouping for all its transactions" versus FR-APR-03 AC "approved transactions keep the parent category stored on them, and unapproved ones follow the new parent" and D-032.
- **Problem:** the two acceptance criteria cannot both pass. FR-DASH-01 (totals by parent with drill-down) and FR-DASH-05 (matrix) do not say what happens when one sub category has transactions under two parents.
- **Impact:** TC-CAT-003/004 and TC-APR-008 cannot both be right; the dashboard may show a sub category twice or double count.
- **Fix:** amend FR-CAT-02's AC to "...for all its unapproved transactions; approved transactions keep their stored parent until the user applies the change to them explicitly (FR-APR-04)". Add an AC to FR-DASH-01: "a sub category that has transactions under two parents appears under each parent with the totals of its own transactions, and the grand total is unchanged". Decide the UX of the split (UX P-01, Q-UX-05).
- **Related:** UX P-01.

### QR-02 (S2) Delete-and-reassign versus approved protection; "merge"
- **Where:** FR-CAT-05 ("reassign them in one step") versus FR-APR-03 ("categories (re-parent, remove, merge) ... never alter approved transactions by default").
- **Problem:** deleting a used category necessarily changes the category of every transaction using it, including approved ones; "merge" is mentioned in FR-APR-03 but no merge feature exists in FR-CAT/FR-MGT.
- **Fix:** state: "a category used by approved transactions can be deleted only through a reassignment that includes the approved transactions explicitly, with the preview and audit of FR-APR-04; otherwise deletion is refused and the dialog says how many approved rows block it". Remove "merge" from FR-APR-03 or add the feature. Tests: TC-APR-021, TC-CAT-010, TC-CAT-015.
- **Related:** UX P-02.

### QR-03 (S1) Classification of credits and refunds is circular and contradictory
- **Where:** FR-IMP-14 (all five ACs), FR-RUL-01 AC, BR-19, BR-24, D-018, D-023, FR-IMP-08 AC#2.
- **Problems:**
  1. FR-IMP-14 says a "זיכוי" credit is "never income" and also that "rules decide the category as usual": what if a "זיכוי" credit matches an income rule (for example a salary correction)?
  2. FR-RUL-01 says an income transaction is matched only against income rules; BR-19 says credits are classified by the same rules as expenses; FR-IMP-14 AC#3 says a bank credit "that a rule classifies into an expense-side category" is a refund. A credit's type depends on its category, and the list to search depends on its type: circular.
  3. AC#2 says a "זכות" credit with no match is stored as income; AC#5 says a credit that no rule resolves lands in "unclassified": which one, and what is the type of an unclassified credit (FR-IMP-08 requires a type on every row)? Does an unclassified income-side row count in income totals?
  4. The wording "החזר" (also listed in the glossary as refund) is not in the rule.
  5. Is "זיכוי" matched as a substring anywhere in the description?
- **Impact:** every credit-related total (income, net expense, charity base, donated) depends on the answer; TC-IMP-040..046 cannot all be written.
- **Fix:** write a decision table in the PRD for a bank credit: (1) which lists are searched and in which order (proposal: expense list first? or income list first, then expense list); (2) the matched category's kind decides the type (income-side -> income; expense-side -> refund); (3) no match: wording "זיכוי" -> refund in "unclassified"; otherwise income in "unclassified"; (4) unclassified credits count in the totals according to their provisional type and carry a visible "unclassified" badge (the Architect's data model §3 proposes this, Q-035); (5) a rule match beats the wording default. Add one AC per row of the table, including the conflicting row of fixture C-4. Owner question OQ-1.
- **Related:** UX P-10; Architect Q-035.

### QR-04 (S1) Money precision, rounding, month/year consistency
- **Where:** FR-CHR-02..04, FR-CHR-10, FR-SET-03 ("consistent decimals"), FR-DASH-01.
- **Problems:** the PRD gives no precision, no rounding rule and no statement about binary floating point. "Ma'aser = 10% of the base" has a third decimal whenever the base has an odd agora. It is unspecified whether the yearly figure is 20% of the year's base or the sum of the months, which differ by rounding (a worked case: bases 100.03 + 100.03 give 40.00 as a sum of rounded months but 40.02 from the combined base 200.06; fixtures/README 3.5). The AC "portions sum to the total" is not guaranteed if each is rounded separately from an independent total.
- **Architect's position (ADR 0015):** integer agorot; each portion rounded half-up per month; a period is the sum of its months. QA finds this testable and consistent, with the consequence that the total can differ from the exact 20% by one agora (July example 20.02 versus 20.01) and that the PRD sentence "total required = 20% of the base" is exact only when no rounding occurs.
- **Fix:** add an NFR (for example NFR-MONEY-01): all amounts are exact decimals with two places; no binary floating point; rounding half-up to the agora at the level of each calendar month (by original date) for ma'aser and extra separately; required = sum; any longer period is the sum of its months; the displayed portions add up to the displayed total; the running balance is identical in the monthly and the yearly view. Add the three worked cases of fixtures/README 3.5 to FR-CHR-03 as ACs. Owner question OQ-2 (confirm one-agora deviation is acceptable).
- **Related:** ADR 0015; TC-CHR-024..026, TC-CHR-034.

### QR-05 (S2) Migrated rows may not dedupe against later provider files
- **Where:** FR-MIG-04 AC, FR-IMP-12 (the ID uses provider, account, date, amount, normalized description and "the provider's reference number when reliable"), PRD section 7 (the legacy sheet has no reference column).
- **Problem:** if the reference is part of the ID, no migrated row can ever equal an imported one; if it is not, dedupe depends on the legacy description being identical (after normalization) to the export description, which is unknown (the owner may have edited descriptions in the sheet, or exports may differ in spacing or case). A failure duplicates a whole year of history on the first overlapping import.
- **Architect's position (ADR 0013):** reference excluded from the ID by default; generous normalization; preview warning when many "new" rows fall on dates already holding rows of another batch; risk R-013.
- **Fix:** keep the Architect's design; add to FR-MIG-04: "the ID-compatibility of migrated rows is verified on the owner's real sheet against at least one real overlapping export per provider before the migration is accepted" and an AC that a mismatch is reported (count of migrated rows that match no export row) rather than silently producing duplicates. Add the preview warning of ADR 0013 as an AC of FR-IMP-05. Tests: TC-MIG-011, TC-MIG-021, TC-ID-011, final acceptance step A8.

### QR-06 (S1) Which date is "the date"; installments; silent loss
- **Where:** FR-IMP-03 (template maps "date" without saying which), FR-IMP-12, R-007, ADR 0013 D2/D3.
- **Problems:** card exports commonly carry a purchase (deal) date and a charge (billing) date, and installment payments repeat the purchase date, merchant and amount in successive monthly files, distinguished only by a payment number. If the template maps the wrong date, every period total, the monthly view, the charity month and the reconciliation shift; if installment numbers are not part of the identity, the second monthly file's row looks like a duplicate and a real charge is silently lost. The PRD says nothing about either.
- **Fix:** add to FR-IMP-03: "for cards the template states which date is the transaction's original date (purchase date or charge date); the choice is recorded per provider and applies consistently to totals, periods, charity and reconciliation". Add an AC to FR-IMP-12: "rows that differ only by an installment number, or by any other provider field the profile marks as identifying, are different transactions". Decide before the first card import (M7); ask the owner for trimmed samples that include an installment row and a foreign-currency row (Q-007). Tests: TC-ID-012 (red by design until decided), TC-IMP-012.

### QR-07 (S2) Negative base and related edges
- **Where:** FR-CHR-02/03/10.
- **Problem:** when flagged expenses exceed flagged income in a month (or a flagged refund occurs in a month with no flagged expense), is the obligation negative, zero, or carried as a credit? The Architect's ADR 0015 assumes linear (no floor) and asks Q-034. A halachic and financial choice for the owner.
- **Fix:** owner decision recorded as a D-entry and an AC with numbers (base -600.00 -> required ...). Tests TC-CHR-027/028 stay blocked. OQ-3.

### QR-08 (S1) Reconciliation basis and the legacy representation
- **Where:** FR-MIG-02, FR-DASH-05 AC, FR-MIG-01, FR-CAT-04, FR-IMP-08.
- **Problems:**
  1. "per-category per-month totals equal those in the existing sheet" does not say how the sheet represents refunds (negative amounts? a credit column? as income?), nor whether its category totals include internal transfers and unclassified rows. If the legacy sheet counts a refund as positive income, cflow's net totals will legitimately differ and "zero differences" fails for a good reason.
  2. FR-DASH-05 AC (matrix equals the legacy sheet) conflicts with FR-CAT-04 (internal transfers excluded from dashboard category totals): either the matrix shows an internal-transfer row or the AC cannot hold.
  3. FR-IMP-08 requires an amount >= 0 plus type and refund indicator on every stored row; the PRD does not say how a legacy row becomes (type, refund indicator) when the sheet has a signed amount.
- **Fix:** define the reconciliation exactly: key = (sub category, calendar month of the original date); value = signed net sum (income positive, expense positive, refund negative), computed identically on both sides; internal transfer and unclassified rows are included in the report; the dashboard matrix shows or omits internal transfers by a documented rule; add the legacy-to-unified mapping (sign/columns -> type, refund indicator) to FR-MIG-01 as an AC with the quirks the owner knows (R-004). The final acceptance run is executed by the owner on real data (acceptance-plan.md). OQ-4.

### QR-09 (S2) Concurrency and staleness
- **Where:** FR-IMP-05 (preview), FR-IMP-06, FR-IMP-12; NFR-AUD-01.
- **Problem:** two users share the system. Nothing says what happens when two imports commit concurrently, when the ledger changes between preview and confirm, or when two users edit the same transaction.
- **Fix:** add ACs: "confirming recomputes duplicates at commit time; the result never contains two rows with one ID"; "a concurrent edit of the same transaction is either rejected as stale or both changes are audited in order". Tests TC-IMP-039, TC-NEG-010..012, TC-APR-022, TC-ID-025. The Architect's advisory lock covers imports.

### QR-10 (S2) Charity widget and chart (c) versus filters, custom range and date basis
- **Where:** FR-DASH-07, FR-DASH-09 AC#1/#2 ("every chart value equals the corresponding table total for the same filters and date basis"; "charts respond to the dashboard filters and the date basis"), FR-CHR-08 (period = month or calendar year), FR-DATE-06 (charity uses original date).
- **Problems:** chart (c) must use the original date and must not be filtered by category/provider (or the required amount becomes meaningless) - this contradicts the literal AC. The dashboard period may be a custom range but the charity period is a month or a year.
- **Fix:** amend FR-DASH-09 ACs: "chart (c) and the charity widget always use the original date and are not narrowed by the dashboard filters; they show the month or year containing the selected period, and say so". Also state what the widget shows for a custom range. UX Q-UX-09 (6-month context in chart b) also needs a decision against "equals the table". Tests TC-DASH-026, TC-CHR-035/036.

### QR-11 (S2) Category kind versus transaction type; the charity category's identity
- **Where:** FR-CAT-01/03, FR-CHR-05, FR-IMP-14#3, PRD section 7 (category has "kind (income/expense)").
- **Problems:** nothing forbids an income-type row in an expense category or a non-credit expense in an income category; "the charity category" is singular but sub categories under a "Charity" parent may be created; whether it can be renamed or re-parented; whether a rule may give it a flag (FR-CHR-05 says it carries none); "unclassified" and "internal transfer" structure (parent+sub?) is unspecified; "unclassified" has no kind.
- **Fix:** add ACs: "the charity category is identified by a fixed internal marker, not by name; its name can change; it can have no sub categories other than itself / (or) all sub categories of the charity parent count as donated (choose one); a row's type and the kind of its category never contradict (a credit moved to an expense-side category becomes a refund; a debit cannot be moved to an income category); the charity category rejects the flag". Tests TC-CAT-012/013, TC-CHR-031.

### QR-12 (S2) Input-format gaps
- **Where:** FR-IMP-01/03/05, NFR-SEC-03.
- **Missing (each needs a stated rule, otherwise tests cannot assert):** text encoding of CSV (UTF-8, BOM, Windows-1255) and delimiter; thousands separators, decimal comma, parentheses and trailing minus; sign convention per provider; xlsx date and number cells; foreign-currency rows (which amount); the provider's own category column (ignored?); size and row limits; the transient-file timeout; what a mismatched provider produces (all rows unparseable, or a warning) and an upper bound of unparseable rows before blocking the import; zero-amount rows.
- **Fix:** add a "file handling" requirement listing these rules (the Architect's ADR 0017 already decides several: BOM, strict UTF-8 then Windows-1255, 15-minute transient holding of the upload); move the per-provider ones to `reference/import-formats.md`. QA proposes limits of at least 10 MB and 20,000 rows. Tests TC-IMP-012..015, 033, 053, TC-SEC-004.

### QR-13 (S2) "Normalized description" is undefined
- **Where:** FR-IMP-12, FR-RUL-02.
- **Problem:** the ID and the rule matching both depend on it; without a definition, two builders differ. ADR 0013 defines one (NFKC, remove invisible marks and Hebrew points, map quotes/dashes, collapse whitespace, lower-case).
- **Fix:** promote the ADR's contract (or a summary) into the PRD as the definition, including "the same normalization is used for ID, search and rule matching" and the accepted consequence that descriptions differing only in case/spacing are the same transaction. Tests TC-ID-010, TC-NEG-013.

### QR-14 (S2) Security NFRs are thin
- **Where:** NFR-PRIV-01, NFR-SEC-01..03.
- **Problem:** only "authentication required" and "no hardcoded shared token" are stated. Missing and untestable as written: transport security, session lifetime and logout, brute-force protection, password/second-factor policy, individual accounts (needed for "who" in the audit), encryption at rest, secrets management for system secrets, dependency/vulnerability management, error-message leakage, log content, backup protection, account recovery.
- **Fix:** add NFR-SEC-04.. with measurable ACs (examples in TC-SEC-001..010) or point to a named baseline (for example "meets the Level 1 requirements of a recognised web application security standard"). The Architect's ADR 0004/0006/0008 already choose mechanisms; they need ACs.

### QR-15 (S2) Audit scope, access and retention
- **Where:** NFR-AUD-01, FR-DATE-07, FR-RUL-11.
- **Problems:** the list omits rule, category, template, setting (extra percentage changes every past figure), opening-balance and account changes, import commit, and user/security events; no requirement defines a screen to view the trail ("the previous category can be seen" - where?); "to allow undoing mistakes" implies a revert feature that has no AC; audit entries of rows removed by an import undo must survive (the Architect keeps them with no foreign key) while FR-IMP-11 limits what is retained.
- **Fix:** extend NFR-AUD-01's list; add an FR for the history view (fields, filters); state retention ("kept after undo, contains ids and changed values only"); either add a revert AC or reword "to allow undoing mistakes" to "to see". Tests TC-AUD-001..008. UX P-12 / Q-UX-04.

### QR-16 (S3) Backup, "full copy", data export
- **Where:** NFR-BAK-01 ("the user can retrieve a full copy of their data") versus 3.2 ("Data export" is Later); no recovery point/time objective; retention window of backups containing undone rows.
- **Fix:** state that the full-copy download is V1 and what it contains; set RPO (24 h) and an RTO target; state backup retention and that backups are protected. Tests TC-BAK-001..004. OQ-5.

### QR-17 (S3) Performance NFR lacks a measurement definition
- **Where:** NFR-PERF-01.
- **Problem:** "several thousand transactions", "current desktop browser", "representative dataset", no machine, network, cold/warm cache, statistic; "import under 30 seconds" does not say from which click to which state.
- **Fix:** define: reference ledger of 5,000 rows (and 10,000 headroom), reference file of 2,000 rows (fixtures/README section 8), the production-like CI job of ADR 0014 (production image, throwaway database), p95 of 10 runs, first render of the yearly dashboard, import = upload click to completed commit. Tests TC-PERF-001..004.

### QR-18 (S2) Undo semantics gaps
- **Where:** FR-IMP-13, FR-APR-08.
- **Problems:** (1) overlapping batches: undoing the older batch removes rows that a newer batch skipped as duplicates, so the newer file's data silently disappears; (2) the warning lists modified (category, flag, notes) and approved rows but not rows with an effective-date override; (3) whether any batch can be undone regardless of later activity; (4) a batch with 0 added rows; (5) double undo.
- **Fix:** add ACs: "the warning states how many of the batch's rows were also present in later files (skipped there as duplicates)"; list effective-date overrides individually; define undo of any batch at any time; define the 0-row batch. Tests TC-HIST-015/016/014.

### QR-19 (S3) The "bit"/"paybox" rule as a plain substring
- **Where:** FR-RUL-04, D-006, FR-RUL-02.
- **Problem:** case-insensitive substring "bit" matches "Orbit", "habit", "debit" (a bank's own wording such as "debit"), "Bitan"; "Card bill debit" would be unclassified instead of an internal transfer because the early rule wins. Also unspecified: is the seeded rule in the income list too (incoming payment-app credits), may it be moved or deleted (FR-RUL-03 versus "ahead of all other rules"), and does the migrated rule set (which presumably contains its own "bit" rule) duplicate it or keep it first (FR-MIG-03 "in their current order").
- **Fix:** owner decision: whole-word matching for these two seeded rules (a per-rule "whole word" option) or accept false positives; state the list scope, whether the rules are locked, and how migration merges them. Tests TC-RUL-010..014. UX P-07. OQ-6.

### QR-20 (S3) Rule semantics gaps
- **Where:** FR-RUL-03/05/09/11, FR-APR-03.
- **Problems:** (1) do rule edits retroactively change existing unapproved rows, or only new imports and explicit re-apply? FR-APR-03 ("they affect only new and unapproved transactions") reads as automatic; FR-RUL-09 makes re-apply an explicit action; (2) clearing the manual mark: does the category change at once or at the next re-apply; (3) a flag-only manual change: does it make the row manual; (4) re-apply summary: a row that is both manual and approved is counted once, where; (5) whitespace-only keyword, duplicate keywords within a list, keyword normalization; (6) refund row's own flag (a flagged refund of a flagged expense depends on the refund's own rule match).
- **Fix:** state each in the relevant FR. Proposal: rule edits never change existing rows; clear-mark re-classifies at once and is audited; flag-only edits mark the row manual; precedence manual > approved > unchanged. Tests TC-RUL-008/031/032/033, TC-RUL-024.

### QR-21 (S3) Filter values, totals of mixed sets, indicator scope
- **Where:** FR-DASH-03 ("classified/unclassified/manual"), FR-DASH-04 AC, FR-DASH-06, FR-RUL-06.
- **Problems:** "manual" overlaps "classified"; classification source (rule, default, manual, migrated) is a separate dimension; a "total" of a filtered set that mixes income and expenses is undefined (sum? net? two totals?); the text filter semantics; the queue is not period-bound while the indicator is, so "queue count matches FR-DASH-06" holds only for periods covering all unclassified rows; the date basis for the indicator.
- **Fix:** two filters (category state: classified/unclassified; source: rule/default/manual/migrated); define displayed totals as income, expenses (net) and net separately; reword the queue AC. Tests TC-DASH-011/012/015.

### QR-22 (S3) Filter/sort semantics and inventory
- **Where:** FR-XC-01/02.
- **Problems:** "every displayed field in every view" has no inventory (so "every" is unverifiable unless the design publishes one: UX/Architect's column registry; TC-XC-001 depends on it); collation for Hebrew and Latin, position of empty values, tie-break, stable sort, text-filter semantics, sort of signed versus stored amounts; and ordered lists (rules): sorting a list whose order is meaningful (UX P-06).
- **Fix:** require a published column registry as part of the design and that tests are generated from it; define default collation (locale-aware, case-insensitive), empty values last, tie-break (date then ID). Tests TC-XC-001..012.

### QR-23 (S3) Dates, locale, effective-date validity
- **Where:** FR-DATE-01/04, FR-SET-03, FR-DASH-02.
- **Problems:** transaction dates are date-only without time zone (not stated); no rule for an effective date before the original, equal to it, or years away; "remembered per view during the session" - session = browser tab, login, or until logout; the Hebrew date and number display formats (day/month order, separators, minus sign, currency symbol and position) are not specified, so "per locale" cannot be asserted.
- **Fix:** state date-only semantics; allowed effective-date range (for example within 12 months of the original); define "session"; list the display formats in the design. Tests TC-DATE-013/020, TC-SET-004, TC-NEG-020.

### QR-24 (S3) Accounts are not specified
- **Where:** FR-IMP-03 ("card/account identifier"), FR-SET-06 (opening balance per bank account and card), FR-DASH-03 (filter by provider/account), data model.
- **Problem:** no requirement creates, names, lists or merges accounts; how a new identifier in a file is handled (create account or reject) is open; opening balances need an accounts screen.
- **Fix:** add a short FR-ACC set (create from first import, rename, the mapping of file identifiers, no merging in V1). UX P-04. Tests TC-MGT-008, TC-SET-006.

### QR-25 (S3) First/last row, first tracked period, export time
- **Where:** FR-IMP-10, FR-CHR-10.
- **Problems:** "first and last transaction of the file" - file order or date order? "export date and time (if known)" - which providers, which time zone; "optional opening balance before the first tracked period" - what is the first tracked period (month of the earliest transaction? the first month with data? the first import?).
- **Fix:** define: file order (the Architect uses file order); naive timestamp as in the file; first tracked month = month of the earliest transaction in the ledger. Tests TC-HIST-003/004, TC-CHR-018.

### QR-26 (S3) Migration details
- **Where:** FR-MIG-01..05, FR-IMP-08 AC#1.
- **Problems:** "duplicates" in FR-MIG-03 (same keyword and target? case-insensitive? same list only?); "re-runnable" when the sheet changed or the user edited migrated rows; whether the migration batch appears in the import history and can be undone; FR-IMP-08 says the import-batch reference is "empty only for migrated rows, which carry a migration-batch reference instead" (self-contradictory wording); rows outside 2026; the match of descriptions and exports.
- **Fix:** define each; state the real-data run policy (owner-run, no real data in builder sessions, record only pass/fail and counts). Tests TC-MIG-008/012/013/018/020.

### QR-27 (S3) Stale text and milestone mapping
- **Where:** BR-09 (still states the superseded ID/fingerprint rule), PRD section 7 and glossary "fingerprint", FR-MIG-04 ("IDs/fingerprints"), FR-APR-03 ("merge"), section 8 milestones.
- **Problems:** superseded wording left in the rules table; ACs assigned to a milestone that cannot satisfy them (FR-DASH-05 AC#1 needs M8; FR-DASH-06's link needs M3; FR-DASH-07 needs M4; FR-DASH-03/04 need the date basis of M5; FR-XC-01 covers views delivered in M2, M3, M4).
- **Fix:** mark BR-09 superseded by BR-21/D-020; remove "fingerprint" or define it as the content key; add a milestone column to each AC or adopt the progressive gating of acceptance-plan.md section 2 (an AC is tested when its dependencies exist and re-tested when later ones land).

### QR-28 (S3) Accessibility, minimum window, subjective RTL criteria
- **Where:** NFR-USE-01, FR-SET-02/04, FR-DASH-09#3.
- **Problems:** no accessibility standard or contrast level; "desktop-sized" has no minimum; "layout mirrors ... remain correct" and "render with correct order" are subjective.
- **Fix:** name a target (for example WCAG 2.1 AA for the key screens), a minimum window (1024x768), and replace "correct" by reviewed golden images and a checklist (TC-I18N-001..005, TC-SET-005).

### QR-29 (S3) Browser list
- **Where:** NFR-PLAT-01, D-040: "mainstream desktop browsers" is not a list; the Architect lists Chrome, Edge, Firefox and Safari in the overview. QA will test exactly that list with current and previous major versions; the PRD should reference it. Tests TC-PLAT-001/002.

### QR-30 (S3) Design hooks needed to test NFR-EXT-01 and NFR-AI-01
- **Where:** NFR-EXT-01, NFR-AI-01.
- **Problem:** "a permission check can be attached to each action without changing the feature" and "nothing sends financial data to an AI provider" are testable only with a published action registry, a test hook to deny an action, and an allow-list of outbound hosts.
- **Fix:** require these as part of the design (Architect's action catalog and route registration test cover the first); tests TC-EXT-001..004, TC-PRIV-003, TC-AI-003.

### QR-31 (S4) Validation gaps
- Zero-amount rows (FR-IMP-08); extra percentage range, decimals and maximum (FR-CHR-03); opening balance sign and maximum (FR-SET-06); which fields are immutable besides the original date (amount, description, direction, ID: QA assumes immutable; FR-DATE-01 only states the date); text filter semantics; "החזר" wording.
- **Fix:** one line each in the relevant FR. Tests TC-NEG-004/005/006, TC-CHR-032, TC-DATE-003.

### QR-32 (S3) Approval invariants
- **Where:** FR-APR-01/06, FR-RUL-11.
- **Problems:** can a direct edit set an approved row to "unclassified" (the Architect refuses: "unapprove first")? Can the manual mark be cleared on an approved row (FR-RUL-11 AC#3 vs APR-03)? Does a bulk approve of a period use the original date (FR-APR-02 says yes) while the dashboard period may be on the effective basis (UX P-09)?
- **Fix:** state the invariant "an approved row is never unclassified" and the answers. Tests TC-APR-016/024.

### QR-33 (S3) R-007 mitigation has no acceptance criterion
- **Where:** risks R-007 ("the import report shows counts per date/group so odd counts are visible"), FR-IMP-05/12 have no AC for it.
- **Fix:** add an AC to FR-IMP-05: "the preview lists every group of identical rows (two or more) with the number in the file, the number already in the ledger and the number to be added". Tests TC-IMP-029, TC-ID-028.

## 4 Smaller notes

- FR-IMP-10 AC "each history entry shows the first and the last transaction in full (date, amount, description, provider/account or card, reference when present)": the reference is a per-row identifier from the provider; keep it only in the history snapshot (it is not part of the ID by default); confirm it is not sensitive enough to exclude.
- FR-DASH-09 (b) with a one-month period (UX P-08/Q-UX-09): decide whether the chart shows context months; if yes the AC "equals the table" needs an exception.
- FR-IMP-05 sample size and the timeout are unspecified (QR-12).
- BR-14 and D-033: "per-period percentage" is Later; the preview in FR-APR-09 lists "affected periods": define as every month in which required changes.
- FR-DASH-04 "group by month" under the effective basis, with the January/December boundary, is covered by TC-DATE-012.
- NFR-AUD-01 "user is owner or spouse" implies individual accounts; with a shared login the "who" is meaningless (QR-14).
- Seeding: PRD M1 mentions "seeded categories" without listing them; the QA taxonomy (fixtures/README 1) is a stand-in.
- The sensitive-data rule forbids real export files in the repo; real-layout fixtures therefore need the "structure-only synthetic copy" procedure (test-data.md section 1 rule 3).

## 5 Owner questions in plain language (with QA's recommendation)

Answered by the owner on 2026-12-16 (via the coordinator):

| # | Question | Answer |
|---|---|---|
| OQ-1 | Refund-worded credit that matches an income rule; credit totals | A matching rule wins; the kind of the category decides; unmatched credit is unclassified with a wording hint (residual: OQ-10) |
| OQ-2 | Rounding to the agora | No rounding at all, exact arithmetic (display: OQ-9) |
| OQ-4 (part) | How the sheet stores refunds and transfers; card date | Refunds and internal transfers are rows; card date = purchase date. Still open: whether the sheet's category totals include transfers/unclassified |
| OQ-7 | Delete of a category used by approved rows | Superseded: category delete/rename is being redesigned |

Still open:

| # | Question | Recommendation | Item |
|---|---|---|---|
| OQ-3 | A month where flagged expenses exceed flagged income: negative obligation (reducing later months) or zero? | Match what the old sheet does; with exact arithmetic the linear (negative) rule is simplest | QR-07 |
| OQ-4b | Do the old sheet's monthly category totals include internal transfers and unclassified rows? | Owner confirms from the sheet; the reconciliation includes them either way | QR-08 |
| OQ-5 | Is "download a full copy of my data" part of V1 (backup requirement) although "data export" is Later? | Yes | QR-16 |
| OQ-6 | ANSWERED YES (2026-12-16): "bit"/"paybox" match whole words only ("Orbit", "debit" were caught under plain substring) | Whole words for these two seeded rules | QR-19 |
| OQ-8 | ANSWERED YES (2026-12-16): charity widget on a custom range shows the whole month/year containing it, labelled | Yes, with a visible label of the period actually used |
| OQ-9 | How are exact values with more than two decimals (for example 10.005) displayed: all digits, or two decimals for reading while the stored value stays exact? | Show two decimals for reading (display only, never fed back) and the full exact value on hover/detail; the owner must confirm because it can look like rounding | QR-04 |
| OQ-10 | Until a credit is classified, does its provisional wording hint count in the income/expense totals? | Count nothing until classified, but show the unclassified credits as a separate line so no money is invisible | QR-03 |
| OQ-11 | Installments: how are they identified (Architect proposal pending) | Decide with the first real card sample | QR-06 |
| OQ-12 | New category delete/rename design | Pending the redesign | QR-02 |

## Changelog

- 2026-12-15: Initial draft (QA lead).
- 2026-12-16: Owner decisions a to g applied (section 1b); owner questions section rewritten.
- 2026-12-16: Round 2 (D-043..D-061) checked against the new PRD (section 1c).
- 2026-12-16: Round 3: OQ-6 and OQ-8 answered (section 1d).
