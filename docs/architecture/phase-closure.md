# Architect phase closure: exit criteria and hand-off to the next phase
Status: accepted
Date: 2026-12-17
Owner: software architect

Defines when the architect phase can be marked finished, shows which criteria are met today, and states what the next phase (requirements as work items) needs from architecture. The owner answered the last three questions on 2026-12-17 (D-100, D-101, D-102); the phase is closed.

## 1. Exit criteria

Legend: met = true, as of 2026-12-17, checked against the files named; open = not yet true.

| # | Criterion | State | Evidence / what is left |
|---|-----------|-------|-------------------------|
| E-01 | Every technical decision the V1 design needs is an ADR (22 ADRs: stack, hosting, data, auth, secrets, privacy, AI boundary, backups, audit, browsers, tests, structure, IDs, environments, money, query layer, import, categories, card dates, CI selection, adoption, recovery and sign-in) | met | `adr/0001`..`0022`; no missing area found against the PRD |
| E-02 | Every owner-decided item (cost, hosting, access, backup promise) has a D-NNN and the ADR reflects it | met | D-050..D-061, D-068, D-069, D-088 reflected; ADR 0022 already uses 50 (D-088) |
| E-03 | `overview.md`, `data-model.md`, `build-plan.md` do not contradict an accepted ADR or an accepted decision | met | checked 2026-12-17; stale wording fixed in this change (build-plan F-10 and M8-00, migration-spec section 12); accepted ADR 0015 still says "Q-039 decides" in two places, which is only wording (D-053 chose option A; overview already says so) |
| E-04 | Every architecture-owned open question is answered or turned into a decision | met | Q-031, Q-054, Q-061, Q-077 closed in this change (they already had a decision: D-052, ADR 0016, ADR 0011, D-011 and FR-IMP-10/13); Q-076 answered (D-100) |
| E-05 | No design hook that QA needs is missing (action catalog, deny hook, outbound allow-list, column registry, test selection, code-area map, fixed-ID vectors) | met | ADR 0011, 0016, 0020; `code-area-map.md`; `id-test-vectors.md`; the Q-031/Q-054/Q-061 findings are answered there |
| E-06 | Money, dates and ID algorithms have exact arithmetic and test vectors | met | ADR 0013, 0015, 0019; `id-test-vectors.md` |
| E-07 | Each requirement has a design home (by ID or in substance) | met with a note | 95 of 107 PRD requirement IDs are cited by ID in architecture docs; the other 12 are covered in substance, mapped in section 3, and the ID-level mapping is built in the next phase |
| E-08 | Build plan sequences all PRD milestones (F, M1..M9) with dependencies and tasks sized for one builder session | met | `build-plan.md` |
| E-09 | Risks owned by the architect have a mitigation and a next action that is not stale | met | R-004, R-025 refreshed in this change; R-006, R-008, R-017 stay `open` on purpose (later features, nothing to do in V1) |
| E-10 | The V1 architecture baseline is ACCEPTED by the owner (CONVENTIONS: only accepted content is a source of truth for builders) | met | D-101 (owner accepted the baseline, 2026-12-17) |
| E-11 | The form of the next phase is chosen | met | D-102 (milestone slice files; comparison in section 5) |
| E-12 | Sensitive-data and English-only checks print `ok` for the change | met | run before commit |

All criteria are met: the owner answered on 2026-12-17 (D-100, D-101, D-102). The architect phase is closed; the next phase is writing the milestone slice files.

## 2. Known follow-ups that do not block the phase

These are build-time gates already written into the plan, not architecture questions:
- Restore drill before any real file (F-08, D-050); re-read hosting providers' terms on the first-use date (F-07, R-010, R-023).
- Confirm the Google OAuth client set-up details that ADR 0004 marks NOT verified (billing account, test-user cap) when F-04 starts.
- Owner fills the `[OWNER]` blanks of `migration-spec.md` from the real sheet before M8 starts (M8-00); counts and structure only. The Q-041 answers are already in (D-084).
- Provider samples for M7 per provider (D-065 covers Isracard and Max; the rest as they arrive).
- Tag-index consistency (ADR 0020) is produced in F-09.

## 3. Requirements cited only in substance

| Requirement | Design home |
|-------------|-------------|
| FR-CHR-06 (withdrawn) | none needed (D-016) |
| FR-CHR-07 flags are rule-level | data-model (flag on rule and on transaction), overview section 4 |
| FR-DATE-08 automatic effective date for installment rows | ADR 0019, build-plan M5-06 |
| FR-IMP-15 file handling | ADR 0006 (limits, in-memory read), ADR 0017 |
| FR-MGT-05, FR-MGT-07 | build-plan M3 and M6 (retroactive tools, accounts list), data-model `account` |
| FR-SET-02..05 direction, formatting, mixed text, settings as data | ADR 0001 (client), ADR 0015 (formatter), data-model `setting`, build-plan F-06 and M6-03 |
| NFR-HOST-01 free-first with two gates | ADR 0002, build-plan F-07 and F-08 |
| NFR-PRIV-02 data policy for sessions | overview section 2, ADR 0006 |

## 4. What this change did

Closed four architect questions that already had a decision, fixed stale text, refreshed two risks, and added this page and the consolidated owner list. No ADR was edited (accepted ADRs are immutable; drafts stay drafts until the owner accepts them in Q-089). No product behavior changed, so the PRD is untouched.

## 5. What the next phase needs from architecture, and the recommended form

**Needs from architecture:** accepted ADRs and baseline (D-101); stable task IDs (`F-nn`, `Mn-nn`) in the build plan, each already tied to PRD requirement IDs and a done condition; the code-area map and tag mechanism so each work item can name the tests it triggers; the dependency order and the parallel markers; the list of owner-input gates (sheet blanks, provider samples, restore drill, provider terms); the rule that a builder reads only accepted docs and stops when reality diverges.

**Recommendation (one paragraph).** The owner expects epics and stories. The PRD already holds stable requirement IDs with testable acceptance criteria, QA's traceability already links them to test cases, and the build plan already breaks milestones into builder-sized tasks; a classic backlog of epics and user stories would be a third copy of the same facts, and copies drift. Four forms were compared. (a) Classic epics and user stories: familiar and good for conversation, but duplicates the PRD and says nothing about the order of work or the tests. (b) A story map by user journey: good for UX and for scoping, weak for builders because it hides technical dependencies. (c) One spec per requirement: exact but too fine (about 100 files) and the milestone is the unit that ships. (d) **Milestone slice files (recommended)**: one file per milestone `milestones/Mn-slug.md` in the CONVENTIONS template, where the epic is the milestone goal, each story is a build-plan task written as "As a household member I can ... so that ..." with a one-line value, the PRD requirement IDs and acceptance criteria it must satisfy (referenced by ID, never copied), the QA case IDs, its dependencies, the owner-input gates and a done condition; outcome notes are filled after the milestone. This keeps one source per fact, gives the owner readable stories, gives builder sessions exact scope and gives QA and test selection a ready link. The stories themselves are not written in this phase.

## Changelog
- 2026-12-17: Created (architect phase closure): exit criteria, coverage check, next-phase needs and recommendation.
- 2026-12-17: Owner accepted all three recommended defaults (D-100..D-102); all criteria met; accepted.
