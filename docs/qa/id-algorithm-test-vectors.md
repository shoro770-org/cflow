# Transaction ID: behavior tests (TC-ID)

Status: draft
Date: 2026-12-15
Owner: QA lead

Behavior-level tests for the deterministic transaction ID (FR-IMP-12, FR-IMP-06, FR-DATE-03, D-020, risk R-007). QA does not define the algorithm: the Architect's ADR 0013 ("ID v1") and `architecture/id-test-vectors.md` (fixed IDs V01..V13 and scenarios S1..S10) are the design. These cases state what ANY correct design must do, check ADR 0013 against the PRD, and add the end-to-end behaviors and properties around it. If the Architect changes the algorithm, the behavior cases below must still pass unchanged; only the fixed-ID golden file changes (through a new ADR and a documented re-key, because IDs are stored).

## 1 Coverage of the PRD's FR-IMP-12 criteria

| FR-IMP-12 AC | Cases |
|---|---|
| #1 stability (same file, overlapping file, later export) | TC-ID-001, TC-ID-002, TC-ID-009, TC-ID-013, TC-ID-014 |
| #2 distinctness | TC-ID-004, TC-ID-015, TC-ID-016, TC-ID-017, TC-ID-022, TC-ID-035 |
| #3 independence of file name, row order, import order, batch | TC-ID-003, TC-ID-013, TC-ID-014, TC-ID-021 |
| #4 two identical rows add two; re-import adds none | TC-ID-004, TC-ID-005 |
| #5 later file with only one of the two adds none | TC-ID-006 |
| #6 three identical after two adds exactly one | TC-ID-007 |
| #7 documented algorithm, fixed-ID tests | TC-ID-020, TC-ID-026 |
| R-007 (partial export) | TC-ID-006, TC-ID-008, TC-ID-009, TC-ID-028 |

## 2 Behavior scenarios in one table (X = a row content, X{k} = its k-th occurrence)

| # | Existing ledger | File imported | New rows | Existing records | Case |
|---|---|---|---|---|---|
| B1 | empty | X, X | 2 | - | TC-ID-004 |
| B2 | X1, X2 | X, X | 0 (2 duplicates) | untouched | TC-ID-005 |
| B3 | X1, X2 | X | 0 | untouched; report notes "file has 1, ledger has 2" | TC-ID-006 |
| B4 | X1, X2 | X, X, X | 1 | untouched | TC-ID-007 |
| B5 | X1, X2, X3 | X, X | 0 | nothing removed | TC-ID-008 |
| B6 | X1 | X, X | 1 | X1 untouched | TC-ID-009 |
| B7 | file A rows | same rows reordered | 0 | - | TC-ID-003 |
| B8 | batch undone earlier | X, X | 2 | - | TC-ID-024 |
| B9 | X1 with effective date | X | 0 | override kept | TC-ID-018 |
| B10 | X1 (csv) | X from xlsx, numeric amount | 0 | - | TC-ID-023 |

## 3 Cases

**TC-ID-001** Same file twice  
Pri: P0 | Level: I | Req: FR-IMP-12#1, FR-IMP-06#1 | Data: imp-cal-a  
Expect: first import 8 added; second 0 added, 8 duplicates; the set of IDs after the second import equals the set after the first (compare as sorted lists).

**TC-ID-002** Overlapping files  
Pri: P0 | Level: I | Req: FR-IMP-12#1, FR-IMP-06#1 | Data: imp-ovl-1, imp-ovl-2  
Expect: 10 added, then 5 added and 5 duplicates; the 5 shared transactions have one ID each (not two copies); the union has 15 distinct IDs; importing in the opposite order gives the same 15 IDs.

**TC-ID-003** Row order and import order do not matter  
Pri: P0 | Level: I | Req: FR-IMP-12#3 | Data: imp-ovl-1 and imp-ovl-1-shuffled; imp-ovl-1/imp-ovl-2 in both orders  
Expect: the shuffled file yields exactly the same 10 IDs as the original (importing it after the original adds 0); the ID of each transaction is identical across the four combinations of import order; identical rows (imp-ident-2) get the same SET of IDs whichever of the two identical rows is first in the file.

**TC-ID-004** Two identical rows in one file are two transactions with different IDs  
Pri: P0 | Level: I | Req: FR-IMP-12#2, FR-IMP-12#4 | Data: imp-ident-2  
Expect: 3 transactions added; the two "Coffee Kiosk Nu 18.00 2026-03-02" rows have different IDs; all 3 IDs are distinct; totals include both rows (36.00 for the coffee rows).

**TC-ID-005** Re-importing the file with two identical rows adds none  
Pri: P0 | Level: I | Req: FR-IMP-12#4 | Data: imp-ident-2 twice  
Expect: second import 0 added, 3 duplicates, each duplicate pointing to its matching existing ID; the ledger still holds 2 coffee rows.

**TC-ID-006** A later file containing only one of the two identical rows adds none  
Pri: P0 | Level: I | Req: FR-IMP-12#5 | Data: imp-ident-2 then imp-ident-1  
Expect: the coffee row of ident-1 is a duplicate (not a third row, not a replacement of one of the two); the other row of ident-1 (Alpha Market 55.00) is added; the ledger holds exactly 2 coffee rows and 1 Alpha Market.

**TC-ID-007** Three identical rows after two add exactly one  
Pri: P0 | Level: I | Req: FR-IMP-12#6 | Data: imp-ident-2 then imp-ident-3  
Expect: 1 added, 2 duplicates; 3 coffee rows with 3 different IDs; in the opposite order (ident-3 then ident-2) 3 added then 0 added.

**TC-ID-008** A later export with fewer identical rows than the ledger removes nothing  
Pri: P0 | Level: I | Req: FR-IMP-12#1, R-007 | Data: imp-ident-3 then imp-ident-2  
Expect: second import adds 0; the ledger keeps 3 coffee rows; the report says the file has fewer rows than the ledger for that group (so the owner sees that a row may have been dropped by the provider); nothing is deleted.

**TC-ID-009** An export cut mid-day is completed by a later full export  
Pri: P0 | Level: I | Req: FR-IMP-12#1, R-007 | Data: imp-ident-1 (one coffee row + Alpha Market) then imp-ident-2 (two coffee rows + Beta Fuel)  
Expect: after ident-1: 1 coffee, 1 Alpha Market. After ident-2: added = 1 coffee (the second) + 1 Beta Fuel = 2; duplicates = 1 (the first coffee, with its original ID and untouched record); ledger: 2 coffee rows. The first coffee row's classification and notes set by the user between the two imports are intact.

**TC-ID-010** Normalization variants give the same ID  
Pri: P0 | Level: U+I | Req: FR-IMP-12#1, FR-IMP-12#3, FR-IMP-12#11 | Data: imp-variants-cal vs imp-cal-a line 2; the Architect's vectors V02, V08, V09, V10  
Expect: "  ALPHA   market " with amount "420.5" on 05/03/2026 CARD-A is the same transaction as "Alpha Market" 420.50 (duplicate when imported after imp-cal-a). Hebrew with vowel points equals the plain word; typographic quotes/dashes equal plain ones; invisible direction marks and no-break spaces are ignored. Two descriptions that differ in a real character ("Alpha Market" vs "Alpha Markets") are different transactions. The procedure is fixed by ADR 0013 and D-073; TC-ID-036 tests each step on its own.

**TC-ID-011** Migrated rows and later imports share IDs  
Pri: P0 | Level: I | Req: FR-MIG-04#1, FR-IMP-12#1, FR-IMP-12#9, FR-MIG-04#2 | Data: DS-LEGACY, imp-legacy-overlap-cal  
Expect: the 5 overlapping rows (L01, L02, L03, L08, L09) are duplicates; L08 and L09 take occurrences 1 and 2; the new row (12/01/2026 99.00) is added. Failure signature: 6 added. [migrated rows use the same algorithm as imports (owner decision 2026-12-16 f); requires legacy descriptions equal to export descriptions after normalization, verified on the owner's real sheet in M8 (ADR 0013 risk R-013); see also TC-MIG-022 for refund and transfer rows]

**TC-ID-012** Installments of one deal are different transactions; re-importing installment n of N is a duplicate  
Pri: P0 | Level: I | Req: FR-IMP-12#10, FR-IMP-03#4, D-059 | Data: imp-install2-m1, imp-install2-m2  
Expect (decided 2026-12-16): after m1 the installment 1 of 3 exists (original date 2026-01-10); m2 adds installment 2 of 3 (same purchase date, merchant and amount, different installment number): 2 different IDs; re-importing m1 or m2 adds 0 and recognizes both as duplicates; two identical purchases on one day each with installment 1 of 3 are still separated by the occurrence number. The installment number is a typed field and part of the identity; the user cannot edit it.

**TC-ID-013** File name independence  
Pri: P0 | Level: I | Req: FR-IMP-12#3 | Data: imp-cal-a under the names cal-march.csv, a.csv, "export (1).csv"  
Expect: identical ID sets; the second and third imports add 0.

**TC-ID-014** Batch independence  
Pri: P0 | Level: I | Req: FR-IMP-12#3 | Data: the same 10-row content split into batches of 3+3+4 in different files  
Expect: IDs equal those of the single-file import; no ID depends on the batch reference or on the position of the row in its file.

**TC-ID-015** Different account or card gives a different ID  
Pri: P0 | Level: I | Req: FR-IMP-12#2 | Data: imp-cal-a with CARD-A, a copy with CARD-B (mapped to another account)  
Expect: 16 distinct IDs; both sets are added (the same amount on the same day on two cards is two transactions).

**TC-ID-016** Credit versus debit with the same amount  
Pri: P0 | Level: U | Req: FR-IMP-12#2 | Data: Architect's V01 vs V03  
Expect: different IDs. Also a card credit -35.00 and a charge 35.00 of the same merchant on the same day are two transactions.

**TC-ID-017** Any single differing attribute gives a different ID  
Pri: P0 | Level: U | Req: FR-IMP-12#2 | Data: base row (cal, CARD-A, 2026-03-05, debit, 420.50, "Alpha Market")  
Expect: changing only the provider, the account, the date by one day, the direction, the amount by 0.01, or one letter of the description each gives a different ID from the base and from each other (6 variants + base = 7 distinct IDs). Changing only the case, the whitespace or the effective date gives the same ID.

**TC-ID-018** Effective date never affects the ID or the duplicate decision  
Pri: P0 | Level: I | Req: FR-DATE-03#1, FR-DATE-03#2 | Data: imp-cal-a  
Expect: set, change and clear an effective date: ID unchanged each time; re-import skips the row and keeps the override (Architect's S8). The ID is computed from the original date only: a file whose rows are re-dated by the user's effective date has no effect.

**TC-ID-019** Classification, approval, notes never affect the ID  
Pri: P0 | Level: I | Req: FR-IMP-12#1 | Data: imp-cal-a  
Expect: category change, flag change, approval, notes, manual mark and clear: ID unchanged; re-import still recognizes every row.

**TC-ID-020** Fixed-ID golden tests  
Pri: P0 | Level: U | Req: FR-IMP-12#7 | Data: `architecture/id-test-vectors.md` (V01..V13)  
Expect: the implementation reproduces every listed ID exactly and the listed equalities and inequalities hold (V01 = V02; V01 != V03; V04 != V05; V07 = V08; V09 = V10; V11 != V12). The golden file is frozen: a pull request that edits it fails the review gate unless it carries a new ADR and a documented re-key migration; a deliberate one-character change to the algorithm makes the suite fail (mutation check run once per milestone).

**TC-ID-021** Property: order and noise independence  
Pri: P0 | Level: U (property-based, at least 1,000 random cases per run) | Req: FR-IMP-12#3 | Data: generated rows with random identical groups  
Expect: for any file, any permutation of its rows gives the same SET of (content, occurrence) -> ID pairs; adding invisible characters, extra whitespace or changing the case of descriptions does not change any ID; the multiset of IDs from one file has no repeats.

**TC-ID-022** Distinctness over a large set  
Pri: P0 | Level: I | Req: FR-IMP-12#2 | Data: DS-LV1 N=20,000 (every 50th row is an exact copy of its predecessor)  
Expect: number of distinct IDs = 20,000; rows i and i-1 for i mod 50 = 49 have the same content and different IDs (occurrences 1 and 2); a second import of the same file adds 0.

**TC-ID-023** CSV and XLSX give the same IDs  
Pri: P0 | Level: I | Req: FR-IMP-12#3, FR-IMP-01#1 | Data: imp-cal-a and its .xlsx twins (text cells; true date and numeric cells)  
Expect: identical IDs; the xlsx import after the csv import adds 0 (Architect's S9: amount `123.5` numeric vs `"123.50"` text).

**TC-ID-024** Undo then re-import  
Pri: P0 | Level: I | Req: FR-IMP-13#4, FR-IMP-12#4 | Data: imp-ident-2  
Expect: import (3 rows), undo the batch (0 rows remain, IDs free), import again: 3 added with the same three IDs as the first time (Architect's S7). Importing a file after undoing an unrelated batch is unaffected.

**TC-ID-025** Concurrent identical imports [NON-V1 as an acceptance criterion: D-066; the engineering safeguard (lock and unique ID) is still tested at integration level]  
Pri: P0 | Level: I | Req: FR-IMP-12#1 | Data: imp-ident-2  
Steps: two users confirm the same previewed file simultaneously, 100 repetitions.  
Expect: exactly 3 rows each time; no unique-constraint error visible to the user; the second import reports duplicates (or a clear "already imported" message).

**TC-ID-026** The algorithm is documented and versioned  
Pri: P1 | Level: M | Req: FR-IMP-12#7 | Data: architecture documents  
Expect: the algorithm (inputs, normalization, hash, occurrence rule, version prefix) is written in an accepted architecture document; the stored ID carries its version; the doc states the freeze rule and the re-key procedure; the implementation's constants match the document (spot check by recomputing three vectors by hand-written script).

**TC-ID-027** The provider reference is optional and never part of the ID  
Pri: P1 | Level: I | Req: FR-IMP-12#1, FR-IMP-12#8, R-002 | Data: a Cal-style file with a reference column; the same transaction exported later with a different reference value, and the same transaction exported once with and once without the reference column  
Expect (owner decision 2026-12-16 g): the ID is identical in all three cases; the later rows are duplicates; the reference is stored for diagnostics only and may produce a "possible changed row" note in the report; no setting makes the reference an identity input.

**TC-ID-028** Identical-row group report  
Pri: P1 | Level: I | Req: FR-IMP-12, R-007 | Data: imp-ident-2 then imp-ident-3  
Expect: before commit the report lists the group "Coffee Kiosk Nu 18.00, 2026-03-02" with file count 3, ledger count 2, to add 1; for imp-ident-1 the line "file 1, ledger 2, add 0". [PROPOSED: QR-33]

**TC-ID-029** Amount representation  
Pri: P1 | Level: U | Req: FR-IMP-12#3 | Data: "420.5", "420.50", "420.500", "0420.50", "1,234.50" vs 1234.5  
Expect: the first four give the same ID for the same row; "1,234.50" and 1234.5 give the same ID; an amount that cannot be exactly represented in two decimals ("420.505") is unparseable, never rounded into a different ID.

**TC-ID-030** The same date text in two providers  
Pri: P0 | Level: U | Req: FR-IMP-03#1, FR-IMP-12#2 | Data: a Discount row dated "03/04/2026" and a Poalei row dated "03/04/2026", same description and amount, same account label  
Expect: dates 2026-03-04 vs 2026-04-03; different IDs (also different provider).

**TC-ID-031** Identical rows on different dates are different groups  
Pri: P1 | Level: I | Req: FR-IMP-12#2 | Data: two files with "Coffee Kiosk Nu 18.00" on 02/03 and on 03/03  
Expect: 2 transactions, occurrence 1 each; a file with both dates and a repeat on 02/03 gives occurrences (02/03: 1, 2; 03/03: 1).

**TC-ID-032** Storage backstop against a duplicate ID  
Pri: P1 | Level: I | Req: FR-IMP-12#2 | Data: -  
Steps: attempt to insert, through the data layer, a second row with an existing ID.  
Expect: refused by a uniqueness guarantee in storage; the first row is unchanged (no overwrite, no merge).

**TC-ID-033** Large identical group  
Pri: P2 | Level: I | Req: FR-IMP-12#6 | Data: generated: 50 identical rows; then 60 identical rows  
Expect: 50 distinct IDs; re-import adds 0; the 60-row file adds 10; the report shows the group (60 / 50 / 10).

**TC-ID-034** Identity is independent of a description edit by the user  
Pri: P1 | Level: I | Req: FR-IMP-12#1 | Data: DS-CORE  
Expect: the description is not user-editable (no control, direct request rejected); notes are, and never change the ID.

**TC-ID-035** Two genuinely different transactions with identical amount, merchant and date  
Pri: P0 | Level: I | Req: FR-IMP-12#2, FR-IMP-06#2 | Data: imp-ident-2 (two coffee rows)  
Expect: never share an ID; each can be classified, noted and approved independently; deleting (undo) one batch containing only one of them removes only its own row.

## 4 What QA checks in ADR 0013 against the PRD (design review notes)

1. The ADR narrows FR-IMP-12 ("and the provider's reference number when a reliable one exists"): the reference is only checked. The owner confirmed this on 2026-12-16 (decision g: optional, not part of the ID); the PRD wording of FR-IMP-12 must be amended accordingly.
2. The ADR takes the date, direction and amount from the file and ignores the classified type: consistent with FR-DATE-03 and with the requirement that reclassification never changes IDs.
3. Normalization is generous (case, spacing, Hebrew points): consistent with TC-ID-010; the cost is that two real transactions differing only in case or spacing merge (accepted consequence in the ADR).
4. The card date is the purchase date (decided 2026-12-16); installments are decided (D-059, ADR 0019: each installment its own transaction, installment number in the identity): TC-ID-012 is firm.
5. The occurrence numbering is order-independent for identical rows, which is exactly what the PRD requires.

## Changelog

- 2026-12-15: Initial draft (QA lead).

**TC-ID-036** One normalization procedure serves the ID, the search and the rule matching  
Pri: P0 | Level: U+I | Req: FR-IMP-12#11, FR-IMP-12#3, FR-RUL-02, D-073 | Data: unit inputs, one per step: "ＡＬＰＨＡ market" (full-width letters, NFKC), "Alpha\u200f market" and "Alpha\u202b market\u202c" (direction and invisible marks), a Hebrew word with vowel points (U+05D0 U+05B8 ... , invented), "Alpha \u201cMarket\u201d \u2013 2" against "Alpha \"Market\" - 2" (typographic quotes and dashes), "  Alpha \t\u00a0 market  " (whitespace runs, trim), "ALPHA MARKET" (lower-casing); the same descriptions as imported rows, as search text and as a rule keyword  
Steps: normalize each input and compare with the plain form "alpha market"; import the variants after the plain row; search the ledger with a variant; add a rule whose keyword is a variant and classify the plain description.  
Expect: each step on its own gives the plain normalized text; every variant has the same ID as the plain row and is reported as a duplicate; the search finds the plain row from any variant; the rule matches the plain description (and the other way round); the normalization is one function with a fixed version (ADR 0013, frozen with the ID version): the unit test calls the same function from the ID builder, the search and the rule matcher; two descriptions that differ in a real character ("Alpha Market" vs "Alpha Markets") stay different.
