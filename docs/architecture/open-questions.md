# Architecture open questions

Status: draft
Date: 2026-12-17
Owner: architect

Waiting for owner: 3

**How to answer.** Write your answer in the `Answer` column of the row. Answer in free language: `OK` accepts the recommended default, or write your own words; any clear intent is an answer, and the owning session restates its interpretation in the decision record if the wording was not exact. Several rows may be answered in one pass, but there is no blanket default: unmarked rows are NOT approved; "all recommended defaults except ..." is also valid for rows that have a default. The owning session (this file's owner) then updates the affected docs, records the decision in [decisions/log.md](../decisions/log.md), and deletes the row. A row is deleted only after the docs are updated and the decision is logged. There is no Q&A archive. One question lives in exactly one file; other roles refer to it by ID.

| ID | Question | Recommended default | Blocks | Details | Answer |
|----|----------|---------------------|--------|---------|--------|
| Q-076 | Adoption step text comparison: at least 6 letters/digits and 60 percent coverage, exact amount and date (ADR 0021, FR-MIG-07) | Accept as written | M8-06; accepting ADR 0021 | [Q-076](#q-076) | |
| Q-084 | Accept the V1 architecture baseline: overview, data-model, build-plan, code-area-map, id-test-vectors, migration-spec (structure; its owner blanks stay M8-00 input) and the 12 draft ADRs (0001, 0003, 0005, 0006, 0007, 0009, 0010, 0011, 0012, 0016, 0017, 0021) | Accept all as written; ADR 0021 together with Q-076 | The start of building (builders read only accepted docs); the next phase | [Q-084](#q-080) | |
| Q-085 | Form of the next phase (requirements as work items) | Milestone slice files `milestones/Mn-slug.md`: epic = milestone, story = build-plan task with PRD IDs, QA case IDs and done condition; no separate backlog | Writing the stories | [Q-085](#q-081) | |

## Details

Context for the rows above. Answer in the table, not here. Exit criteria for the whole phase: [phase-closure.md](phase-closure.md).

### Q-076
ADR 0021 section 2 proposes how the adoption step pairs a legacy row with a provider row whose text differs: amount, direction, account and date must be exactly equal; the text must be the same after removing punctuation, spaces and final letters (class A), or one must contain the other with at least 6 letters or digits and at least 60 percent of the longer text (class B). Every proposed pair still needs the owner's confirmation on screen, so the thresholds only decide how many pairs are proposed, never what is merged. A change later needs a new ADR.

### Q-084
The drafts were checked on 2026-12-17 for stale references to answered questions; the stale wording found was fixed (see phase-closure.md). Accepting does not freeze them: a later change is a new ADR that supersedes (CONVENTIONS). The owner can accept all, or name the ones to hold back. Closed without asking because a decision already exists: Q-031 (D-052), Q-054 (ADR 0016), Q-061 (ADR 0011), Q-077 (D-011; FR-IMP-10 and FR-IMP-13).

### Q-085
Short comparison in [phase-closure.md](phase-closure.md) section 5: classic epics and stories duplicate the PRD and the build plan; a story map hides technical order; a spec per requirement is too fine; milestone slice files keep one source per fact. If the owner prefers classic stories anyway, they would live in the same milestone files.

## Changelog
- 2026-12-16: Created from the former central questions file (decentralized model).
- 2026-12-16: Merged main's owner decisions: Q-025..Q-029 and Q-040 answered (D-050, D-060, D-051, D-052, D-061, D-059) and removed; Q-007 details added; free-language answers allowed.
- 2026-12-16: Merged main round 3: Q-072 and Q-073 added.
- 2026-12-16: Architect (migration, recovery, sign-in): ADR 0022 proposals attached to Q-072 and Q-073; new Q-076 (adoption thresholds) and Q-077 (migration specification confirmations).
- 2026-12-16: Architect sync: Q-031 (answered by D-052, NFR-BAK-01), Q-054 (decided in ADR 0016), Q-061 (decided in ADR 0011), Q-076 and Q-077 (architect decisions, ADR 0021 and migration-spec) removed; Q-072 and Q-073 rewritten with the ADR 0022 options; architect input added to Q-042 and Q-047.
- 2026-12-16: Owner answers handled: Q-007 and Q-012 (samples received, D-065), Q-042 (postponed, D-066), Q-047 (not V1, D-067), Q-072 (not V1, D-068), Q-073 (accepted, D-069) removed.
- 2026-12-17: Architect phase closure: Q-031, Q-054, Q-061 (already decided: D-052, ADR 0016, ADR 0011) and Q-077 (D-011, FR-IMP-10/13) removed; Q-076 kept with details; Q-084 (accept baseline) and Q-085 (form of the next phase) added; exit criteria in `phase-closure.md`.
