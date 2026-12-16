# 0017 Import pipeline
Status: draft
Date: 2026-12-16
Owner: software architect

## Context
FR-IMP-01..14, FR-MIG: upload, per-provider data-driven templates, preview, dedupe, classification of new rows only, history, undo, errors reported by row.

## Decision
Stages (module `apps/server/src/import`, pure steps in `packages/domain`):
1. **Receive and validate** (ADR 0006): in-memory body, size and signature checks, worker-thread parse. CSV encoding: BOM, else strict UTF-8, else windows-1255; delimiter detected from the template or sniffed.
2. **Template mapping** (data in `import_template`, FR-IMP-04): skip N preamble rows, find the header, map columns (date, description, amount or debit/credit columns, account/card identifier, optional reference, optional extras), date format (Discount MM/DD/YYYY, others DD/MM/YYYY; xlsx real dates read as serial numbers without time-zone shifts), bank-or-card flag, sign convention. The user picks the provider and (when the file lacks it) the account; auto-detect only suggests (FR-IMP-02).
3. **Normalize rows** into `ParsedRow` (direction, amount_minor, original_date, desc_norm, account key, optional reference and extras; for cards also billing date and installment n of N). An amount with more than two decimals is unparseable (`amount_precision`), never rounded. Number cells: a spreadsheet number is a binary double, so it is first turned into its shortest round-trip decimal text. If that text has at most two decimals it is used as is. If it has more, and the value lies within 0.000001 of a two-decimal value (floating-point noise such as `123.50` stored with a tiny error), that two-decimal value is used and the row gets the warning `float_noise_normalized` (counted in the report). Otherwise (for example `12.345`) the row is unparseable with `amount_precision`. Text cells and CSV fields are never normalized: the written text is the value. Card original date is the purchase date (D-047). Unparseable rows are collected with row number and reason code, never dropped (FR-IMP-09).
4. **Identify** (ADR 0013): content key, occurrence numbers, ID.
5. **Stage** the parsed rows in memory (ADR 0006) and return the preview: counts of new, duplicate and unparseable rows, sample rows, duplicate groups report, warnings, late-arrival warning for rows dated before data already imported (ADR 0019), and the adoption proposals for unmatched legacy rows (ADR 0013).
   Card mapping and types: the card last four digits map to an account of that provider; an unknown last four is shown in the preview as "unknown card" and the file cannot be confirmed until the user maps it to an account or creates one (never a default account). A `transaction type` value other than the verified `regular` is not interpreted: the row is imported as a normal row (direction from the template's sign convention), gets the warning `unknown_transaction_type` with the value, and is listed in the report.
6. **Commit** on confirm, one database transaction under a per-provider advisory lock: re-check IDs, insert only new rows, classify only the newly inserted rows (rules, then credit/refund derivation by the kind of the landing category, D-043, FR-IMP-07/14; only active categories are assigned, ADR 0018), set the automatic effective date of installment rows (ADR 0019), confirm adoptions of legacy rows (audited rekey), create the import batch with metadata, first and last parsed rows and the report (row numbers, reason codes and matching existing ids only), write audit entries. Duplicates are never touched (FR-IMP-06, FR-DATE-03).
7. **Undo** (FR-IMP-13): the confirmation screen is built from a server-computed list of rows in the batch that are manually modified or approved; on confirm, one transaction deletes the batch's transactions, marks the batch `undone` with who, when and the optional reason, and writes audit entries. Other batches are untouched; the removed IDs become free for re-import.

Second entry point (for the later collector, ADR 0005): `importRows(provider, parsedRows, source)` skips stages 1 and 2 and enters at stage 3's output.

Migration (M8) is the same pipeline with kind `migration`: a legacy-sheet reader produces already-classified rows, classification is not re-run, classified rows are inserted approved, unclassified unapproved (FR-MIG-01, FR-APR-07), IDs come from the same algorithm, re-running adds zero rows. It runs through an in-app admin upload by the owner, so no real data passes through a builder session.

## Consequences
Templates carry the provider uncertainty (Q-007, Q-012) as data, not code. The preview depends on the in-memory staging (single instance). Parser library choice is isolated behind `parseSpreadsheet(buffer): RawTable`.
