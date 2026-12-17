# Lean testing: how every session writes, changes and reviews tests
Status: draft
Date: 2026-12-17
Owner: QA lead

The operating rules for test cases and automated tests, for every role that touches them: QA (writes and consolidates cases), builders (implement one test per case), reviewers (check a test change), the coordinator (assigns test work). Decisions: D-089 to D-093 (lean rubric, one level per case, consolidation, end-to-end budget) and D-094 to D-099 (Chrome only, viewports, run cadence). Research and rationale: [../qa/lean-testing-research.md](../qa/lean-testing-research.md). This file is the source of truth for the procedure; the skill `.claude/skills/lean-testing/SKILL.md` and the agent `.claude/agents/test-case-reviewer.md` only load it.

Goal: the owner must be sure the numbers are right, with the smallest suite that proves it. Each case is a promise that one specific failure is caught; a case that catches nothing new costs CI time and attention.

## 1. Where things live

| What | Where |
|---|---|
| Case files, one area per file | `docs/qa/test-cases/*.md` and `docs/qa/id-algorithm-test-vectors.md` |
| Case format | `docs/qa/test-cases/README.md` |
| End-to-end journeys (the only end-to-end cases) | `docs/qa/test-cases/journeys.md` |
| Generated indexes (never edited by hand) | `docs/qa/traceability.md`, `docs/qa/test-cases/tag-index.md`, by `docs/qa/tools/generate-qa-indexes.py` |
| The lean check and the bloat metrics | `docs/qa/tools/check-qa-cases.py` |
| Smoke and golden sets | `docs/qa/test-impact-selection.md` section 5 (the generator holds the lists) |

## 2. The rubric: what earns a case ID (D-089)

A new case ID is allowed only if all four hold; otherwise extend an existing case with a vector row or an assertion.

1. **Anchor**: it cites a requirement or AC (`Req:`), a business rule, a `D-NNN`, a risk `R-NNN` or a fixed defect, and the case text has an `Anchor:` line.
2. **New failure**: it names, in a `New failure:` line, a failure no existing case would catch (a different wrong number, a different lost row).
3. **Risk weight**: risk rank 1 to 6 of `qa/test-strategy.md` section 3, or the single "it works" case of a rank 7 or 8 requirement.
4. **Observable**: the expected result is an exact value or a state, never "looks right".

Never a case of its own: a reworded criterion on the same code path; framework or library behavior; the same assertion at a second level; presentation already covered by the visual or accessibility jobs; "every column sorts and filters" (one registry test, TC-XC-001); "every action is audited or authorized" (registry tests TC-AUD-014, TC-EXT-001); negative cases that differ only in the bad value (one case, a table of values).

## 3. One level per case, the cheapest that proves it (D-090)

| Level | Use for | Not for |
|---|---|---|
| U unit | logic that decides a number, a rule, an ID, a parse, a validation; the PRD's worked examples and the independent exact-decimal oracle; property tests with a recorded seed | anything that needs the database |
| I integration | persistence: what is stored, skipped, protected, audited; server-side refusals; canary scans | arithmetic variants already proven at U |
| E end to end | the journeys of `journeys.md` only: a flow across screens, right-to-left rendering of numbers, wiring screen to server; plus the non-functional jobs (visual, accessibility, performance, platform) | arithmetic, dedupe scenarios, per-column or per-action checks |
| M manual | what only the owner can do (real data, provider terms, production observation) | anything a script can check |

- Exactly one level letter per case; the check fails on `U+I`, `E+M` and the like.
- The displayed number is proven once per screen by a journey that compares the screen with the oracle, not once per rule.
- Browser: Chrome only; desktop 1024x768 and 1920x1080; at the phone viewport only read-only journeys (D-094 to D-098).

## 4. Shapes that keep the suite small

- **Vector table**: one case, one parameterised test, many rows of input and exact expected value; each row names the AC it proves; the case's `Req:` line is the union of its rows. Use for worked examples, parse variants, boundary dates, bad inputs, rule matching, dedupe scenarios.
- **Property test** (fast-check, recorded seed): for invariants over any data ("portions sum to the total", "a period equals the sum of its months", "re-import adds nothing"); a failing seed is pinned as a vector row.
- **Registry test**: one test generated over a registry (column registry, action registry, route inventory) instead of one case per item.
- **Journey**: one end-to-end flow across screens, carrying an `Areas:` line with every area it crosses (it is selected when any of them is). About 20, hard cap 30, each under about 60 seconds.

## 5. Budgets and priorities

- Soft caps per area (case IDs, not rows): `qa/lean-testing-research.md` section 3.2 (also in the check script). Above a cap: a one-line justification in the case file that QA accepts, or merge.
- **P0** = the case checks a number the household reads, a data loss or silent change, or a privacy boundary, **and** it is in the golden set or is a registry or scan test. Target: about 30% of case IDs. Everything else is P1 or lower. "P0 is never skipped" is unchanged.
- **Golden set**: the single always-run money and data list (it absorbed the former money core). A case enters it when its failure moves a number or loses data.

## 6. Changing cases: the procedure

1. Search first: `grep` the `Req:` lines and the absorbed tables for the AC; if a case already checks it at the right level, add a row to it.
2. Write the case in the format of `test-cases/README.md` with `Anchor:` and `New failure:`; expected values exact, from fixtures or derived in the case; synthetic data only.
3. **Merging or retiring a case**: the absorbing case keeps every AC of the cases it absorbs (union of `Req:`); list each retired ID in the file's `## Absorbed IDs (D-091)` table (`| Old | Absorbed into | Note |`, one ID per cell or a comma list, no ranges); never reuse a retired ID; update the references in `acceptance-plan.md`, `test-impact-selection.md`, `test-strategy.md`, `test-data.md`, `fixtures/README.md` and the smoke/golden lists of the generator.
4. Regenerate: `python3 -I docs/qa/tools/generate-qa-indexes.py`. An AC that had firm coverage must still have it (compare the flag column of `traceability.md` before and after; any `F` that becomes `C` or `-` blocks the change).
5. Check: `python3 -I docs/qa/tools/check-qa-cases.py --base origin/main --strict` (no errors; read the warnings), `scripts/check-docs-sensitive.sh` (`ok`) and `scripts/check-english-only.py`. Hebrew in a test input is allowed only when the behavior under test needs Hebrew (mixed-direction text, Hebrew word boundaries, Hebrew provider wording); the owner approves it with the `hebrew-approved` label; otherwise cite the fixture row by its ID.
6. The PR brief lists cases added above a cap, any P0 or golden-set change, and the metrics table the check prints. Changes to the check script, the generator lists or this file are HARNESS critical topics.

## 7. Rules for builders (sessions that write automated tests)

1. Implement exactly the case IDs named for the task: one automated test per case ID, parameterised over its vector rows; test names carry the case ID (ADR 0020 section 1).
2. Do not invent cases. If a behavior looks untested, propose a case to QA in one line (anchor, failure it catches, why no existing case catches it). A fixed defect adds a vector row or a case in the same change.
3. Test only at the case's level; no end-to-end test outside `journeys.md`.
4. No snapshot tests of data; every assertion traces to the case; expected values come from the case and the fixtures, never from running the code.
5. Never skip, disable or loosen a test to get green.

## 8. Review of a change that touches tests or cases

A reviewer (the `test-case-reviewer` agent, or a human) checks, and reports findings as a list with file and case ID:

- [ ] Every new case passes the rubric of section 2 (anchor, new failure, risk weight, observable).
- [ ] No new case duplicates an existing one at the same level; similar checks are rows, not cases.
- [ ] One level per case; end to end only in `journeys.md`; journeys at or under 30.
- [ ] Every retired ID is in an absorbed table and resolves; no retired ID reused.
- [ ] No firm AC coverage lost (traceability flags before and after).
- [ ] Expected values exact and synthetic; P0 only per section 5.
- [ ] Builder tests: one per case ID, named with it, at its level, no invented cases.
- [ ] `check-qa-cases.py` shows no errors; warnings explained in the PR.

## 9. Per milestone: metrics and pruning

At each milestone close QA reports the metrics table of `check-qa-cases.py` in the outcome notes, and runs the pruning review together with the mutation check (`qa/acceptance-plan.md` section 4): a test that kills no mutant another test does not also kill, and traces no AC another test does not also trace, is listed as a removal candidate. Removal is a QA decision recorded in the case file (absorbed table), never automatic, and never done to turn a red build green.

## Changelog
- 2026-12-17: First version: the lean-testing procedure for QA, builders, reviewers and the coordinator (D-089 to D-099), with the check script, the absorbed-ID rules and the review checklist.
