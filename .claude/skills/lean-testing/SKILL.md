---
name: lean-testing
description: Use before writing, changing, consolidating or reviewing cflow test cases (docs/qa/test-cases) or automated tests, and when assigning test work to a builder. Loads the lean-testing procedure from docs/guidelines/lean-testing.md (rubric, one level per case, vector tables, journeys, absorbed IDs, checks).
---

You are about to work on cflow test cases or automated tests.

1. Read `docs/guidelines/lean-testing.md` completely. It is the source of truth for this procedure; follow it exactly.
2. Read `docs/qa/test-cases/README.md` (case format) before writing or changing a case.
3. Before you commit, run `python3 -I docs/qa/tools/generate-qa-indexes.py` and `python3 -I docs/qa/tools/check-qa-cases.py --base origin/main --strict`, and compare the firm-coverage flags of `docs/qa/traceability.md` before and after.
4. To review a change that touches tests or cases, use the `test-case-reviewer` agent (`.claude/agents/test-case-reviewer.md`), or apply the checklist of section 8 of the guideline yourself.

Do not duplicate the rules here; if this skill and the guideline disagree, the guideline wins.

Task: $ARGUMENTS
