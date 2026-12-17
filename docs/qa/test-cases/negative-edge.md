# Test cases: negative and edge cases (TC-NEG, retired area)

Status: draft
Date: 2026-12-17
Owner: QA lead

The negative and edge cases are folded into the areas that own the behavior (D-091; lean-testing-research.md section 3.2: "NEG: 0 as a separate area"). Negative and boundary checks stay first-class: they are vector rows of the owning cases. No new TC-NEG case is created.

## Absorbed IDs (D-091)

Retired IDs are never reused. A reference to an old ID means the row named here.

| Old | Absorbed into | Note |
|---|---|---|
| TC-NEG-001 | TC-IMP-030 | row e |
| TC-NEG-002 | TC-IMP-081 | repeated or missing column |
| TC-NEG-003 | TC-IMP-030 | row f |
| TC-NEG-004 | TC-IMP-030 | row g |
| TC-NEG-005 | TC-IMP-012 | sign forms |
| TC-NEG-006 | TC-IMP-008 | row n2 |
| TC-NEG-007 | TC-IMP-008 | row d9 |
| TC-NEG-008 | TC-DASH-007 | future and old rows |
| TC-NEG-009 | TC-IMP-081 | appended provider block |
| TC-NEG-010 | TC-IMP-039 | double confirm |
| TC-NEG-011 | TC-IMP-039 | two users, same file |
| TC-NEG-012 | TC-APR-022 | concurrent edits |
| TC-NEG-013 | TC-RUL-001 | row u1 |
| TC-NEG-014 | TC-RUL-002 | row f |
| TC-NEG-015 | TC-EXT-001 | server-side validation |
| TC-NEG-016 | TC-SEC-005 | notes and reasons |
| TC-NEG-017 | TC-I18N-002 | switching mid-task |
| TC-NEG-018 | TC-IMP-004 | reload, back, expired |
| TC-NEG-019 | TC-CAT-017 | row b |
| TC-NEG-020 | TC-DATE-029 | clock and time zone |
| TC-NEG-021 | TC-EXT-001 | value limits |

## Changelog

- 2026-12-15: Initial draft (QA lead).
- 2026-12-17: All 21 cases folded into their owning areas (D-091).
