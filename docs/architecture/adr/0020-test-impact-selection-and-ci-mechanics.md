# 0020 Test impact selection and CI mechanics
Status: accepted
Date: 2026-12-16
Accepted: 2026-12-16 (owner, relayed by the coordinator)
Owner: software architect
Amended by: D-097 (nightly only when main changed; non-functional weekly)
Amended by: 2026-12-18 correction (the repository is public: required checks can be enforced; merge queue needs an organization)
Amended by: D-094 (section 4: every run, FULL included, uses Chrome only at a desktop and a mobile viewport; no three-engine runs)

Implements the owner's wish: for any change (code, component, business behavior) know which areas are affected and which tests to run, without running everything on every change, while a full run still protects `main` and releases. Division of labor: QA owns the tag scheme, the smoke and golden sets and the PR checklist (`docs/qa/test-impact-selection.md`); the architect owns the code-area map (`docs/architecture/code-area-map.md`) and the CI mechanics (this ADR). Workflow rule: every change is a branch and a pull request; nothing merges without the owner's approval, except that the coordinator may merge a PR that touches none of AUTH, RULES, HARNESS, with brief level `No need to look` and green required checks and FULL (D-115, 2026-12-20).

## Context
The suite will grow to hundreds of unit, integration and end-to-end tests (Chrome only, D-094). Running everything on every push is slow; running too little on a money-affecting change is dangerous. The selection must be mechanical so the PR author and CI compute the same list.

## Decision

### 1. Tagging (QA scheme, architect mechanism)
Every automated test carries its case id and requirement ids in the test NAME (for example `TC-IMP-021 FR-IMP-06#3 two overlapping files add only new rows`). Runners filter with name patterns (`vitest -t`, `playwright --grep`). Tags `area:`, `risk:`, `tier:`, `data:` are derived from `docs/qa/test-cases/tag-index.md`, which a script (`scripts/gen-tag-index`) regenerates from the case files and from the test names; CI fails if a test name has an id missing from the index or the reverse. The same index drives `traceability.md`.

### 2. Code-area map (architect)
`docs/architecture/code-area-map.md` maps path globs to areas and states the shared modules. The CI reads the machine-readable block of that file (`ci/area-map.yml` generated from it, or the block itself parsed by the script). Rules: a path matching a pattern selects those areas; QA's behavior-level table (qa doc section 4.1) then adds dependent areas; any path NOT matched, and shared or foundational modules (money, dates, schema and migrations, dependency lockfiles, CI and test infrastructure, configuration, the Dockerfile, authentication and command layer) select the FULL suite.

### 3. Changed-files selection with the monorepo graph
Script `scripts/select-tests` (TypeScript, run by CI and runnable locally with `pnpm select-tests`):
1. `git diff --name-only origin/main...HEAD` gives changed files.
2. The package graph (`pnpm ls -r --depth -1 --json` or `pnpm -r --filter "...[origin/main]"`, which includes dependents of changed packages) gives the packages to type-check, lint and unit/integration test: a change in `packages/domain` also tests `apps/server` and `apps/web`.
3. Files -> areas via the map; areas -> expanded areas via QA's 4.1 table (kept as `docs/qa/area-dependencies.yml`, QA-owned).
4. Risk tags: if any expanded area has risk money, data or migration, add the golden set (QA S3).
5. Requirement ids found in the PR description or changed docs (`FR-`, `NFR-`, `BR-`, `D-`) add every test whose name contains them (QA S4); changed fixtures add the tests tagged with that dataset and the golden set (S5); changed or new tests run together with their area (S6).
6. Output: a JSON selection (`full: bool`, `reasons`, `packages`, `areas`, `name patterns`, `golden: bool`) consumed by the workflow jobs, plus a human summary.
Unknown input always degrades to FULL, never to less.

### 4. Always-run and full sets
- Every push to a branch: lint, type-check, build, the smoke set (QA, about 15 cases) and the selected set.
- Golden-number set (exact worked numbers: charity examples, ID vectors, dedupe scenarios, money fractions) runs whenever the selection touches money, data or migration, and always before merge.
- FULL (everything, Chrome only, desktop and mobile viewport, D-094): expected before merge to `main` (procedural rule, see below) and for every release candidate. The nightly FULL on `main` runs only when `main` changed since the last nightly; performance, accessibility, visual comparison, dependency audit and outbound-connection recording run weekly and on release candidates (D-097). FULL is a separate job triggered when the pull request is marked ready for the owner's review (label `ready-for-owner` or the ready-for-review event); the bot comment shows its result. The repository is public (checked through the GitHub API on 2026-12-18), and on a public repository GitHub Free offers branch protection and rulesets, so "merge only when FULL is green" and "branch up to date" can be enforced technically with a ruleset on `main`. Until the owner enables that ruleset the rule stays procedural for the owner and the coordinator. The merge queue is not available while the repository belongs to a user account (it needs an organization). If the repository ever becomes private, the limits of GitHub Free private repositories apply again (no required checks) and this rule falls back to procedure.
- Free-plan budget: standard GitHub-hosted runners are free for a public repository (the dollar allowance of about 2,000 Linux minutes and 500 MB artifact storage applies only to private repositories, so it matters only if the repository goes private). Selection exists mainly for speed and a small feedback loop, and as a guard for the private case; E2E runs in parallel on Chrome only; the smoke and selected sets use the desktop viewport on branch pushes and FULL adds the mobile viewport; artifacts (traces, screenshots) are kept 3 days. If the allowance runs short, the nightly run drops to weekly first, never the pre-merge FULL.

### 5. PR checklist and bot comment
The `impact` job posts (and updates) one comment on the pull request, built from the selection and QA's checklist template: changed files, matched areas, expanded areas, risk tags, whether golden/FULL is required and why, counts of selected tests, the requirement ids it found, and the checklist boxes (selected tests green; new or changed behavior has cases; expected numbers from fixtures; docs updated in the same PR; no real data; FULL requested before merge; deviations). The comment uses the default `GITHUB_TOKEN` with `pull-requests: write`; no other secret is involved. If the author's declared areas differ from the computed ones, the job marks the mismatch for the reviewer (QA principle 4).

### 6. How it works with the PR flow
1. Builder branches from `main`, works, pushes: smoke + selected tests run on each push; the bot comment shows what applies.
2. Builder marks the PR ready for the owner: FULL runs; the PR needs a green selected set and a green FULL.
3. The owner reviews (the PR carries screenshots and videos from the end-to-end run on synthetic data; there is no staging copy, D-060) and merges; merging deploys nothing; the owner presses the production deploy button separately (ADR 0014).
4. Nightly FULL on `main` (only when `main` changed, D-097) catches drift; a failing nightly opens an issue assigned to the coordinator.
5. A selected test that fails blocks the PR; a test is never excluded to get green (QA S10).

### 7. Changing the mechanism
The map and the dependency table are living docs; a change that adds a module without a map entry fails the "unmapped path = FULL" rule and therefore costs time until the map is updated, which is the intended incentive.

## Consequences
Builders must put case ids in test names and keep the map current (a CI check lists modules without a map entry). Local runs: `pnpm select-tests --base origin/main` prints the plan.

## History
- 2026-12-18: Section 4 corrected: the repository is public, so branch protection and required checks are available on GitHub Free; the compute allowance applies only to private repositories.
- 2026-12-17: Section 4 body aligned with D-094 and D-097.
- 2026-12-20: Workflow line: the coordinator may merge a non-critical PR with green checks (D-115).
