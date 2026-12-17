# cflow test strategy

Status: draft
Date: 2026-12-16
Owner: QA lead

The owner's requirement is that we must be SURE the product is correct. cflow handles a family's money and a charity (ma'aser) calculation, so the strategy ranks financial correctness, data integrity and privacy above everything else. This strategy is technology-neutral: it states what must be proven and how results are reported. The Architect's ADR 0011 chooses the tools and is consistent with it.

## 1 Objectives

1. Every figure the household reads (category totals, income, expenses, charity required/donated/remaining) is exactly right, to the agora, in every view and for every period.
2. No transaction, classification, note or approval is lost or silently changed by an import, a rule edit, a re-apply, a re-parent, a settings change, a migration or an undo.
3. Financial data and credentials never reach a place they should not (files, logs, third parties, AI, the repository).
4. Every requirement and acceptance criterion of the accepted PRD has a test, the tests run on every change, and the evidence is traceable.

## 2 Test levels

| Level | What it proves | Typical scope | Runs |
|---|---|---|---|
| Unit | Pure logic is right in isolation: ID, normalization, amount and date parsing, classification (first match, order, payment-app rule, credit/refund derivation), charity arithmetic and rounding, date basis, approval rules | Domain functions, no I/O | Every commit |
| Integration | Behavior with the real data layer (no mocks of storage): migrations, constraints, import commit, duplicates, undo, audit written with each change, concurrency, protection of approved rows, authorization of every action, file-residue and log scans | Server plus a real, throwaway database | Every merge |
| End-to-end | A user can do the thing, in a real browser against the built application, in Hebrew RTL and in LTR: dashboards, filters, import flows, queues, dialogs, charts | Whole application with the synthetic seed | Every merge for P0/P1, nightly for all; Chrome only, desktop and mobile viewport (D-094) |
| Acceptance | The PRD's criteria are met and the owner can use the product: acceptance matrix per milestone, the V1 walk-through, the real-data migration reconciliation | Release candidate in the production-like CI job; owner acceptance checklist on production after the owner-pressed deploy | Milestone close, V1 |
| Non-functional | Performance, security, backup/restore, accessibility, browser support, visual (RTL) regression | The production-like CI job (ADR 0014); production backup records | Weekly, on release candidates and at M9 (D-097) |

Rule of thumb (D-090): each case has one level, the cheapest that proves it. Logic that decides a number or a rule is tested at unit level with the PRD's worked examples; the displayed numbers are proven by the end-to-end user journeys (about 20, cap 30, D-092) on the golden fixture, compared with the oracle, once per screen rather than once per rule. Which cases may exist at all follows the rubric of D-089 (`lean-testing-research.md` section 3). Aggregates computed by the database are compared with the domain functions and with an independent oracle (a plain script that sums the fixture rows with exact decimals).

## 3 Risk-based priorities

| Rank | Risk | Why it comes first | Where it is tested |
|---|---|---|---|
| 1 | Wrong money: totals, refunds, internal transfers, charity base, any rounding (none is allowed), carry-over | The household acts on these numbers; a systematic error repeats every month | TC-DASH-001, 005, 007, 015; TC-CHR-*; TC-MONEY-*; TC-IMP-040; property and oracle tests |
| 2 | Data loss or silent change: duplicates, dedupe errors, undo, overwritten manual work, altered approved rows, migration duplicates | Irreversible in practice; erodes trust | TC-IMP-007, 016, 021, 030; TC-ID-*; TC-HIST-*; TC-APR-*; TC-RUL-015, 033; TC-MIG-* |
| 3 | Privacy and secrets: uploaded files kept, names in logs, data to third parties/AI, unauthenticated access, credentials | Sensitive by nature; legal and personal impact | TC-IMP-050, 070; TC-HIST-019; TC-SEC-*; TC-PRIV-*; TC-AI-003 |
| 4 | Wrong classification at scale: rule order, payment-app rule, credits | Silent distortion of categories and the charity base | TC-RUL-*; TC-IMP-021, 025, 040 |
| 5 | Date handling: original vs effective, boundaries, year turn | Moves money between months and years | TC-DASH-001, 007; TC-DATE-*; TC-CHR-015 |
| 6 | Migration fidelity | One-time, hard to repeat, defines the starting truth | TC-MIG-*; section 5 of acceptance-plan.md |
| 7 | Usability and RTL correctness | Wrong reading of correct numbers | TC-SET-*, TC-I18N-*, TC-PLAT-* |
| 8 | Performance and availability | Annoying rather than harmful | TC-PERF-*, TC-BAK-* |

Priorities in the case files (D-090): P0 = the case checks a number the household reads, a data-loss or silent-change scenario, or a privacy boundary (target about 30% of case IDs); P1 = core behavior; P2 = secondary; P3 = nice to have. P0 cases run on every build and are never skipped.

## 4 Traceability

- Every requirement id (98) and acceptance criterion (201) of the accepted PRD maps to at least one case (`traceability.md`, generated from the `Req:` lines of the case files). ACs are written `FR-IMP-06#3` (document order under the requirement).
- **Test naming convention (for builders):** every automated test name starts with its case id and the AC ids it proves, for example `TC-IMP-021 FR-IMP-06#3 FR-IMP-06#4 duplicate leaves existing record untouched`. The acceptance matrix kept by the builder (ADR 0011) and `traceability.md` can then be regenerated from test results, and a case without a test shows up as a gap.
- A case that is manual says so (Level M) and has a named executor.
- A gap, a blocked case or a case following a proposal is listed in `traceability.md` section 3 and is closed only by a decision recorded in the decision log or the PRD changelog.
- QA reviews every PRD or architecture change for impact on cases (`Req:` lines and expected numbers) in the same commit that changes the document.

## 5 Definition of done

**A task (one builder session)** is done when: the code and its tests are committed; the tests named for the task in the acceptance plan pass; the tests are written from the case file and the fixtures (not from the implementation's output); all earlier regression tests still pass; docs that describe the changed behavior are updated in the same commit (CONVENTIONS.md); a test report in the format of section 8 is delivered; no skipped or disabled test.

**A milestone** is done when the exit criteria of acceptance-plan.md section 1 hold: gate cases pass, regression green, no open D1/D2 defect, traceability regenerated with every gap explained, outcome notes written, exploratory session done, R-009 scope re-check recorded, security scans clean.

**V1** is done when the V1 acceptance run (acceptance-plan.md section 6) is signed by the owner.

## 6 Defect severity and policy

| Severity | Definition (any one) | Response |
|---|---|---|
| D1 Critical | Wrong money anywhere a person reads or acts on it; any data loss, silent overwrite or silent duplicate; an approved or manual value changed without the explicit choice; a credential, file content, file name or financial data leaking (logs, storage, third party, AI); unauthenticated access to data; the application cannot start or restore | Stop the line: no merge of unrelated work; fix first; a regression case is added in the same fix; the owner is told if real data could have been affected; blocks every release |
| D2 Major | A requirement or AC fails with no workaround; a calculation deviates in an edge case; an important flow is unusable; an audit entry is missing for an audited change; a P0 case cannot pass | Fix before the milestone closes; the owner may waive in writing only with a recorded workaround |
| D3 Minor | A requirement fails with a workaround; wrong wording, layout or RTL detail; slow but within bounds; P2 case failing | Fix in the next milestone or a planned patch; tracked |
| D4 Trivial | Cosmetic, typo, improvement idea | Backlog |

Policy: a failing test is fixed, never skipped; the only exception is an explicit `known-gap` entry with a defect id, a severity of D3 or lower, a named owner and a target milestone; every defect has a case id that fails before the fix and passes after; defects found by the owner or in production become cases before they are fixed; defects are never closed by changing the expected value unless the requirement itself changed (then the PRD changes first).

Escalation: if reality disagrees with an accepted document, the builder stops and reports (CONVENTIONS.md): fix the document first (with the owner), then the code.

## 7 Release gates

| Gate | When | Contents | Blocks |
|---|---|---|---|
| G0 | Every commit/push | `scripts/check-docs-sensitive.sh`; secret scan of the diff and history of the change; lint (including no hard-coded user-visible strings and logical CSS properties); unit tests | merge |
| G1 | Every merge to main | G0 plus integration tests; the generated column-registry and action-registry tests; the fixed-ID golden test | asking the owner to review the pull request |
| G2 | Nightly when main changed, weekly for non-functional, and on release candidates (D-097) | G1 plus the end-to-end journeys (Chrome, desktop and mobile viewport, D-094), P2/P3 nightly, visual RTL/LTR comparison, accessibility scan, dependency audit, performance run, outbound-connection recording | milestone close |
| G3 | Milestone close | The gate cases of acceptance-plan.md section 2, the regression set, traceability regenerated, no open D1/D2, outcome notes | start of the next milestone |
| G4 | Before the FIRST real file or credential is used | Auth and session tests, backup and restore drill, log-redaction test, upload residue tests, secret scan | any use of real data |
| G5 | Real migration run | Owner run of acceptance-plan.md section 5 | declaring M8 closed |
| G6 | V1 release | Full suite on release candidate (Chrome, desktop and mobile viewport, D-094), M9 security/performance/backup cases, owner walk-through sign-off | V1 |

## 7b Branches, pull requests and which tests run

Owner rule (2026-12-16): every change is a branch delivered as a pull request to main; nobody merges without the owner's approval. Running every test for every change is wasteful, so tests are selected by impact: tags on every case (area, requirement, risk, tier, dataset), an area-to-code map owned by the Architect, an always-run smoke and golden-number set, selection rules in CI, a full run before merging to main and for releases, and a PR checklist. The design is `test-impact-selection.md`; the generated case index is `test-cases/tag-index.md`. The gates G0 to G2 above run on the selected set while a branch is open and on the full set at merge to main (G1 on main) and for release candidates (G2).

## 8 How builder sessions run and report tests

1. Before coding, read the case ids named in the task (acceptance-plan.md section 2) and the fixtures they use. Expected values come from the case files and `fixtures/README.md`; they are never generated by running the code under test (an independent oracle script, written separately and kept with the tests, is allowed and encouraged for aggregates).
2. Write the tests first or together with the code; name them with the case id and AC ids (section 4).
3. Run the unit and integration suites locally and the relevant end-to-end subset; all must pass before pushing. Run the sensitive-data check (G0).
4. In the session's final report include:

```
Task: <id>   Milestone: <Mn>   Branch/PR: <name/link>   Commit: <hash>
Impact: areas touched <list>; selection run (smoke+golden+areas) passed <n>/<n>; full run before merge: <done/pending>
Cases gated: <ids>  -> passed <n>/<n>
Regression (fast set): passed <n>/<n>
Cases added or changed: <ids>
Known gaps (D3 or lower, with defect id and target): <none | list>
Skipped/blocked cases and why: <none | list; each names the QR/Q item>
Traceability regenerated: yes/no   Docs updated: <list>
Deviations from accepted docs: <none | list; reported to QA/parent before merge>
Oracle comparisons run: <TC-DASH-005, TC-CHR-010, ...>
Canary/log/residue scans: pass/fail
```

5. A test that fails after a change is investigated, not weakened. If the test is wrong the case file and fixtures are fixed first through QA (with the owner if a requirement is involved).
6. Never use real data to debug. A bug found on real data is reproduced with a synthetic fixture that has the same structure (test-data.md section 1).
7. New behavior not in the PRD is not built; if a task needs a decision, the builder stops and asks the parent (QR-style item).

## 9 Test environments and data policy

| Environment | Data | Used for |
|---|---|---|
| Local / CI | Synthetic fixtures and generated volumes; throwaway store per test file; controllable clock | G0 to G2 |
| Production-like CI job | Part of CI on pull requests that touch schema, migrations, the query layer, import, the Dockerfile or dependencies, and always in FULL before merge (D-097): the exact production image against a throwaway database of the same major version, migrations rehearsed from the PREVIOUS release schema filled with the synthetic seed (about 5,000 transactions with refunds, transfers, unclassified rows), smoke and selected tests (FULL before merge), performance check, log-residue scan, screenshots/videos for the owner | G2 to G3, performance, security, backups (restore drill into a throwaway database), migration rehearsal; there is NO staging copy (D-060) |
| Production | The household's real data; NO automated test writes data here; only the read-only health check, the control-total check before and after each deploy (counts and a hash, never amounts) and the owner's own use. Deploys happen only when the owner presses the deploy button (ADR 0014) | G5, G6 and the per-release owner acceptance checklist (owner-run) |

Data rules (details in `test-data.md` section 1): synthetic only in the repository, CI and the production-like CI job; no real transactions, balances, merchants tied to real spending, account or card numbers (even partial), personal names or real export files, including pasted samples; structure-only synthetic copies of real layouts; real-data checks are owner-run and recorded as pass/fail and counts; canary strings prove "not stored, not logged"; throwaway test credentials only.

## 10 Regression approach

- Tiers: fast regression (all P0/P1 cases, parallel, every merge), nightly full when main changed (D-097), milestone full; the golden set (test-impact-selection.md section 5; it absorbed the former money core, D-091) is never excluded.
- Oracle and property tests (random rows, random rule edits, random approvals) run with a recorded seed; failures print the seed so the exact scenario can be replayed and then pinned as a normal case.
- Golden data: the fixed-ID file, the fixtures' expected outcomes and the approved RTL screenshots are frozen; changing one requires a recorded reason (ADR for IDs, QA review for the others).
- Mutation check once per milestone (acceptance-plan.md section 4).
- After each milestone the matrix of which earlier cases touch the changed area is reviewed; interactions that cross milestones (approval x re-parent, effective date x charity, migration x dedupe) have named cases so they are not forgotten.

## 11 Roles

- **QA lead:** owns this strategy, the case files, fixtures, traceability and acceptance plan; reviews PRD and architecture changes for testability; decides case priority; runs exploratory sessions and mutation checks; reports gaps and decisions needed to the parent.
- **Builder sessions:** implement tests from the case files, run and report them (section 8).
- **Architect:** chooses tools and mechanisms (ADR 0011), publishes the column and action registries and the ID vectors; resolves the open design items listed in [../architecture/open-questions.md](../architecture/open-questions.md).
- **Owner:** decides the open questions (each in the open-questions file of the owning role: [architecture](../architecture/open-questions.md), [product](../product/open-questions.md), [QA](open-questions.md), [UX](../ux/open-questions.md)), runs the real-data steps, signs the acceptance.
- **Parent/coordinator:** keeps the index, relays decisions, decides when a `[PROPOSED]` case becomes firm.

## 12 Limits of this strategy

Testing with synthetic data cannot prove behavior on the real providers' files until real-layout copies exist (Q-007); the real-data migration and the household acceptance are owner-run; scans reduce but cannot prove the absence of leaks; subjective RTL quality needs human review. These limits are listed as gaps in `traceability.md` section 3.5, not hidden.

## Changelog

- 2026-12-15: Initial draft (QA lead).
- 2026-12-16: Open-item references now point to the per-role open-questions files (decentralized questions model).
- 2026-12-17: Tested browsers are Chrome only, desktop and mobile viewport (D-094); supported browsers unchanged pending Q-084.
- 2026-12-17: Lean testing (D-089 to D-093): one level per case, P0 redefined, end-to-end journeys, engines per run; bloat metrics in `lean-testing-research.md` section 4.5 reported at milestone close.
- 2026-12-16: No staging copy (D-060, ADR 0014): environments are Local, CI (with the production-like job) and Production.
- 2026-12-17: Owner answers Q-084 to Q-088 applied (D-095 to D-099).
- 2026-12-17: Regression: the golden set replaces the money core (D-091).
