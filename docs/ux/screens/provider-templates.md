# Screen: Provider templates

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **`nav.templates` (“Provider templates”)** (under `spec.ia.manage` (“Manage”)). Wireframe: none in V1 (low priority; rarely used).

**Purpose.** View and edit how each provider's file columns map to the unified transaction format, so a changed export format can be fixed without a developer.

**PRD coverage.** FR-IMP-03, FR-IMP-04, FR-MGT-03, FR-XC-01, R-001.

## 1. List
Data table, one row per provider (5 in V1: Discount, Poalei Agudat Israel, Cal, Isracard, Max; no other provider, D-071): Provider, Type (bank / card), Date pattern (text as in the file, for example dd.mm.yy, dd-mm-yyyy, MM/DD/YYYY), Rows to skip, Separate credit column (yes/no), Last updated, Status (`Ready` / `Awaiting sample`, the latter for providers whose sample is missing, Q-007). Every column filterable and sortable.

## 2. Edit template (page with two columns)
Left/end: form; right/start: a **live preview** of the mapping against a small sample.

Fields (FR-IMP-03):

| Field | Control | Notes |
|---|---|---|
| Provider | read only | |
| Type | radio: Bank / Credit card | bank-vs-card flag |
| Date pattern | text pattern with a live example | dates in the files are **text** in provider-specific patterns, including two-digit years (Isracard `dd.mm.yy`, read as 20yy; Max `dd-mm-yyyy`); Discount `MM/DD/YYYY` (import-formats.md) |
| Header row | row number or a header-text marker | the template skips the preamble above it |
| End of data (summary row) | stop rule: first row whose first cell is empty or equals a marker (for example the Hebrew word for total) | footer and totals are ignored, never reported as unparseable |
| Account identification source | per-row column (Max: card last digits) or a pattern on a named preamble cell (Isracard: one card per file) | digits are used only to map to the household's account and are never displayed |
| Amount and currency | "Charge amount" is the ledger amount; "Charge currency" must be the shekel | other currencies are reported as unparseable |
| Reference / voucher number | mode: none / check (stored, not part of the ID) | Isracard voucher number is a candidate only (D-049) |
| Header rows to skip | number | |
| Date column (for credit cards: always the purchase date, D-047), description, amount, card/account identifier | column pickers: by column letter or header name | |
| Credit card columns (optional): installment number, total installments, billing date (D-059) | column pickers | |
| Credit column (for banks with debit and credit in separate columns) | column picker, optional | |

Preview: the person drops a sample file (kept only transiently, never stored, FR-IMP-11) and sees the first 10 rows mapped with the parsed date, amount and sign, and unparseable rows flagged. Message: "The change affects the next import only. Existing transactions do not change." (FR-IMP-04 AC).

Save is level 1; a template used by recent imports shows "Used by imports since <date>".

## 3. States
Standard. The holder name in a preamble is never read. Missing template: "The template is not ready yet. A sample file from the provider is needed to complete it." plus [Attach a sample file] (transient preview only).

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Card templates: purchase date is the date; installment number and billing date columns are mapped when the file has them (D-047, D-059).
- 2026-12-16: Providers are Discount, Poalei Agudat Israel, Cal, Isracard, Max (Amex is not a provider, D-071); import UI aligned with reference/import-formats.md.
