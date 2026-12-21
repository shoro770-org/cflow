# 0015 Money, dates and exact charity arithmetic
Status: accepted
Date: 2026-12-16
Accepted: 2026-12-16 (owner answers relayed by the coordinator)
Owner: software architect

Redesigned after owner decision D-044 ("no rounding, ever", NFR-MONEY-01). Replaces the 2026-12-15 text of this draft (half-up rounding per month is withdrawn).

## Context
All amounts and charity figures are exact: no rounding at any step, month or period. Ten percent of an amount in agorot can have a fraction of an agora (10 percent of 123 agorot is 12.3 agorot), and the configurable extra percentage can add more fractions. Totals must equal the sum of their parts exactly; charts must equal tables; the legacy reconciliation must be exact.

## Decision

### 1. Exact representation
- Transaction amounts: integer agorot (`bigint`), unit `Minor`. An imported amount with more than two decimals is NOT rounded: the row is reported unparseable with reason `amount_precision`.
- Percentages: integer hundredths of a percent (10 percent = `1000`, 12.34 percent = `1234`). The setting accepts at most two decimals in V1 (validation message otherwise; Q-065).
- Derived values (charity base shares, required, running balance) use a finer integer unit `Micro` = 1/10,000 of an agora = 10^-6 shekel. Because ma'aser = base x 10 percent and extra = base x p hundredths of a percent, in Micro they are plain integer products and NO DIVISION EVER OCCURS:
  - `maaser = base_minor * 1000` Micro
  - `extra = base_minor * p` Micro
  - `required = base_minor * (1000 + p)` Micro
  - `donated`, `opening balance` and other agorot amounts convert exactly by multiplying by 10,000.
  Example (invented): base 123,456 agorot (1,234.56 shekels), extra 12.34 percent: required = 123,456 x 2,234 = 275,800,704 Micro = 275.800704 shekels, shown exactly.
- All sums are exact integer sums. The domain uses `bigint`; JSON carries money as decimal strings; no JavaScript `number` ever holds money (a number is allowed only to position chart marks, never to display or compare values).
- SQL: money columns are `bigint`; aggregates use `sum()` over bigint (exact), multiplication by integer settings, no `round`, no division, no `double precision`, no `money` type. A CI check greps the query builder and migrations for `round(`, `ceil(`, `floor(`, `::float`, `/ ` on money, and the domain for `Math.round`, `toFixed`, `parseFloat`.
- If a later feature needs finer percentages or non-ILS currencies, the unit is widened by a migration (the arithmetic stays integer); `bigint` headroom: 10^18 Micro is 10^12 shekels.

### 2. Charity arithmetic
- Base = flagged income minus net flagged expenses (flagged refunds reduce expenses), exact, for ANY period (a month, a year, a custom range): because everything is linear, the period figure equals the exact sum of its months; there is no monthly atom and no rounding, so views and carry-over never disagree.
- Running balance at the end of a period = opening balance + cumulative required - cumulative donated, all exact; first tracked period per Q-057 (month of the earliest transaction).
- A negative base (flagged expenses exceed flagged income) yields a negative required amount, exactly, with no floor (the carry-over absorbs it). The owner confirmed this (Q-034): a negative month is allowed.
- Changing the extra percentage recomputes all periods on read (nothing stored); the preview of FR-APR-09 runs the same functions with the old and the new value.

### 3. Display convention (owner's choice; Q-039)
Exact values need up to 6 decimals in shekels. Three options; **recommended A**:
| Option | What the user sees | For | Against |
|---|---|---|---|
| A. As many decimals as needed (minimum 2, maximum 6, no trailing zeros beyond 2) | 1,600.00; 275.800704; 12.3 shown as 12.30 | Never hides anything, no extra clicks; most values (plain agorot) look exactly as today | Columns have uneven decimal lengths unless aligned on the decimal point (tabular figures, aligned by the column's longest) |
| B. Two decimals plus a visible marker when more digits exist, exact value on hover or focus | 275.80+ with tooltip 275.800704 | Tidy columns | A tooltip is needed to see the truth; touch and screenshot users miss it; a total of such values can look off by an agora |
| C. A per-user switch "exact / compact" | Both | Flexible | Two truths on screen; tests double |
Rules for any option: a non-zero hidden fraction is always visibly marked, never silently dropped; transaction amounts (always at most 2 decimals) always show 2 decimals; charts show exact values on hover or focus and in the text equivalent (FR-DASH-09); CSV and the full-copy export always carry the exact decimal string.

### 4. Dates
Transaction dates are calendar dates without time zone. The "date used" is `original_date` or `coalesce(effective_date, original_date)`; charity periods and the migration reconciliation always use `original_date` (D-041, FR-DATE-06); installments see ADR 0019. Presentation uses `Intl` with the Hebrew locale and Gregorian calendar. Time zones: the default "current month" and "current year" on the screens follow the device's local time zone; event times (audit entries, import history) are `timestamptz` and the API returns them in UTC with a `Z` suffix (TC-DATE-029).

### 5. Effect on UX and tests
- UX: every money cell uses one shared formatter (option A/B/C); aligned decimals; unit tests per format; Q-039 decides.
- Tests: golden numbers include values with fractions (invented, in the fixtures); property tests: sum of parts equals total, order of summation does not matter, `required` equals ma'aser plus extra exactly; SQL aggregate equals domain function on the seed; API contract tests assert money is a string; lint rules above; chart value equals table total for fractional data; a test proves a 7-fraction-digit input is rejected, not rounded.

## Test vectors (invented numbers; exact; for the charity calculation spec and the golden set)
Percent column is the extra percentage in hundredths (1000 = 10 percent). All base and donated values in agorot; results also in shekels. `Micro` = 1/10,000 agora.

| # | Case | Base (agorot) | Extra p | Ma'aser (Micro) | Extra (Micro) | Required (Micro = shekels) |
|---|------|---------------|---------|-----------------|---------------|-----------------------------|
| C1 | flagged income 10,000.00, flagged expenses 2,000.00 (PRD worked example) | 800,000 | 1000 | 800,000,000 | 800,000,000 | 1,600,000,000 = 1,600 |
| C2 | refund of a flagged expense: income 10,000.00, expenses 2,000.00, flagged refund 500.00 | 850,000 | 1000 | 850,000,000 | 850,000,000 | 1,700,000,000 = 1,700 |
| C3 | fractions: base 1,234.56 with extra 12.34 percent | 123,456 | 1234 | 123,456,000 | 152,344,704 | 275,800,704 = 275.800704 |
| C4 | NEGATIVE month: flagged income 1,000.00, flagged expenses 3,000.00 | -200,000 | 1000 | -200,000,000 | -200,000,000 | -400,000,000 = -400 |
| C5 | following month: base 500.00 | 50,000 | 1000 | 50,000,000 | 50,000,000 | 100,000,000 = 100 |
| C6 | C4 and C5 as one period (exact sum, no rounding) | -150,000 | 1000 | -150,000,000 | -150,000,000 | -300,000,000 = -300 |

Further assertions: required(C6) = required(C4) + required(C5); with donated 300.00 in C4's month the running balance after C4 is -400 - 300 = -700 (overpaid, shown negative, FR-CHR-04); PRD carry-over example (year A required 1,600 donated 1,000; year B required 1,000 donated 1,000) gives 600 owed at the start and at the end of year B; a file amount `12.345` is rejected as `amount_precision`; ma'aser + extra equals required in every row; display option A shows C3 as 275.800704 and C1 as 1,600.00.

## Consequences
Wider integers (bigint) everywhere and string transport add small friction; in return there is no rounding policy to defend, and the legacy reconciliation can be exact. Replaces Q-034's rounding part (D-044).
