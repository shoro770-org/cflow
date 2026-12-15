# 0015 Money, dates and charity arithmetic
Status: draft
Date: 2026-12-15
Owner: software architect

## Context
FR-CHR-02..10, FR-DATE, FR-DASH-01 need exact, reproducible numbers that match the legacy sheet (FR-MIG-02).

## Decision
- Amounts: integer agorot (`bigint`), always stored non-negative with `direction` and `type`; the signed effect used in totals is derived: income +amount; expense +amount; refund (type expense, refund indicator) -amount. Totals exclude category kind `transfer` (internal transfer).
- Percentages: integer hundredths of a percent (10% = 1000); ma'aser is fixed 1000, extra is the setting.
- Charity atom is the calendar MONTH by ORIGINAL date (D-041). For each month m: `base_m` = flagged income - net flagged expenses (flagged refunds reduce expenses); `maaser_m = round_half_up(base_m * 1000 / 10000)`; `extra_m = round_half_up(base_m * pct / 10000)`; `required_m = maaser_m + extra_m`; `donated_m` = net charity-category expenses. Rounding is half up to the agora, toward positive on ties, applied to each portion separately so portions always sum to the total (FR-CHR-04 AC).
- A period (month, year or range) is the SUM of its months, so views and the running balance are additive and never disagree by a rounding agora.
- Months may have a negative base; the formula is linear with no floors (the cumulative balance absorbs it). This is an assumption to confirm against the legacy sheet (Q-034).
- Running balance: `carried_in(P) = opening + sum over months before P of (required_m - donated_m)` and `end(P) = carried_in(P) + required_P - donated_P` (positive = still owed). The first tracked month is the month of the earliest transaction; the opening charity balance is a setting (default 0).
- Changing the extra percentage recomputes everything on read (nothing stored), after the preview of FR-APR-09 computed by running the same functions with the old and new value per period.
- Dates: transaction dates are calendar dates without time zone. The "date used" of a view is `original_date` or `coalesce(effective_date, original_date)`; the charity and migration reconciliation always use `original_date`. Presentation formats come from `Intl` with the Hebrew locale; Gregorian calendar only.
- All of the above are pure functions in `packages/domain`, tested with the PRD worked examples (base 8,000, ma'aser 800, extra 800; year A/B balance example).

## Consequences
No stored aggregates to go stale. Dashboards compute from SQL aggregates that use the same month-bucket and rounding definition (an integration test compares SQL results to the domain functions on the synthetic seed).
