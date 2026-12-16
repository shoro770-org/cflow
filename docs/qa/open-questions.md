# QA open questions

Status: draft
Date: 2026-12-16
Owner: QA lead

Waiting for owner: 3

**How to answer.** Write your answer in the `Answer` column of the row. Answer in free language: `OK` accepts the recommended default, or write your own words; any clear intent is an answer, and the owning session restates its interpretation in the decision record if the wording was not exact. Several rows may be answered in one pass, but there is no blanket default: unmarked rows are NOT approved; "all recommended defaults except ..." is also valid for rows that have a default. The owning session (this file's owner) then updates the affected docs, records the decision in [decisions/log.md](../decisions/log.md), and deletes the row. A row is deleted only after the docs are updated and the decision is logged. There is no Q&A archive. One question lives in exactly one file; other roles refer to it by ID.

| ID | Question | Recommended default | Blocks | Details | Answer |
|----|----------|---------------------|--------|---------|--------|
| Q-049 | Performance measurement definition (QR-17) | Reference ledger of 5,000 rows, reference file of 2,000 rows, p95 of 10 runs in the production-like CI job on the production image (there is no staging, D-060); import measured from the upload click to completed commit | - | [Q-049](#q-049) | |
| Q-059 | Acceptance criteria tied to later milestones (QR-27) | Progressive gating per `qa/acceptance-plan.md` section 2; no PRD change | - | [Q-059](#q-059) | |
| Q-060 | Accessibility and minimum window (QR-28) | WCAG 2.1 AA on key screens; 1024x768 | - | [Q-060](#q-060) | |

## Details

Context for the rows above. Answer in the table, not here.

### Q-049
QA finding QR-17 (S3) Performance NFR lacks a measurement definition

- **Where:** NFR-PERF-01.
- **Problem:** "several thousand transactions", "current desktop browser", "representative dataset", no machine, network, cold/warm cache, statistic; "import under 30 seconds" does not say from which click to which state.
- **Fix:** define: reference ledger of 5,000 rows (and 10,000 headroom), reference file of 2,000 rows (fixtures/README section 8), the production-like CI job of ADR 0014 (production image, throwaway database), p95 of 10 runs, first render of the yearly dashboard, import = upload click to completed commit. Tests TC-PERF-001..004.

### Q-059
QA finding QR-27 (S3) Stale text and milestone mapping

- **Where:** BR-09 (still states the superseded ID/fingerprint rule), PRD section 7 and glossary "fingerprint", FR-MIG-04 ("IDs/fingerprints"), FR-APR-03 ("merge"), section 8 milestones.
- **Problems:** superseded wording left in the rules table; ACs assigned to a milestone that cannot satisfy them (FR-DASH-05 AC#1 needs M8; FR-DASH-06's link needs M3; FR-DASH-07 needs M4; FR-DASH-03/04 need the date basis of M5; FR-XC-01 covers views delivered in M2, M3, M4).
- **Fix:** mark BR-09 superseded by BR-21/D-020; remove "fingerprint" or define it as the content key; add a milestone column to each AC or adopt the progressive gating of acceptance-plan.md section 2 (an AC is tested when its dependencies exist and re-tested when later ones land).

Residual QA notes (QA PRD review, section 4), not owner questions: BR-14 and D-033: "per-period percentage" is Later; the preview in FR-APR-09 lists "affected periods": define as every month in which required changes. PRD M1 mentions "seeded categories" without listing them; the QA taxonomy (qa/fixtures/README section 1) is a stand-in. Real-layout fixtures need the "structure-only synthetic copy" procedure (qa/test-data.md section 1 rule 3).

### Q-060
QA finding QR-28 (S3) Accessibility, minimum window, subjective RTL criteria

- **Where:** NFR-USE-01, FR-SET-02/04, FR-DASH-09#3.
- **Problems:** no accessibility standard or contrast level; "desktop-sized" has no minimum; "layout mirrors ... remain correct" and "render with correct order" are subjective.
- **Fix:** name a target (for example WCAG 2.1 AA for the key screens), a minimum window (1024x768), and replace "correct" by reviewed golden images and a checklist (TC-I18N-001..005, TC-SET-005).

## Changelog
- 2026-12-16: Created from the former central questions file and from the QA PRD review (which was removed; its open findings are in Details).
- 2026-12-16: Q-049 wording follows D-060 (production-like CI job instead of staging); free-language answers allowed.
