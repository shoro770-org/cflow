# Open questions and risks

Status: draft
Date: 2026-12-15
Owner: product owner (household finance)

## Open questions
- Q-001, Q-002, Q-003, Q-008: RESOLVED 2026-12-15 (see D-002, D-016, D-017).
- Q-004: RESOLVED 2026-12-15 (D-020, FR-IMP-12): deterministic IDs with occurrence numbers; earlier proposed default replaced.
- Q-012: (open design item, architecture/data-model phase) The exact ID algorithm, the normalization of descriptions, and which fields of each provider are reliable references. Depends on Q-007 (Isracard, Amex, Max samples). Proposed default: use the provider reference when present and stable, otherwise rely only on provider, account/card, date, amount, normalized description plus occurrence number.
- Q-005: RESOLVED 2026-12-15 (D-021, FR-IMP-13): undo removes the whole batch after a row-level warning and confirmation; earlier proposed default replaced.
- Q-006: RESOLVED 2026-12-15 (D-019): uploaded files are not retained.
- Q-007: Trimmed sample exports for Isracard, Amex and Max are pending from the owner; blocks only those templates (and their acceptance tests).
- Q-010: RESOLVED 2026-12-15 (D-022, FR-SET-06): opening balances default to zero; optional manual balance per bank account/card and optional opening charity balance.
- Q-013: RESOLVED 2026-12-15 (D-022): confirmed; optional opening balances cover both per-account balances and the opening charity balance; default zero, changeable any time.
- Q-009: RESOLVED 2026-12-15 (D-018): refunds are negative expense.
- Q-011: RESOLVED 2026-12-15 (D-023, FR-IMP-14): "זיכוי" wording = refund; plain "זכות" = income; rules/manual into an expense-side category also = refund; card credits = refunds.
- Q-014: WITHDRAWN 2026-12-15: no per-rule verdict/review during migration; migration transfers data as it is (FR-MIG-06 withdrawn).

- Q-015: Which basic charts are in V1 and which are Later? PROPOSED DEFAULT: V1 has three basic charts, all drawn from the filtered dashboard data: (a) expenses by parent category for the period, (b) income vs expenses per month with net, (c) charity required vs donated per month with the running balance. Later: user-chosen chart data, "smart" charts, period-comparison charts, forecast charts. (FR-DASH-09)
- Q-016: Is a minimal cash-flow view part of V1? The owner's effective-date requirement is V1, and an override needs a view that uses it. PROPOSED DEFAULT: yes, a minimal monthly income / expenses / net view on the effective-date basis (FR-DASH-10); the forecast stays Later.
- Q-017: Does charity period assignment use the original or the effective date? PROPOSED DEFAULT: the original date (the date the money actually moved), which keeps year-end charity periods stable; the effective date is for cash flow only. (FR-DATE-06)
- Q-018: How do category rename and re-parent interact with approved transactions? PROPOSED DEFAULT: rename relabels the category everywhere (no total changes); re-parent applies to unapproved transactions only, approved ones keep the parent stored on them unless the user explicitly applies it with a preview. (FR-APR-03)
- Q-019: The extra percentage is one value for all periods (D-002) but approved past periods must not change silently. PROPOSED DEFAULT: changing it recalculates all periods but only after a preview of the effect on past periods and an explicit confirmation; true per-period percentages stay Later. (FR-APR-09, FR-CHR-03)
- Q-020: Are the migrated 2026 transactions approved on arrival? PROPOSED DEFAULT: yes for those already classified in the sheet, no for those unclassified there (they cannot be approved). (FR-APR-07)
- Q-021: May the user edit an approved transaction directly? PROPOSED DEFAULT: yes; a direct edit is an explicit choice, the transaction stays approved, and the change is audited. (FR-APR-06)

## Risks
- R-001: Provider export formats may have changed or change without notice; templates must be editable (FR-IMP-04) and errors visible (FR-IMP-09).
- R-002: Reference field may be missing or unstable for some providers, weakening the ID; fingerprint fallback may over- or under-dedupe.
- R-003: Rule order sensitivity can cause silent misclassification; mitigated by preview (FR-RUL-10) and traceability (NFR-AUD-01).
- R-004: Legacy sheet quirks may prevent exact reconciliation; mitigate with a difference report (FR-MIG-02).
- R-005: Sensitive financial data hosted outside the home; privacy/backup requirements (NFR-PRIV-01, NFR-BAK-01) must be honored by architecture.
- R-006: Later automatic pull conflicts with the secrets constraint unless designed up front (NFR-SEC-02).
- R-007: An export cut mid-day may contain only part of a group of identical rows, so occurrence counts can differ between exports (a later full export adds the missing ones; an earlier partial export never overcounts). Mitigation: the import report shows counts per date/group so odd counts are visible; documented algorithm and fixed-ID tests (FR-IMP-12).
- R-008: Sending financial data to an AI provider (planned central later feature) is a privacy matter. What is sent, whether it is anonymized, and where it is hosted must be decided before the feature is built; credentials are never accessible to AI (NFR-SEC-02).
- R-009: The owner review notes enlarged V1 (approval, effective date with date basis, filter/sort on every field, basic charts, minimal cash-flow view). Mitigation: slice by milestone (M1 core with FR-XC and date basis, M3 with approval) and re-check scope at each milestone close.
