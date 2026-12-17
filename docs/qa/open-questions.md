# QA open questions

Status: draft
Date: 2026-12-17
Owner: QA lead

Waiting for owner: 4

**How to answer.** Write your answer in the `Answer` column of the row. Answer in free language: `OK` accepts the recommended default, or write your own words; any clear intent is an answer, and the owning session restates its interpretation in the decision record if the wording was not exact. Several rows may be answered in one pass, but there is no blanket default: unmarked rows are NOT approved; "all recommended defaults except ..." is also valid for rows that have a default. The owning session (this file's owner) then updates the affected docs, records the decision in [decisions/log.md](../decisions/log.md), and deletes the row. A row is deleted only after the docs are updated and the decision is logged. There is no Q&A archive. One question lives in exactly one file; other roles refer to it by ID.

| ID | Question | Recommended default | Blocks | Details | Answer |
|----|----------|---------------------|--------|---------|--------|
| Q-080 | Adopt the lean-testing rules: a test case must cite a requirement, decision, risk or defect and catch a failure no other case catches; each case is tested at one level only (the cheapest that proves it); P0 is reserved for checks of money, data loss and privacy (about 30% of cases)? | Yes. The displayed numbers stay proven by end-to-end journeys on the golden fixture compared with an independent oracle. | Q-081, Q-082; case writing for M1 | [lean-testing-research.md](lean-testing-research.md) sections 3.1, 3.3, 3.5 | |
| Q-081 | May QA merge the 502 written test cases into about 240 (lists of similar cases become one case with a table of rows) before any builder writes tests, provided every acceptance criterion keeps its coverage? | Yes, in one pull request per group of areas, money areas first. | builder test writing (F-02, M1) | [lean-testing-research.md](lean-testing-research.md) sections 3.2, 3.6 | |
| Q-082 | End-to-end (browser) tests: limit them to about 20 user journeys (hard cap 30), each comparing the screen numbers with the oracle, instead of about 280 browser cases? | Yes, with the 20 journeys listed in section 7. | E2E case writing | [lean-testing-research.md](lean-testing-research.md) section 7 | |
| Q-083 | Run browser tests on Chromium only for pull requests (including the full run before merge), and on Firefox and Safari's engine only for a small cross-browser set plus everything on release candidates? Today the full run uses all three engines. | Yes; this changes ADR 0020 section 4 and saves most of the free CI minutes. | ADR 0020 update (Architect) | [lean-testing-research.md](lean-testing-research.md) section 5 | |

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
