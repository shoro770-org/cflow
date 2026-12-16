# Open questions and risks

Status: accepted
Date: 2026-12-16
Owner: product owner (household finance)

> **GENERATED FILE. Do not edit.** Edit `docs/tracker/questions.yaml` or `docs/tracker/risks.yaml` (contract: [tracker/SCHEMA.md](tracker/SCHEMA.md)) and run `python3 scripts/rq.py build`.

**39 open questions | 2 blocked | 12 need owner material or cost/security decision | 23 eligible for bulk OK | 3 architect-owned | risks: 3 open, 14 mitigated-planned, 0 mitigated-implemented, 2 accepted**

## How to answer

Open the single-page form [risks-and-questions.html](risks-and-questions.html), pick an answer per question (or use the bulk actions), and paste the generated answer block into the chat with the coordinator. You can also write the answers in the chat as lines such as `Q-026 ok` or `Q-025 other: EU region, ceiling 25 USD`. Answers are only recorded in `docs/tracker/questions.yaml`; this table is a read-only view.

| Answer | Meaning |
|--------|---------|
| `ok` | Accept the recommended default as written |
| `approve` | Approve the proposal as written |
| `reject` | Do not approve; the coordinator follows up |
| `discuss` | Needs a conversation first (note required) |
| `other` | A different answer, written in the note (note required) |

Blanket approval ("everything else is OK") covers only items with a recommended default marked `Bulk OK: yes`, never questions in section B or without a default, and the coordinator echoes the list before anything is accepted ([guidelines/owner-communication.md](guidelines/owner-communication.md) section B3).

Archived IDs (resolved, withdrawn or superseded; history in [risks-and-questions-archive.md](risks-and-questions-archive.md)): Q-001..Q-006, Q-008..Q-011, Q-013..Q-024, Q-032, Q-035.

## A. Needs owner material or a check

| ID | Status | Question | Recommended default | Blocks / needed by | Bulk OK | Answer |
|----|--------|----------|---------------------|--------------------|---------|--------|
| Q-007 | open | **Provider sample exports**: Trimmed Isracard, Amex, Max sample exports (pending from the owner) | Owner supplies trimmed, anonymized samples | Those three provider templates and their acceptance tests | no |  |
| Q-033 | open | **Legacy ID compatibility samples**: Legacy and provider sample rows for the ID compatibility check (FR-MIG-07, D-048, R-013) [Details](#q-033) | Owner runs the check (FR-MIG-07) | M8-05; needed by M8 | no |  |
| Q-034 | open | **Negative charity obligation**: Negative monthly charity obligation allowed? (QA QR-07, ADR 0015, FR-CHR-02) [Details](#q-034) | Yes, it reduces later months; confirm on one legacy sample month | - | no |  |
| Q-040 | blocked by Q-007 | **Installments handling**: Installments (QA QR-06) [Details](#q-040) | Architect's proposal (own transaction, number in the ID, billing-date effective date) after samples | Installment handling | no |  |
| Q-041 | open | **Legacy sheet semantics**: Legacy sheet: refunds, transfers, totals (FR-MIG-01, FR-MIG-02, R-004) [Details](#q-041) | Owner confirms from the sheet; mapping goes in the migration spec | Migration spec | no |  |

## B. Cost, hosting, security and privacy (never covered by a blanket OK)

| ID | Status | Question | Recommended default | Blocks / needed by | Bulk OK | Answer |
|----|--------|----------|---------------------|--------------------|---------|--------|
| Q-025 | open | **Hosting region and cost**: Hosting region and monthly cost ceiling (ADR 0002) [Details](#q-025) | EU managed PaaS, about 15-30 USD/month | Hosting set-up F-07 | no |  |
| Q-026 | open | **Staging copy**: Staging copy with invented data only (ADR 0014); about 10-15 USD/month while it exists | Yes, switched off between milestones | - | no |  |
| Q-027 | open | **Authenticator-app login**: Authenticator-app code at login in addition to the password (ADR 0004) | Yes | - | no |  |
| Q-028 | open | **Off-site encrypted backup**: Off-site encrypted backup at a second provider (about 1-3 USD/month) and who keeps the decryption key (ADR 0008) | Yes; owner keeps the key offline | - | no |  |
| Q-029 | open | **Custom domain name**: Custom domain name (about 10-15 USD/year) or the host's address | Buy a custom domain | - | no |  |
| Q-030 | open | **Invented-data-only policy**: Data policy: sessions see only invented data (ADR 0005, 0017) [Details](#q-030) | Confirm as written | - | no |  |
| Q-031 | open | **Full-copy data download**: Full-copy data download in V1 (NFR-BAK-01) while data export is Later | Technical download (ZIP of CSV plus manifest), not a polished export | - | no |  |

## C. Product definitions with a recommended default (blanket OK allowed unless marked)

| ID | Status | Question | Recommended default | Blocks / needed by | Bulk OK | Answer |
|----|--------|----------|---------------------|--------------------|---------|--------|
| Q-036 | open | **Edit of approved row**: Direct edit that would unclassify an approved row (FR-APR-01) | Refuse: "unapprove first" | - | yes |  |
| Q-037 | open | **First and last transaction**: Meaning of first and last transaction of a file (FR-IMP-10) | First and last data rows in file order | - | yes |  |
| Q-038 | open | **Credit search order**: Search order of lists for a credit (FR-RUL-01, FR-IMP-14) | Income list first, then expense list; first match wins | - | yes |  |
| Q-042 | open | **Concurrency and stale preview**: Concurrency and stale preview (QR-09) | Confirming recomputes duplicates at commit and never leaves two rows with one ID; a concurrent edit of the same transaction is rejected as stale or both changes are audited in order | - | yes |  |
| Q-043 | open | **Charity widget versus filters**: Charity widget and charts versus filters (QR-10, P-08, Q-UX-09, OQ-8) [Details](#q-043) | Original date, not narrowed by filters; visible label; 6 context months for chart (b) | - | yes |  |
| Q-044 | open | **Category kind and charity identity**: Category kind versus type; charity category identity (QR-11) [Details](#q-044) | Fixed internal marker; no ma'aser flag on it | - | yes |  |
| Q-045 | open | **File handling gaps**: File handling gaps (QR-12) [Details](#q-045) | Add a requirement; limits of at least 10 MB and 20,000 rows | - | yes |  |
| Q-046 | open | **Normalized description in PRD**: Normalized description in the PRD (QR-13) | Summarize ADR 0013 in the PRD and require the same normalization for the ID, search and rule matching | - | yes |  |
| Q-047 | open | **Thin security NFRs**: Thin security NFRs (QR-14) | Add NFR-SEC-04.. with measurable acceptance criteria (ADR 0004, 0006, 0008) | - | no |  |
| Q-048 | open | **Audit scope and restore**: Audit scope, history view, restore action (QR-15, P-12, Q-UX-04) [Details](#q-048) | Extend NFR-AUD-01, add history view and restore action in V1 | Q-UX-04 | yes |  |
| Q-049 | open | **Performance measurement definition**: Performance measurement definition (QR-17) | Reference ledger of 5,000 rows, reference file of 2,000 rows, p95 of 10 runs in staging; import measured from the upload click to completed commit | - | yes |  |
| Q-050 | open | **Undo gaps**: Undo gaps (QR-18) [Details](#q-050) | Warn about skipped duplicates; undo any batch at any time | - | yes |  |
| Q-051 | open | **Bit and paybox rules**: "bit"/"paybox" rule matching (QR-19, P-07, OQ-6) | Whole-word match for these two seeded rules; "system rule" label; moving or deleting needs explicit confirmation | - | yes |  |
| Q-052 | open | **Rule edit semantics**: Rule edit semantics (QR-20) [Details](#q-052) | Edits never change existing rows; manual, then approved, then unchanged | - | yes |  |
| Q-053 | open | **Overlapping filters and totals**: Overlapping filters and mixed totals (QR-21) | Separate filters for category state and classification source; show income, net expenses and net separately | - | yes |  |
| Q-054 | open | **Filter and sort semantics**: Filter and sort semantics (QR-22) [Details](#q-054) | Column registry; case-insensitive; empty last; tie-break date then ID | - | yes |  |
| Q-055 | open | **Date-only semantics**: Date-only semantics, effective-date range, session (QR-23) [Details](#q-055) | Date-only; within 12 months; session until logout | - | yes |  |
| Q-056 | open | **Accounts as entity**: Accounts as a managed entity (QR-24, P-04) | Add FR-MGT-07 (list, nickname, provider, active flag, opening balance); never display account numbers | - | yes |  |
| Q-057 | open | **First period and time zone**: First tracked period; export time zone (QR-25, with Q-037) | First tracked month = month of the earliest transaction; export time stored as written; first and last transaction in file order (Q-037) | - | yes |  |
| Q-058 | open | **Migration details**: Migration details (QR-26, P-11) [Details](#q-058) | Define in the migration spec; owner loads via in-app upload | Migration spec | yes |  |
| Q-059 | open | **Acceptance gating by milestone**: Acceptance criteria tied to later milestones (QR-27) | Progressive gating per `qa/acceptance-plan.md` section 2; no PRD change | - | yes |  |
| Q-060 | open | **Accessibility and minimum window**: Accessibility and minimum window (QR-28) | WCAG 2.1 AA on key screens; 1024x768 | - | yes |  |
| Q-062 | open | **Validation gaps**: Validation gaps (QR-31) [Details](#q-062) | One line each; amount, description, direction, ID immutable | - | yes |  |
| Q-063 | open | **Flags versus ma'aser flag**: "Flags" versus one ma'aser flag (P-13, Q-UX-14) | Only the ma'aser flag in V1 | Q-UX-14 | yes |  |

## D. Architect-owned (no owner action)

| ID | Status | Question | Recommended default | Blocks / needed by | Bulk OK | Answer |
|----|--------|----------|---------------------|--------------------|---------|--------|
| Q-012 | blocked by Q-007 | **ID algorithm provider details**: ID algorithm details that depend on real provider formats [Details](#q-012) | Content-based ID with occurrence numbers; confirm D1..D8 once samples exist | Depends on Q-007 | no |  |
| Q-039 | open | **Exact amount display**: Display of exact amounts, no rounding (D-044, NFR-MONEY-01) | Exact value; two decimals only when it has no more | - | no |  |
| Q-061 | open | **Design hooks for NFR tests**: Design hooks to test NFR-EXT-01 and NFR-AI-01 (QR-30) | Action registry, test hook to deny an action, outbound host allow-list in the design | - | no |  |

## Risks

| ID | Risk | Status | Mitigation | Next action | Owner role | Last reviewed |
|----|------|--------|------------|-------------|------------|---------------|
| R-001 | **Provider export format drift**: Provider export formats may have changed or change without notice; templates must be editable (FR-IMP-04) and errors visible (FR-IMP-09). | mitigated-planned (proposed) | Templates must be editable (FR-IMP-04) and errors visible (FR-IMP-09). | Confirm FR-IMP-04 and FR-IMP-09 are covered in the import milestone plan | architect | 2026-12-16 |
| R-002 | **Unstable provider reference field**: Reference field may be missing or unstable for some providers, weakening the ID; the provider reference is therefore optional and not part of the ID (D-049); the content-based ID with occurrence numbers may over- or under-dedupe if a provider edits rows. | mitigated-planned (proposed) | The provider reference is optional and not part of the ID (D-049). | Check over- and under-dedupe behaviour of the content-based ID against sample exports before import is built | architect | 2026-12-16 |
| R-003 | **Rule order sensitivity**: Rule order sensitivity can cause silent misclassification; mitigated by preview (FR-RUL-10) and traceability (NFR-AUD-01). | mitigated-planned (proposed) | Preview (FR-RUL-10) and traceability (NFR-AUD-01). | Confirm preview and traceability are scheduled in the rules milestone | architect | 2026-12-16 |
| R-004 | **Legacy sheet reconciliation quirks**: Legacy sheet quirks may prevent exact reconciliation; mitigate with a difference report (FR-MIG-02). | mitigated-planned (proposed) | A difference report (FR-MIG-02). | Confirm the difference report is scheduled in the migration milestone | architect | 2026-12-16 |
| R-005 | **Off-site sensitive data hosting**: Sensitive financial data hosted outside the home; privacy/backup requirements (NFR-PRIV-01, NFR-BAK-01) must be honored by architecture. | mitigated-planned (proposed) | Privacy and backup requirements (NFR-PRIV-01, NFR-BAK-01) must be honored by architecture. | Confirm the architecture honors NFR-PRIV-01 and NFR-BAK-01 | owner | 2026-12-16 |
| R-006 | **Automatic pull versus secrets**: Later automatic pull conflicts with the secrets constraint unless designed up front (NFR-SEC-02). | open (proposed) | none recorded | Design the later automatic pull up front so it fits the secrets constraint (NFR-SEC-02) | architect | 2026-12-16 |
| R-007 | **Partial-day export counts**: An export cut mid-day may contain only part of a group of identical rows, so occurrence counts can differ between exports (a later full export adds the missing ones; an earlier partial export never overcounts). Mitigation: the import report shows counts per date/group so odd counts are visible; documented algorithm and fixed-ID tests (FR-IMP-12). | mitigated-planned (proposed) | The import report shows counts per date/group so odd counts are visible; documented algorithm and fixed-ID tests (FR-IMP-12). | Confirm FR-IMP-12 tests and the per-date/group counts in the import report are scheduled | architect | 2026-12-16 |
| R-008 | **AI provider data privacy**: Sending financial data to an AI provider (planned central later feature) is a privacy matter. What is sent, whether it is anonymized, and where it is hosted must be decided before the feature is built; credentials are never accessible to AI (NFR-SEC-02). | open (proposed) | none recorded | Decide what is sent, whether it is anonymized, and where it is hosted before the feature is built | owner | 2026-12-16 |
| R-009 | **Enlarged V1 scope**: ACCEPTED by the owner (D-036). The owner review notes enlarged V1 (approval, effective date with date basis, filter/sort on every field, basic charts, minimal cash-flow view). Mitigation: milestone slicing (M1..M9, PRD section 8) and a scope re-check at each milestone close. | accepted | Milestone slicing (M1..M9, PRD section 8) and a scope re-check at each milestone close. | none | owner | 2026-12-16 |
| R-010 | **Hosting vendor changes**: Hosting vendor price or terms change. Mitigation: plain Docker plus plain PostgreSQL, off-site backups, portable (ADR 0002). | mitigated-planned (proposed) | Plain Docker plus plain PostgreSQL, off-site backups, portable (ADR 0002). | none recorded as a separate step; keep ADR 0002 portability in force | owner | 2026-12-16 |
| R-011 | **AI-written code isolation**: Claude writes code that eventually runs with production data and, later, bank credentials; isolation is procedural plus technical, not absolute. Mitigation: no production access for sessions, owner-approved production deploys, separate collector secret scope, independent security review (ADR 0005). | mitigated-planned (proposed) | No production access for sessions, owner-approved production deploys, separate collector secret scope, independent security review (ADR 0005). | Schedule the independent security review (ADR 0005) before production data or bank credentials are used | architect | 2026-12-16 |
| R-012 | **Preview staging loss on deploy**: Preview staging is in memory on a single instance; a deploy during a preview loses it. Accepted; user re-uploads (ADR 0006). | accepted | Accepted; user re-uploads (ADR 0006). | none | owner | 2026-12-16 |
| R-013 | **Legacy description mismatch**: Legacy sheet descriptions may differ from export descriptions, so migrated rows would not dedupe against later imports (duplicate history). Mitigation: sample comparison before M8, preview warning, undo (ADR 0013 D6). | mitigated-planned (proposed) | Sample comparison before M8, preview warning, undo (ADR 0013 D6). | Run the sample comparison before M8 | architect | 2026-12-16 |
| R-014 | **Provider row edits and installments**: A provider edits rows between exports, or shows installments as identical rows; IDs may then duplicate or wrongly skip. Mitigation: identity profile per provider, check mode, duplicate-group report (ADR 0013 D3, D5). | mitigated-planned (proposed) | Identity profile per provider, check mode, duplicate-group report (ADR 0013 D3, D5). | Define the identity profile per provider (ADR 0013 D3, D5) | architect | 2026-12-16 |
| R-015 | **Untrusted uploaded files**: Spreadsheet and CSV files are untrusted input: parser vulnerabilities, odd encodings (windows-1255). Mitigation: limits, worker, signature checks, upload fuzz tests (ADR 0006, 0017). | mitigated-planned (proposed) | Limits, worker, signature checks, upload fuzz tests (ADR 0006, 0017). | Schedule upload fuzz tests (ADR 0006, 0017) | qa | 2026-12-16 |
| R-016 | **Approval protection gaps**: Approval protection is cross-cutting; a missed code path could alter approved history. Mitigation: database trigger, central repository path, property tests (ADR 0003). | mitigated-planned (proposed) | Database trigger, central repository path, property tests (ADR 0003). | Schedule property tests for approval protection (ADR 0003) | qa | 2026-12-16 |
| R-017 | **Unattended bank pull feasibility**: Unattended bank pull may be blocked by one-time passwords, bank terms or fragile scraping; needs a feasibility ADR before any build (ADR 0005). | open (proposed) | none recorded; a feasibility ADR is needed before any build | Write the feasibility ADR before any build (ADR 0005) | architect | 2026-12-16 |
| R-018 | **Backup key loss**: Losing the backup decryption key makes off-site copies unreadable. Mitigation: key custody checklist, restore drill (ADR 0008). | mitigated-planned (proposed) | Key custody checklist, restore drill (ADR 0008). | Create the key custody checklist and schedule a restore drill (ADR 0008) | owner | 2026-12-16 |
| R-019 | **Mixed-text RTL regressions**: Hebrew/Latin/digit mixed text and RTL layout regressions. Mitigation: logical CSS, RTL/LTR screenshot tests, mixed-text fixtures (FR-SET-04). | mitigated-planned (proposed) | Logical CSS, RTL/LTR screenshot tests, mixed-text fixtures (FR-SET-04). | Schedule RTL/LTR screenshot tests and mixed-text fixtures (FR-SET-04) | ux | 2026-12-16 |

## Details

Context for questions marked with a Details link. The table row is the short form.

<a id="q-033"></a>

### Q-033: Legacy ID compatibility samples

To check that migrated rows will dedupe against later exports, a few trimmed legacy-sheet rows and the matching rows from the provider file are needed (see the sample list). Now a PRD requirement: FR-MIG-07, an owner-run compatibility check (D-048). Blocks M8-05. (R-013)

<a id="q-034"></a>

### Q-034: Negative charity obligation

RESOLVED in part 2026-12-16: the rounding part is superseded by D-044 (no rounding, ever). STILL OPEN (QA QR-07): may the charity obligation of a month be negative when flagged expenses exceed flagged income (periods are exact, nothing is floored)? PROPOSED DEFAULT: negative months are allowed and reduce later months, as the formula reads; confirm against the legacy sheet for one sample month. (ADR 0015, FR-CHR-02)

<a id="q-040"></a>

### Q-040: Installments handling

Installments (QA QR-06). The Architect proposes: each installment is its own transaction, its identity includes the installment number, and its effective date is set automatically to the billing date. NOT FINALIZED. PROPOSED DEFAULT: adopt the Architect's proposal once the Isracard, Amex and Max samples show how installments appear (Q-007, ADR 0013 D3).

<a id="q-041"></a>

### Q-041: Legacy sheet semantics

How does the legacy sheet represent refunds and internal transfers (negative amount, credit column, income row), and do its monthly totals include internal transfers and unclassified rows? PROPOSED DEFAULT: the owner confirms from the sheet; the migration specification records the mapping to (type, refund indicator) before migration (FR-MIG-01, FR-MIG-02). Related: R-004.

<a id="q-025"></a>

### Q-025: Hosting region and cost

Hosting region and monthly cost ceiling. Options: EU managed PaaS about 15-30 USD/month (recommended), Israel region about 30-60 USD, own EU server about 8-15 EUR (more upkeep). Blocks: hosting set-up F-07. (ADR 0002)

<a id="q-030"></a>

### Q-030: Invented-data-only policy

Confirm the data policy: Claude sessions only ever see invented data; the real 2026 history is loaded by the owner through an in-app upload; only small anonymized sample exports are shared for templates. (ADR 0005, 0017)

<a id="q-043"></a>

### Q-043: Charity widget versus filters

(QR-10, P-08, Q-UX-09, OQ-8): The charity widget and chart (c) versus dashboard filters, custom range and chart (b) context months. PROPOSED DEFAULT: the widget and chart (c) always use the original date, are not narrowed by the dashboard filters, and show the month or year containing the selected period with a visible label; chart (b) may show 6 months of context while the table follows the selected period.

<a id="q-044"></a>

### Q-044: Category kind and charity identity

(QR-11): Category kind versus transaction type and the identity of the charity category. PROPOSED DEFAULT: the charity category is identified by a fixed internal marker, not by name; it rejects the ma'aser flag; a debit cannot be moved into an income-side category; a credit follows D-043.

<a id="q-045"></a>

### Q-045: File handling gaps

(QR-12): File handling gaps (encoding, delimiter, sign convention, foreign currency, size and row limits, timeout, zero-amount rows). PROPOSED DEFAULT: add a file-handling requirement; per-provider details go to `reference/import-formats.md`; limits of at least 10 MB and 20,000 rows; ADR 0017 already decides several points.

<a id="q-048"></a>

### Q-048: Audit scope and restore

(QR-15, P-12, Q-UX-04): Audit scope, a screen to view the trail, retention after undo, and a "restore previous value" action. PROPOSED DEFAULT: extend the NFR-AUD-01 list, add a history view, keep audit entries after an undo (ids and changed values only), and add the restore action in V1.

<a id="q-050"></a>

### Q-050: Undo gaps

(QR-18): Undo gaps. PROPOSED DEFAULT: the warning also says how many of the batch's rows were skipped as duplicates in later files, lists effective-date overrides individually, and any batch can be undone at any time.

<a id="q-052"></a>

### Q-052: Rule edit semantics

(QR-20): Rule semantics. PROPOSED DEFAULT: rule edits never change existing rows; clearing the manual mark re-classifies at once and is audited; a flag-only edit marks the row manual; precedence manual, then approved, then unchanged.

<a id="q-054"></a>

### Q-054: Filter and sort semantics

(QR-22): Filter and sort semantics and the field inventory. PROPOSED DEFAULT: publish a column registry in the design; locale-aware case-insensitive collation, empty values last, tie-break by date then ID.

<a id="q-055"></a>

### Q-055: Date-only semantics

(QR-23): Date-only semantics, valid range of an effective date, the meaning of "session", and Hebrew date/number formats. PROPOSED DEFAULT: dates are date-only; an effective date within 12 months of the original; "session" is until logout.

<a id="q-058"></a>

### Q-058: Migration details

(QR-26, P-11): Migration details (what counts as a duplicate rule, re-run policy, whether the migration batch appears in the history, rows outside 2026, how the migration data reaches the app). PROPOSED DEFAULT: define each in the migration specification; the owner loads the data through an in-app upload (Q-030, ADR 0017); no real data in builder sessions.

<a id="q-062"></a>

### Q-062: Validation gaps

(QR-31): Validation gaps (zero amounts, extra percentage range, opening-balance sign and maximum, immutable fields). PROPOSED DEFAULT: one line each in the relevant requirement; amount, description, direction and ID immutable.

<a id="q-012"></a>

### Q-012: ID algorithm provider details

(PARTLY DESIGNED 2026-12-15: algorithm in ADR 0013 and `architecture/id-test-vectors.md`; works without any provider reference; what still depends on real samples is listed in ADR 0013 "What depends on real provider formats" D1..D8) (original text:) The exact ID algorithm, the normalization of descriptions, and which fields of each provider are reliable references. Depends on Q-007 (Isracard, Amex, Max samples). Proposed default: use the provider reference when present and stable, otherwise rely only on provider, account/card, date, amount, normalized description plus occurrence number. NOTE: when the architecture phase designs the ID algorithm, small trimmed or anonymized sample exports from each provider will be requested from the owner, because the legacy settings only show the date/description/amount/card column positions, not reference-number fields. Nothing is needed from the owner now.

## Changelog
- 2026-12-15: Architecture phase: Q-012 status, Q-025..Q-037, R-010..R-019 added (architect, draft input for the coordinator).
- 2026-12-16: Owner decisions round 1: Q-032, Q-035 resolved, Q-034 narrowed, Q-018 re-parent part superseded, Q-033 became FR-MIG-07; Q-038..Q-063 added; QA/UX findings dispositioned; R-002 wording fixed.
- 2026-12-16: Added the answer sheet (ID, question, recommended default, who decides, blocks, answer) as the single place where the owner answers; entries below stay the detailed source.
- 2026-12-16: Tidy-up (owner approved): resolved, withdrawn and superseded entries and the QA/UX disposition block moved unedited to [risks-and-questions-archive.md](risks-and-questions-archive.md); every open question now has one row; a `Details below` column links the 17 questions whose entry adds context; risks grouped in one section. Reason: the file was hard to work with (duplicates, resolved items mixed with open ones).
- 2026-12-16: Converted to a generated view: sources are docs/tracker/questions.yaml and risks.yaml (see docs/tracker/SCHEMA.md); build with scripts/rq.py.
