# 0019 Card transaction dates and installments
Status: accepted
Date: 2026-12-16
Accepted: 2026-12-16 (owner answers relayed by the coordinator)
Owner: software architect

Implements: D-047 (the date of a card transaction is the PURCHASE date). Evaluates the coordinator's installment proposal (Q-040). Related: FR-DATE, FR-IMP-12, FR-IMP-08, ADR 0013, ADR 0015.

## Context
Card exports list, in each monthly file, the purchases of that billing cycle and the installments (תשלומים) billed in that cycle; installments carry the purchase date of the whole deal, an installment number "n of N" and the amount of that installment. The owner wants the original date to be the purchase date. The proposal: each installment row is its own transaction; identity includes n of N; original date = purchase date; the effective date is set automatically to that installment's billing date (reason "installment", editable) so the cash-flow view shows each installment in the month it is paid.

## Evaluation
The proposal is sound and I adopt it, with these improvements:
1. **Typed fields, not only identity**: store `installment_no`, `installment_total` and `billing_date` on the transaction (nullable, from the file, never user-edited). They are AI-ready, filterable (FR-XC-01) and let policy change later without re-import.
2. **Identity**: for providers whose profile enables it, the identity extras are `installment = n/N` (ADR 0013). Two installments of the same deal are different transactions; two identical purchases on one day each with installment 1/3 are separated by the occurrence number as usual.
3. **Effective date**: set automatically at import ONLY for rows with an installment, to `billing_date`, with `effective_date_source = 'import'` and reason "installment". If the user edits or clears it, the source becomes `user` (and a cleared date stays cleared). Every automatic setting writes an audit entry (actor: the importing user, action `import.commit`). A skipped duplicate never changes it (FR-IMP-06). Because ID and dedupe use only the original date, no identity change results (FR-DATE-03).
4. **Optional wider policy** (Q-067): card spending leaves the bank on the billing date, and the bank-side card-bill debit is an internal transfer excluded from totals, so a cash-flow view built on purchase dates misstates timing for ALL card purchases, not only installments. A per-provider setting "set the effective date from the billing date for every card row" (default off) would fix cash flow with the same mechanism. The owner decides.
5. **Warning for late arrivals** (new): rows whose original date is earlier than data already imported for the same account are expected for installments; the import preview counts them by month ("N rows dated in earlier months, M of them in months with approved transactions") so nothing shifts silently.

## Consequences (state plainly)
- **Original-date reports**: all installments of a deal sit in the PURCHASE month. A shop purchase in March paid in 12 installments adds one installment to March in each monthly import for the next year; the March numbers keep growing until the last installment arrives, and year-end totals of a closed year change when later files arrive. Approved status protects classification, not totals.
- **Charity** (owner decision, Q-069): installments behave exactly like any other transaction for charity, with no special case. The charity period uses the ORIGINAL (purchase) date (D-041, FR-DATE-06); the billing-date effective date set at import affects only cash-flow and date-basis views. Consequence the owner accepted: an installment of a December purchase billed in the next year counts in the purchase year, so a closed charity year can change when late installments arrive; the late-arrival warning of improvement 5 makes this visible at import time. No change to FR-DATE-06 is needed.
- **Cash-flow view** (effective basis): each installment appears in its billing month. Without a billing date in the file the effective date is left empty and the row is listed in the import report as "installment without billing date".
- **Reconciliation with the legacy sheet** (FR-MIG-02, original-date basis): the sheet probably used one date column. If it used the purchase date, original-basis totals match; if it used the billing date for installments, month totals for installments will differ and the later re-import of the same rows will not match the legacy rows' IDs (date differs). The migration compatibility check and the adoption step (ADR 0013) must cover installments explicitly; the migration specification must record which date the sheet used.
- **PRD changes needed** (for the PRD session): FR-IMP-08 AC "a newly imported row has no effective date" must allow the automatic installment effective date; FR-DATE-01/07 gain `effective_date_source`; FR-IMP-03 template fields gain billing date, installment number and total.

## Samples needed to confirm how each provider shows installments (added to the Q-012 list)
For each card provider (Cal, Isracard, Max; Amex is not a provider, D-071): two consecutive monthly exports (trimmed, anonymized) containing an installment deal, showing: (1) which column is the purchase date and which is the billing date; (2) where "n of N" appears (separate columns or inside the description) and whether the amount is the installment amount or the deal total (columns for both?); (3) whether the same deal appears in every monthly file with the same purchase date; (4) how the first installment looks and whether the last installment differs in amount; (5) credits or reversals of installment deals; (6) from the legacy sheet, three installment rows as the sheet stores them (date used, description, amount).

## Decision
Adopt the proposal with improvements 1 to 5; owner answers: Q-067 billing-date effective date for ALL card rows stays OFF in V1 (per-provider setting available later); Q-069 charity uses the original date for installments (no special case). Template fields `purchase_date`, `billing_date`, `installment_no`, `installment_total` become part of the card template schema (provider-specific mapping, ADR 0017).
