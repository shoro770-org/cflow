# QA open questions

Status: draft
Date: 2026-12-17
Owner: QA lead

Waiting for owner: 0

**How to answer.** Write your answer in the `Answer` column of the row. Answer in free language: `OK` accepts the recommended default, or write your own words; any clear intent is an answer, and the owning session restates its interpretation in the decision record if the wording was not exact. Several rows may be answered in one pass, but there is no blanket default: unmarked rows are NOT approved; "all recommended defaults except ..." is also valid for rows that have a default. The owning session (this file's owner) then updates the affected docs, records the decision in [decisions/log.md](../decisions/log.md), and deletes the row. A row is deleted only after the docs are updated and the decision is logged. There is no Q&A archive. One question lives in exactly one file; other roles refer to it by ID.

| ID | Question | Recommended default | Blocks | Details | Answer |
|----|----------|---------------------|--------|---------|--------|
| Q-100 | `deriveTypeAndRefund` (M1-01, `packages/domain`) has no test-case ID, so its vector table is not tracked. Add a case? | Yes: one unit case under XC or MONEY (QA picks the area) with a vector table of the section 3 rows of `data-model.md` (debit, credit into income, credit into expense or charity, unclassified card credit, unclassified bank credit with and without the refund word, internal transfer); then list it in `automated-cases.txt`. | Nothing (the function is tested by name today) | [Q-100](#q-100) | |
| Q-101 | TC-E2E-010 expects 500.00 for provider Cal AND flag yes after the range 2026-01-15..2026-02-15, but 500.00 is the whole-year figure; the range gives 120.00. Which is right? | Correct the case: keep the range and expect 120.00 (the dashboard builder tested year 2026 to stay consistent with the text). | TC-E2E-010 step on the range | [Q-101](#q-101) | |
| Q-103 | The 16-minute re-confirmation step of TC-E2E-012 and TC-E2E-020 cannot run: the e2e stack has no controllable clock. Allow a test-only clock control in the e2e launcher, or demote that step to an integration case? | Demote the 16-minute step to an integration case on the server (fake clock) and keep the E2E journeys without it. | TC-E2E-020 and one step of TC-E2E-012 | [Q-103](#q-103) | |
| Q-104 | Several M6 gate cases are not confirmed automated at the M6 close (TC-E2E-016 with TC-MGT-006, TC-E2E-020, the I18N cases beyond the pseudo-locale walk, the 20-case English smoke subset). Which run before M6 is accepted, and which at the final acceptance? | Automate TC-E2E-016 and extend the pseudo-locale walk now (small); leave the rest to the final acceptance report. | `accepted` status of M6 | [Q-104](#q-104) | |
| Q-105 | TC-CHR-035 is level E in `charity.md` but is not listed in `journeys.md` (the M4 builder implemented it at level E). Where does it live? And the three conditional charity cases TC-CHR-021, 030, 031 were not built at M4 (no edit actions yet): confirm the milestone that builds each. | Keep TC-CHR-035 an E case in `charity.md` and add it to the journeys list; build TC-CHR-030 and 031 at M3 (M3-04, M3-02; 031 asserts refusal, QR-11 decided by D-118) and TC-CHR-021 at M6 once the opening balance has an edit path. | Nothing (tracked in the M4 slice file) | [Q-105](#q-103) | |

## Details

### Q-100
Found at the M1 close. The function derives type and refund by category kind (D-043); the M1-01 unit test checks it without a case ID. A case with a vector table keeps the rows in one place (lean-testing, vector tables).

### Q-101
Found by the M1-06 builder. Data DS-CORE: the range 2026-01-15..2026-02-15 gives Cal AND flag yes 120.00; the figure 500.00 is the whole year 2026. The step text and the Expect line disagree.

### Q-103
Found at the M6 close. A fixed-time test hook would touch the auth clock (AUTH); the server-level fake clock avoids a hook in the running stack.

### Q-104
Found at the M6 close. See the "Acceptance gaps" of the M6 outcome notes.

### Q-105
Found at the M4 close. The reviewer noted the level mismatch between the two files. Unblock points: TC-CHR-030 needs `transaction.classify` and `transaction.flag` (M3-04, registry only today); TC-CHR-031 needs rules (M3-02); QR-11 is decided (refuse, D-118); TC-CHR-021 needs an edit path for the opening charity balance (Q-104).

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
- 2026-12-17: Q-084 to Q-088 answered; recorded as D-095 to D-099 and removed.
- 2026-12-17: Q-098 and Q-099 added from the M1 and F0 test-case pass.
- 2026-12-17: Q-098 and Q-099 answered by the owner (accepted the defaults); recorded as D-111 and removed.
- 2026-12-20: Q-100 and Q-101 added at the M1 close (QA owns them; no owner decision needed, QA answers).
- 2026-12-20: Q-103 and Q-104 added at the M6 close.
- 2026-12-20: Q-105 added at the M4 close (QA answers; no owner decision needed).
- 2026-12-20: Q-105 references updated: QR-11 decided (D-118).
