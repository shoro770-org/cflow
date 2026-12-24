# Test impact selection

Status: draft
Date: 2026-12-16
Owner: QA lead

Owner wish: for any change (code, component, business behavior) know which areas are affected and which tests to run, so that not every test runs for every change, while a full run still protects main and releases. QA owns the tags, the smoke and golden sets and the PR checklist; the Architect owns the code-area map and the CI mechanics (coordination message sent 2026-12-16; the module table of section 4 is to be filled by the Architect).

## 1 Principles

1. Selection narrows tests during development; it never replaces the full run before merge to main and before a release.
2. Anything unknown runs everything: an unmapped path, a shared module, schema/migration, dependency upgrade, configuration or test infrastructure change selects the full suite.
3. Money first: any change that can move a number (areas with risk `money`, `data`, `migration`) always includes the golden-number set.
4. Selection is mechanical (tags and a map), not judgment: the PR author states the touched areas and CI computes the same list; a mismatch is reviewed.

## 2 Tag taxonomy (every test case carries these tags)

| Tag | Values | Source |
|---|---|---|
| `area:` | DASH, XC, IMP, ID, HIST, RUL, CAT, CHR, MONEY, MGT, SET, I18N, MIG, DATE, APR, AUD, SEC, PRIV, AUTH, EXT, AI, PERF, BAK, HOST, PLAT, NEG | the case id prefix |
| `req:` | requirement ids and acceptance criteria, for example `FR-IMP-06#3`, `NFR-SEC-03` | the `Req:` line |
| `risk:` | `money` (totals, charity), `data` (loss, duplicates, undo, approval, audit, backup), `privacy` (security, privacy, secrets, AI), `classification`, `date`, `migration`, `ux` (display, filters, settings, RTL, platform), `perf` | derived from the area (table in section 3) |
| `tier:` | `smoke`, `golden`, `core` (P0/P1), `full` (all) | section 5 |
| `data:` | the datasets used (`DS-CORE`, `DS-APR`, `DS-LEGACY`, `imp-*` files) | the `Data:` line |
| `level:` | U, I, E, M | the `Level:` line |

Automated tests must carry the case id in their name (test-strategy.md section 4, for example `TC-IMP-021 FR-IMP-06#3 ...`); the CI tool maps the tag filter to whatever name or tag mechanism the runner offers (Architect). `test-cases/tag-index.md` lists every case with its tags and is regenerated from the case files together with `traceability.md`.

## 3 Risk tag by area

| risk | areas |
|---|---|
| money | DASH, CHR, MONEY |
| data | IMP, ID, HIST, APR, AUD, BAK, NEG, HOST |
| classification | RUL, CAT |
| date | DATE |
| migration | MIG |
| privacy | SEC, PRIV, EXT, AI, AUTH |
| ux | XC, MGT, SET, I18N, PLAT |
| perf | PERF |

## 4 Area impact map

### 4.1 Behavior-level dependencies (QA; code-independent)

"If a change affects area A, also run the areas on the right." Built from the requirements' cross-references.

| Changed area | Also run |
|---|---|
| ID (identity, normalization) | IMP, HIST, MIG, APR (re-import keeps state), NEG |
| IMP (parse, template, preview, commit) | ID, HIST, RUL (classification on import), DASH (totals), CHR (flags), MIG (dedupe), SEC (upload), AUD, NEG |
| HIST (history, undo) | IMP, ID, APR, DASH, CHR, AUD |
| RUL (rules, queue, re-apply, override) | IMP, APR, CAT, DASH, CHR, AUD, XC |
| CAT (categories, reserved, re-parent) | RUL, DASH, CHR, APR, MIG, XC |
| CHR (charity formula, balance) | DASH, DATE, SET (extra %, opening balance), APR (extra % preview), MIG |
| DATE (effective date, basis) | DASH, CHR (original date rule), XC, MIG (reconciliation basis), APR, ID (identity ignores effective date) |
| APR (approval) | RUL, CAT, HIST, MIG, IMP, SET |
| DASH (totals, charts, cash flow) | XC, CHR, DATE, CAT |
| XC (filter, sort, registry) | every area that has a view: DASH, IMP, HIST, RUL, CAT, CHR, APR, AUD, MGT |
| MIG | ID, IMP, APR, DASH, CAT, RUL (migrated rules) |
| MGT / SET | CAT, RUL, IMP (templates), CHR (percentage, opening balance), I18N |
| I18N (language, direction) | every UI area (visual smoke), XC |
| AUD (audit trail) | every mutating area: IMP, HIST, RUL, CAT, APR, DATE, MGT, SET |
| MONEY (exact arithmetic, display, precision) | DASH, CHR, IMP, MIG, XC (any code that parses, sums or formats money) |
| AUTH, HOST | SEC, PRIV, AUD (sign-in); BAK (hosting gates) |
| SEC, PRIV, EXT, AI | only when auth, session, upload, logging, backup, action registry or outbound-connection code changes; EXT also re-runs every mutating area for the action-registry test |
| PERF, BAK, PLAT | when infrastructure, query layer, backup job or browser support changes |

### 4.2 Code-module map (Architect: `architecture/code-area-map.md`; CI mechanics: ADR 0020)

The table of 4.1 is also kept in machine-readable form in `area-dependencies.yml` (QA owns it; CI reads it; keep both in step).

| Module / path pattern | Areas selected | Notes |
|---|---|---|
| (Architect to provide: identity/normalization, classification, charity, date-basis, import pipeline, query layer and column registry, schema and migrations, auth, command layer and audit, web shell and i18n, charts, backup job) | | Shared modules select every area they serve; schema/migrations, dependency lockfiles, CI/test infrastructure and any unmapped path select the FULL suite |

## 5 Always-run sets (QA)

**Smoke** (fast, runs on every push to a branch, about 15 cases, no dependence on the change):

TC-DASH-001, TC-DASH-018, TC-IMP-016, TC-IMP-021, TC-ID-001, TC-RUL-001, TC-RUL-012, TC-CHR-001, TC-APR-007, TC-HIST-008, TC-DATE-001, TC-CAT-006, TC-PRIV-001, TC-SEC-010, TC-AUD-014.

**Golden set** (the single always-run money and data list, D-091: cases whose expected values are exact worked numbers from the fixtures, or whose failure loses or silently changes data; mostly unit and integration vector tests; runs whenever a change touches areas with risk money, data or migration, and always before merge; it absorbed the money core of `acceptance-plan.md` section 4). The generator holds the list; areas not yet consolidated keep their old IDs until their pass:

TC-DASH-001, TC-DASH-005, TC-DASH-007, TC-DASH-015, TC-CHR-001, TC-CHR-007, TC-CHR-010, TC-CHR-015, TC-CHR-018, TC-CHR-024, TC-CHR-039, TC-IMP-007, TC-IMP-008, TC-IMP-016, TC-IMP-021, TC-IMP-030, TC-IMP-040, TC-ID-001, TC-ID-020, TC-ID-021, TC-MONEY-001, TC-MONEY-002, TC-MIG-001, TC-MIG-005, TC-MIG-011, TC-MIG-029, TC-APR-007, TC-APR-010, TC-APR-026, TC-HIST-006, TC-HIST-007, TC-HIST-008, TC-HIST-009, TC-HIST-015, TC-RUL-001, TC-RUL-012, TC-RUL-015, TC-RUL-024, TC-RUL-033, TC-CAT-003, TC-CAT-005, TC-CAT-006, TC-CAT-010, TC-CHR-021, TC-DATE-001, TC-DATE-014, TC-ID-018, TC-MIG-008, TC-MIG-012, TC-PRIV-006, TC-PRIV-010.

**End-to-end journeys** (D-092): each journey carries the area tags of every area it crosses and is selected when any of them is; every run uses Chrome only, at a desktop and a mobile viewport (D-094); no browser matrix.

**Core**: all P0 and P1 cases. **Full**: everything.

## 6 Selection rules (CI; mechanics by the Architect)

| # | Rule |
|---|---|
| S1 | Every push to a branch: smoke set. |
| S2 | Changed paths -> areas (map 4.2) -> add the areas of table 4.1 -> run all cases tagged with those areas at tier core (P0/P1). |
| S3 | If any selected area has risk money, data or migration: add the golden set. |
| S4 | A change that cites requirement ids (PR description, or the changed PRD text): add every case whose `req:` tag matches those ids. |
| S5 | A changed fixture or dataset: add every case whose `data:` tag names it, and the golden set. |
| S6 | A changed or new test case: run that case, plus the cases of its area. |
| S7 | Unmapped path, shared module, schema/migration, dependency or configuration change, CI/test infrastructure change: FULL. |
| S8 | Pull request ready for the owner's review: selected set must be green. Before merging to main: FULL run green. Release candidate: FULL (Chrome, desktop and mobile viewport, D-094) plus the M9 cases. |
| S9 | Nightly, only if main changed since the last nightly: FULL including P2/P3. Non-functional (performance, accessibility, visual, dependency audit, outbound recording): weekly and on release candidates (D-097). |
| S10 | A selected test that fails blocks the pull request; a test is never excluded from selection to get green. |

## 7 PR checklist (copy into every pull request)

```
Change type: code | component | business behavior | docs | data/fixtures | infrastructure
Requirement ids touched (FR/NFR/BR/D): ...
Areas touched (from the map): ...        Risk tags involved: money / data / privacy / ...
[ ] Selected tests run and green (smoke + golden if money/data/migration + areas + req/data matches)
[ ] New or changed behavior has cases (ids): ...   Cases retagged/renamed: ...
[ ] Expected numbers come from the fixtures, not from the code under test
[ ] Docs updated in the same PR (PRD/ADR/overview/case files); traceability and tag index regenerated
[ ] No real data, credential, file name or canary leak (G0 scan clean)
[ ] FULL run requested before merge (owner approval needed to merge)
Deviations from accepted docs: none | list
```

## 8 Worked examples

1. Change: charity percentage preview text. Paths -> CHR, SET. Table 4.1 adds DASH, DATE, APR, MIG. Risk money -> golden set added. Run: smoke + golden + core cases of CHR, SET, DASH, DATE, APR, MIG.
2. Change: CSS of the rules table. Paths -> RUL (UI only). Run: smoke + core RUL + XC + I18N visual cases; no golden unless the risk table says classification touches numbers (classification has risk `classification`, so no golden).
3. Change: description normalization. Path -> ID. Adds IMP, HIST, MIG, APR, NEG; risk data -> golden set; also RUL because rule matching shares the normalization (Architect marks the shared module in map 4.2).

## 9 Open points for the Architect

Module table (4.2); how tags map to the test runner; whether CI can compute the changed-path list for a branch; where the generated tag index is checked for staleness (a PR that adds a case without regenerating it fails).

### 9.1 Proposal: the lean check in CI and in the impact comment (QA; mechanics are the Architect's)

- **Script**: `docs/qa/tools/check-qa-cases.py` (standard library). It prints a Markdown metrics table (case IDs, case IDs per cited AC, P0 share, multi-level cases, journeys, cases per area against the soft caps) and the errors and warnings of the lean rules ([../guidelines/lean-testing.md](../guidelines/lean-testing.md)). `--base <ref>` treats cases missing on the base as new; `--strict` exits 1 on an error; `--report <file>` writes the table.
- **Proposed CI step** (Architect to place it, ADR 0020): on every pull request that touches `docs/qa/**` or test files, run `python3 -I docs/qa/tools/check-qa-cases.py --base <base sha> --report qa-metrics.md`, read the script from the base branch as the critical-topics check does, and append `qa-metrics.md` to the existing impact comment as the budget line of lean-testing-research.md section 4.3. Warn only at first (exit 0); after one milestone with no false errors, run it with `--strict` as a required check.
- **Staleness**: the same job regenerates the indexes and fails when `traceability.md` or `tag-index.md` differ from the committed ones (point 4 above).
- **Thresholds** (QA): soft caps and targets live in the script header and in lean-testing-research.md sections 3.2 and 4.5; changing them is a HARNESS change.

## Changelog

- 2026-12-17: Section 9.1: proposal for the lean check in CI and the impact comment; golden set extended and smoke set updated with the consolidated IDs.
- 2026-12-16: Initial draft (QA lead) after the owner's request.
- 2026-12-17: Tested browsers are Chrome only, desktop and mobile viewport (D-094); supported browsers unchanged pending Q-084.
- 2026-12-17: Journeys and engines per run (D-092, D-093); golden set to absorb the money core (D-091).
- 2026-12-16: New areas MONEY, AUTH, HOST; golden set extended (round 2); machine-readable `area-dependencies.yml` added next to this file.
- 2026-12-17: Owner answers Q-084 to Q-088 applied (D-095 to D-099).
- 2026-12-24: TC-PRIV-006 and TC-PRIV-010 added to the golden set: their failure silently loses or changes rows (review of M10).
