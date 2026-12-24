# Risk register

Status: draft
Date: 2026-12-17
Owner: coordinator

Risks are not answered by the owner. Each risk has a status, a mitigation, a next action, an owning role and, where relevant, the open question it depends on (the question lives in its owner's `open-questions.md`; here it is only referenced by ID). A risk is removed only when it no longer applies; do not delete it just because it was mitigated. Nothing is implemented yet (planning phase), so no risk is `mitigation-implemented`.

Status values: open | mitigation-planned | mitigation-implemented | accepted-by-owner.

Counts: open 6, mitigation-planned 23, mitigation-implemented 0, accepted-by-owner 2 (total 31).

Question files: [architecture](architecture/open-questions.md), [QA](qa/open-questions.md), [UX](ux/open-questions.md), [product](product/open-questions.md).

## R-001
- Risk: Provider export formats may have changed or change without notice; templates must be editable (FR-IMP-04) and errors visible (FR-IMP-09).
- Status: mitigation-planned
- Mitigation: Editable templates (FR-IMP-04), visible errors (FR-IMP-09).
- Next action: Design the template editor in the import milestone; verify with provider samples.
- Depends on question: Q-007
- Owner role: product

## R-002
- Risk: Reference field may be missing or unstable for some providers, weakening the ID; the provider reference is therefore optional and not part of the ID (D-049); the content-based ID with occurrence numbers may over- or under-dedupe if a provider edits rows.
- Status: mitigation-planned
- Mitigation: Reference optional and not in the ID (D-049); content-based ID with occurrence numbers (ADR 0013).
- Next action: Confirm ADR 0013 D1..D8 once provider samples exist.
- Depends on question: Q-007, Q-012
- Owner role: architect

## R-003
- Risk: Rule order sensitivity can cause silent misclassification; mitigated by preview (FR-RUL-10) and traceability (NFR-AUD-01).
- Status: mitigation-planned
- Mitigation: Preview (FR-RUL-10) and traceability (NFR-AUD-01).
- Next action: Specify rule-edit semantics and preview ACs; QA cases for order sensitivity.
- Depends on question: Q-052
- Owner role: product

## R-004
- Risk: Legacy sheet quirks may prevent exact reconciliation; mitigate with a difference report (FR-MIG-02).
- Status: mitigation-planned
- Mitigation: Difference report (FR-MIG-02); legacy-to-unified mapping in the migration spec.
- Next action: Owner fills the structure blanks of the migration specification from the real sheet (M8-00); refunds, unclassified and transfer totals are answered (D-084).
- Depends on question: -
- Owner role: product

## R-005
- Risk: Sensitive financial data hosted outside the home; privacy/backup requirements (NFR-PRIV-01, NFR-BAK-01) must be honored by architecture.
- Status: mitigation-planned
- Mitigation: Privacy and backup requirements (NFR-PRIV-01, NFR-BAK-01) honored by the architecture (ADR 0002, 0004, 0006, 0008).
- Next action: Settle security NFR acceptance criteria before build; hosting is decided (D-050).
- Depends on question: Q-047
- Owner role: architect

## R-006
- Risk: Later automatic pull conflicts with the secrets constraint unless designed up front (NFR-SEC-02).
- Status: open
- Mitigation: Design the secrets boundary up front (NFR-SEC-02, ADR 0005).
- Next action: Keep the collector secret scope separate in the design; revisit with the unattended-pull feasibility ADR (R-017).
- Depends on question: -
- Owner role: architect

## R-007
- Risk: An export cut mid-day may contain only part of a group of identical rows, so occurrence counts can differ between exports (a later full export adds the missing ones; an earlier partial export never overcounts). Mitigation: the import report shows counts per date/group so odd counts are visible; documented algorithm and fixed-ID tests (FR-IMP-12).
- Status: mitigation-planned
- Mitigation: Import report with counts per date/group (FR-IMP-05 AC); documented algorithm and fixed-ID tests (FR-IMP-12).
- Next action: Implement the group-count preview and the fixed-ID tests in the import milestone.
- Depends on question: -
- Owner role: architect

## R-008
- Risk: Sending financial data to an AI provider (planned central later feature) is a privacy matter. What is sent, whether it is anonymized, and where it is hosted must be decided before the feature is built; credentials are never accessible to AI (NFR-SEC-02).
- Status: open
- Mitigation: Decide what is sent, anonymization and hosting before the AI feature is built; credentials never accessible to AI (NFR-SEC-02).
- Next action: Nothing to do in V1; write a privacy decision before any AI feature starts.
- Depends on question: -
- Owner role: architect

## R-009
- Risk: ACCEPTED by the owner (D-036). The owner review notes enlarged V1 (approval, effective date with date basis, filter/sort on every field, basic charts, minimal cash-flow view). Mitigation: milestone slicing (M1..M9, PRD section 8) and a scope re-check at each milestone close.
- Status: accepted-by-owner
- Mitigation: Milestone slicing (M1..M9, PRD section 8) and a scope re-check at each milestone close. Accepted by the owner (D-036).
- Next action: Re-check scope at each milestone close.
- Depends on question: -
- Owner role: product

## R-010
- Risk: Hosting vendor price or terms change; free tiers are the most exposed (Render says Free is not for production; free databases may expire, as Render's does after 30 days, or pause, as Supabase's does after a week).
- Status: mitigation-planned
- Mitigation: Neon plus Render Free chosen for the verified limits (D-050), plain Docker plus plain PostgreSQL, tested backups and a paid fallback (ADR 0002).
- Next action: Re-read the providers' current free-tier terms before the first real file (gate in D-050).
- Depends on question: -
- Owner role: architect

## R-011
- Risk: Claude writes code that eventually runs with production data and, later, bank credentials; isolation is procedural plus technical, not absolute. Mitigation: no production access for sessions, owner-approved production deploys, separate collector secret scope, independent security review (ADR 0005).
- Status: mitigation-planned
- Mitigation: No production access for sessions, owner-approved production deploys, separate collector secret scope, independent security review (ADR 0005).
- Next action: Confirm the data policy; schedule the security review before production data.
- Depends on question: Q-030
- Owner role: architect

## R-012
- Risk: Preview staging is in memory on a single instance; a deploy during a preview loses it. Accepted; user re-uploads (ADR 0006).
- Status: mitigation-planned
- Mitigation: Accepted in ADR 0006 (user re-uploads); not an owner decision in the decision log.
- Next action: Mention in the deploy runbook; ask the owner to confirm acceptance if wanted.
- Depends on question: -
- Owner role: architect

## R-013
- Risk: Legacy sheet descriptions may differ from export descriptions, so migrated rows would not dedupe against later imports (duplicate history). Mitigation: sample comparison before M8, preview warning, undo (ADR 0013 D6).
- Status: mitigation-planned
- Mitigation: Sample comparison before M8, preview warning, undo (ADR 0013 D6); owner-run check FR-MIG-07 (D-048).
- Next action: Owner supplies legacy and provider sample rows for the check.
- Depends on question: Q-033
- Owner role: product

## R-014
- Risk: A provider edits rows between exports, or shows installments as identical rows; IDs may then duplicate or wrongly skip. Mitigation: identity profile per provider, check mode, duplicate-group report (ADR 0013 D3, D5).
- Status: mitigation-planned
- Mitigation: Identity profile per provider, check mode, duplicate-group report (ADR 0013 D3, D5).
- Next action: Confirm the installment layouts once provider samples exist (installments decided, D-059, ADR 0019).
- Depends on question: Q-007
- Owner role: architect

## R-015
- Risk: Spreadsheet and CSV files are untrusted input: parser vulnerabilities, odd encodings (windows-1255). Mitigation: limits, worker, signature checks, upload fuzz tests (ADR 0006, 0017).
- Status: mitigation-planned
- Mitigation: Limits, worker, signature checks, upload fuzz tests (ADR 0006, 0017).
- Next action: Fix file limits and add the file-handling requirement.
- Depends on question: Q-045
- Owner role: architect

## R-016
- Risk: Approval protection is cross-cutting; a missed code path could alter approved history. Mitigation: database trigger, central repository path, property tests (ADR 0003).
- Status: mitigation-planned
- Mitigation: Database trigger, central repository path, property tests (ADR 0003).
- Next action: Include in the milestone that implements approval.
- Depends on question: -
- Owner role: architect

## R-017
- Risk: Unattended bank pull may be blocked by one-time passwords, bank terms or fragile scraping; needs a feasibility ADR before any build (ADR 0005).
- Status: open
- Mitigation: Feasibility ADR before any build (ADR 0005).
- Next action: Write the feasibility ADR when unattended pull is planned.
- Depends on question: -
- Owner role: architect

## R-018
- Risk: Losing the backup decryption key makes off-site copies unreadable. Mitigation: key custody checklist, restore drill (ADR 0008).
- Status: mitigation-planned
- Mitigation: Key custody checklist, restore drill (ADR 0008).
- Next action: Key custody decided (D-052: paper and password manager); run the restore drill before the first real file.
- Depends on question: -
- Owner role: architect

## R-019
- Risk: Hebrew/Latin/digit mixed text and RTL layout regressions. Mitigation: logical CSS, RTL/LTR screenshot tests, mixed-text fixtures (FR-SET-04).
- Status: mitigation-planned
- Mitigation: Logical CSS, RTL/LTR screenshot tests, mixed-text fixtures (FR-SET-04).
- Next action: Add mixed-text fixtures and RTL screenshot checks to the UI milestone.
- Depends on question: Q-060
- Owner role: ux

## R-020
- Risk: Reports are not frozen: re-parenting or cancelling a category changes past reports (D-045, D-046).
- Status: mitigation-planned
- Mitigation: Before/after preview, audit, stored migration reconciliation snapshot (ADR 0018).
- Next action: Implement the preview and the snapshot in the category milestone.
- Depends on question: -
- Owner role: architect

## R-021
- Risk: Installments arrive months after their purchase date, so original-date months and years, including closed charity years, can change when late installments arrive. Accepted by the owner (D-059).
- Status: accepted-by-owner
- Mitigation: Late-arrival warning in the import preview (ADR 0019).
- Next action: Implement the warning in the import milestone.
- Depends on question: -
- Owner role: architect

## R-022
- Risk: Free-tier cold starts (about one minute) and spin-down can annoy users or lose an upload preview.
- Status: mitigation-planned
- Mitigation: Paid fallback, short previews (ADR 0002, 0006).
- Next action: Mention in the deploy runbook; move to the paid tier if it becomes a nuisance.
- Depends on question: -
- Owner role: architect

## R-023
- Risk: GitHub Free private repositories have no environments, protected secrets or required reviewers (read 2026-12-16). Branch protection and required checks are also unavailable there. The repository is public (checked 2026-12-18), so rulesets and required checks are available now; the risk returns only if it becomes private.
- Status: mitigation-planned
- Mitigation: No production secret in GitHub, owner-only merges as a process rule, production deployed only by the owner's deploy button (ADR 0005, 0014).
- Next action: Re-read GitHub's plan limits before the first real file.
- Depends on question: -
- Owner role: architect

## R-024
- Risk: Dependence on two Google accounts for sign-in.
- Status: mitigation-planned
- Mitigation: Allow-list managed in the app, break-glass through the host's setting (ADR 0004).
- Next action: Document the break-glass procedure in the runbook.
- Depends on question: -
- Owner role: architect

## R-025
- Risk: The adoption step could pair legacy rows with the wrong provider rows.
- Status: mitigation-planned
- Mitigation: Exact amount and date required, loose text match with fixed thresholds only as a proposal, ambiguous groups need per-row choice, side-by-side confirmation, audited rekey (ADR 0013, 0021).
- Next action: The exact comparison is defined in ADR 0021; the owner accepted its thresholds (D-100); QA asserts it in the M8 tests.
- Depends on question: -
- Owner role: architect

## R-026
- Risk: Free GitHub Actions allowance (a dollar amount, about 2,000 Linux minutes per month) could run out with three-engine end-to-end runs. Applies only to a private repository; standard runners are free while the repository is public (checked 2026-12-18).
- Status: mitigation-planned
- Mitigation: Test impact selection, FULL only before merge, nightly drops to weekly first (ADR 0020).
- Next action: Watch usage after the first milestones.
- Depends on question: -
- Owner role: architect

## R-027
- Risk: Exact arithmetic with long decimals can confuse readers.
- Status: mitigation-planned
- Mitigation: Display option A and a shared formatter (ADR 0015, D-053).
- Next action: Cover the formatter in the money tests.
- Depends on question: -
- Owner role: ux

## R-028
- Risk: No staging copy in V1 (D-060): a bad release is first seen in production.
- Status: mitigation-planned
- Mitigation: Production-like CI job with migration rehearsal, backup and control-total check around every release, owner acceptance checklist, rollback to the previous image, small releases (ADR 0014).
- Next action: Build the production-like CI job in the deployment milestone.
- Depends on question: -
- Owner role: architect

## R-029
- Risk: Until the off-site backup exists (D-114), a loss of the production database is recoverable only through the Neon 6-hour window or a manual full-copy download; the first real data could be entered before that is fixed. Since M10 the manual download holds one user's data, so it does not protect any other user (D-141).
- Status: open
- Mitigation: D-116 relaxes the D-114 trigger: the first load (owner's 2026 data, re-creatable from the owner's source files) may happen without the off-site backup; off-site backup and a passed restore drill (D-050) become required before data that exists nowhere else is added; `ALLOW_RELEASE_WITHOUT_BACKUP` is off by default and removed then. The off-site backup is also on the owner's list before the first other person (D-141).
- Next action: Build the backup as a process of its own (D-144, ADR 0008) and switch it on; coordinator checks the exit condition before data that cannot be re-created is added and before anyone else is invited.
- Depends on question: -
- Owner role: architect

## R-030
- Risk: cflow will hold financial data of people outside the household; a leak or a loss harms them, and legal duties may apply that nobody has checked yet.
- Status: open
- Mitigation: Separate data sets enforced by the database (ADR 0023); no invitation before the owner's own check of the list in the operations runbook section 5 (D-141); delete one user (D-142).
- Next action: The owner goes through the list; the lawyer's check comes before the first invitation.
- Depends on question: -
- Owner role: product

## R-031
- Risk: One person runs the service and holds every key: the hosting accounts, the owner role of the database and the backup key. Whoever takes over one of these accounts reaches everyone's data, and if that person is not available nobody can restore.
- Status: open
- Mitigation: The operator has no view of other users' data in the application; the backup login stays out of the web server (D-144); 2-Step Verification on every user's Google account, the operator's included (NFR-AUTH-01, D-148).
- Next action: Check 2-Step Verification on every account that runs the service, with the list of runbook section 5; access on request and logged is Later (PRD 3.2).
- Depends on question: -
- Owner role: architect

## Changelog
- 2026-12-16: Created from the risks section of the former central questions file (decentralized model); statuses assigned.
- 2026-12-16: Merged main's risk changes: R-010 reworded; R-020..R-028 added; R-005, R-014, R-018 next actions updated after D-050, D-052, D-059.
- 2026-12-17: Architect phase closure: R-004 next action updated after D-084 (no open question); R-025 next action updated after ADR 0021 (depends on Q-076).
- 2026-12-17: R-025 no longer depends on Q-076 (answered, D-100).
- 2026-12-20: R-029 added; R-018 applies once off-site copies exist (D-114).
- 2026-12-20: R-029 mitigation and next action follow D-116 (first load before the off-site backup).
- 2026-12-24: R-029 updated (the manual copy covers one user); R-030 (other people's data) and R-031 (one person holds every key) added; counts corrected (review of M10).
