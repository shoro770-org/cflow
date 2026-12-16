# Architecture open questions

Status: draft
Date: 2026-12-16
Owner: architect

Waiting for owner: 7

**How to answer.** Write your answer in the `Answer` column of the row. Answer in free language: `OK` accepts the recommended default, or write your own words; any clear intent is an answer, and the owning session restates its interpretation in the decision record if the wording was not exact. Several rows may be answered in one pass, but there is no blanket default: unmarked rows are NOT approved; "all recommended defaults except ..." is also valid for rows that have a default. The owning session (this file's owner) then updates the affected docs, records the decision in [decisions/log.md](../decisions/log.md), and deletes the row. A row is deleted only after the docs are updated and the decision is logged. There is no Q&A archive. One question lives in exactly one file; other roles refer to it by ID.

| ID | Question | Recommended default | Blocks | Details | Answer |
|----|----------|---------------------|--------|---------|--------|
| Q-007 | Trimmed Isracard, Amex, Max sample exports (pending from the owner) | Owner supplies trimmed, anonymized samples | Q-012 (architect); the three provider templates and their acceptance tests (QA fixtures, TC-ID-012) | [Q-007](#q-007) | |
| Q-012 | ID algorithm details that depend on real provider formats | Content-based ID with occurrence numbers; confirm D1..D8 once samples exist | Depends on Q-007 | [Q-012](#q-012) | |
| Q-031 | Full-copy data download in V1 (NFR-BAK-01) while data export is Later | Technical download (ZIP of CSV plus manifest), not a polished export | - | [Q-031](#q-031) | |
| Q-042 | Concurrency and stale preview (QR-09) | Confirming recomputes duplicates at commit and never leaves two rows with one ID; a concurrent edit of the same transaction is rejected as stale or both changes are audited in order | - | [Q-042](#q-042) | |
| Q-047 | Thin security NFRs (QR-14) | Add NFR-SEC-04.. with measurable acceptance criteria (ADR 0004, 0006, 0008) | - | [Q-047](#q-047) | |
| Q-054 | Filter and sort semantics (QR-22) | Column registry; case-insensitive; empty last; tie-break date then ID | - | [Q-054](#q-054) | |
| Q-061 | Design hooks to test NFR-EXT-01 and NFR-AI-01 (QR-30) | Action registry, test hook to deny an action, outbound host allow-list in the design | QA tests TC-EXT-001..004, TC-PRIV-003, TC-AI-003 | [Q-061](#q-061) | |

## Details

Context for the rows above. Answer in the table, not here.

### Q-007
Not blocking and not urgent; the owner sends them when convenient, and no one reminds the owner. Sample request list for the card providers (Cal, Isracard, Max, Amex), always trimmed and anonymized, never real names, card numbers or merchants tied to real spending (ADR 0019): for each card provider, two consecutive monthly exports that contain an installment deal, showing (1) which column is the purchase date and which is the billing date; (2) where "n of N" appears (separate columns or inside the description) and whether the amount is the installment amount or the deal total; (3) whether the same deal appears in every monthly file with the same purchase date; (4) how the first installment looks and whether the last one differs in amount; (5) credits or reversals of installment deals; (6) from the legacy sheet, three installment rows as the sheet stores them (date used, description, amount). The same files serve the ID design (Q-012) and the compatibility check (FR-MIG-07).

### Q-012
(PARTLY DESIGNED 2026-12-15: algorithm in ADR 0013 and `architecture/id-test-vectors.md`; works without any provider reference; what still depends on real samples is listed in ADR 0013 "What depends on real provider formats" D1..D8) (original text:) The exact ID algorithm, the normalization of descriptions, and which fields of each provider are reliable references. Depends on Q-007 (Isracard, Amex, Max samples). Proposed default: use the provider reference when present and stable, otherwise rely only on provider, account/card, date, amount, normalized description plus occurrence number. NOTE: when the architecture phase designs the ID algorithm, small trimmed or anonymized sample exports from each provider will be requested from the owner, because the legacy settings only show the date/description/amount/card column positions, not reference-number fields. Nothing is needed from the owner now.

### Q-031
QA finding QR-16 (S3) Backup, "full copy", data export

- **Where:** NFR-BAK-01 ("the user can retrieve a full copy of their data") versus 3.2 ("Data export" is Later); no recovery point/time objective; retention window of backups containing undone rows.
- **Fix:** state that the full-copy download is V1 and what it contains; set RPO (24 h) and an RTO target; state backup retention and that backups are protected. Tests TC-BAK-001..004. OQ-5.

### Q-042
QA finding QR-09 (S2) Concurrency and staleness

- **Where:** FR-IMP-05 (preview), FR-IMP-06, FR-IMP-12; NFR-AUD-01.
- **Problem:** two users share the system. Nothing says what happens when two imports commit concurrently, when the ledger changes between preview and confirm, or when two users edit the same transaction.
- **Fix:** add ACs: "confirming recomputes duplicates at commit time; the result never contains two rows with one ID"; "a concurrent edit of the same transaction is either rejected as stale or both changes are audited in order". Tests TC-IMP-039, TC-NEG-010..012, TC-APR-022, TC-ID-025. The Architect's advisory lock covers imports.

### Q-047
QA finding QR-14 (S2) Security NFRs are thin

- **Where:** NFR-PRIV-01, NFR-SEC-01..03.
- **Problem:** only "authentication required" and "no hardcoded shared token" are stated. Missing and untestable as written: transport security, session lifetime and logout, brute-force protection, password/second-factor policy, individual accounts (needed for "who" in the audit), encryption at rest, secrets management for system secrets, dependency/vulnerability management, error-message leakage, log content, backup protection, account recovery.
- **Fix:** add NFR-SEC-04.. with measurable ACs (examples in TC-SEC-001..010) or point to a named baseline (for example "meets the Level 1 requirements of a recognised web application security standard"). The Architect's ADR 0004/0006/0008 already choose mechanisms; they need ACs.

Smaller QA note (QA PRD review, section 4): NFR-AUD-01 "user is owner or spouse" implies individual accounts; with a shared login the "who" is meaningless.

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
