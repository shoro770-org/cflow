# Architecture open questions

Status: draft
Date: 2026-12-16
Owner: architect

Waiting for owner: 5

**How to answer.** Write your answer in the `Answer` column of the row. Answer in free language: `OK` accepts the recommended default, or write your own words; any clear intent is an answer, and the owning session restates its interpretation in the decision record if the wording was not exact. Several rows may be answered in one pass, but there is no blanket default: unmarked rows are NOT approved; "all recommended defaults except ..." is also valid for rows that have a default. The owning session (this file's owner) then updates the affected docs, records the decision in [decisions/log.md](../decisions/log.md), and deletes the row. A row is deleted only after the docs are updated and the decision is logged. There is no Q&A archive. One question lives in exactly one file; other roles refer to it by ID.

| ID | Question | Recommended default | Blocks | Details | Answer |
|----|----------|---------------------|--------|---------|--------|
| Q-031 | Full-copy data download in V1 (NFR-BAK-01) while data export is Later | Technical download (ZIP of CSV plus manifest), not a polished export | - | [Q-031](#q-031) | |
| Q-054 | Filter and sort semantics (QR-22) | Column registry; case-insensitive; empty last; tie-break date then ID | - | [Q-054](#q-054) | |
| Q-061 | Design hooks to test NFR-EXT-01 and NFR-AI-01 (QR-30) | Action registry, test hook to deny an action, outbound host allow-list in the design | QA tests TC-EXT-001..004, TC-PRIV-003, TC-AI-003 | [Q-061](#q-061) | |
| Q-076 | Adoption step text comparison: at least 6 letters/digits and 60 percent coverage, exact amount and date (ADR 0021, FR-MIG-07) | Accept as written | M8-06 | - | |
| Q-077 | Migration specification owner confirmations: rows outside 2026 are reported and not imported; the migration batch is visible in the import history and can be undone (`architecture/migration-spec.md` section 12; the legacy "bit"/"paybox" question is Q-074) | Yes to both | M8-00 | - | |

## Details

Context for the rows above. Answer in the table, not here.

### Q-031
QA finding QR-16 (S3) Backup, "full copy", data export

- **Where:** NFR-BAK-01 ("the user can retrieve a full copy of their data") versus 3.2 ("Data export" is Later); no recovery point/time objective; retention window of backups containing undone rows.
- **Fix:** state that the full-copy download is V1 and what it contains; set RPO (24 h) and an RTO target; state backup retention and that backups are protected. Tests TC-BAK-001..004. OQ-5.

### Q-054
(QR-22): Filter and sort semantics and the field inventory. PROPOSED DEFAULT: publish a column registry in the design; locale-aware case-insensitive collation, empty values last, tie-break by date then ID.

QA finding QR-22 (S3) Filter/sort semantics and inventory

- **Where:** FR-XC-01/02.
- **Problems:** "every displayed field in every view" has no inventory (so "every" is unverifiable unless the design publishes one: UX/Architect's column registry; TC-XC-001 depends on it); collation for Hebrew and Latin, position of empty values, tie-break, stable sort, text-filter semantics, sort of signed versus stored amounts; and ordered lists (rules): sorting a list whose order is meaningful (UX P-06).
- **Fix:** require a published column registry as part of the design and that tests are generated from it; define default collation (locale-aware, case-insensitive), empty values last, tie-break (date then ID). Tests TC-XC-001..012.

### Q-061
QA finding QR-30 (S3) Design hooks needed to test NFR-EXT-01 and NFR-AI-01

- **Where:** NFR-EXT-01, NFR-AI-01.
- **Problem:** "a permission check can be attached to each action without changing the feature" and "nothing sends financial data to an AI provider" are testable only with a published action registry, a test hook to deny an action, and an allow-list of outbound hosts.
- **Fix:** require these as part of the design (Architect's action catalog and route registration test cover the first); tests TC-EXT-001..004, TC-PRIV-003, TC-AI-003.

## Changelog
- 2026-12-16: Created from the former central questions file (decentralized model).
- 2026-12-16: Merged main's owner decisions: Q-025..Q-029 and Q-040 answered (D-050, D-060, D-051, D-052, D-061, D-059) and removed; Q-007 details added; free-language answers allowed.
- 2026-12-16: Merged main round 3: Q-072 and Q-073 added.
- 2026-12-16: Architect (migration, recovery, sign-in): ADR 0022 proposals attached to Q-072 and Q-073; new Q-076 (adoption thresholds) and Q-077 (migration specification confirmations).
- 2026-12-16: Architect sync: Q-031 (answered by D-052, NFR-BAK-01), Q-054 (decided in ADR 0016), Q-061 (decided in ADR 0011), Q-076 and Q-077 (architect decisions, ADR 0021 and migration-spec) removed; Q-072 and Q-073 rewritten with the ADR 0022 options; architect input added to Q-042 and Q-047.
- 2026-12-16: Owner answers handled: Q-007 and Q-012 (samples received, D-065), Q-042 (postponed, D-066), Q-047 (not V1, D-067), Q-072 (not V1, D-068), Q-073 (accepted, D-069) removed.

