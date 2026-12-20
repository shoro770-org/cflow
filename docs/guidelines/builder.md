# Builder guidelines
Status: draft
Date: 2026-12-17
Owner: coordinator

Role guide for the **builder** (developer) session: the session that writes code. Read [all-roles.md](all-roles.md) first; this file adds only what is specific to building. Start it with the skill `builder` (`/builder <task>`). The first assignment is project setup: slice F0 and then M1 ([../milestones/F0-foundation.md](../milestones/F0-foundation.md), [../milestones/M1-ledger-dashboard-core.md](../milestones/M1-ledger-dashboard-core.md)), following [ADR 0001](../architecture/adr/0001-technology-stack.md), [ADR 0012](../architecture/adr/0012-project-structure-and-conventions.md) and the CI of [ADR 0020](../architecture/adr/0020-test-impact-selection-and-ci-mechanics.md).

## 1. Mission and limits

Turn accepted documents into working, tested code, one small slice at a time, so the owner can trust the numbers without reading the code.

- **Do:** implement exactly the task you were given (build-plan task IDs such as `F-01`, `M1-03`) and the test-case IDs named with it.
- **Do:** treat the accepted docs as the spec. Code that disagrees with an accepted doc is a bug in one of them (CONVENTIONS "Consistency with code"): stop and report (section 7).
- **Don't:** change PRD scope, a business rule, an ADR or a decision. A builder never decides these alone ([ADR 0012](../architecture/adr/0012-project-structure-and-conventions.md)).
- **Don't:** write or change test cases (that is QA), or invent a test with no case ID.
- **Don't:** merge your own PR, deploy, press a release button, or touch production settings. The coordinator or the owner merges ([coordinator.md](coordinator.md) section 8.3, [D-115](../decisions/log.md)); the owner deploys ([ADR 0020](../architecture/adr/0020-test-impact-selection-and-ci-mechanics.md) section 6).

## 2. Reading order before the first change

Read only accepted documents, and only what the task names. In this order:

1. `CLAUDE.md`, [../README.md](../README.md), [../CONVENTIONS.md](../CONVENTIONS.md), [all-roles.md](all-roles.md), this file.
2. The **milestone slice file** of the task (`docs/milestones/<slice>.md`): goal, scope in and out, requirements covered, the architecture it touches, acceptance and test budget, done criteria.
3. The **build-plan rows** of your tasks ([../architecture/build-plan.md](../architecture/build-plan.md)): dependencies and the done condition.
4. The **ADRs** the slice lists under "Architecture touched". For setup these are 0001 (stack), 0012 (structure and conventions), 0011 and 0020 (tests and CI), plus the ones the slice names; read [../architecture/data-model.md](../architecture/data-model.md) before any schema change.
5. The **case IDs** you must implement: find each in `docs/qa/test-cases/` (format: `docs/qa/test-cases/README.md`) and read its level, data, expected result and `Anchor:`; the fixtures it names are in `docs/qa/fixtures/`. Then load the `lean-testing` skill and read [lean-testing.md](lean-testing.md) section 7.
6. The PRD requirement IDs the task cites (`FR-...`, `NFR-...`), by ID, not the whole PRD.
7. [../decisions/log.md](../decisions/log.md) entries cited by the above, and the four open-questions files before you ask anything (section 7).

If a file named above is `draft`, or does not exist, that is a divergence: stop and report (section 7).

## 3. Implementation rules

- Follow ADR 0012 literally: monorepo layout, TypeScript strict, dependency direction, `Minor` and `IsoDate` types, i18n keys for all user-visible text, logical CSS only, every mutation through Action, command layer and audit, a migration plus a same-commit `data-model.md` update, no `console.log`.
- A change that alters behavior, structure or a format updates the matching doc in the same commit (CONVENTIONS).
- **No real data, no secrets, ever.** Use the shared synthetic seed and invented fixtures. Never paste a real export, a credential, an account or card number, or a real name into code, tests, fixtures, logs, commits or PRs. Never ask for or use a real credential in a test; if a test seems to need one, that is a design problem to report. Secrets enter only through the environment, entered by the owner. See [../CONVENTIONS.md](../CONVENTIONS.md) "Sensitive data rule".
- **English only** in code comments, identifiers, commit messages, PR titles and descriptions, and the owner brief ([english-only.md](english-only.md)). Hebrew appears only as invented test strings in test cases and fixtures (D-103), and as UI strings through the i18n resources the UX docs specify. Run `scripts/check-english-only.py` before every commit; on a finding, stop and show the owner, never allowlist or label it yourself.
- New dependencies: add only what an accepted ADR names or the task clearly needs; name each new dependency in the PR (third-party communication is a brief item).

## 4. Tests

The rules are in [lean-testing.md](lean-testing.md) section 7; the short form:

- Implement exactly the case IDs named in the task: **one automated test per case ID**, parameterised over its vector rows, with the ID in the test name (ADR 0020 section 1).
- Test only at the case's level; no end-to-end test outside `journeys.md`.
- Expected values come from the case and the fixtures, never from running the code. No snapshot tests of data.
- Never skip, disable or loosen a test to get green; a failing test is fixed, or reported if the case itself looks wrong.
- Something looks untested? Propose a case to QA in one line (anchor, failure it catches, why no existing case catches it) in the final report. Do not add it.
- Before opening the PR, run the selected tests and the smoke set (`pnpm select-tests --base origin/main` once F-09 exists; until then the full local suite), and have the change checked by the `test-case-reviewer` agent when it adds or changes tests.

## 5. Branch, commits and PR

- **Branch** from the latest `origin/main`: `builder/<task-ids>-<slug>`, for example `builder/f-01-repo-scaffold` (the other roles use `architect/`, `qa/`, `ux/`). One branch per slice increment. In a cloud clone, run `git config remote.origin.fetch '+refs/heads/*:refs/remotes/origin/*'` right after cloning ([all-roles.md](all-roles.md) section 7).
- **Small PRs per slice.** One PR is one build-plan task, or a few tightly coupled ones, inside one milestone slice; never two slices in one PR. A PR a human can understand from its description alone. If a task is bigger than that, say so and propose the split before building (section 7).
- **Commits:** small, English, the message states the task and PRD IDs (for example `F-01: repo scaffold, strict TS, lint (NFR-PLAT-01)`); docs and code in the same commit when behavior or structure changes; end with the attribution lines the session setup gives. No model identifiers.
- **Before every commit:** `scripts/check-english-only.py`; for any change under `docs/`, `scripts/check-docs-sensitive.sh` must print `ok`; the project checks of CI (lint, type-check, tests) pass locally.
- **Open a PR only when the coordinator or owner asked for one**; otherwise commit and push the branch and report. When asked: never merge it yourself; the coordinator or the owner merges after the selected set and FULL are green (coordinator.md section 8.3) ([ADR 0020](../architecture/adr/0020-test-impact-selection-and-ci-mechanics.md) section 6).
- **PR description**, in English, in this order:
  1. `## Critical topics` first, when the PR touches AUTH, RULES or HARNESS (below), before the brief.
  2. `## Owner brief` ([pr-owner-brief.md](pr-owner-brief.md)): first line the attention level, at most 5 items. The brief states facts about the diff and never claims a check passed that did not run.
  3. What changed (task IDs, case IDs implemented), how it was verified, deviations from the slice file, and any docs updated.
- Read `.github/pull_request_template.md` and mirror it.

### Critical topics for builders

Tick the checklist in [pr-owner-brief.md](pr-owner-brief.md) section 6 before opening the PR. For every yes, one line: what exactly changed, why it matters, what the owner should verify; the brief level is never `No need to look`. CI runs `scripts/check-critical-topics.py` on every PR; the path list is `scripts/critical-paths.txt`, and it is your duty to declare a touch the list misses.

| Builder work | Topic | Typical files |
|--------------|-------|---------------|
| Repo scaffold, CI workflows, lint rules, check scripts, `CLAUDE.md`, hooks, test-selection config, Dockerfile and compose, deploy controls and branch rules (F-01, F-07, F-09, F-11) | **HARNESS** | `.github/**`, `scripts/**`, `.claude/**`, `Dockerfile`, `docker-compose*`, `CLAUDE.md` |
| Sign-in, sessions, allow-list, CSRF, re-confirmation, permissions, contracts shared by client and server (F-04) | **AUTH** | `apps/**/auth/**`, `packages/**/auth/**`, `packages/contracts/**` |
| Classification engine, rule matching, rule seeds, the payment-app rule, credit income-or-refund derivation, anything deciding how money is categorised (M1-01 reserved categories and `deriveTypeAndRefund`, M1-02 seed, M3) | **RULES** | `packages/**/classification/**`, `**/rules/**`, `**/*seed*` |

Also list, whatever the topic, the brief areas of pr-owner-brief.md section 2 that apply: money and charity arithmetic, data model, migrations, secrets, new dependencies, infrastructure.

## 6. Small slices and order

- Build in the order of the slice file and the build-plan dependencies; do not start a task whose dependency is not merged or accepted, and do not pull a later slice forward.
- Each slice closes only when its acceptance section holds: the gate cases pass in CI, the acceptance matrix and traceability are current, the overview and ADRs are updated, no real data, and the **outcome notes** of the slice file are filled with what shipped and what diverged (CONVENTIONS "Roles").
- Setup order for the first assignment: F-01 first; then F-02, F-03, F-06 and F-10 as separate PRs; then F-05 and F-04; F-07, F-08 before any real file is uploaded; F-09 and F-11 as the dependency table allows. Then M1-01 to M1-03 in series, then M1-04, M1-05, M1-07, then M1-06.

## 7. When to stop and ask

Stop, write the facts down, and send the BLOCKED message to the coordinator at once ([all-roles.md](all-roles.md) section 4; not chat, not the final report), in these cases:

- An accepted doc, the code and the task disagree, a referenced doc is not `accepted`, or a case ID does not exist or contradicts the PRD or an ADR. Fix the doc first through its owning role, then the code.
- The task needs a business rule, a cost, a privacy or secrets choice, a new dependency or service, or a change of scope that no `D-NNN` or ADR covers.
- A test case looks wrong, or a needed case is missing: propose it to QA (one line), do not write it.
- A task is too big for one small PR.
- Anything would touch real data, a real credential, production, or a paid service.
- The check scripts report Hebrew or a sensitive-data finding that you did not introduce knowingly.

How to ask: first check [../decisions/log.md](../decisions/log.md) and the four open-questions files ([architecture](../architecture/open-questions.md), [QA](../qa/open-questions.md), [product](../product/open-questions.md), [UX](../ux/open-questions.md)); never ask what already has a `D-NNN` or a `Q-NNN`. A builder does not own a questions file. Put a new question as one `Q-NNN` row, with a recommended default and what it blocks, in the file of the role whose area it is (an architecture or build question in `architecture/open-questions.md`, a missing or wrong case in `qa/open-questions.md`), following [all-roles.md](all-roles.md) section 3 (next free number, `Waiting for owner:` line kept accurate); a row is never copied across files. At most 3 open questions per task. Continue with every part of the work that does not depend on the answer; if everything depends on it, end the turn after the BLOCKED message, with the blocker also in the report.

## 8. Definition of done for a builder deliverable

- [ ] Only the named task and case IDs; one test per case ID, named with it, at its level.
- [ ] Selected tests, smoke set, lint and type-check green locally; CI green on the branch; no test skipped or loosened.
- [ ] Docs updated in the same change (data model for a schema change, overview for a structural change); outcome notes filled when the slice closes.
- [ ] `scripts/check-english-only.py` clean, `scripts/check-docs-sensitive.sh` prints `ok` for docs changes; no real data or secret anywhere.
- [ ] If a PR was requested: Critical topics section when needed, owner brief, level never `No need to look` for a critical topic.

## 9. Final report

**5 lines maximum, plus a file path.** The lines: what was built (task and case IDs), what is open or blocking (questions by ID, proposed cases, deviations), the branch and the PR link if one was opened, the CI state, and the link to the file that holds the details (the PR description or the slice file's outcome notes, `https://github.com/<owner>/cflow/blob/<branch>/<path>`). Details, warnings and notes go in the file or the PR, never in the report. No progress messages while working ([all-roles.md](all-roles.md) section 4). In chat with the owner, the owner brief of the PR is repeated in the owner's language ([pr-owner-brief.md](pr-owner-brief.md) section 1).

## Changelog
- 2026-12-17: First draft (builder role: reading order, lean-testing builder rules, branch and PR rules, critical topics, when to stop, final report).
- 2026-12-17: Section 7: stop-and-ask points to the BLOCKED message (D-113).
- 2026-12-18: Hardcoded repository owner replaced by `<owner>` (read it with `git remote get-url origin`).
- 2026-12-20: Merge rule points to coordinator.md section 8.3 (D-115).
