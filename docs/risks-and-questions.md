# Open questions and risks

Status: accepted
Date: 2026-12-16
Owner: product owner (household finance)

Open questions and risks only. Resolved, withdrawn and superseded questions are in [risks-and-questions-archive.md](risks-and-questions-archive.md) (IDs unchanged).

## Answer sheet (open questions)

The owner answers here, in the `Answer` column; this table is the one place for answers. Every open question has one row. A question that needs more context than fits in a row is marked in the `Details below` column with a link to its entry in the "Details" section of this file, so you can tell that the same question appears twice: the row is the short form, the entry only adds context. `-` means the row is complete. An answer of "OK" or "OK except ..." accepts the recommended default.

When an answer arrives, the coordinator marks the entry `RESOLVED <date> (D-NNN)`, adds the decision to [decisions/log.md](decisions/log.md) with its basis (`owner, explicit` or `owner, blanket approval of <date>`; see [guidelines/owner-communication.md](guidelines/owner-communication.md) section B3), moves the entry to the archive in the same commit, and removes the row. New open questions get a row here, and a Details entry only if a row is not enough. Sub-session files such as `ux/open-questions.md` and `qa/prd-review.md` are inputs, not a second list. Q-UX questions with owner-only product content stay in `ux/open-questions.md` until the coordinator merges them.

Archived IDs (resolved, withdrawn or superseded): Q-001..Q-006, Q-008..Q-011, Q-013..Q-024, Q-025, Q-026, Q-027, Q-028, Q-029, Q-032, Q-034, Q-035, Q-039, Q-040, Q-064..Q-070, Q-071.

| ID | Question | Recommended default | Who decides | Blocks | Details below | Answer |
|----|----------|---------------------|-------------|--------|---------------|--------|
| Q-007 | Trimmed Isracard, Amex, Max sample exports (pending from the owner) | Owner supplies trimmed, anonymized samples | Owner | Those three provider templates and their acceptance tests | [Q-007](#q-007) |  |
| Q-012 | ID algorithm details that depend on real provider formats | Content-based ID with occurrence numbers; confirm D1..D8 once samples exist | Architect | Depends on Q-007 | [Q-012](#q-012) |  |
| Q-030 | Data policy: sessions see only invented data (ADR 0005, 0017) | Confirm as written | Owner | - | [Q-030](#q-030) |  |
| Q-031 | Full-copy data download in V1 (NFR-BAK-01) while data export is Later | Technical download (ZIP of CSV plus manifest), not a polished export | Owner | - | - |  |
| Q-033 | Legacy and provider sample rows for the ID compatibility check (FR-MIG-07, D-048, R-013) | Owner runs the check (FR-MIG-07) | Owner | M8-05 | [Q-033](#q-033) |  |
| Q-036 | Direct edit that would unclassify an approved row (FR-APR-01) | Refuse: "unapprove first" | Owner | - | - |  |
| Q-037 | Meaning of first and last transaction of a file (FR-IMP-10) | First and last data rows in file order | Owner | - | - |  |
| Q-038 | Search order of lists for a credit (FR-RUL-01, FR-IMP-14) | Income list first, then expense list; first match wins | Owner | - | - |  |
| Q-041 | Legacy sheet: refunds, transfers, totals (FR-MIG-01, FR-MIG-02, R-004); questions in `architecture/migration-spec.md` section 5 | Owner confirms from the sheet; mapping goes in the migration spec | Owner | Migration spec | [Q-041](#q-041) |  |
| Q-042 | Concurrency and stale preview (QR-09) | Confirming recomputes duplicates at commit and never leaves two rows with one ID; a concurrent edit of the same transaction is rejected as stale or both changes are audited in order | Owner | - | - |  |
| Q-043 | Charity chart (c) and widget versus filters; chart (b) context months; custom range spanning several calendar years (QR-10, P-08, Q-UX-09). The widget on a custom range is decided (D-063) | Original date, not narrowed by filters; visible label; 6 context months for chart (b); a range spanning years shows the year of its end date, labelled | Owner | - | [Q-043](#q-043) |  |
| Q-044 | Category kind versus type; charity category identity (QR-11) | Fixed internal marker; no ma'aser flag on it | Owner | - | [Q-044](#q-044) |  |
| Q-045 | File handling gaps (QR-12) | Add a requirement; limits of at least 10 MB and 20,000 rows | Owner | - | [Q-045](#q-045) |  |
| Q-046 | Normalized description in the PRD (QR-13) | Summarize ADR 0013 in the PRD and require the same normalization for the ID, search and rule matching | Owner | - | - |  |
| Q-047 | Thin security NFRs (QR-14) | Add NFR-SEC-04.. with measurable acceptance criteria (ADR 0004, 0006, 0008) | Owner | - | - |  |
| Q-048 | Audit scope, history view, restore action (QR-15, P-12, Q-UX-04) | Extend NFR-AUD-01, add history view and restore action in V1 | Owner | Q-UX-04 | [Q-048](#q-048) |  |
| Q-049 | Performance measurement definition (QR-17) | Reference ledger of 5,000 rows, reference file of 2,000 rows, p95 of 10 runs in the production-like CI job on the production image (there is no staging, D-060); import measured from the upload click to completed commit | Owner | - | - |  |
| Q-050 | Undo gaps (QR-18) | Warn about skipped duplicates; undo any batch at any time | Owner | - | [Q-050](#q-050) |  |
| Q-051 | "bit"/"paybox" seeded rule: label and protection (QR-19, P-07). Whole-word matching is decided (D-062) | "System rule" label; moving or deleting it needs explicit confirmation | Owner | - | - |  |
| Q-052 | Rule edit semantics (QR-20) | Edits never change existing rows; manual, then approved, then unchanged | Owner | - | [Q-052](#q-052) |  |
| Q-053 | Overlapping filters and mixed totals (QR-21) | Separate filters for category state and classification source; show income, net expenses and net separately | Owner | - | - |  |
| Q-054 | Filter and sort semantics (QR-22) | Column registry; case-insensitive; empty last; tie-break date then ID | Owner | - | [Q-054](#q-054) |  |
| Q-055 | Date-only semantics, effective-date range, session (QR-23) | Date-only; within 12 months; session until logout | Owner | - | [Q-055](#q-055) |  |
| Q-056 | Accounts as a managed entity (QR-24, P-04) | Add FR-MGT-07 (list, nickname, provider, active flag, opening balance); never display account numbers | Owner | - | - |  |
| Q-057 | First tracked period; export time zone (QR-25, with Q-037) | First tracked month = month of the earliest transaction; export time stored as written; first and last transaction in file order (Q-037) | Owner | - | - |  |
| Q-058 | Migration details (QR-26, P-11) | Define in the migration spec; owner loads via in-app upload | Owner | Migration spec | [Q-058](#q-058) |  |
| Q-059 | Acceptance criteria tied to later milestones (QR-27) | Progressive gating per `qa/acceptance-plan.md` section 2; no PRD change | Owner | - | - |  |
| Q-060 | Accessibility and minimum window (QR-28) | WCAG 2.1 AA on key screens; 1024x768 | Owner | - | - |  |
| Q-061 | Design hooks to test NFR-EXT-01 and NFR-AI-01 (QR-30) | Action registry, test hook to deny an action, outbound host allow-list in the design | Architect | - | - |  |
| Q-062 | Validation gaps (QR-31) | One line each; amount, description, direction, ID immutable | Owner | - | [Q-062](#q-062) |  |
| Q-063 | "Flags" versus one ma'aser flag (P-13, Q-UX-14) | Only the ma'aser flag in V1 | Owner | Q-UX-14 | - |  |
| Q-072 | How much recent data may be lost, and how long may it take to get the service back after a failure? (recovery targets for backups and restore, NFR-BAK-01, QA QR-16) | Lose at most one day of data and be back within one working day, checked in the restore drill | Owner | NFR-BAK-01 acceptance criteria | [Q-072](#q-072) |  |
| Q-073 | Sign-in requirements: how long a sign-in lasts, encrypted connection, and slowing down repeated failed attempts (NFR-AUTH-01, ADR 0004, QA QR-14) | Stay signed in 14 days of inactivity and at most 90 days in a row; ask to sign in again after 15 minutes for sensitive actions; encrypted connection only; failed attempts slowed down | Owner | NFR-AUTH-01 acceptance criteria | [Q-073](#q-073) |  |
| Q-074 | May you also mark your own rules as "whole word", and what happens on migration to the legacy sheet's own "bit"/"paybox" rules, which are plain substrings (FR-RUL-02, FR-MIG-03, D-062)? | Yes, a per-rule "whole word" option; on migration the legacy payment-app rules are replaced by the seeded whole-word rule and listed in the clean-up report | Owner | Migration spec; rules screen | [Q-074](#q-074) |  |
| Q-076 | Adoption step text comparison: at least 6 letters/digits and 60 percent coverage, exact amount and date (ADR 0021, FR-MIG-07) | Accept as written | Owner | M8-06 | - |  |
| Q-077 | Migration specification owner confirmations: rows outside 2026 are reported and not imported; the migration batch is visible in the import history and can be undone (`architecture/migration-spec.md` section 12; the legacy "bit"/"paybox" question is Q-074) | Yes to both | Owner | M8-00 | - |  |

## Details (context for the marked questions)

These entries repeat a row of the answer sheet above and add the context that did not fit. Answer in the table, not here.

### Q-007
(Also in the answer sheet.) Not blocking and not urgent; the owner sends them when convenient, and no one reminds the owner. Sample request list for the card providers (Cal, Isracard, Max, Amex), always trimmed and anonymized, never real names, card numbers or merchants tied to real spending (ADR 0019): for each card provider, two consecutive monthly exports that contain an installment deal, showing (1) which column is the purchase date and which is the billing date; (2) where "n of N" appears (separate columns or inside the description) and whether the amount is the installment amount or the deal total; (3) whether the same deal appears in every monthly file with the same purchase date; (4) how the first installment looks and whether the last one differs in amount; (5) credits or reversals of installment deals; (6) from the legacy sheet, three installment rows as the sheet stores them (date used, description, amount). The same files serve the ID design (Q-012) and the compatibility check (FR-MIG-07).

### Q-012
(Also in the answer sheet.) (PARTLY DESIGNED 2026-12-15: algorithm in ADR 0013 and `architecture/id-test-vectors.md`; works without any provider reference; what still depends on real samples is listed in ADR 0013 "What depends on real provider formats" D1..D8) (original text:) The exact ID algorithm, the normalization of descriptions, and which fields of each provider are reliable references. Depends on Q-007 (Isracard, Amex, Max samples). Proposed default: use the provider reference when present and stable, otherwise rely only on provider, account/card, date, amount, normalized description plus occurrence number. NOTE: when the architecture phase designs the ID algorithm, small trimmed or anonymized sample exports from each provider will be requested from the owner, because the legacy settings only show the date/description/amount/card column positions, not reference-number fields. Nothing is needed from the owner now.

### Q-030
(Also in the answer sheet.) Confirm the data policy: Claude sessions only ever see invented data; the real 2026 history is loaded by the owner through an in-app upload; only small anonymized sample exports are shared for templates. (ADR 0005, 0017)

### Q-033
(Also in the answer sheet.) To check that migrated rows will dedupe against later exports, a few trimmed legacy-sheet rows and the matching rows from the provider file are needed (see the sample list). Now a PRD requirement: FR-MIG-07, an owner-run compatibility check (D-048). Blocks M8-05. (R-013)

### Q-041
(Also in the answer sheet.) How does the legacy sheet represent refunds and internal transfers (negative amount, credit column, income row), and do its monthly totals include internal transfers and unclassified rows? PROPOSED DEFAULT: the owner confirms from the sheet; the migration specification records the mapping to (type, refund indicator) before migration (FR-MIG-01, FR-MIG-02). Related: R-004.

### Q-043
(Also in the answer sheet.) PARTLY RESOLVED 2026-12-16: the widget is shown on a custom date range with the containing month or year and a label (D-063); what remains is below. (QR-10, P-08, Q-UX-09, OQ-8): The charity widget and chart (c) versus dashboard filters, custom range and chart (b) context months. PROPOSED DEFAULT: the widget and chart (c) always use the original date, are not narrowed by the dashboard filters, and show the month or year containing the selected period with a visible label; chart (b) may show 6 months of context while the table follows the selected period.

### Q-044
(Also in the answer sheet.) (QR-11): Category kind versus transaction type and the identity of the charity category. PROPOSED DEFAULT: the charity category is identified by a fixed internal marker, not by name; it rejects the ma'aser flag; a debit cannot be moved into an income-side category; a credit follows D-043.

### Q-045
(Also in the answer sheet.) (QR-12): File handling gaps (encoding, delimiter, sign convention, foreign currency, size and row limits, timeout, zero-amount rows). PROPOSED DEFAULT: add a file-handling requirement; per-provider details go to `reference/import-formats.md`; limits of at least 10 MB and 20,000 rows; ADR 0017 already decides several points.

### Q-048
(Also in the answer sheet.) (QR-15, P-12, Q-UX-04): Audit scope, a screen to view the trail, retention after undo, and a "restore previous value" action. PROPOSED DEFAULT: extend the NFR-AUD-01 list, add a history view, keep audit entries after an undo (ids and changed values only), and add the restore action in V1.

### Q-050
(Also in the answer sheet.) (QR-18): Undo gaps. PROPOSED DEFAULT: the warning also says how many of the batch's rows were skipped as duplicates in later files, lists effective-date overrides individually, and any batch can be undone at any time.

### Q-052
(Also in the answer sheet.) (QR-20): Rule semantics. PROPOSED DEFAULT: rule edits never change existing rows; clearing the manual mark re-classifies at once and is audited; a flag-only edit marks the row manual; precedence manual, then approved, then unchanged.

### Q-054
(Also in the answer sheet.) (QR-22): Filter and sort semantics and the field inventory. PROPOSED DEFAULT: publish a column registry in the design; locale-aware case-insensitive collation, empty values last, tie-break by date then ID.

### Q-055
(Also in the answer sheet.) (QR-23): Date-only semantics, valid range of an effective date, the meaning of "session", and Hebrew date/number formats. PROPOSED DEFAULT: dates are date-only; an effective date within 12 months of the original; "session" is until logout.

### Q-058
(Also in the answer sheet.) (QR-26, P-11): Migration details (what counts as a duplicate rule, re-run policy, whether the migration batch appears in the history, rows outside 2026, how the migration data reaches the app). PROPOSED DEFAULT: define each in the migration specification; the owner loads the data through an in-app upload (Q-030, ADR 0017); no real data in builder sessions.

### Q-062
(Also in the answer sheet.) (QR-31): Validation gaps (zero amounts, extra percentage range, opening-balance sign and maximum, immutable fields). PROPOSED DEFAULT: one line each in the relevant requirement; amount, description, direction and ID immutable.

### Q-072
(Also in the answer sheet.) Plain language: if something breaks, two things matter. First, how much of your recent work could be lost (the technical name is the recovery point). Second, how long you would be without the application (the recovery time). The application makes one encrypted off-site copy a day, so up to a day of work could be lost. Because the bank and card files can be downloaded again from the providers, a lost day is normally recovered by importing the files again. Options: (a) at most one day of data and back within one working day (recommended; matches the daily copy and the free hosting); (b) tighter, for example a few hours (needs more frequent copies, may add work or cost); (c) your own numbers. Blocks the acceptance criteria of NFR-BAK-01 (QR-16). Related: ADR 0008, Q-031. ARCHITECT PROPOSAL (ADR 0022): recovery from a mistake within 6 hours by the host's instant restore; otherwise from the daily encrypted export; targets: lose at most about 24 hours of manual work and be back within about 4 hours, with an automatic export after every import, undo, migration step and bulk approval; alternatives: export every 6 hours, or pay for 7-day restore.

### Q-073
(Also in the answer sheet.) Plain language: signing in is done with your Google account. Three things are not yet written down as requirements. (1) How long you stay signed in: the architecture proposes 14 days without use and at most 90 days in a row, and asking you to sign in again after 15 minutes for sensitive actions such as undoing an import or changing who may sign in. (2) The connection is always encrypted (the address always starts with https). (3) Repeated failed attempts, for example from someone who is not on the two-account list, are slowed down. Recommendation: accept these as written (ADR 0004). Options: (a) accept as proposed (recommended); (b) shorter or longer times; (c) always ask to sign in again after a day. Blocks the acceptance criteria of NFR-AUTH-01 (QR-14). Related: Q-047. ARCHITECT PROPOSAL (ADR 0022): recommended session lifetime is 8 hours idle and 30 days at most (instead of 14/90 days), with Google re-confirmation within 15 minutes for sensitive actions; HTTPS only with HSTS; throttles: 10 sign-in attempts per IP per 10 minutes, 5 attempts by non-allowed accounts per IP per hour then a 15-minute block, 600 API requests per minute per session.

### Q-074
(Also in the answer sheet.) The two seeded payment-app keywords now match whole words only (D-062). Two things are not decided. (1) Whether you may also mark your own rules as whole word; recommended yes, a simple per-rule switch, off by default. (2) The legacy sheet probably has its own "bit" and "paybox" rules; they are plain substrings and would still catch words such as "orbit", and migration transfers rules as they are (FR-MIG-03, D-012). Recommended: replace the legacy payment-app rules with the seeded whole-word rule and list the replacement in the clean-up report; every other rule migrates as it is. Blocks the migration specification.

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
- R-010: Hosting vendor price or terms change; free tiers are the most exposed (Render says Free is not for production; free databases may expire, as Render's does after 30 days, or pause, as Supabase's does after a week). Mitigation: Neon plus Render Free chosen for the verified limits, plain Docker plus plain PostgreSQL, tested backups and a paid fallback (ADR 0002).
- R-011: Claude writes code that eventually runs with production data and, later, bank credentials; isolation is procedural plus technical, not absolute. Mitigation: no production access for sessions, owner-approved production deploys, separate collector secret scope, independent security review (ADR 0005).
- R-012: Preview staging is in memory on a single instance; a deploy during a preview loses it. Accepted; user re-uploads (ADR 0006).
- R-013: Legacy sheet descriptions may differ from export descriptions, so migrated rows would not dedupe against later imports (duplicate history). Mitigation: sample comparison before M8, preview warning, undo (ADR 0013 D6).
- R-014: A provider edits rows between exports, or shows installments as identical rows; IDs may then duplicate or wrongly skip. Mitigation: identity profile per provider, check mode, duplicate-group report (ADR 0013 D3, D5).
- R-015: Spreadsheet and CSV files are untrusted input: parser vulnerabilities, odd encodings (windows-1255). Mitigation: limits, worker, signature checks, upload fuzz tests (ADR 0006, 0017).
- R-016: Approval protection is cross-cutting; a missed code path could alter approved history. Mitigation: database trigger, central repository path, property tests (ADR 0003).
- R-017: Unattended bank pull may be blocked by one-time passwords, bank terms or fragile scraping; needs a feasibility ADR before any build (ADR 0005).
- R-018: Losing the backup decryption key makes off-site copies unreadable. Mitigation: key custody checklist, restore drill (ADR 0008).
- R-019: Hebrew/Latin/digit mixed text and RTL layout regressions. Mitigation: logical CSS, RTL/LTR screenshot tests, mixed-text fixtures (FR-SET-04).
- R-020: Reports are not frozen: re-parenting or cancelling a category changes past reports (D-045, D-046). Mitigation: before/after preview, audit, stored migration reconciliation snapshot (ADR 0018).
- R-021: ACCEPTED by the owner (Q-069): installments arrive months after their purchase date, so original-date months and years, including closed charity years, can change when late installments arrive. Mitigation: late-arrival warning in the import preview (ADR 0019).
- R-022: Free-tier cold starts (about one minute) and spin-down can annoy users or lose an upload preview. Mitigation: paid fallback, short previews (ADR 0002, 0006).
- R-023: GitHub Free private repositories have no environments, protected secrets or required reviewers (read 2026-12-16). Branch protection and required checks are also unavailable there. Mitigation: no production secret in GitHub, owner-only merges as a process rule, production deployed only by the owner's deploy button (ADR 0005, 0014).
- R-024: Dependence on two Google accounts for sign-in. Mitigation: allow-list managed in the app, break-glass through the host's setting (ADR 0004).
- R-025: The adoption step could pair legacy rows with the wrong provider rows. Mitigation: exact amount and date required, loose text match with fixed thresholds only as a proposal, ambiguous groups need per-row choice, side-by-side confirmation, audited rekey (ADR 0013, 0021).
- R-026: Free GitHub Actions allowance (a dollar amount, about 2,000 Linux minutes per month) could run out with three-engine end-to-end runs. Mitigation: test impact selection, FULL only before merge, nightly drops to weekly first (ADR 0020).
- R-027: Exact arithmetic with long decimals can confuse readers. Mitigation: display option A and a shared formatter (ADR 0015).
- R-028: No staging copy in V1 (D-060): a bad release is first seen in production. Mitigation: production-like CI job with migration rehearsal, backup and control-total check around every release, owner acceptance checklist, rollback to the previous image, small releases (ADR 0014).

## Changelog
- 2026-12-15: Architecture phase: Q-012 status, Q-025..Q-037, R-010..R-019 added (architect, draft input for the coordinator).
- 2026-12-16: Owner decisions round 1: Q-032, Q-035 resolved, Q-034 narrowed, Q-018 re-parent part superseded, Q-033 became FR-MIG-07; Q-038..Q-063 added; QA/UX findings dispositioned; R-002 wording fixed.
- 2026-12-16: Added the answer sheet (ID, question, recommended default, who decides, blocks, answer) as the single place where the owner answers; entries below stay the detailed source.
- 2026-12-16: Tidy-up (owner approved): resolved, withdrawn and superseded entries and the QA/UX disposition block moved unedited to [risks-and-questions-archive.md](risks-and-questions-archive.md); every open question now has one row; a `Details below` column links the 17 questions whose entry adds context; risks grouped in one section. Reason: the file was hard to work with (duplicates, resolved items mixed with open ones).
- 2026-12-16: Owner decisions on the architecture round 2 (branch `prd/owner-feedback-2`): Q-025, Q-028, Q-034, Q-039, Q-040 resolved and Q-027 superseded (rows and details moved to the archive); Q-064..Q-070 recorded as resolved in the archive; Q-007 details added with the sample request list for the cards. Q-026 and Q-029 resolved afterwards (D-060, D-061) and archived.
- 2026-12-16: Q-026 (no staging copy in V1, D-060) and Q-029 (no custom domain in V1, D-061) resolved and moved to the archive.
- 2026-12-16: Architect round 2 merged with the tidy-up: Q-025..Q-029, Q-034, Q-039, Q-040 and the new Q-064..Q-070 resolved by the owner and moved to the archive; R-010 reworded; R-020..R-027 added.
- 2026-12-16: Architect follow-up for D-060/D-061: Q-071 and R-028 added; R-023 amended.
- 2026-12-16: Q-071 resolved and archived; Q-049 wording changed from staging to the production-like CI job (architect).
- 2026-12-16: Owner decisions OQ-6 and OQ-8 (D-062, D-063): Q-051 and Q-043 narrowed; Q-072 (recovery targets), Q-073 (sign-in session, transport, throttling) and Q-074 (whole-word option, legacy payment-app rules) added with recommendations.
- 2026-12-16: Architect (migration, recovery, sign-in): ADR 0022 proposals attached to Q-072 and Q-073; new Q-076 (adoption thresholds) and Q-077 (migration specification confirmations); Q-041 points to the migration specification skeleton; R-025 mentions ADR 0021.
