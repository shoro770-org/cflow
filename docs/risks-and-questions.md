# Open questions and risks

Status: accepted
Date: 2026-12-15
Owner: product owner (household finance)

## Open questions
- Q-001, Q-002, Q-003, Q-008: RESOLVED 2026-12-15 (see D-002, D-016, D-017).
- Q-004: RESOLVED 2026-12-15 (D-020, FR-IMP-12): deterministic IDs with occurrence numbers; earlier proposed default replaced.
- Q-012: (PARTLY DESIGNED 2026-12-15: algorithm in ADR 0013 and `architecture/id-test-vectors.md`; works without any provider reference; what still depends on real samples is listed in ADR 0013 "What depends on real provider formats" D1..D8) (original text:) The exact ID algorithm, the normalization of descriptions, and which fields of each provider are reliable references. Depends on Q-007 (Isracard, Amex, Max samples). Proposed default: use the provider reference when present and stable, otherwise rely only on provider, account/card, date, amount, normalized description plus occurrence number. NOTE: when the architecture phase designs the ID algorithm, small trimmed or anonymized sample exports from each provider will be requested from the owner, because the legacy settings only show the date/description/amount/card column positions, not reference-number fields. Nothing is needed from the owner now.
- Q-005: RESOLVED 2026-12-15 (D-021, FR-IMP-13): undo removes the whole batch after a row-level warning and confirmation; earlier proposed default replaced.
- Q-006: RESOLVED 2026-12-15 (D-019): uploaded files are not retained.
- Q-007: Trimmed sample exports for Isracard, Amex and Max are pending from the owner; blocks only those templates (and their acceptance tests).
- Q-010: RESOLVED 2026-12-15 (D-022, FR-SET-06): opening balances default to zero; optional manual balance per bank account/card and optional opening charity balance.
- Q-013: RESOLVED 2026-12-15 (D-022): confirmed; optional opening balances cover both per-account balances and the opening charity balance; default zero, changeable any time.
- Q-009: RESOLVED 2026-12-15 (D-018): refunds are negative expense.
- Q-011: RESOLVED 2026-12-15 (D-023, FR-IMP-14): "זיכוי" wording = refund; plain "זכות" = income; rules/manual into an expense-side category also = refund; card credits = refunds.
- Q-014: WITHDRAWN 2026-12-15: no per-rule verdict/review during migration; migration transfers data as it is (FR-MIG-06 withdrawn).

- Q-015: RESOLVED 2026-12-15 (D-030): accepted by the owner (see the decision log).
- Q-016: RESOLVED 2026-12-15 (D-031): accepted by the owner (see the decision log).
- Q-017: RESOLVED 2026-12-15 (D-041): the charity period uses the original date; confirmed by the owner.
- Q-022: RESOLVED 2026-12-15 (D-037): the undone batch stays in the history, marked undone, keeps its file name and first/last snapshot, and records the reason for the cancellation.
- Q-023: RESOLVED 2026-12-15 (D-040): current and previous major versions of the mainstream desktop browsers.
- Q-024: RESOLVED 2026-12-15 (D-042): the reason fields are optional.
- Q-018: RESOLVED 2026-12-15 (D-032): accepted by the owner (see the decision log).
- Q-019: RESOLVED 2026-12-15 (D-033): accepted by the owner (see the decision log).
- Q-020: RESOLVED 2026-12-15 (D-034): accepted by the owner (see the decision log).
- Q-021: RESOLVED 2026-12-15 (D-035): accepted by the owner (see the decision log).

## Risks
- R-001: Provider export formats may have changed or change without notice; templates must be editable (FR-IMP-04) and errors visible (FR-IMP-09).
- R-002: Reference field may be missing or unstable for some providers, weakening the ID; fingerprint fallback may over- or under-dedupe.
- R-003: Rule order sensitivity can cause silent misclassification; mitigated by preview (FR-RUL-10) and traceability (NFR-AUD-01).
- R-004: Legacy sheet quirks may prevent exact reconciliation; mitigate with a difference report (FR-MIG-02).
- R-005: Sensitive financial data hosted outside the home; privacy/backup requirements (NFR-PRIV-01, NFR-BAK-01) must be honored by architecture.
- R-006: Later automatic pull conflicts with the secrets constraint unless designed up front (NFR-SEC-02).
- R-007: An export cut mid-day may contain only part of a group of identical rows, so occurrence counts can differ between exports (a later full export adds the missing ones; an earlier partial export never overcounts). Mitigation: the import report shows counts per date/group so odd counts are visible; documented algorithm and fixed-ID tests (FR-IMP-12).
- R-008: Sending financial data to an AI provider (planned central later feature) is a privacy matter. What is sent, whether it is anonymized, and where it is hosted must be decided before the feature is built; credentials are never accessible to AI (NFR-SEC-02).
- R-009: ACCEPTED by the owner (D-036). The owner review notes enlarged V1 (approval, effective date with date basis, filter/sort on every field, basic charts, minimal cash-flow view). Mitigation: milestone slicing (M1..M9, PRD section 8) and a scope re-check at each milestone close.

### Questions added by the architecture phase (2026-12-15; owner decisions, with recommendation)
- Q-025: Hosting region and monthly cost ceiling. Options: EU managed PaaS about 15-30 USD/month (recommended), Israel region about 30-60 USD, own EU server about 8-15 EUR (more upkeep). Blocks: hosting set-up F-07. (ADR 0002)
- Q-026: A staging copy with invented data only (about 10-15 USD/month while it exists). Recommended yes, switched off between milestones. (ADR 0014)
- Q-027: Require an authenticator-app code at login in addition to the password. Recommended yes. (ADR 0004)
- Q-028: Off-site encrypted backup at a second provider (about 1-3 USD/month) and who keeps the decryption key (owner, offline). Recommended yes. (ADR 0008)
- Q-029: Buy a custom domain name (about 10-15 USD/year) or use the host's address. Recommended custom domain.
- Q-030: Confirm the data policy: Claude sessions only ever see invented data; the real 2026 history is loaded by the owner through an in-app upload; only small anonymized sample exports are shared for templates. (ADR 0005, 0017)
- Q-031: NFR-BAK-01 requires "retrieve a full copy of their data" while data export is Later. Proposed: V1 has a technical full-copy download (ZIP of CSV plus manifest), not a polished export. Product to confirm.
- Q-032: FR-IMP-12/D-020 say the ID uses the provider reference when reliable. Proposed: the reference is stored and checked but not hashed by default, because migrated rows have none and an unstable reference would create duplicates; it can be switched to identity per provider if samples prove it. Product to confirm. (ADR 0013)
- Q-033: To check that migrated rows will dedupe against later exports, a few trimmed legacy-sheet rows and the matching rows from the provider file are needed (see the sample list). Blocks M8-05. (R-013)
- Q-034: Charity arithmetic: monthly rounding half up, periods are sums of months, negative months allowed. Confirm against the legacy sheet for one sample month. (ADR 0015)
- Q-035: A bank credit that is still unclassified: shown as income unless the wording contains "זיכוי" (then as refund) until classified. Confirm. (data-model section 3)
- Q-036: A direct edit that would set an APPROVED transaction to "unclassified" is refused ("unapprove first"), because approved rows cannot be unclassified (FR-APR-01). Confirm.
- Q-037: The "first and last transaction of the file" in the import history means first and last data rows in file order. Confirm. (FR-IMP-10)

### Risks added by the architecture phase (2026-12-15)
- R-010: Hosting vendor price or terms change. Mitigation: plain Docker plus plain PostgreSQL, off-site backups, portable (ADR 0002).
- R-011: Claude writes code that eventually runs with production data and, later, bank credentials; isolation is procedural plus technical, not absolute. Mitigation: no production access for sessions, owner-approved production deploys, separate collector secret scope, independent security review (ADR 0005).
- R-012: Preview staging is in memory on a single instance; a deploy during a preview loses it. Accepted; user re-uploads (ADR 0006).
- R-013: Legacy sheet descriptions may differ from export descriptions, so migrated rows would not dedupe against later imports (duplicate history). Mitigation: sample comparison before M8, preview warning, undo (ADR 0013 D6).
- R-014: A provider edits rows between exports, or shows installments as identical rows; IDs may then duplicate or wrongly skip. Mitigation: identity profile per provider, check mode, duplicate-group report (ADR 0013 D3, D5).
- R-015: Spreadsheet and CSV files are untrusted input: parser vulnerabilities, odd encodings (windows-1255). Mitigation: limits, worker, signature checks, upload fuzz tests (ADR 0006, 0017).
- R-016: Approval protection is cross-cutting; a missed code path could alter approved history. Mitigation: database trigger, central repository path, property tests (ADR 0003).
- R-017: Unattended bank pull may be blocked by one-time passwords, bank terms or fragile scraping; needs a feasibility ADR before any build (ADR 0005).
- R-018: Losing the backup decryption key makes off-site copies unreadable. Mitigation: key custody checklist, restore drill (ADR 0008).
- R-019: Hebrew/Latin/digit mixed text and RTL layout regressions. Mitigation: logical CSS, RTL/LTR screenshot tests, mixed-text fixtures (FR-SET-04).

## Changelog
- 2026-12-15: Architecture phase: Q-012 status, Q-025..Q-037, R-010..R-019 added (architect, draft input for the coordinator).
