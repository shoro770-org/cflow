# Risks and questions changelog

Lines appended verbatim to the generated docs/risks-and-questions.md (read by scripts/rq.py). Add new lines at the bottom.

- 2026-12-15: Architecture phase: Q-012 status, Q-025..Q-037, R-010..R-019 added (architect, draft input for the coordinator).
- 2026-12-16: Owner decisions round 1: Q-032, Q-035 resolved, Q-034 narrowed, Q-018 re-parent part superseded, Q-033 became FR-MIG-07; Q-038..Q-063 added; QA/UX findings dispositioned; R-002 wording fixed.
- 2026-12-16: Added the answer sheet (ID, question, recommended default, who decides, blocks, answer) as the single place where the owner answers; entries below stay the detailed source.
- 2026-12-16: Tidy-up (owner approved): resolved, withdrawn and superseded entries and the QA/UX disposition block moved unedited to [risks-and-questions-archive.md](risks-and-questions-archive.md); every open question now has one row; a `Details below` column links the 17 questions whose entry adds context; risks grouped in one section. Reason: the file was hard to work with (duplicates, resolved items mixed with open ones).
- 2026-12-16: Converted to a generated view: sources are docs/tracker/questions.yaml and risks.yaml (see docs/tracker/SCHEMA.md); build with scripts/rq.py.
