# Transaction ID test vectors (ID v1)
Status: accepted
Date: 2026-12-17
Owner: software architect

Companion of ADR 0013. All data is invented. The expected IDs were computed with an
independent throwaway script that follows the ADR literally (not application code, not
kept in the repository). The builder's implementation must reproduce every ID below
exactly; a mismatch means the implementation, not the vector, is wrong, unless the ADR is
changed through a new ADR (v1 is frozen once real data exists).

## A. Fixed-ID vectors

Amounts are in agorot (`12350` = 123.50). Descriptions are in the JSON below (they contain
invisible and non-ASCII characters, written as escapes).

| Case | Provider | Account key | Original date | Direction | Amount (minor) | Occurrence | Extras | Expected ID |
|------|----------|-------------|---------------|-----------|----------------|------------|--------|-------------|
| V01 | cal | card-a | 2026-03-05 | debit | 12350 | 1 | - | `t1_a025ebaccc897bfda59388a21c3a0952` |
| V02 | cal | card-a | 2026-03-05 | debit | 12350 | 1 | - | `t1_a025ebaccc897bfda59388a21c3a0952` |
| V03 | cal | card-a | 2026-03-05 | credit | 12350 | 1 | - | `t1_c10ba0a4c600aad2ceee67d02a0193cc` |
| V04 | cal | card-a | 2026-03-05 | debit | 12350 | 2 | - | `t1_70f3bb108caf8e5e1218bc6e78b138ee` |
| V05 | cal | card-a | 2026-03-05 | debit | 12350 | 3 | - | `t1_49eef3a2f90a5d3358c8cc61915a83ad` |
| V06 | cal | card-b | 2026-03-05 | debit | 12350 | 1 | - | `t1_15e9c4b508d31a2d3c7d2e037fd8e34c` |
| V07 | discount | bank-a | 2026-04-01 | credit | 1050000 | 1 | - | `t1_f95f31f3e832ddbcf1919bdfb3f19b3f` |
| V08 | discount | bank-a | 2026-04-01 | credit | 1050000 | 1 | - | `t1_f95f31f3e832ddbcf1919bdfb3f19b3f` |
| V09 | isracard | card-c | 2026-05-10 | debit | 9900 | 1 | - | `t1_cd5f7dac2f6da4e6cc6b165be20f4ec7` |
| V10 | isracard | card-c | 2026-05-10 | debit | 9900 | 1 | - | `t1_cd5f7dac2f6da4e6cc6b165be20f4ec7` |
| V11 | max | card-d | 2026-06-02 | debit | 8333 | 1 | [['installment', '2/12']] | `t1_8df894b6f6fc73740eda6116a7b5b1dc` |
| V12 | max | card-d | 2026-06-02 | debit | 8333 | 1 | [['installment', '3/12']] | `t1_d6823244a094ed3bf0098a6be3671b07` |
| V13 | max | card-d | 2026-06-02 | debit | 5 | 1 | - | `t1_51009e718bd35aeb2e67b95264808f40` |
| V14 | max | card-d | 2026-06-02 | debit | 0 | 1 | - | `t1_4e9309d1e5caf4ab7031fbd29da3f8b0` |
| V15 | max | card-d | 2026-06-02 | credit | 0 | 1 | - | `t1_6d9d1c4a26e7edb7b1fe3ee6c11fdb82` |

Assertions that must hold:

- V01 = V02 (same row, V02 has extra spaces, a no-break space, bidi marks and upper case).
- V01 != V03 (credit vs debit), V01 != V04 != V05 (occurrence 1, 2, 3), V01 != V06 (other card).
- V07 = V08 (Hebrew with points and a bidi mark equals the plain text).
- V09 = V10 (typographic quotes and en dash equal plain quotes and hyphen).
- V11 != V12 (identity extra `installment` differs).
- V13 shows a very small amount (5 agorot) is hashed like any other.
- V14 and V15 show a zero amount is hashed like any other (zero rows are stored, D-088); V14 != V15 (direction), both use the description "ZERO FEE NOTICE".

## B. Scenarios (behavior of `assignOccurrences` plus duplicate lookup)

Let X be a row content (any), written X{k} for its occurrence k.

| # | Existing ledger | Imported file | Expected new rows | PRD link |
|---|-----------------|---------------|-------------------|----------|
| S1 | empty | X, X | 2 (X1, X2) | FR-IMP-12 AC "two identical rows adds two" |
| S2 | X1, X2 | X, X | 0 | re-import adds none |
| S3 | X1, X2 | X (one row) | 0 | later overlapping file with one of two adds none |
| S4 | X1, X2 | X, X, X | 1 (X3) | three after two adds one |
| S5 | X1 | X, X | 1 (X2) | cut export completed by later export (R-007) |
| S6 | X1, X2 | same file, rows in reverse order | 0 | order independence |
| S7 | batch A added X1, X2 and was undone | X, X | 2 | re-import after undo, FR-IMP-13 |
| S8 | X1 with effective date changed | X | 0, existing record untouched | FR-DATE-03 |
| S9 | X1 (csv import) | the same transaction from an xlsx file with a numeric amount `123.5` instead of `"123.50"` | 0 | csv and xlsx give one ID |
| S10 | X1 | X with a different provider reference value, reference_mode check | 0, plus a "possible changed row" note in the report | ADR 0013 reference handling |
| S11 | a legacy row (identity_status legacy) equal to an export row after normalization | the export row | 0 (duplicate by ID) | D-048 |
| S12 | a legacy row whose description has a prefix added by the old script | the export row | 0 inserted; 1 adoption proposed; after confirmation the legacy row is re-keyed to the export ID and the next re-import of the same file adds 0 | ADR 0013 adoption |
| S13 | as S12 but the user rejects the adoption | the export row | 1 new row, the legacy row stays legacy | ADR 0013 adoption |
| S14 | two identical legacy rows and an export with two identical rows, differing description prefix | the file | 2 adoptions paired in occurrence order; no row inserted | ADR 0013 adoption |
| S15 | export amount `12.345` (three decimals) | the file | the row is unparseable (`amount_precision`), nothing rounded | D-044 |
| S16 | card installment rows 2/12 and 3/12 of one deal with equal date, amount, description | two monthly files | 2 transactions (V11 and V12), re-import of either file adds 0 | ADR 0019 |
| S17 | empty | a file with the zero rows V14 and V15 | 2 new rows stored (amount 0), the preview shows the informational `zero_amount` line with both row numbers, no totals change; re-import adds 0 | D-088, FR-IMP-08 |

## C. Fixture file for builders

Copy to `packages/domain/test/fixtures/id-vectors.json` (descriptions are JSON-escaped; amount
and date are already normalized values).

```json
[
 {
  "case": "V01",
  "provider": "cal",
  "account_key": "card-a",
  "original_date": "2026-03-05",
  "direction": "debit",
  "amount_minor": 12350,
  "description": "SUPER SHOP TLV",
  "extras": [],
  "occurrence": 1,
  "id": "t1_a025ebaccc897bfda59388a21c3a0952"
 },
 {
  "case": "V02",
  "provider": "cal",
  "account_key": "card-a",
  "original_date": "2026-03-05",
  "direction": "debit",
  "amount_minor": 12350,
  "description": "  \u200fsuper\u00a0shop   tlv\u200e ",
  "extras": [],
  "occurrence": 1,
  "id": "t1_a025ebaccc897bfda59388a21c3a0952"
 },
 {
  "case": "V03",
  "provider": "cal",
  "account_key": "card-a",
  "original_date": "2026-03-05",
  "direction": "credit",
  "amount_minor": 12350,
  "description": "SUPER SHOP TLV",
  "extras": [],
  "occurrence": 1,
  "id": "t1_c10ba0a4c600aad2ceee67d02a0193cc"
 },
 {
  "case": "V04",
  "provider": "cal",
  "account_key": "card-a",
  "original_date": "2026-03-05",
  "direction": "debit",
  "amount_minor": 12350,
  "description": "SUPER SHOP TLV",
  "extras": [],
  "occurrence": 2,
  "id": "t1_70f3bb108caf8e5e1218bc6e78b138ee"
 },
 {
  "case": "V05",
  "provider": "cal",
  "account_key": "card-a",
  "original_date": "2026-03-05",
  "direction": "debit",
  "amount_minor": 12350,
  "description": "SUPER SHOP TLV",
  "extras": [],
  "occurrence": 3,
  "id": "t1_49eef3a2f90a5d3358c8cc61915a83ad"
 },
 {
  "case": "V06",
  "provider": "cal",
  "account_key": "card-b",
  "original_date": "2026-03-05",
  "direction": "debit",
  "amount_minor": 12350,
  "description": "SUPER SHOP TLV",
  "extras": [],
  "occurrence": 1,
  "id": "t1_15e9c4b508d31a2d3c7d2e037fd8e34c"
 },
 {
  "case": "V07",
  "provider": "discount",
  "account_key": "bank-a",
  "original_date": "2026-04-01",
  "direction": "credit",
  "amount_minor": 1050000,
  "description": "\u05de\u05e9\u05db\u05d5\u05e8\u05ea \u05d7\u05d1\u05e8\u05ea \u05d3\u05d5\u05d2\u05de\u05d4",
  "extras": [],
  "occurrence": 1,
  "id": "t1_f95f31f3e832ddbcf1919bdfb3f19b3f"
 },
 {
  "case": "V08",
  "provider": "discount",
  "account_key": "bank-a",
  "original_date": "2026-04-01",
  "direction": "credit",
  "amount_minor": 1050000,
  "description": "\u05de\u05b7\u05e9\u05b0\u05db\u05d5\u05e8\u05ea  \u05d7\u05d1\u05e8\u05ea\u200f \u05d3\u05d5\u05d2\u05de\u05d4",
  "extras": [],
  "occurrence": 1,
  "id": "t1_f95f31f3e832ddbcf1919bdfb3f19b3f"
 },
 {
  "case": "V09",
  "provider": "isracard",
  "account_key": "card-c",
  "original_date": "2026-05-10",
  "direction": "debit",
  "amount_minor": 9900,
  "description": "STORE \u201cX\u201d \u2013 BRANCH 7",
  "extras": [],
  "occurrence": 1,
  "id": "t1_cd5f7dac2f6da4e6cc6b165be20f4ec7"
 },
 {
  "case": "V10",
  "provider": "isracard",
  "account_key": "card-c",
  "original_date": "2026-05-10",
  "direction": "debit",
  "amount_minor": 9900,
  "description": "store \"x\" - branch 7",
  "extras": [],
  "occurrence": 1,
  "id": "t1_cd5f7dac2f6da4e6cc6b165be20f4ec7"
 },
 {
  "case": "V11",
  "provider": "max",
  "account_key": "card-d",
  "original_date": "2026-06-02",
  "direction": "debit",
  "amount_minor": 8333,
  "description": "EXAMPLE STORE",
  "extras": [
   [
    "installment",
    "2/12"
   ]
  ],
  "occurrence": 1,
  "id": "t1_8df894b6f6fc73740eda6116a7b5b1dc"
 },
 {
  "case": "V12",
  "provider": "max",
  "account_key": "card-d",
  "original_date": "2026-06-02",
  "direction": "debit",
  "amount_minor": 8333,
  "description": "EXAMPLE STORE",
  "extras": [
   [
    "installment",
    "3/12"
   ]
  ],
  "occurrence": 1,
  "id": "t1_d6823244a094ed3bf0098a6be3671b07"
 },
 {
  "case": "V13",
  "provider": "max",
  "account_key": "card-d",
  "original_date": "2026-06-02",
  "direction": "debit",
  "amount_minor": 5,
  "description": "MINIMAL FEE",
  "extras": [],
  "occurrence": 1,
  "id": "t1_51009e718bd35aeb2e67b95264808f40"
 },
 {
  "case": "V14",
  "provider": "max",
  "account_key": "card-d",
  "original_date": "2026-06-02",
  "direction": "debit",
  "amount_minor": 0,
  "description": "ZERO FEE NOTICE",
  "extras": [],
  "occurrence": 1,
  "id": "t1_4e9309d1e5caf4ab7031fbd29da3f8b0"
 },
 {
  "case": "V15",
  "provider": "max",
  "account_key": "card-d",
  "original_date": "2026-06-02",
  "direction": "credit",
  "amount_minor": 0,
  "description": "ZERO FEE NOTICE",
  "extras": [],
  "occurrence": 1,
  "id": "t1_6d9d1c4a26e7edb7b1fe3ee6c11fdb82"
 }
]
```

## Changelog
- 2026-12-15: Initial vectors (architect).
- 2026-12-17: Added V14, V15 and scenario S17 for zero-amount rows (D-088); IDs computed with the same independent method as V13 (the method reproduces V13).
