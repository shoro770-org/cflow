# Product (PRD) open questions

Status: draft
Date: 2026-12-16
Owner: product/PRD owner

Waiting for owner: 4

**How to answer.** Write your answer in the `Answer` column of the row. Answer in free language: `OK` accepts the recommended default, or write your own words; any clear intent is an answer, and the owning session restates its interpretation in the decision record if the wording was not exact. Several rows may be answered in one pass, but there is no blanket default: unmarked rows are NOT approved; "all recommended defaults except ..." is also valid for rows that have a default. The owning session (this file's owner) then updates the affected docs, records the decision in [decisions/log.md](../decisions/log.md), and deletes the row. A row is deleted only after the docs are updated and the decision is logged. There is no Q&A archive. One question lives in exactly one file; other roles refer to it by ID.

| ID | Question | Recommended default | Blocks | Details | Answer |
|----|----------|---------------------|--------|---------|--------|
| Q-033 | Legacy and provider sample rows for the ID compatibility check (FR-MIG-07, D-048, R-013) | Owner runs the check (FR-MIG-07) | M8-05; R-013 | [Q-033](#q-033) | |
| Q-041 | Legacy sheet: refunds, transfers, totals (FR-MIG-01, FR-MIG-02, R-004); questions in `architecture/migration-spec.md` section 5 | Owner confirms from the sheet; mapping goes in the migration spec | Migration spec; R-004 | [Q-041](#q-041) | |
| Q-074 | May you also mark your own rules as "whole word", and what happens on migration to the legacy sheet's own "bit"/"paybox" rules, which are plain substrings (FR-RUL-02, FR-MIG-03, D-062)? | Yes, a per-rule "whole word" option; on migration the legacy payment-app rules are replaced by the seeded whole-word rule and listed in the clean-up report | Migration spec; rules screen | [Q-074](#q-074) | |
| Q-079 | The legacy sheet has 2026 rows from American Express, a provider you dropped (D-071). Migrate them as history, or leave them out? | Migrate them as history: the provider label stays on the rows, there is no template and no future import | Migration spec | [Q-079](#q-079) | |

## Details

Context for the rows above. Answer in the table, not here.

### Q-033
To check that migrated rows will dedupe against later exports, a few trimmed legacy-sheet rows and the matching rows from the provider file are needed (see the sample list). Now a PRD requirement: FR-MIG-07, an owner-run compatibility check (D-048). Blocks M8-05. (R-013)

### Q-041
OWNER EXAMPLES RECEIVED 2026-12-16 (structure only; the real rows are not stored here). The legacy sheet has the columns: unique ID (empty in the examples), date, amount, description, provider, category, expense/income, relevant to ma'aser, notes. Observations: (1) INTERNAL TRANSFERS are ordinary rows in the category \"internal transfer\" with a positive amount; the expense/income column carries the direction (a card-company debit on the bank is an expense row; a transfer between the household's own accounts is an income row on the receiving side). (2) REFUNDS are rows with a NEGATIVE amount and the type expense, in the original expense category (for example a shop or clothing category, or the bank-fees category for a fee refund); the ma'aser flag can stay on a refunded row. (3) The provider column holds the issuer name and, in some rows, extra text such as digits or an amount, so the template for migration must normalize it. (4) The unique ID column is empty, consistent with D-048 (IDs come from the same algorithm as imports). Proposed mapping, to confirm: a negative amount on an expense row becomes a refund (type expense, refund indicator set, amount stored positive); internal-transfer rows keep their category and direction. STILL TO CONFIRM: do the sheet's monthly category totals include the internal-transfer rows and the unclassified rows?

How does the legacy sheet represent refunds and internal transfers (negative amount, credit column, income row), and do its monthly totals include internal transfers and unclassified rows? PROPOSED DEFAULT: the owner confirms from the sheet; the migration specification records the mapping to (type, refund indicator) before migration (FR-MIG-01, FR-MIG-02). Related: R-004.

QA finding QR-08 (S1) Reconciliation basis and the legacy representation

- **Where:** FR-MIG-02, FR-DASH-05 AC, FR-MIG-01, FR-CAT-04, FR-IMP-08.
- **Problems:**
  1. "per-category per-month totals equal those in the existing sheet" does not say how the sheet represents refunds (negative amounts? a credit column? as income?), nor whether its category totals include internal transfers and unclassified rows. If the legacy sheet counts a refund as positive income, cflow's net totals will legitimately differ and "zero differences" fails for a good reason.
  2. FR-DASH-05 AC (matrix equals the legacy sheet) conflicts with FR-CAT-04 (internal transfers excluded from dashboard category totals): either the matrix shows an internal-transfer row or the AC cannot hold.
  3. FR-IMP-08 requires an amount >= 0 plus type and refund indicator on every stored row; the PRD does not say how a legacy row becomes (type, refund indicator) when the sheet has a signed amount.
- **Fix:** define the reconciliation exactly: key = (sub category, calendar month of the original date); value = signed net sum (income positive, expense positive, refund negative), computed identically on both sides; internal transfer and unclassified rows are included in the report; the dashboard matrix shows or omits internal transfers by a documented rule; add the legacy-to-unified mapping (sign/columns -> type, refund indicator) to FR-MIG-01 as an AC with the quirks the owner knows (R-004). The final acceptance run is executed by the owner on real data (acceptance-plan.md). OQ-4.

### Q-074
The two seeded payment-app keywords now match whole words only (D-062). Two things are not decided. (1) Whether you may also mark your own rules as whole word; recommended yes, a simple per-rule switch, off by default. (2) The legacy sheet probably has its own "bit" and "paybox" rules; they are plain substrings and would still catch words such as "orbit", and migration transfers rules as they are (FR-MIG-03, D-012). Recommended: replace the legacy payment-app rules with the seeded whole-word rule and list the replacement in the clean-up report; every other rule migrates as it is. Blocks the migration specification.

### Q-079
Your example rows for the legacy sheet include an American Express row dated in March 2026. D-071 removed Amex as a provider for imports (not in V1 and not in the foreseeable future), but the history to migrate contains such rows. Options: (a) migrate them like every other row, keeping the provider label as history; no template and no future import for it (recommended: "migrate as it is", D-012); (b) leave them out of the migration (the 2026 totals would no longer match the sheet).

## Changelog
- 2026-12-16: Created from the former central questions file (decentralized model).
- 2026-12-16: Q-034 answered (D-058) and removed; free-language answers allowed.
- 2026-12-16: Merged main round 3: Q-051 narrowed (D-062); Q-074 added.
- 2026-12-16: Q-078 added (Amex status after D-065), then answered and removed (D-071: Amex is not a provider).
- 2026-12-16: 16 questions answered (D-072..D-080) and removed; Q-041 received the owner's examples; Q-079 added (legacy rows of a dropped provider).
