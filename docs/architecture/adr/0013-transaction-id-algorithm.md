# 0013 Transaction ID algorithm
Status: draft
Date: 2026-12-15
Owner: software architect

Implements: FR-IMP-12, FR-IMP-06, FR-DATE-03, D-020. Addresses: Q-012, R-002, R-007.

## Context

Every transaction needs a unique, deterministic ID so that re-importing the same
transaction (same file, overlapping file, later export) is recognized as a duplicate,
while genuinely identical rows (same date, amount, merchant) stay distinct (D-020).
The ID must not depend on file name, row order, import order, batch, classification,
the effective date or any user edit.

Two facts shape the design:

1. Real provider samples are not available for Isracard, Amex and Max (Q-007), and no
   sample has been checked for a reliable per-row reference number. The algorithm must
   therefore work with NO provider reference and treat the reference as optional.
2. FR-MIG-04 requires migrated 2026 rows to get IDs that match later provider imports.
   The legacy sheet holds only date, description, amount and card identifier (PRD section 7;
   no reference column is known). Any ID scheme that REQUIRES a reference would give
   migrated rows different IDs from the same rows in a later export, and the 2026 history
   would be duplicated on the first overlapping import.

## Options considered

A. Provider reference as the identity (ID = hash(provider, account, reference)). Simple and
   robust to content changes, but needs a reliable, unique, stable reference for every
   provider (unknown), and breaks migration dedupe (legacy rows have none).
B. Content hash only (provider, account, date, direction, amount, normalized description)
   plus an occurrence number among identical rows. Works with the data we know we have,
   matches migration, handles identical rows. Weak spot: a provider that changes a row's
   content between exports (description edited, pending to posted) looks like a new row.
C. Content hash plus occurrence (B) with the reference stored and used only as a checking
   signal, and an optional per-provider "identity extras" list for provider fields that
   genuinely distinguish otherwise identical rows (for example an installment number).
D. Fuzzy matching (similarity). Rejected: non-deterministic, violates FR-IMP-12.

## Decision

Option C. Algorithm "ID v1".

### Inputs (all taken from the parsed row, never from user edits)

| Input | Rule |
|-------|------|
| `provider` | Provider code, e.g. `cal`, `discount`. |
| `account_key` | The immutable opaque key of the household account/card the row belongs to (a short code such as `card-a`, assigned when the account is created, never derived from the real card/account number, never changed or reused). The template maps the file's account/card identifier (or the account the user picks at upload) to an account. |
| `original_date` | Calendar date `YYYY-MM-DD` after parsing with the provider's date format (Discount MM/DD/YYYY, others DD/MM/YYYY). Never the effective date (FR-DATE-03). |
| `direction` | `debit` or `credit`, taken from the file (sign, or debit/credit column). Not the classified type: classification can change, the ID must not. |
| `amount_minor` | Absolute amount in agorot as an integer, parsed from the text/number exactly (no floating point). `"1,234.50"` and the number `1234.5` both give `123450`. |
| `desc_norm` | Normalized description (below). |
| `extras` | Optional ordered list of `name=value` pairs defined by the provider's identity profile (empty in V1 unless samples show a need). Values normalized like descriptions. |
| `occurrence` | 1-based number among rows with the same content (below). |

The provider's reference number is NOT an input in the default profile (see "Reference
handling"). The file name, row number and batch are never inputs.

### Description normalization (`normalizeDescription`, frozen with v1)

Applied in this order:

1. Unicode NFKC.
2. Remove bidi and invisible characters: U+200B, U+200C, U+200D, U+200E, U+200F, U+202A..U+202E, U+2066..U+2069, U+FEFF, U+00AD.
3. Remove Hebrew points and cantillation: U+0591..U+05BD, U+05BF, U+05C1, U+05C2, U+05C4, U+05C5, U+05C7.
4. Map typographic variants: U+2018, U+2019, U+02BC, U+05F3 to `'`; U+201C, U+201D, U+201E, U+05F4 to `"`; U+2011, U+2012, U+2013, U+2014, U+2212 (dashes and minus) and U+05BE (maqaf) to `-`.
5. Replace every run of whitespace and control characters (including tab, newline, NBSP, C0 and C1 controls) by one ASCII space; trim both ends.
6. Lower-case with the locale-independent Unicode lower-casing (Hebrew has no case).

Digits, other punctuation and word order are kept. Normalization is deliberately generous
so the same transaction exported as .xlsx and as .csv, or with and without invisible
direction marks, gets the same ID. The normalized text is stored (`description_norm`) and
is also the text used for keyword matching (keywords get the same steps 1..6).

### Hash

```
canonical = join( U+001F,
    "cflow-txid-v1", provider, account_key, original_date, direction,
    decimal(amount_minor), desc_norm, extras_joined, decimal(occurrence) )
extras_joined = join( U+001E, [ name + "=" + normalized_value ... ] )   (empty string if none)
id = "t1_" + first 32 lowercase hex chars of SHA-256( UTF-8(canonical) )
```

128 bits of hash, so accidental collision is not a practical concern; a unique database
constraint on `transaction.id` is the backstop. The `t1_` prefix is the algorithm version.
The v1 algorithm is FROZEN once the first real transaction is stored; any change creates
`t2_` with a documented re-key migration, and the v1 test vectors stay forever.

The "content key" is the same string without the occurrence number; it is stored
(`content_key`, hash) next to the occurrence so that groups of identical rows can be
queried and reported.

### Occurrence numbers

Within one file, rows are grouped by content key (identical provider, account, date,
direction, amount, normalized description, extras). A group of n rows receives occurrence
numbers 1..n in file order (identical rows are interchangeable, so the order is
irrelevant to the result). Each (content key, k) yields one ID. At commit, a row is a
duplicate if and only if its ID already exists in the ledger.

Consequences, which are exactly the PRD acceptance criteria (scenarios S1..S7 below):
a file with two identical rows adds two; re-import adds none; a later file with only one
of them adds none; a file with three after a file with two adds one.

Commits for the same provider are serialized (database advisory lock) so two concurrent
imports cannot both claim the same occurrence; the unique constraint is the backstop.

### Overlapping and partial exports (R-007)

- An export cut in the middle of a day holds `m` of the day's `n` identical rows: it gets
  occurrences 1..m. A later complete export gets 1..n and adds only m+1..n. An earlier
  partial export never overcounts, a later one fills the gap.
- If a LATER export holds FEWER identical rows than the ledger (the provider dropped or
  re-dated a row), nothing is removed; the import report shows "file has fewer rows than
  the ledger for this group".
- The import report always lists every group of identical rows (n >= 2) with the number
  in the file, the number already in the ledger and the number added, so odd counts are
  visible before commit (the R-007 mitigation).
- Preview warning: if a large share of the "new" rows fall on dates where the ledger
  already holds rows from another batch of the same account, the preview warns that the
  file may differ in format from earlier data (protects against wholesale mismatch, for
  example migrated descriptions that differ from export descriptions).

### Reference handling (optional, per provider profile)

Each provider has an identity profile (stored with its template, editable data):

| `reference_mode` | Meaning | ID effect |
|------------------|---------|-----------|
| `none` (default when the file has no reference) | no reference column | none |
| `check` (V1 default when a reference column exists) | the reference is stored in `provider_ref`; never part of the hash | none. Used for diagnostics: same reference with different content, or one content group carrying references already stored on other rows, is reported as "possible changed row" in the import report instead of being silently added |
| `identity` (reserved, NOT enabled in V1) | reference appended as an extra | different references split otherwise identical rows; requires the reference to be present on every row, unique per account and stable across overlapping exports |

Why `check` and not `identity` by default: migrated rows have no reference (breaks
FR-MIG-04) and an unstable reference would create duplicates. `identity` may be enabled for
one provider only when its samples prove all of: present on 100 percent of rows, unique within
an account, identical in two overlapping exports of the same period, AND the migrated range
for that provider is covered by references or a one-off backfill is planned. Enabling it is a
profile change made BEFORE that provider's first real import (the profile participates in IDs, so it
cannot change afterwards without re-keying).

This slightly narrows the wording of FR-IMP-12 ("and the provider's reference number when a
reliable one exists"): the reference is used when reliable, as a check by default and as an
identity extra when proven. See the question to the owner/parent in the architect's report
(Q-032).

### Identity extras (installments and similar)

Some card exports repeat the same deal date, amount and description every month for each
installment, distinguished only by an installment column. Under occurrence numbering the
second month's row would look like a duplicate and be wrongly skipped. If samples show this, the provider
profile lists `installment` (or whichever field distinguishes the rows) as an identity
extra. Migrated rows would lack it (see R-013); this is why the sample checklist asks
exactly how installments appear.

### Where the code lives

`packages/domain/src/identity/` (pure functions, no I/O): `normalizeDescription`,
`parseAmountMinor`, `buildContentKey`, `assignOccurrences`, `transactionId`. Server-only
(uses Node crypto). The ID vectors below are test fixtures and live in
`packages/domain/test/fixtures/id-vectors.json`.

## Why

- Needs nothing the project does not already have; migration-compatible; deterministic;
  satisfies every acceptance criterion of FR-IMP-12 and FR-DATE-03.
- Keeps the door open for providers with a trustworthy reference without betting on it.
- Normalization is generous because the main real-world enemy of dedupe is the same row
  exported in slightly different text form, not two different rows that normalize to the same text.

## Consequences

- Two different real transactions whose descriptions differ only in what normalization removes
  (case, spacing, invisible marks) are treated as identical. Accepted.
- A provider that edits a row's description or amount between exports will create a
  duplicate. The `check` mode, the duplicate-group report and import undo are the mitigations.
- The legacy sheet's descriptions must equal export descriptions after normalization for
  migration dedupe to work (R-013); verified with the migration sample in the checklist.
- Account keys are immutable data; restoring a backup elsewhere keeps IDs stable because the
  ID contains the key, not a database-generated id.

## What depends on real provider formats (marked open until samples arrive)

| # | Decision | Needs |
|---|----------|-------|
| D1 | Is there a reference column, is it reliable, which `reference_mode` | every provider sample, two overlapping exports |
| D2 | Which date column is the original date (deal date vs charge date) for cards | card samples |
| D3 | Installment representation, whether identity extras are needed | Isracard, Max, Cal, Amex samples with installment rows |
| D4 | How debit/credit is expressed (sign, two columns, wording) and how zero amounts appear | bank and card samples |
| D5 | Whether the description or amount of a row changes between exports (pending vs posted, foreign currency settlement) | two exports of the same period at different times |
| D6 | Whether the legacy sheet descriptions equal export descriptions after normalization | migration comparison sample |
| D7 | Account identifier shown in files (last digits only?) and how it maps to the household's accounts | every sample |
| D8 | Text encoding and delimiter of CSV exports (UTF-8 or windows-1255) | every CSV sample |

## Test vectors

Full inputs and expected IDs in `docs/architecture/id-test-vectors.md`. Builders add them as
fixed-ID tests (FR-IMP-12 AC) and add a property test: for random rows the ID is independent
of row order and of invisible/whitespace noise in the description.

## Critical question (optional)

Whether the provider reference should be inside the ID by default. Resolution proposed in
this ADR (check, not identity) pending the owner's confirmation via the parent (Q-032).
