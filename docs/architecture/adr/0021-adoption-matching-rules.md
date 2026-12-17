# 0021 Adoption step: the "looser comparison" and the compatibility check, exactly
Status: accepted
Date: 2026-12-17
Owner: software architect
Refines: ADR 0013 (adoption step), FR-MIG-07, D-057. Answers QA finding QR-05 (the looser comparison was not defined).

## Context
Migrated (legacy) rows get IDs from the same algorithm as imports. If the legacy sheet's text differs from the provider's text, a later import finds no ID match and would add duplicates. The adoption step pairs such an incoming row with an unmatched legacy row and, after the owner's confirmation, re-keys the legacy row (ADR 0013). QA must be able to assert the comparison, so it is defined here with integer thresholds and no fuzzy scoring (fuzzy scores differ between implementations and cannot be asserted).

## Decision

### 1. Candidates (hard criteria, all required, no tolerance)
For an incoming row `r` that is NOT a duplicate by ID, a legacy row `l` is a candidate only if ALL hold:
1. `l.identity_status = 'legacy'` (not yet matched or adopted), not in an undone batch.
2. Same provider and same account key.
3. Same direction (`debit`/`credit`).
4. Exactly the same `amount_minor` (integer equality; never a tolerance).
5. The same original date, with ONE exception for card installment rows: `l.original_date = r.billing_date` is also accepted (the sheet may have used the billing date, ADR 0019); such a pair is labelled "date differs: sheet used the billing date".
There is no window of plus or minus days: a one-day difference is a different transaction or a data problem, shown as unmatched.

### 2. Text comparison (the "looser comparison")
Let `N(x)` be `normalizeDescription(x)` (ADR 0013). Define the **loose key** `K(x)`:
1. Take `N(x)`.
2. Unicode decomposition (NFD) and remove combining marks (accents, Hebrew points already removed).
3. Fold Hebrew final letters to their regular forms (ך to כ, ם to מ, ן to נ, ף to פ, ץ to צ).
4. Keep only characters whose Unicode category is a letter (L*) or a number (N*); remove every other character (spaces, punctuation, quotes, dashes, slashes, asterisks, symbols).
Let `a = K(legacy text)`, `b = K(incoming text)`, `|x|` the number of characters.

Classes (evaluated in this order; the first that holds wins):
- **Exact** (not a candidate here): `N` equal means ID match.
- **Class A (same text, different punctuation, spacing or final letters)**: `a = b`.
- **Class B (one text contains the other)**: `a ≠ b`, the shorter key occurs as ONE contiguous substring of the longer, the shorter has at least **6** characters, and `10 * |shorter| >= 6 * |longer|` (the shorter covers at least 60 percent of the longer). Typical causes: a prefix such as a card name added by the old script, or a truncated or extended description.
- **Otherwise: no text match.** Digits are letters-or-numbers, so "STORE 12" and "STORE 21" never match; there is no edit-distance, no synonym list, no word reordering.
The thresholds 6 and 60 percent are constants of ADR 0021 stored in one config object; changing them needs a new ADR (they decide how many pairs are proposed, never what is merged: every pair needs the owner's confirmation).

### 3. Pairing inside a group
Group candidates by (provider, account, direction, amount, date). Within a group, incoming rows keep file order and legacy rows are ordered by their migration sequence (batch row order, then ID). Pair class A first, then class B, one to one (a legacy row is used at most once). Leftover incoming rows stay "new"; leftover legacy rows stay legacy.
A group is **ambiguous** when some incoming row has more than one legacy candidate of the same class, or some legacy row more than one incoming candidate, after pairing. Ambiguous groups are shown with a warning, never confirmed by "confirm all", and need an explicit choice per row.

### 4. What the owner sees (side by side, on screen only)
One line per proposed pair, grouped by class (A, B, ambiguous):
- source: legacy row | incoming row; account; direction;
- date (and billing date for the installment exception, with the label), amount;
- description as stored in each, the normalized form `N`, and a character-level highlight of what differs (inserted or removed characters of `K`);
- class badge (A, B, ambiguous, or "date differs"), installment number n of N of the incoming row when present;
- the legacy row's category, flag, notes, approval state (they are kept);
- counters at the top: "confirmed duplicates by ID", "proposed adoptions A", "proposed adoptions B", "ambiguous", "new", and "legacy rows in this file's date range left unmatched" (information).
Buttons: confirm group, reject group, confirm all non-ambiguous, per-row choice for ambiguous groups. Text appears only in the owner's browser; nothing about descriptions is logged.

### 5. What a confirmed adoption changes
- The legacy row's `id` becomes the ID the incoming row computes (audited `rekey`: old id, new id, batch, user, class), `identity_status` becomes `confirmed`.
- File-only attributes are filled: `provider_ref`, `billing_date`, `installment_no`, `installment_total`; `description` and `description_norm` become the provider's text (the legacy text is preserved in the audit entry), so the row equals a native import; `effective_date` is set from the billing date only for installment rows and only if empty (source `import`).
- Never changed: category, flag, notes, classification source, approval state, original date, amount, direction, batch. (For the installment exception of criterion 5 the original date is kept as the sheet had it.)
- The incoming row is not inserted. Rejected pairs are inserted as new rows; the legacy rows stay legacy.
- Nothing is applied without the owner's explicit confirmation of the preview, and the whole adoption is one database transaction under the provider's lock. Adopted rows belong to the migration batch, so undoing the file import batch that triggered the adoption does not touch them (the undo warning says so); reversing a single adoption is not offered in V1 (the audit entry keeps the old ID and text for a manual repair).

### 6. Owner-run compatibility check (dry run)
Same engine, nothing written. Input: one real export per provider and account that the legacy sheet also covers. Output counts per provider: rows matched by ID; class A; class B; ambiguous; incoming rows with no legacy row ("new in the export"); legacy rows in the file's date range matched by nothing ("missing from the export"). Per-row detail is shown only on the owner's screen, with the same side-by-side view.
- **Pass** for a provider: ambiguous = 0 and missing-from-the-export = 0 (every legacy row in the range found its provider row by ID, class A or class B). If class A or B counts are above 0 the result is "pass, adoption needed": the migration may be accepted and those rows go through the adoption step at the first real import.
- **Fail**: ambiguous above 0, or missing above 0. The owner then describes the pattern in words (never pastes real data); a builder may add a documented "legacy description profile" (a transform applied only to legacy text) in a new ADR, with invented fixtures.
- The recorded result contains only pass/fail and the counts (FR-MIG-07 AC).

### 7. Test-assertable examples (invented)
Legacy text, incoming text, same provider, account, direction, amount and date unless stated.
| # | Legacy | Incoming | Result |
|---|--------|----------|--------|
| 1 | `SUPER-SHOP  TLV` | `Super Shop TLV` | Class A (normalization keeps the dash, so the IDs differ; `K` equal) |
| 2 | `SUPER SHOP #12` | `SUPER SHOP 12` | Class A (`#` removed) |
| 3 | `שלומ` | `שלום` | Class A (final letter folded) |
| 4 | `MARKET NORTH` | `MARKET NORTH BRANCH 7` | Class B (11 of 18 characters, 0.61) |
| 5 | `MARKET` | `MARKET NORTH BRANCH 7` | none (6 of 18, below 60 percent) |
| 6 | `SUPER SHOP` | `CARD A SUPER SHOP` | Class B (9 of 14, 0.64) |
| 7 | `STORE 12` | `STORE 21` | none (digits differ) |
| 8 | `ABCDEF` | `ABCDEFGHIJ` | Class B (boundary: 6 of 10 = 0.60, accepted) |
| 9 | `ABCDEF` | `ABCDEFGHIJK` | none (6 of 11 = 0.545) |
| 10 | `ABCDE` | `ABCDEFGH` | none (shorter has 5 characters) |
| 11 | same text, amount 100.00 vs 100.01 | | none (amount must be exact) |
| 12 | same text, date one day apart | | none (no tolerance) |
| 13 | card installment, legacy date = incoming billing date | | candidate, labelled "date differs" |
| 14 | two legacy and two incoming identical rows | | two pairs in order, not ambiguous |
| 15 | two legacy rows both class-B candidates of one incoming row | | ambiguous group |
Case differences and extra spaces alone are already equalized by `normalizeDescription`, so they are ID matches and never reach this step.

## Why
Integer thresholds and set-like definitions are deterministic, identical in every implementation and assertable by QA; requiring the owner's confirmation keeps a wrong pairing impossible to apply silently; exact amount and date keep the candidate set tiny.

## Consequences
Two functions (`looseKey`, `classifyPair`) and a pairing routine in `packages/domain/src/identity/adoption`; test vectors above; QA cases assert the table. R-025 stays the residual risk (a wrong pair the owner confirms).

## Decision owner
The thresholds are a technical decision of the architect (cheap to change, and every pair needs the owner's confirmation in the preview anyway), so no owner question is asked. Stricter values would leave more rows to the "new" list, looser values would propose riskier pairs; the owner sees the effect in the compatibility check and can ask for a change.
