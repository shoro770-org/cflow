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

## Risks
- R-001: Provider export formats may have changed or change without notice; templates must be editable (FR-IMP-04) and errors visible (FR-IMP-09).
- R-002: Reference field may be missing or unstable for some providers, weakening the ID; fingerprint fallback may over- or under-dedupe.
- R-003: Rule order sensitivity can cause silent misclassification; mitigated by preview (FR-RUL-10) and traceability (NFR-AUD-01).
- R-004: Legacy sheet quirks may prevent exact reconciliation; mitigate with a difference report (FR-MIG-02).
- R-005: Sensitive financial data hosted outside the home; privacy/backup requirements (NFR-PRIV-01, NFR-BAK-01) must be honored by architecture.
- R-006: Later automatic pull conflicts with the secrets constraint unless designed up front (NFR-SEC-02).
- R-007: An export cut mid-day may contain only part of a group of identical rows, so occurrence counts can differ between exports (a later full export adds the missing ones; an earlier partial export never overcounts). Mitigation: the import report shows counts per date/group so odd counts are visible; documented algorithm and fixed-ID tests (FR-IMP-12).
