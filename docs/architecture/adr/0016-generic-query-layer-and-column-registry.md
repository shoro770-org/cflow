# 0016 Generic query layer and column registry (filter, sort, group on every field)
Status: accepted
Date: 2026-12-17
Owner: software architect

## Context
FR-XC-01/02, FR-DASH-03/04/08, FR-DATE-04: every displayed field of every table is filterable and sortable, totals follow the filtered set, date filters/sort/grouping follow a date basis, charts equal table totals (FR-DASH-09).

## Decision
- `packages/contracts` defines, per view (ledger, unclassified queue, rules, categories, templates, import history, charity drill-down, approval lists, audit history), a COLUMN REGISTRY: column id, label key, data type (text, number/money, date, enum, boolean, computed), filter operators allowed for that type, sortable flag, whether it follows the date basis, and the server-side expression.
- A query spec (filters AND-combined, sort, group-by, date basis, page) is validated by zod and turned into SQL by one builder in the server. Totals, group subtotals, charts and drill-downs all use the SAME WHERE clause, so "chart equals table" holds by construction.
- The web client has one generic `DataTable` that renders headers, sort controls and the per-type filter widget from the registry; a view cannot show a column that is not in its registry, and a registry test fails if a column lacks filter or sort without an explicit non-data exemption (action buttons).
- Computed fields (signed effect, running balance) are SQL expressions or window functions in the registry, therefore filterable and sortable. Money columns filter and sort on exact integers; the formatter (ADR 0015) never rounds.
- Category has two columns: `category` (stored) and `category_rollup` (after the replacement chain, ADR 0018), plus the derived `parent_category`; each is filterable and sortable, the default category filter and every aggregate use the roll-up.
- Pagination is server-side (default 200 rows) with totals over the whole filtered set; grouping returns group rows with subtotals and loads rows on expansion.

### Defaults for sorting and filtering (decided here, Q-054)
Text sort uses locale-aware, case-insensitive collation (Hebrew locale, Latin letters mixed in); empty values sort last in both directions; the tie-break is the date used then the transaction ID, so the order is stable; amounts sort by exact stored value (signed effect where the column is the signed effect); text filter "contains" is case-insensitive on the normalized text; ordered lists whose order is meaningful (rules) can be sorted by any column for viewing but show a visible marker that the stored order is the one that counts. The published registry is the field inventory that QA generates tests from.

## Why
One mechanism gives FR-XC-01 for current and future fields, and removes a whole class of "table total differs from chart" bugs.

## Consequences
Adding a field means adding a registry entry (and migration), nothing else. Free-text "contains" uses the normalized text column (ADR 0013) with a trigram index if needed.
