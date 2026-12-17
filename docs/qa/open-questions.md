# QA open questions

Status: draft
Date: 2026-12-17
Owner: QA lead

Waiting for owner: 5

**How to answer.** Write your answer in the `Answer` column of the row. Answer in free language: `OK` accepts the recommended default, or write your own words; any clear intent is an answer, and the owning session restates its interpretation in the decision record if the wording was not exact. Several rows may be answered in one pass, but there is no blanket default: unmarked rows are NOT approved; "all recommended defaults except ..." is also valid for rows that have a default. The owning session (this file's owner) then updates the affected docs, records the decision in [decisions/log.md](../decisions/log.md), and deletes the row. A row is deleted only after the docs are updated and the decision is logged. There is no Q&A archive. One question lives in exactly one file; other roles refer to it by ID.

| ID | Question | Recommended default | Blocks | Details | Answer |
|----|----------|---------------------|--------|---------|--------|
| Q-084 | Tests now run on Chrome only (D-094), but the product still promises to support Chrome, Edge, Firefox and Safari, and the V1 acceptance must use all four. Should the promise shrink to what we test? | Yes: supported = Chrome on desktop and mobile; other browsers "expected to work, not tested"; the PRD acceptance criterion refers to the tested list. | NFR-PLAT-01#2, ADR 0010 (Architect), V1 acceptance | [lean-testing-research.md](lean-testing-research.md) section 9, O1 | |
| Q-085 | You asked for tests at a mobile screen size, but the PRD says the product is built for desktop screens and mobile is out of scope. What must work on a phone-sized screen? | Only viewing: sign-in, the dashboard and the charity widget must be usable (no broken layout); editing on a phone stays "later". | NFR-USE-01, TC-PLAT-003, E2E journeys | section 9, O2 | |
| Q-086 | Can the heavy automatic runs run less often? (a) The nightly full run only when main changed, and the slow checks (performance, accessibility, visual, dependency audit) weekly and before releases. (b) The production-like check (real image, migration rehearsal, performance) only on changes to the database, import, queries or dependencies, and always before merge. | Yes to both. | ADR 0020 section 4 (Architect), test-impact-selection S9 | section 9, O3 and O4 | |
| Q-087 | Check the screens at two desktop sizes (the minimum 1024x768 and a large 1920x1080) instead of four? | Yes, on the key screens of the journeys. | TC-PLAT-003 | section 9, O5 | |
| Q-088 | Hold the 60-minute free exploration session only before milestones that move money or data (import, classification, charity, migration, final), instead of before every milestone? | Yes. | acceptance-plan.md sections 1 and 3 | section 9, O6 | |

## Details

No open details.

## Changelog
- 2026-12-16: Created from the former central questions file and from the QA PRD review (which was removed; its open findings are in Details).
- 2026-12-16: Q-049 wording follows D-060 (production-like CI job instead of staging); free-language answers allowed.
- 2026-12-16: Samples round (D-065 to D-071): fixtures for the real Isracard and Max structure (invented values), Amex removed, concurrency/extra-security/RPO cases marked non-V1. QA-side facts still unverified in the samples: credits, installments, foreign currency, overlap, CSV encoding and delimiter; the number-cell rule is decided (shortest round-trip decimal; noise within 0.000001 normalized with warning float_noise_normalized; TC-IMP-074, TC-IMP-077).
- 2026-12-16: Sync with main (D-043..D-064, PRD round 3): the QA PRD review file no longer exists; its findings were either resolved by the PRD and the decision log (re-parent D-045, credits D-043, exact money D-044, installments D-059, whole-word payment-app rule D-062, charity widget on a custom range D-063, cancel with replacement D-056) or are the three rows above. The `QR-nn` tags inside case files and `[PROPOSED]`/`[BLOCKED]` markers refer to the former review; a marker is current only if its topic is still a row here or in `product/open-questions.md` (Q-043 ranges spanning years, Q-074 whole-word option on user rules and the legacy payment-app rules, Q-051 system-rule label). Cases were re-cited to the new FR-DASH-07 and FR-RUL-02/04 criteria.
- 2026-12-17: Q-049, Q-059, Q-060 answered by the owner (accepted the defaults); recorded as D-086 and removed from this list.
- 2026-12-17: Sync with PRD D-072 to D-085: the open `[PROPOSED]`/`[BLOCKED]` tags that depended on Q-074, Q-041, Q-079 and the file rules of D-073 were removed from the cases; the owner has no open QA item.
- 2026-12-17: Q-080 to Q-083 added from the lean-testing research.
- 2026-12-17: Q-080 to Q-083 answered (owner accepted all defaults); recorded as D-089 to D-093 and removed.
- 2026-12-17: Q-084 to Q-088 added (Chrome-only follow-up and over-reach review).
