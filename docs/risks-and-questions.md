# Open questions and risks

Status: accepted
Date: 2026-12-16
Owner: product owner (household finance)

## Answer sheet (open questions)

The owner answers here, in the `Answer` column. The full wording, context and options of each question are in its entry below; the table repeats only a short title and the recommended default. An answer of "OK" or "OK except ..." accepts the recommended default.

When an answer arrives, the coordinator marks the entry `RESOLVED <date> (D-NNN)`, adds the decision to [decisions/log.md](decisions/log.md) with its basis (`owner, explicit` or `owner, blanket approval of <date>`; see [guidelines/owner-communication.md](guidelines/owner-communication.md) section B3), and removes the row. New open questions get a row here and a full entry below. Sub-session files such as `ux/open-questions.md` and `qa/prd-review.md` are inputs, not a second list. Q-UX questions with owner-only product content stay in `ux/open-questions.md` until the coordinator merges them.

| ID | Question | Recommended default | Who decides | Blocks | Answer |
|----|----------|---------------------|-------------|--------|--------|
| Q-007 | Trimmed Isracard, Amex, Max sample exports | Owner supplies trimmed, anonymized samples | Owner | Those three provider templates and their acceptance tests |  |
| Q-012 | ID algorithm details that depend on real provider formats | Content-based ID with occurrence numbers; confirm D1..D8 once samples exist | Architect | Depends on Q-007 |  |
| Q-025 | Hosting region and monthly cost ceiling | EU managed PaaS, about 15-30 USD/month | Owner | Hosting set-up F-07 |  |
| Q-026 | Staging copy with invented data | Yes, switched off between milestones | Owner | - |  |
| Q-027 | Authenticator-app code at login | Yes | Owner | - |  |
| Q-028 | Off-site encrypted backup and key custody | Yes; owner keeps the key offline | Owner | - |  |
| Q-029 | Custom domain name | Buy a custom domain | Owner | - |  |
| Q-030 | Data policy: sessions see only invented data | Confirm as written | Owner | - |  |
| Q-031 | Full-copy data download in V1 (NFR-BAK-01) | Technical download (ZIP of CSV plus manifest), not a polished export | Owner | - |  |
| Q-033 | Legacy and provider sample rows for the ID compatibility check | Owner runs the check (FR-MIG-07) | Owner | M8-05 |  |
| Q-034 | Negative monthly charity obligation allowed? | Yes, it reduces later months; confirm on one legacy sample month | Owner | - |  |
| Q-036 | Direct edit that would unclassify an approved row | Refuse: "unapprove first" | Owner | - |  |
| Q-037 | Meaning of first and last transaction of a file | First and last data rows in file order | Owner | - |  |
| Q-038 | Search order of lists for a credit | Income list first, then expense list; first match wins | Owner | - |  |
| Q-039 | Display of exact amounts (no rounding) | Exact value; two decimals only when it has no more | Architect | - |  |
| Q-040 | Installments | Architect's proposal (own transaction, number in the ID, billing-date effective date) after samples | Owner | Installment handling |  |
| Q-041 | Legacy sheet: refunds, transfers, totals | Owner confirms from the sheet; mapping goes in the migration spec | Owner | Migration spec |  |
| Q-042 | Concurrency and stale preview | Recompute duplicates at commit; stale edits rejected or audited in order | Owner | - |  |
| Q-043 | Charity widget and charts versus filters | Original date, not narrowed by filters; visible label; 6 context months for chart (b) | Owner | - |  |
| Q-044 | Category kind versus type; charity category identity | Fixed internal marker; no ma'aser flag on it | Owner | - |  |
| Q-045 | File handling gaps | Add a requirement; limits of at least 10 MB and 20,000 rows | Owner | - |  |
| Q-046 | Normalized description in the PRD | Summarize ADR 0013; one normalization everywhere | Owner | - |  |
| Q-047 | Thin security NFRs | Add NFR-SEC-04.. with measurable criteria | Owner | - |  |
| Q-048 | Audit scope, history view, restore action | Extend NFR-AUD-01, add history view and restore action in V1 | Owner | Q-UX-04 |  |
| Q-049 | Performance measurement definition | 5,000-row ledger, 2,000-row file, p95 of 10 runs | Owner | - |  |
| Q-050 | Undo gaps | Warn about skipped duplicates; undo any batch at any time | Owner | - |  |
| Q-051 | "bit"/"paybox" rule matching | Whole-word match; system-rule label; confirm to move or delete | Owner | - |  |
| Q-052 | Rule edit semantics | Edits never change existing rows; manual, then approved, then unchanged | Owner | - |  |
| Q-053 | Overlapping filters and mixed totals | Separate filters; show income, net expenses and net separately | Owner | - |  |
| Q-054 | Filter and sort semantics | Column registry; case-insensitive; empty last; tie-break date then ID | Owner | - |  |
| Q-055 | Date-only semantics, effective-date range, session | Date-only; within 12 months; session until logout | Owner | - |  |
| Q-056 | Accounts as a managed entity | Add FR-MGT-07; never display account numbers | Owner | - |  |
| Q-057 | First tracked period; export time zone | Month of earliest transaction; time stored as written | Owner | - |  |
| Q-058 | Migration details | Define in the migration spec; owner loads via in-app upload | Owner | Migration spec |  |
| Q-059 | Acceptance criteria tied to later milestones | Progressive gating per `qa/acceptance-plan.md` | Owner | - |  |
| Q-060 | Accessibility and minimum window | WCAG 2.1 AA on key screens; 1024x768 | Owner | - |  |
| Q-061 | Design hooks to test NFR-EXT-01 and NFR-AI-01 | Action registry, deny hook, outbound allow-list | Architect | - |  |
| Q-062 | Validation gaps | One line each; amount, description, direction, ID immutable | Owner | - |  |
| Q-063 | "Flags" versus one ma'aser flag | Only the ma'aser flag in V1 | Owner | Q-UX-14 |  |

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
- Q-018: RESOLVED 2026-12-15 (D-032); the re-parent part is SUPERSEDED 2026-12-16 by D-045 (re-parenting always applies to all transactions); renaming is under redesign (D-046).
- Q-019: RESOLVED 2026-12-15 (D-033): accepted by the owner (see the decision log).
- Q-020: RESOLVED 2026-12-15 (D-034): accepted by the owner (see the decision log).
- Q-021: RESOLVED 2026-12-15 (D-035): accepted by the owner (see the decision log).

## Risks
- R-001: Provider export formats may have changed or change without notice; templates must be editable (FR-IMP-04) and errors visible (FR-IMP-09).
- R-002: Reference field may be missing or unstable for some providers, weakening the ID; the provider reference is therefore optional and not part of the ID (D-049); the content-based ID with occurrence numbers may over- or under-dedupe if a provider edits rows.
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
- Q-032: RESOLVED 2026-12-16 (D-049): the provider reference is optional and not part of the ID unless proven reliable.
- Q-033: To check that migrated rows will dedupe against later exports, a few trimmed legacy-sheet rows and the matching rows from the provider file are needed (see the sample list). Now a PRD requirement: FR-MIG-07, an owner-run compatibility check (D-048). Blocks M8-05. (R-013)
- Q-034: RESOLVED in part 2026-12-16: the rounding part is superseded by D-044 (no rounding, ever). STILL OPEN (QA QR-07): may the charity obligation of a month be negative when flagged expenses exceed flagged income (periods are exact, nothing is floored)? PROPOSED DEFAULT: negative months are allowed and reduce later months, as the formula reads; confirm against the legacy sheet for one sample month. (ADR 0015, FR-CHR-02)
- Q-035: RESOLVED 2026-12-16 (D-043): an unclassified credit counts provisionally as a refund if its description contains "זיכוי" or it is a card credit, otherwise as income, until classified; a matching rule wins.
- Q-036: A direct edit that would set an APPROVED transaction to "unclassified" is refused ("unapprove first"), because approved rows cannot be unclassified (FR-APR-01). Confirm.
- Q-037: The "first and last transaction of the file" in the import history means first and last data rows in file order. Confirm. (FR-IMP-10)

### Questions added 2026-12-16 (owner decisions round 1)
- Q-038: In which order are the lists searched for a credit? PROPOSED DEFAULT: the income list first, then the expense list, the first match winning (FR-RUL-01, FR-IMP-14).
- Q-039: OPEN ITEM for the Architect: the display convention for exact amounts (how a value with more than two decimals is shown, and in totals) now that nothing is rounded (D-044, NFR-MONEY-01). PROPOSED DEFAULT: show exact values; use two decimals only when the value has no more.
- Q-040: Installments (QA QR-06). The Architect proposes: each installment is its own transaction, its identity includes the installment number, and its effective date is set automatically to the billing date. NOT FINALIZED. PROPOSED DEFAULT: adopt the Architect's proposal once the Isracard, Amex and Max samples show how installments appear (Q-007, ADR 0013 D3).
- Q-041: How does the legacy sheet represent refunds and internal transfers (negative amount, credit column, income row), and do its monthly totals include internal transfers and unclassified rows? PROPOSED DEFAULT: the owner confirms from the sheet; the migration specification records the mapping to (type, refund indicator) before migration (FR-MIG-01, FR-MIG-02). Related: R-004.

### Open findings from the QA review (docs/qa/prd-review.md) and the UX review (docs/ux/open-questions.md), not decided here
Each is listed with a proposed default. Nothing below is decided.
- Q-042 (QR-09): Concurrency and a stale preview. PROPOSED DEFAULT: confirming recomputes duplicates at commit time and never leaves two rows with one ID; a concurrent edit of the same transaction is rejected as stale or both changes are audited in order.
- Q-043 (QR-10, P-08, Q-UX-09, OQ-8): The charity widget and chart (c) versus dashboard filters, custom range and chart (b) context months. PROPOSED DEFAULT: the widget and chart (c) always use the original date, are not narrowed by the dashboard filters, and show the month or year containing the selected period with a visible label; chart (b) may show 6 months of context while the table follows the selected period.
- Q-044 (QR-11): Category kind versus transaction type and the identity of the charity category. PROPOSED DEFAULT: the charity category is identified by a fixed internal marker, not by name; it rejects the ma'aser flag; a debit cannot be moved into an income-side category; a credit follows D-043.
- Q-045 (QR-12): File handling gaps (encoding, delimiter, sign convention, foreign currency, size and row limits, timeout, zero-amount rows). PROPOSED DEFAULT: add a file-handling requirement; per-provider details go to `reference/import-formats.md`; limits of at least 10 MB and 20,000 rows; ADR 0017 already decides several points.
- Q-046 (QR-13): Normalized description. PROPOSED DEFAULT: summarize the ADR 0013 definition in the PRD and require the same normalization for the ID, search and rule matching.
- Q-047 (QR-14): Security NFRs are thin. PROPOSED DEFAULT: add NFR-SEC-04.. with measurable acceptance criteria (ADR 0004, 0006, 0008).
- Q-048 (QR-15, P-12, Q-UX-04): Audit scope, a screen to view the trail, retention after undo, and a "restore previous value" action. PROPOSED DEFAULT: extend the NFR-AUD-01 list, add a history view, keep audit entries after an undo (ids and changed values only), and add the restore action in V1.
- Q-049 (QR-17): Performance measurement definition. PROPOSED DEFAULT: reference ledger of 5,000 rows, reference file of 2,000 rows, p95 of 10 runs in staging, import measured from the upload click to completed commit.
- Q-050 (QR-18): Undo gaps. PROPOSED DEFAULT: the warning also says how many of the batch's rows were skipped as duplicates in later files, lists effective-date overrides individually, and any batch can be undone at any time.
- Q-051 (QR-19, P-07, OQ-6): The "bit"/"paybox" rule as a plain substring and whether it is editable. PROPOSED DEFAULT: whole-word matching for these two seeded rules, a "system rule" label, and moving or deleting it needs an explicit confirmation.
- Q-052 (QR-20): Rule semantics. PROPOSED DEFAULT: rule edits never change existing rows; clearing the manual mark re-classifies at once and is audited; a flag-only edit marks the row manual; precedence manual, then approved, then unchanged.
- Q-053 (QR-21): Overlapping filters and totals of mixed sets. PROPOSED DEFAULT: separate filters for category state and for classification source; show income, net expenses and net separately.
- Q-054 (QR-22): Filter and sort semantics and the field inventory. PROPOSED DEFAULT: publish a column registry in the design; locale-aware case-insensitive collation, empty values last, tie-break by date then ID.
- Q-055 (QR-23): Date-only semantics, valid range of an effective date, the meaning of "session", and Hebrew date/number formats. PROPOSED DEFAULT: dates are date-only; an effective date within 12 months of the original; "session" is until logout.
- Q-056 (QR-24, P-04): Accounts as a managed entity. PROPOSED DEFAULT: add a small FR-MGT-07 (list, nickname, provider, active flag, opening balance); account and card numbers are never displayed.
- Q-057 (QR-25, with Q-037): First tracked period and the time zone of the export time. PROPOSED DEFAULT: the first tracked month is the month of the earliest transaction in the ledger; the export time is stored as written in the file; first and last transaction are in file order (Q-037).
- Q-058 (QR-26, P-11): Migration details (what counts as a duplicate rule, re-run policy, whether the migration batch appears in the history, rows outside 2026, how the migration data reaches the app). PROPOSED DEFAULT: define each in the migration specification; the owner loads the data through an in-app upload (Q-030, ADR 0017); no real data in builder sessions.
- Q-059 (QR-27): Acceptance criteria that depend on later milestones. PROPOSED DEFAULT: adopt the progressive gating of `qa/acceptance-plan.md` section 2, no PRD change.
- Q-060 (QR-28): Accessibility and minimum window. PROPOSED DEFAULT: WCAG 2.1 AA for the key screens and a 1024x768 minimum window.
- Q-061 (QR-30): Design hooks needed to test NFR-EXT-01 and NFR-AI-01. PROPOSED DEFAULT: require an action registry, a test hook to deny an action, and an allow-list of outbound hosts as part of the design.
- Q-062 (QR-31): Validation gaps (zero amounts, extra percentage range, opening-balance sign and maximum, immutable fields). PROPOSED DEFAULT: one line each in the relevant requirement; amount, description, direction and ID immutable.
- Q-063 (P-13, Q-UX-14): "Flags" in the owner's brief versus one ma'aser flag. PROPOSED DEFAULT: only the ma'aser flag in V1.

### Disposition of the QA and UX review findings (2026-12-16)
Resolved by the owner's decisions or fixed as editorial changes in this change set; the rest are the open items above, or existing questions.
- Resolved by decision: QR-01 and P-01 (D-045); QR-03 and P-10 (D-043); QR-04 (D-044, display Q-039); QR-05 (D-048, D-049, FR-MIG-07, FR-IMP-05); QR-08 (D-048, FR-MIG-02, FR-DASH-05; representation Q-041); QR-06 (D-047; installments Q-040).
- Under redesign: QR-02 and P-02 (D-046, FR-CAT-05 placeholder).
- Fixed as editorial: QR-27 stale wording (BR-09, section 7, FR-MIG-04, glossary); QR-26 batch-reference wording (FR-IMP-08); QR-29 (NFR-PLAT-01 names the browser list); QR-33 (FR-IMP-05 AC for identical groups); P-03 (FR-RUL-11); P-05 and P-06 (FR-XC-01); P-09 (FR-APR-02); P-14 (FR-SET-06); P-15 (FR-XC-02).
- Existing questions: QR-07 (Q-034), QR-16 and OQ-5 (Q-031), QR-25 (Q-037, Q-057), QR-32 (Q-036).
- New open questions with proposed defaults: QR-09 Q-042; QR-10, P-08 Q-043; QR-11 Q-044; QR-12 Q-045; QR-13 Q-046; QR-14 Q-047; QR-15, P-12 Q-048; QR-17 Q-049; QR-18 Q-050; QR-19, P-07 Q-051; QR-20 Q-052; QR-21 Q-053; QR-22 Q-054; QR-23 Q-055; QR-24, P-04 Q-056; QR-26, P-11 Q-058; QR-27 (milestones) Q-059; QR-28 Q-060; QR-30 Q-061; QR-31 Q-062; P-13 Q-063.
- Product questions for the owner in `ux/open-questions.md` (Q-UX-01..16) stay there.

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
- 2026-12-16: Owner decisions round 1: Q-032, Q-035 resolved, Q-034 narrowed, Q-018 re-parent part superseded, Q-033 became FR-MIG-07; Q-038..Q-063 added; QA/UX findings dispositioned; R-002 wording fixed.
- 2026-12-16: Added the answer sheet (ID, question, recommended default, who decides, blocks, answer) as the single place where the owner answers; entries below stay the detailed source.
