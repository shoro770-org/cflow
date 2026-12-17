# Lean testing: research and recommendation

Status: draft
Date: 2026-12-17
Owner: QA lead

How to keep the cflow test suite small and fast without losing the confidence the owner asked for ("we must be SURE the numbers are right"). The owner accepted all recommended defaults (Q-080 to Q-083) on 2026-12-17; the decisions are D-089 to D-093 in `decisions/log.md`. This document is the research and rationale behind them.

Sources inside the repo: [test-strategy.md](test-strategy.md), [test-impact-selection.md](test-impact-selection.md), [acceptance-plan.md](acceptance-plan.md), [traceability.md](traceability.md), [test-cases/README.md](test-cases/README.md), [../guidelines/qa.md](../guidelines/qa.md), ADR 0011 (draft) and ADR 0020 (accepted), D-086, D-088.

**Critical topics.** Sections 4, 5 and 6 touch HARNESS (test selection, CI checks, the QA guideline). Any PR that implements them needs the `## Critical topics` section of `guidelines/pr-owner-brief.md`.

## 1 Problem and evidence

AI agents writing tests tend to add one more case "to be safe": a new case per wording of a criterion, the same check at three levels, and end-to-end tests for logic that a unit test proves. Each case looks cheap; together they slow every pull request, eat the GitHub Free CI allowance (ADR 0020 section 4) and bury the few tests that matter. Published studies of LLM-generated tests report recurring design smells (many assertions without a clear purpose, magic numbers) rather than missing tests; the literature on suite reduction treats a test as redundant when everything it checks is already checked by others, and uses mutation scores to prove that a smaller suite still catches the same faults (sources at the end).

Our own case files show the same pattern before a single line of code exists (counts from the case files, 2026-12-17):

| Measure | Value | Why it signals bloat |
|---|---|---|
| Test cases | 502 for 341 acceptance criteria and 108 requirements | 1.5 cases per criterion on average before any code |
| Criteria cited by 4 or more cases | 50 of 335 | e.g. FR-IMP-03#1 by 17 cases, FR-XC-01#1 by 16, FR-IMP-12#1 by 16 |
| Cases with an end-to-end level | 282 (56%) | the slowest, flakiest level is the most common one |
| Cases with more than one level (U+E, E+I, U+I+E ...) | 175 (35%) | one case becomes two or three tests |
| P0 cases | 278 (55%) | "P0 is never skipped" loses meaning when most cases are P0 |
| Overlapping always-run lists | golden set (test-impact-selection.md section 5) and money core (acceptance-plan.md section 4) | two lists for one purpose; they already differ |

If every case became one test per level, the suite would hold about 750 tests, of which about 280 browser tests on three engines (about 840 browser runs per FULL). That does not fit the ADR 0011 target of a CI run under about 10 minutes.

The cases are of good quality (exact expected values, synthetic fixtures, failure signatures). The issue is **shape**, not content: too many IDs, too many levels per ID, too many browser tests.

## 2 Options

| Criterion | A. Keep enumerated cases, add more as needed (today) | B. Risk budget + consolidation (recommended) | C. Mutation-driven minimization only |
|---|---|---|---|
| What it is | One case per behavior; every case at every level listed; growth unchecked | Rubric decides what earns a case; budgets per area; vector tables and property tests replace lists of similar cases; one level per case; a small set of end-to-end journeys | Write freely, then delete tests that kill no unique mutant |
| Cases after the change | 502 and growing | about 240 IDs (section 3.4); no criterion loses coverage | unknown until code exists |
| Browser tests | about 280 cases x 3 engines | about 20 journeys (cap 30) on one engine per PR | depends on what survives |
| Confidence on money | high, but buried | same: every number still checked against fixtures and the independent oracle, at the cheapest level that proves it | high where mutants exist; blind to wrong requirements |
| Agent-friendly | no: invites more cases | yes: mechanical rules and a CI check | partly: needs a tool run per milestone |
| CI cost (GitHub Free) | exceeds the allowance at FULL | fits | fits after pruning |
| Cost to adopt now | none | one QA consolidation pass on the case files (docs only) | nothing now; large later |
| Main risk | slow PRs, ignored failures | a merge drops a check by mistake | deletes a test that guards a requirement no mutant models |

**Recommendation: B, with C's mutation check kept as the safety net** (it already exists once per milestone, acceptance-plan.md section 4). B is decided by rules before code is written; mutation proves after the fact that the leaner suite still catches the critical faults.

## 3 Where to focus, where to skip

### 3.1 Rubric: what earns a test case

A new case ID is allowed only if **all** of these hold:

1. **Anchor.** It cites a requirement or AC (`Req:`), a business rule, a `D-NNN`, a risk (`R-NNN`) or a fixed defect. No anchor, no case.
2. **New failure.** It names a failure that no existing case would catch (a different wrong number, a different lost row). If an existing case would catch it, extend that case (one more vector row or assertion) instead.
3. **Risk weight.** It belongs to risk rank 1 to 6 of test-strategy.md section 3, or it is the single "it works" case of a rank 7/8 requirement.
4. **Observable.** The expected result is an exact value or a state, not "looks right".

What does **not** earn a case (write nothing, or fold it into an existing case):

- Restating a criterion with different wording or data that takes the same code path.
- Checks of framework or library behavior (the router routes, the database stores, the date library parses ISO).
- The same assertion at a second level when the first level already proves it (see 3.3).
- Pure presentation already covered by the visual RTL/LTR comparison or the accessibility scan (spacing, colors, icon placement).
- "Each column of each table can be sorted and filtered": one registry-driven parameterised test covers every column (ADR 0011 column registry), not one case per view.
- "Each mutating action writes an audit entry" or "is authorized": one registry-driven test over the action registry, not one case per action.
- Negative cases that differ only in the bad value: one case with a table of bad values.

### 3.2 Budgets per area (soft caps)

A cap is a ceiling on case IDs, not a target. Going above it needs a one-line justification in the case file that QA accepts. Vector rows inside a case are not counted.

| Area | Today | Cap | How to get there |
|---|---:|---:|---|
| IMP | 80 | 35 | parse/encoding/delimiter variants as vector tables per provider; dedupe scenarios as one table |
| CHR | 43 | 15 | the worked examples (A, B, C3, C45, carry, round) as one vector table; property test for "portions sum to total" |
| RUL | 39 | 20 | matching variants (first match, order, whole word, payment-app) as vector table |
| MIG | 36 | 18 | reconciliation as one oracle case per dataset |
| ID | 36 | 8 | the 36 vectors stay as rows of the fixed-ID golden test plus 2 property tests (order independence, idempotent normalization) |
| DASH | 34 | 15 | totals as an oracle comparison per period type |
| DATE | 30 | 12 | boundary dates as one vector table |
| APR | 26 | 12 | protection rules as one table over the action registry |
| HIST | 23 | 10 | undo scenarios S1..S10 as one table |
| CAT | 22 | 10 | |
| NEG | 21 | 0 as a separate area | fold each case into its owning area (bad files into IMP, bad dates into DATE) |
| XC | 18 | 4 | column-registry test replaces per-view cases |
| AUD | 14 | 5 | action-registry test replaces per-action cases |
| Others (MGT, SET, I18N, SEC, PRIV, AUTH, HOST, EXT, AI, MONEY, PERF, BAK, PLAT) | 70 | 70 | already small; keep |
| **Total** | **502** | **about 240** | |

### 3.3 One level per case; the cheapest level that proves it

- Each case has **one** level. Today 175 cases list two or three; the guideline "tricky logic is tested twice" (qa.md section 3, test-strategy.md section 2) is the main multiplier.
- Proposed replacement of that rule: **logic** (a number, a rule, an ID) is proven at unit level with the PRD's worked examples and the independent oracle; **persistence** (constraints, undo, approved protection, audit) at integration level with a real database; **the displayed number** is proven end to end by the journeys of section 7, which run on the golden fixture and compare the screen with the oracle. The guarantee "the screen shows the right number" stays; it is checked once per screen, not once per rule.
- End to end is reserved for: a user flow across screens, right-to-left rendering of numbers, and the wiring between screen and server. Not for arithmetic variants.

### 3.4 Vectors and properties instead of enumerated cases

- **Vector table:** one case ID, one test, many rows (inputs and exact expected values). Rows are cheap and each row can cite its AC; the traceability generator reads the case's `Req:` line, which is the union of its rows. Good fit: charity worked examples, ID vectors, parse variants, boundary dates, bad inputs, rule matching.
- **Property test** (fast-check, already chosen in ADR 0011) with a recorded seed: invariants that must hold for any data, for example "category totals equal the sum of their rows", "re-importing the same file adds nothing", "ma'aser plus extra equals total required", "undo restores the previous state". One property replaces a family of hand-picked examples; a failing seed is pinned as a vector row (test-strategy.md section 10 already says so).
- Keep enumerated cases for what a property cannot express: the PRD's worked examples (exact numbers the owner recognises) and named failure signatures.

### 3.5 Priorities that mean something

P0 today is 55% of cases. Proposed: P0 = the case directly checks a number the household reads, a data-loss or silent-change scenario, or a privacy boundary, **and** it is in the golden set or a registry test. Target: P0 at most about 30% of case IDs. Everything else is P1 or lower. "P0 never skipped" is unchanged.

### 3.6 Trimming the existing case files

A one-time consolidation pass, docs only, in its own pull request, before any builder writes tests:

1. Merge cases per section 3.2 into vector tables; the merged case keeps every AC of the cases it absorbs.
2. Give each case one level (section 3.3).
3. Re-rate priorities (section 3.5).
4. Merge the golden set and the money core into one list (the golden set) and point acceptance-plan.md section 4 to it.
5. Retire absorbed IDs: they are not reused; a short "absorbed into" table keeps old references resolvable (CONVENTIONS: superseding, never deleting).
6. Regenerate `traceability.md` and `tag-index.md`: the pass is accepted only if every AC that had a firm case still has one (the generator already reports this).

## 4 Running it agentically

### 4.1 Rules for agents that write tests (builder sessions)

1. Implement the cases named for the task, **one automated test per case ID** (parameterised over its vector rows). Test names keep the format of ADR 0020 section 1.
2. Do not invent cases. If a behavior seems untested, propose a case to QA (one line: anchor, failure it catches, why no existing case catches it). The only exception is a defect: a fixed defect adds a vector row or a case in the same change (test-strategy.md section 6, unchanged).
3. Do not test a level the case does not list; do not add end-to-end tests outside the journeys of section 7.
4. No snapshot tests of data; no assertion without a reason in the test name or the case.
5. Expected values from the case file and fixtures, never from running the code (unchanged rule).

### 4.2 Rules for QA sessions that write cases

The rubric of 3.1 and the caps of 3.2 apply to QA too. Every new case states its anchor and its "new failure" in the case text. A QA change that adds cases above a cap lists them in the PR brief.

### 4.3 Review and pruning pass

- **Per pull request:** the existing ADR 0020 check (every test name has a case ID in the index and the reverse) already prevents tests without a requirement. Add a budget line to the bot comment: case and test counts per touched area against the cap, new end-to-end tests, multi-level cases. Warn, do not block: the owner reviews the brief.
- **Per milestone close:** QA runs a pruning review together with the existing mutation check (acceptance-plan.md section 4): tests that kill no mutant that another test does not also kill, and that trace no AC that another test does not also trace, are listed as removal candidates. Removal is a QA decision recorded in the case file, never automatic, and never done to get a red build green (S10 unchanged).

### 4.4 Traceability rule

"No test without a requirement or a risk": every automated test name carries a case ID; every case carries an anchor (3.1 rule 1). Both are already machine-checked (ADR 0020 section 1 and the traceability generator); the proposal adds the risk/defect anchor as valid and nothing else.

### 4.5 Bloat metrics (reported per milestone in the outcome notes; generator output)

| Metric | Healthy | Action when exceeded |
|---|---|---|
| Case IDs per AC (median / max) | 1 / 4 | merge cases citing the same AC at the same level |
| Case IDs per area vs cap | at or under the cap | justify or merge |
| End-to-end tests | at most 30 | move to a lower level |
| P0 share of cases | at most about 30% | re-rate |
| Multi-level cases | 0 | split by purpose or drop the redundant level |
| Unit suite runtime | under 1 minute | investigate slow tests |
| Integration suite runtime | under 5 minutes | parallelise; reuse a database template |
| Selected PR run (one engine) | under 10 minutes (ADR 0011) | check selection and journeys |
| Flaky tests (failed then passed on retry, 30 days) | 0 open longer than one week | fix or move the check to a lower level; never skip (S10) |
| Mutants surviving on the critical list | 0 | add a vector row |

## 5 Fit with test impact selection (ADR 0020, test-impact-selection.md)

Nothing in the mechanism changes. Lean cases make each selection cheaper:

- Tags (`area`, `risk`, `tier`, `data`, `level`) stay; a vector case is one tagged test.
- **Smoke** (15 cases) stays as is.
- **Golden set** becomes the single always-run money list (merged with the money core, 3.6 step 4); it is mostly unit and integration vector tests and therefore fast.
- **End-to-end journeys** carry the tags of every area they cross (a journey is selected when any of its areas is), so a money-area change always runs the journeys that show that money.
- **Browser engines.** Superseded by D-094 (Chrome only, desktop and mobile viewport). Original proposal: branch pushes and the selected set on Chromium only (as ADR 0020 already says); FULL runs all journeys on Chromium plus a cross-browser subset (sign-in, import, dashboard, RTL) on Firefox and WebKit; release candidates run every journey on all three engines. Today ADR 0020 says FULL runs end to end on three engines, so this is an owner decision (Q-083).
- The budget line of 4.3 is added to the existing impact comment (Architect: script; QA: thresholds).

## 6 What changes in existing documents (after owner approval)

| Document | Change |
|---|---|
| `guidelines/qa.md` section 3 | rubric 3.1, one level per case, replacement of "tested twice" |
| `test-strategy.md` sections 2, 3, 10 | level rule; P0 definition; budgets and metrics |
| `test-cases/README.md` | case format adds `Anchor` and `New failure`; vector-table format; caps |
| `test-impact-selection.md` section 5, `acceptance-plan.md` section 4 | one golden list; journeys and their tags |
| ADR 0011 (draft), ADR 0020 (accepted, Architect) | engine split; budget line in the impact comment (ADR 0020 change needs the Architect and the owner) |
| Case files, `traceability.md`, `tag-index.md` | consolidation pass 3.6 |

## 7 Next step: writing the test cases and the end-to-end scope (plan only)

**Order.** (1) Consolidation pass 3.6 on the money and data areas first (CHR, DASH, MONEY, IMP, ID, HIST), then RUL, CAT, APR, DATE, MIG, then the rest; one pull request per group so the owner can review each. (2) Write the end-to-end journeys below as cases (`TC-E2E-NN`), each citing the ACs it proves on screen. (3) Regenerate the indexes and report the metrics of 4.5 against the caps.

**End-to-end scope.** Budget: about 20 journeys, hard cap 30, each under about 60 seconds on Chromium, all on the synthetic golden fixture, every displayed number compared with the independent oracle. Proposed journeys:

| # | Journey | Main areas |
|---|---|---|
| 1 | Allowed user signs in; a user not on the allow-list is refused; sign-out ends the session | AUTH, SEC |
| 2 | Import a provider file: upload, preview, commit; dashboard totals equal the oracle | IMP, DASH, MONEY |
| 3 | Re-import an overlapping file: preview marks duplicates; only new rows are added | IMP, ID |
| 4 | Import a bad file (empty, wrong encoding): clear error, nothing stored, no file kept | IMP, PRIV |
| 5 | Undo an import: rows and totals return to the previous state | HIST, DASH |
| 6 | Unclassified rows in the work queue: classify manually with a reason; totals update | RUL, DASH |
| 7 | Create and reorder a rule; re-apply with preview; approved rows unchanged | RUL, APR |
| 8 | Approve rows; an approved row resists a later change without the explicit choice | APR |
| 9 | Re-parent a category; parent totals update | CAT, DASH |
| 10 | Period, filter and sort on the dashboard, including a month boundary | DASH, XC, DATE |
| 11 | Charity widget for a month and a year: required, donated, remaining (overpaid shown negative) | CHR |
| 12 | Change the extra percentage: preview, confirm, all periods recalculated | CHR, SET |
| 13 | Change an effective date: the expense moves month; charity still uses the original date | DATE, CHR |
| 14 | Charts and cash-flow view: the text equivalent equals the table numbers | DASH |
| 15 | Switch Hebrew RTL and English LTR: amounts, signs and mixed-direction descriptions render correctly | I18N, SET |
| 16 | Management page: edit a setting and a template; the change is audited | MGT, AUD |
| 17 | Large category change (more than 50 transactions, D-088) asks for re-confirmation | AUTH, CAT |
| 18 | Migration of the legacy dataset: reconciliation summary matches the oracle | MIG |
| 19 | Audit trail shows who changed what after journeys 6 to 9 | AUD |
| 20 | Full copy download contains the expected synthetic rows and nothing else | BAK, PRIV |

Not end to end (kept elsewhere): arithmetic variants (unit vectors), dedupe scenarios S1..S10 (integration), every column sortable and filterable (registry test), every action audited and authorized (registry test), visual RTL comparison and accessibility scan of key screens (non-functional jobs, nightly), performance (D-086).

## 8 Decisions (accepted 2026-12-17, see `decisions/log.md`)

- **D-089 Lean case rubric.** A case ID needs an anchor (requirement, AC, rule, decision, risk or defect) and a failure no other case catches; otherwise the check extends an existing case. Per-area caps of section 3.2 are soft ceilings. Answers Q-080.
- **D-090 One level per case.** Each case has one level, the cheapest that proves it; the "tested twice" rule is replaced by section 3.3 (logic at unit level with the oracle; displayed numbers through the end-to-end journeys). P0 is redefined per section 3.5. Answers Q-080.
- **D-091 Consolidation pass.** QA consolidates the 502 cases to about 240 IDs before builders write tests, with no loss of firm AC coverage (checked by the generator). Answers Q-081.
- **D-092 End-to-end budget.** About 20 journeys, hard cap 30, per section 7. Answers Q-082.
- **D-093 Browser engines** (superseded by D-094: Chrome only, desktop and mobile viewport). Chromium for branch, selected and FULL runs; Firefox and WebKit for a cross-browser subset in FULL and for every journey on release candidates. Supersedes the "three engines in FULL" part of ADR 0020 section 4. Answers Q-083.

## 9 Over-reach review: test requirements beyond what the product needs

Requested by the owner with the Chrome-only ruling (D-094, already applied). The owner answered Q-084 to Q-088 on 2026-12-17 (D-095 to D-099: O1 to O6 accepted; O2 as "viewing only for now, unless it costs no extra effort"). "Risk of dropping" is what could reach the household undetected.

| # | Where | Required now | Proposed lean alternative | Risk of dropping | Question |
|---|---|---|---|---|---|
| O1 | NFR-PLAT-01#2, D-040, ADR 0010, overview section 10 | The product claims support for Chrome, Edge, Firefox and Safari (current and previous major), and the V1 acceptance run must use them | Supported = Chrome (desktop and mobile); other browsers "expected to work, not tested"; the PRD AC refers to the tested list | A household member on Safari or Firefox meets an RTL or date bug that CI never saw | Q-084 |
| O2 | NFR-USE-01, TC-PLAT-003 ("smaller/mobile sizes are out of scope") vs. D-094 (mobile viewport) | Desktop screens only; mobile layout not required | At the mobile viewport, run only the read-only journeys (sign-in, dashboard, charity widget) and check "usable, no broken layout"; full mobile layout stays Later | Mobile layout issues on editing screens are found by the owner, not by CI | Q-085 |
| O3 | test-impact-selection.md S9; ADR 0020 section 4 | Nightly FULL on main including P2/P3 and non-functional (performance, accessibility, visual, dependency audit, outbound recording) | Nightly FULL only when main changed since the last nightly; non-functional jobs weekly and on release candidates | A regression from an external change (dependency data, browser update) is found up to a week later | Q-086 |
| O4 | test-strategy.md section 9 (production-like CI job "on every pull request that touches the app") | Production image, migration rehearsal from the previous release schema on a 5,000-row seed, performance check and log-residue scan on every app PR | Run the production-like job on PRs that touch schema, migrations, query layer, import, Dockerfile or dependencies, and always in FULL before merge; performance only there and in the weekly run (method unchanged, D-086) | A slow query or image problem is found at the FULL run before merge instead of on the first push | Q-086 |
| O5 | TC-PLAT-003 | Every V1 screen at four desktop sizes (1024x768, 1280x720, 1440x900, 1920x1080) | Two sizes: the minimum 1024x768 (D-086) and 1920x1080, on the key screens of the journeys | A layout break only at a middle size | Q-087 |
| O6 | acceptance-plan.md section 1 rule 5 and section 3 | A 60-minute exploratory session before every milestone close (M1 to M9) | Exploratory sessions only for milestones that move money or data (M2 import, M3 classification, M4 charity, M8 migration, M9); other milestones rely on the journeys | A usability issue in a low-risk milestone (settings, charts) is found later by the owner | Q-088 |
| O7 | test-strategy.md section 10 and acceptance-plan.md section 4 | Mutation check once per milestone | Keep, but limited to the critical rule list (money, dedupe, approval, charity date) | none worth the saving | no question: kept |
| O8 | test-strategy.md section 7 G4 and acceptance-plan.md section 6 | Owner walk-through 60 to 90 minutes (owner and spouse) for V1, plus a per-release checklist | Keep: already once for V1 and one safe action per changed feature per release | none worth the saving | no question: kept |

Not reviewed again because a decision already exists: performance method (D-086), accessibility target (D-086), progressive gating (D-086), the number of end-to-end journeys (D-092).

## 9 Implementation status (2026-12-17)

- Consolidation (D-091) done for all areas: 502 case IDs to 186 (166 plus 20 journeys); every case has one level; every acceptance criterion has a case and none lost firm coverage; P0 is 61 of 186 (33%); the money core is merged into the golden set; TC-NEG is folded into the owning areas.
- Journeys (D-092): TC-E2E-001 to TC-E2E-020 in `test-cases/journeys.md`, Chrome only (D-094 to D-098).
- Automation: `tools/check-qa-cases.py` (metrics of section 4.5 and the lean rules); the CI placement is proposed in `test-impact-selection.md` section 9.1 for the Architect.
- Agents and skills: the procedure is `guidelines/lean-testing.md`, loaded by the skill `lean-testing`; reviews by the agent `test-case-reviewer`; the coordinator prompt template and the QA guide point to it.

## Sources

- Ouedraogo et al., "Test smells in LLM-generated unit tests", arXiv 2410.10628 (v2, 2025): https://arxiv.org/abs/2410.10628
- Prompt engineering for unit-test generation (readability vs. recurring smells), arXiv 2407.00225: https://arxiv.org/html/2407.00225v4
- Suite reduction by coverage and killed mutants (redundancy definition and trade-offs): https://mir.cs.illinois.edu/gyori/pubs/fse14reduction.pdf
- Similarity-aware test-suite minimization, arXiv 2408.13517: https://arxiv.org/pdf/2408.13517

## Changelog

- 2026-12-17: Initial research and recommendation (QA lead).
- 2026-12-17: Owner accepted Q-080 to Q-083; recorded as D-089 to D-093.
- 2026-12-17: D-094 (Chrome only) applied; section 9 over-reach review added with Q-084 to Q-088.
- 2026-12-17: Owner answers Q-084 to Q-088 applied (D-095 to D-099).
- 2026-12-17: Section 9: implementation status.
