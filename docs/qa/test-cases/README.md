# Test cases: conventions

Status: draft
Date: 2026-12-17
Owner: QA lead

## Case format

```
**TC-AREA-NNN** Title  
Pri: P0 | Level: U/I/E/M | Req: <requirement or AC ids> | Data: <dataset>  
Anchor: <requirement, AC, rule, D-NNN, R-NNN or defect>  
New failure: <the failure no other case catches>  
Pre: preconditions  
Steps: numbered steps  
Expect: exact expected result  
```

- **Req** uses PRD requirement ids and acceptance-criterion ids written `FR-IMP-06#3` (the third AC listed under FR-IMP-06 in the PRD, counted in document order; `traceability.md` prints every AC with its number). A requirement with no AC is cited by its id alone.
- **Pri**: P0 = financial correctness, data loss or privacy (gates every milestone it belongs to); P1 = core behavior; P2 = secondary behavior or presentation; P3 = nice-to-have.
- **Level** (exactly one per case, D-090): U unit (pure logic), I integration (server plus real database, no mocks of the data layer), E end-to-end in a real browser against the built app, M manual (owner or QA by hand; used only where automation is not sensible).
- **Data** names datasets from `../test-data.md`; numbers come from `../fixtures/README.md` or are derived in the case.
- Tags: `[PROPOSED: QR-nn]` the expected result depends on a rule the PRD does not state; the case follows the proposal and cannot gate a milestone until it is confirmed. `[BLOCKED: Q-007]` needs the real provider layout. `[BLOCKED: QR-nn]` expected result cannot be written until the owner decides.
- Every case starts from an empty store plus its preconditions. Default settings (test-data.md section 4): extra 10 for `owner`, who was there before (a new user starts at 0, D-147), opening charity balance 0, Hebrew RTL, basis original, users `owner` and `spouse`, each with their own data set (D-136); the data of a case belongs to `owner` unless it says otherwise.
- **Vectors**: similar checks are rows of one case's table (inputs and exact expected values), not separate cases; rows do not count toward the per-area caps (D-089, `../lean-testing-research.md` section 3.2). Existing cases are being consolidated to this format (D-091); until a group is done, its old multi-level cases remain valid.
- Money is written with two decimals; "x -> y" means before -> after.
- **Absorbed IDs**: a merged or retired case is listed in its file's `## Absorbed IDs (D-091)` table (`| Old | Absorbed into | Note |`, IDs written out, no ranges); a retired ID is never reused and every listed ID must resolve to an existing case (checked by `../tools/check-qa-cases.py`).
- **Journeys** (`journeys.md`, TC-E2E-NNN) are the only end-to-end cases besides the non-functional jobs; each has an `Areas:` line (the areas it crosses, used for test selection) and a `Viewport:` line.
- Procedure, rubric and review checklist for every role: [../../guidelines/lean-testing.md](../../guidelines/lean-testing.md). Before committing: regenerate the indexes and run `python3 -I docs/qa/tools/check-qa-cases.py --base origin/main --strict`.

## Files

| File | Areas |
|---|---|
| `dashboard.md` | TC-DASH (dashboard, charts, cash-flow view) |
| `cross-cutting.md` | TC-XC (filter, sort, totals on every field) |
| `import.md` | TC-IMP (upload, templates, preview, dedupe, errors, classification on import, credits, no retention) |
| `import-history-undo.md` | TC-HIST (history and undo) |
| `rules.md` | TC-RUL (rules, matching, payment-app rule, manual override and reasons, work queue, re-apply) |
| `categories.md` | TC-CAT |
| `charity.md` | TC-CHR (ma'aser, extra, donated, carry-over, rounding) |
| `management-settings.md` | TC-MGT, TC-SET, TC-I18N (settings, language, direction, RTL) |
| `migration.md` | TC-MIG |
| `date-approval.md` | TC-DATE, TC-APR |
| `audit-security-nfr.md` | TC-AUD, TC-SEC, TC-PRIV, TC-EXT, TC-AI, TC-PERF, TC-BAK, TC-PLAT |
| `journeys.md` | TC-E2E (the end-to-end journeys, D-092; the only end-to-end cases) |
| `negative-edge.md` | TC-NEG (retired area: absorbed-IDs table only) |
| `tag-index.md` | generated tag index (area, risk, tier, data, requirements) for test selection; see `../test-impact-selection.md` |
| `../id-algorithm-test-vectors.md` | TC-ID (deterministic transaction ID behavior) |

## Changelog

- 2026-12-15: Initial draft (QA lead).
- 2026-12-16: Owner decisions applied (exact arithmetic, credits by category kind, re-parent applies to all, blocked category delete/rename and installments); tag index added.
- 2026-12-17: Round 4 (PRD D-072 to D-085): every acceptance criterion now has at least one case; new cases TC-IMP-078 to 081, TC-ID-036, TC-HIST-023, TC-RUL-039, TC-CAT-021/022, TC-DATE-029/030, TC-APR-026, TC-NEG-021, TC-MGT-009 to 011, TC-CHR-043, TC-MIG-033 to 036, TC-AUD-009 to 014, TC-PRIV-004/005, TC-HOST-005, TC-AUTH-004 to 006; TC-IMP-015, 053, TC-SEC-004, TC-RUL-013, 037, 038 and TC-MIG-008 rewritten to the decided rules.
- 2026-12-17: Case format adds Anchor, New failure, one level and vector tables (D-089 to D-091).
- 2026-12-17: Format notes for absorbed IDs, journeys and the lean check (`check-qa-cases.py`).
- 2026-12-17: End-to-end journeys TC-E2E-001 to TC-E2E-020 (D-092, Chrome only D-094 to D-098); the screen-only cases that waited for them are absorbed.
- 2026-12-17: Consolidation pass, remaining areas (D-091): XC 18 to 4 (registry test), AUD 14 to 4 (registry test), NEG 21 folded into owning areas, MGT, SET and I18N 27 to 18, AUTH, SEC, BAK, EXT 4 absorbed; one level per case everywhere; P0 re-rated to 59 of 185 (32%); golden set extended with the data cases that were P0.
- 2026-12-17: Consolidation pass, rules and records group (D-091): RUL 39 to 14, CAT 22 to 8, DATE 30 to 6, APR 26 to 7, MIG 36 to 12; TC-ID-011 moved to TC-MIG-011; pointer cases absorbed by their targets.
- 2026-12-17: Consolidation pass, money and data group (D-091): CHR 43 to 14, DASH 34 to 13, MONEY 6 to 3, IMP 80 to 25, ID 36 to 8, HIST 23 to 8; each file lists its absorbed IDs; the money core is merged into the golden set (test-impact-selection.md section 5).
- 2026-12-17: D-088 owner rulings: a large category change is more than 50 affected transactions (TC-AUTH-005); zero-amount import rows are stored with an informational note (TC-NEG-004, TC-NEG-021).
