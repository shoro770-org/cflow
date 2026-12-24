# Transaction ID: behavior tests (TC-ID)

Status: draft
Date: 2026-12-17
Owner: QA lead

Behavior-level tests for the deterministic transaction ID (FR-IMP-12, FR-IMP-06, FR-DATE-03, D-020, risk R-007). QA does not define the algorithm: the Architect's ADR 0013 ("ID v1") and `architecture/id-test-vectors.md` (fixed IDs V01..V13 and scenarios S1..S10) are the design. These cases state what ANY correct design must do, check ADR 0013 against the PRD, and add the behaviors and properties around it. If the Architect changes the algorithm, the behavior cases must still pass unchanged; only the fixed-ID golden file changes (through a new ADR and a documented re-key, because IDs are stored).

**Lean format (D-089 to D-091).** Consolidated from 36 to 7 case IDs (TC-ID-011 moved to TC-MIG-011 in the second pass): the vectors are rows of the fixed-ID golden test (TC-ID-020), two property tests (TC-ID-021), and integration cases for what only a real import shows. The added/duplicate counts of the identical-row scenarios are in TC-IMP-016; the cases here assert the IDs. Absorbed IDs are listed at the end and are never reused.

## 1 Coverage of the PRD's FR-IMP-12 criteria

| FR-IMP-12 AC | Cases |
|---|---|
| #1 stability (same file, overlapping file, later export) | TC-ID-001, TC-ID-018, TC-IMP-016 |
| #2 distinctness | TC-ID-020, TC-ID-021, TC-ID-001, TC-ID-032 |
| #3 independence of file name, row order, import order, batch | TC-ID-021, TC-ID-001 |
| #4 two identical rows add two; re-import adds none | TC-ID-001, TC-IMP-016 |
| #5 later file with only one of the two adds none | TC-ID-001, TC-IMP-016 |
| #6 three identical after two adds exactly one | TC-ID-001, TC-IMP-016 |
| #7 documented algorithm, fixed-ID tests | TC-ID-020, TC-ID-026 |
| #11 one normalization procedure | TC-ID-020, TC-ID-021, TC-ID-001 |
| R-007 (partial export) | TC-ID-001, TC-ID-028 |

## 2 Cases

**TC-ID-020** Fixed-ID golden vectors  
Pri: P0 | Level: U | Req: FR-IMP-12#2, FR-IMP-12#3, FR-IMP-12#7, FR-IMP-12#11, FR-IMP-03#1, D-073 | Data: `architecture/id-test-vectors.md` (V01..V13); the unit inputs below  
Anchor: FR-IMP-12#7, ADR 0013, D-073.  
New failure: any change of the algorithm, the normalization or the amount parsing changes an ID or an equality.  
Expect: the implementation reproduces every listed ID exactly, and each row below holds. The golden file is frozen: a pull request that edits it fails review unless it carries a new ADR and a documented re-key migration; a one-character change to the algorithm makes this test fail (mutation check once per milestone).

| Row | Inputs | Expect |
|---|---|---|
| v1 | V01 vs V02; V07 vs V08; V09 vs V10 | equal |
| v2 | V01 vs V03 (credit vs debit, same amount); V04 vs V05; V11 vs V12 | different |
| v3 | a card credit -35.00 and a charge 35.00, same merchant and day | different |
| a1 | base row (cal, CARD-A, 2026-03-05, debit, 420.50, "Alpha Market") vs one change each of provider, account, date +1 day, direction, amount +0.01, one letter of the description | 7 distinct IDs |
| a2 | base row vs a change of only the case, the whitespace or the effective date | equal |
| a3 | a Discount row and a Poalei row both dated "03/04/2026", same description, amount and account label | 2026-03-04 vs 2026-04-03; different |
| m1 | "420.5", "420.50", "420.500", "0420.50" | equal |
| m2 | "1,234.50" vs number 1234.5 | equal |
| m3 | "420.505" | unparseable; never rounded into another ID |
| n1 | "ＡＬＰＨＡ market" (full-width, NFKC) | normalizes to "alpha market" |
| n2 | "Alpha\u200f market", "Alpha\u202b market\u202c" (direction and invisible marks) | "alpha market" |
| n3 | a Hebrew word with vowel points (invented) | equals the plain word |
| n4 | "Alpha \u201cMarket\u201d \u2013 2" vs "Alpha \"Market\" - 2" | equal |
| n5 | "  Alpha \t\u00a0 market  "; "ALPHA MARKET" | "alpha market" |
| n6 | "Alpha Market" vs "Alpha Markets" | different |
| n7 | the ID builder, the search and the rule matcher | call the same normalization function, with a fixed version frozen with the ID version |
| x1 | an identity extra `installment=2/12` vs the same value with outer spaces, an invisible mark or a no-break space; vs no extra; vs `3/12` | equal; different; different |

Mutation check, M2 (2026-12-21): 19 one-line mutants of `packages/domain/src/identity` and `money` (drop direction, account, provider, occurrence or extras; amount as a decimal; raw description; another separator; a 31-character hash; each normalization step removed; extras not normalized; occurrences from 0; 3-decimal amounts accepted) were run against this case. All were killed except "extras not normalized", which survived and became row x1; "occurrences from 0" is killed by TC-ID-021.

**TC-ID-021** ID properties (property tests)  
Pri: P0 | Level: U | Req: FR-IMP-12#2, FR-IMP-12#3, FR-IMP-12#11 | Data: generated rows with random identical groups and random dates (fast-check, at least 1,000 cases per run, recorded seed)  
Anchor: FR-IMP-12#3, FR-IMP-12#11.  
New failure: an ID depends on row order or on noise, two rows of one file share an ID, or normalization is not idempotent.  
Expect: (1) any permutation of a file's rows gives the same set of (content, occurrence) -> ID pairs; identical rows get the same set of IDs whichever comes first. (2) adding invisible characters or extra whitespace or changing the case of descriptions changes no ID; normalizing twice equals normalizing once. (3) the IDs of one file have no repeats; occurrences are numbered per identical group (a file with "Coffee Kiosk Nu 18.00" twice on 02/03 and once on 03/03 gives occurrences 02/03: 1, 2; 03/03: 1).

**TC-ID-001** IDs across real imports  
Pri: P0 | Level: I | Req: FR-IMP-12#1, FR-IMP-12#2, FR-IMP-12#3, FR-IMP-12#4, FR-IMP-12#5, FR-IMP-12#6, FR-IMP-12#10, FR-IMP-12#11, FR-IMP-13#4, FR-IMP-06#1, FR-IMP-06#2, FR-IMP-03#4, FR-IMP-01#1, FR-RUL-02, R-007, D-059 | Data: imp-cal-a (and copies), imp-ovl-1, imp-ovl-1-shuffled, imp-ovl-2, imp-ident-1, imp-ident-2, imp-ident-3, imp-variants-cal, imp-install2-m1, imp-install2-m2, .xlsx twins, DS-LV1 N=20,000, generated identical groups  
Anchor: FR-IMP-12, R-007.  
New failure: an ID depends on something outside the transaction (file name, batch, format, position), or an identical twin shares an ID.  
Expect (each row starts from an empty store; counts of the plain identical-row scenarios are in TC-IMP-016 rows d to g):

| Row | Imports | Expect |
|---|---|---|
| a | imp-cal-a twice | the ID set after the second import equals the first (sorted lists) |
| b | ovl-1, ovl-2; and the opposite order | the 5 shared transactions have one ID each; 15 distinct IDs; the same 15 in both orders |
| c | ovl-1, then ovl-1-shuffled | the same 10 IDs; 0 added |
| d | imp-cal-a as cal-march.csv, a.csv, "export (1).csv" | identical ID sets |
| e | the same 10 rows split 3+3+4 into three files | IDs equal those of the single-file import |
| f | imp-cal-a with CARD-A and a copy with CARD-B (another account) | 16 distinct IDs; both sets added |
| g | imp-cal-a and its .xlsx twins (text cells; true date and numeric cells, `123.5` vs `"123.50"`) | identical IDs; 0 added after the CSV |
| h | ident-2 | the two coffee rows have different IDs; all 3 distinct; each can be classified, noted and approved on its own |
| i | ident-2 twice | each duplicate points to its existing ID |
| j | ident-3, then ident-2 | 0 added; 3 coffee rows remain; the report says the file has fewer rows than the ledger for that group; nothing deleted |
| k | ident-1, classify and note its coffee row, then ident-2 | added: the second coffee row and Beta Fuel; the first coffee row keeps its ID, classification and notes |
| l | ident-2, undo, ident-2 | 3 added with the same three IDs as the first time (S7); an unrelated undo changes nothing |
| m | install2-m1, install2-m2, then both again | installments 1 of 3 and 2 of 3 of one deal (purchase date 2026-01-10) have 2 IDs; re-imports add 0; two identical purchases on one day each "1 of 3" are separated by the occurrence number |
| n | 50 identical rows; re-import; then 60 identical rows | 50 distinct IDs; 0 added; 10 added; the report shows 60 / 50 / 10 |
| o | DS-LV1 N=20,000 (every 50th row a copy of its predecessor); twice | 20,000 distinct IDs; copies have occurrences 1 and 2; the second import adds 0 |
| p | imp-cal-a, then imp-variants-cal ("  ALPHA   market " 420.5 on 05/03/2026 CARD-A) | duplicate of "Alpha Market" 420.50; a ledger search with the variant finds it; a rule keyword written as a variant matches the plain description |

**TC-ID-018** No user action and no reference changes an ID  
Pri: P0 | Level: I | Req: FR-DATE-03#1, FR-DATE-03#2, FR-IMP-12#1, FR-IMP-12#8, R-002 | Data: imp-cal-a; DS-CORE; a Cal-style file with a reference column, the same transaction later with another reference, and once without the column  
Anchor: FR-DATE-03, FR-IMP-12#8 (owner decision 2026-12-16 g).  
New failure: an edit or a provider reference changes the identity, so a re-import duplicates the row.  
Expect: setting, changing and clearing an effective date, a category, a flag, approval, notes, and setting and clearing the manual mark leave the ID unchanged; re-import skips the row and keeps the override (S8). The description is not editable (no control, direct request rejected). The ID is equal in the three reference variants; the later rows are duplicates; the reference is stored for diagnostics only and may add a "possible changed row" note; no setting makes it an identity input.

**TC-ID-032** Storage refuses a second row with an existing ID  
Pri: P1 | Level: I | Req: FR-IMP-12#1, FR-IMP-12#2 | Data: imp-ident-2  
Anchor: FR-IMP-12#2 (engineering safeguard; concurrency as an acceptance criterion is NON-V1, D-066).  
New failure: a race or a bug overwrites or merges a stored row.  
Expect: an insert of a second row with an existing ID in the same data set through the data layer is refused by a storage uniqueness guarantee; the first row is unchanged. Two sessions of one user confirming the same previewed file at once, 100 repetitions: exactly 3 rows each time, no unique-constraint error shown, the second import reports duplicates or "already imported".

**TC-ID-026** The algorithm is documented and versioned  
Pri: P1 | Level: M | Req: FR-IMP-12#7 | Data: architecture documents  
Anchor: FR-IMP-12#7.  
New failure: the code and the documented algorithm drift.  
Expect: the algorithm (inputs, normalization, hash, occurrence rule, version prefix) is in an accepted architecture document; the stored ID carries its version; the document states the freeze rule and the re-key procedure; the constants match (spot check: three vectors recomputed by a hand-written script).

**TC-ID-028** Identical-row group report  
Pri: P1 | Level: I | Req: FR-IMP-12, R-007 | Data: imp-ident-2 then imp-ident-3 [PROPOSED: QR-33]  
Anchor: R-007.  
New failure: odd identical-row counts are committed unseen.  
Expect: before commit the report lists the group "Coffee Kiosk Nu 18.00, 2026-03-02" with file 3, ledger 2, to add 1; for imp-ident-1 "file 1, ledger 2, add 0".

## 3 What QA checks in ADR 0013 against the PRD (design review notes)

1. The ADR narrows FR-IMP-12 ("and the provider's reference number when a reliable one exists"): the reference is only checked. The owner confirmed this on 2026-12-16 (decision g: optional, not part of the ID); the PRD wording of FR-IMP-12 must be amended accordingly.
2. The ADR takes the date, direction and amount from the file and ignores the classified type: consistent with FR-DATE-03 and with the requirement that reclassification never changes IDs.
3. Normalization is generous (case, spacing, Hebrew points): consistent with TC-ID-020 rows n1 to n7; the cost is that two real transactions differing only in case or spacing merge (accepted consequence in the ADR).
4. The card date is the purchase date (decided 2026-12-16); installments are decided (D-059, ADR 0019: each installment its own transaction, installment number in the identity): TC-ID-001 row m is firm.
5. The occurrence numbering is order-independent for identical rows, which is exactly what the PRD requires.

## Absorbed IDs (D-091)

Retired IDs are never reused. A reference to an old ID means the row named here.

| Old | Absorbed into | Note |
|---|---|---|
| TC-ID-002 | TC-ID-001 | row b |
| TC-ID-003 | TC-ID-001, TC-ID-021 | row c; property 1 |
| TC-ID-004 | TC-ID-001 | row h |
| TC-ID-005 | TC-ID-001 | row i |
| TC-ID-006 | TC-ID-001, TC-IMP-016 | counts in TC-IMP-016 row e |
| TC-ID-007 | TC-ID-001, TC-IMP-016 | counts in TC-IMP-016 rows f, g |
| TC-ID-008 | TC-ID-001 | row j |
| TC-ID-009 | TC-ID-001 | row k |
| TC-ID-010 | TC-ID-020, TC-ID-001 | rows n1 to n6; row p |
| TC-ID-011 | TC-MIG-011 | migrated rows share IDs |
| TC-ID-012 | TC-ID-001 | row m |
| TC-ID-013 | TC-ID-001 | row d |
| TC-ID-014 | TC-ID-001 | row e |
| TC-ID-015 | TC-ID-001 | row f |
| TC-ID-016 | TC-ID-020 | rows v2, v3 |
| TC-ID-017 | TC-ID-020 | rows a1, a2 |
| TC-ID-019 | TC-ID-018 | |
| TC-ID-022 | TC-ID-001 | row o |
| TC-ID-023 | TC-ID-001 | row g |
| TC-ID-024 | TC-ID-001 | row l |
| TC-ID-025 | TC-ID-032 | concurrent confirm |
| TC-ID-027 | TC-ID-018 | reference |
| TC-ID-029 | TC-ID-020 | rows m1, m2, m3 |
| TC-ID-030 | TC-ID-020 | row a3 |
| TC-ID-031 | TC-ID-021 | property 3 |
| TC-ID-033 | TC-ID-001 | row n |
| TC-ID-034 | TC-ID-018 | description not editable |
| TC-ID-035 | TC-ID-001 | row h |
| TC-ID-036 | TC-ID-020, TC-ID-001 | rows n1 to n7; row p |

## Changelog

- 2026-12-15: Initial draft (QA lead).
- 2026-12-17: Round 4: TC-ID-036 (D-073).
- 2026-12-17: Consolidation pass (D-089 to D-091): 36 case IDs to 8; vectors as rows of the golden test, two property tests; absorbed IDs listed above.
