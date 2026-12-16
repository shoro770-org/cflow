# Architecture open questions

Status: draft
Date: 2026-12-16
Owner: architect

Waiting for owner: 6

**How to answer.** Write your answer in the `Answer` column of the row. Answer in free language: `OK` accepts the recommended default, or write your own words; any clear intent is an answer, and the owning session restates its interpretation in the decision record if the wording was not exact. Several rows may be answered in one pass, but there is no blanket default: unmarked rows are NOT approved; "all recommended defaults except ..." is also valid for rows that have a default. The owning session (this file's owner) then updates the affected docs, records the decision in [decisions/log.md](../decisions/log.md), and deletes the row. A row is deleted only after the docs are updated and the decision is logged. There is no Q&A archive. One question lives in exactly one file; other roles refer to it by ID.

| ID | Question | Recommended default | Blocks | Details | Answer |
|----|----------|---------------------|--------|---------|--------|
| Q-007 | Trimmed Isracard, Amex, Max sample exports (pending from the owner) | Owner supplies trimmed, anonymized samples | Q-012 (architect); the three provider templates and their acceptance tests (QA fixtures, TC-ID-012) | [Q-007](#q-007) | |
| Q-012 | ID algorithm details that depend on real provider formats | Content-based ID with occurrence numbers; confirm D1..D8 once samples exist | Depends on Q-007 | [Q-012](#q-012) | |
| Q-042 | Concurrency and stale preview (QR-09) | Confirming recomputes duplicates at commit and never leaves two rows with one ID; a concurrent edit of the same transaction is rejected as stale or both changes are audited in order | - | [Q-042](#q-042) | |
| Q-047 | Thin security NFRs (QR-14) | Add NFR-SEC-04.. with measurable acceptance criteria (ADR 0004, 0006, 0008) | - | [Q-047](#q-047) | |
| Q-072 | How much recent data may be lost, and how long may it take to get the service back after a failure? (recovery targets, NFR-BAK-01, QA QR-16, ADR 0022) | Lose at most about a day of manual work and be back within about 4 hours; an automatic backup is also made after every import, so imports are covered within seconds | NFR-BAK-01 acceptance criteria | [Q-072](#q-072) | |
| Q-073 | Sign-in requirements: how long a sign-in lasts, encrypted connection, and slowing down repeated failed attempts (NFR-AUTH-01, ADR 0004, ADR 0022, QA QR-14) | Stay signed in 8 hours of inactivity and at most 30 days in a row; ask to sign in again within 15 minutes for sensitive actions; encrypted connection only; failed attempts slowed down | NFR-AUTH-01 acceptance criteria | [Q-073](#q-073) | |

## Details

Context for the rows above. Answer in the table, not here.

### Q-007
Not blocking and not urgent; the owner sends them when convenient, and no one reminds the owner. Sample request list for the card providers (Cal, Isracard, Max, Amex), always trimmed and anonymized, never real names, card numbers or merchants tied to real spending (ADR 0019): for each card provider, two consecutive monthly exports that contain an installment deal, showing (1) which column is the purchase date and which is the billing date; (2) where "n of N" appears (separate columns or inside the description) and whether the amount is the installment amount or the deal total; (3) whether the same deal appears in every monthly file with the same purchase date; (4) how the first installment looks and whether the last one differs in amount; (5) credits or reversals of installment deals; (6) from the legacy sheet, three installment rows as the sheet stores them (date used, description, amount). The same files serve the ID design (Q-012) and the compatibility check (FR-MIG-07).

### Q-012
(PARTLY DESIGNED 2026-12-15: algorithm in ADR 0013 and `architecture/id-test-vectors.md`; works without any provider reference; what still depends on real samples is listed in ADR 0013 "What depends on real provider formats" D1..D8) (original text:) The exact ID algorithm, the normalization of descriptions, and which fields of each provider are reliable references. Depends on Q-007 (Isracard, Amex, Max samples). Proposed default: use the provider reference when present and stable, otherwise rely only on provider, account/card, date, amount, normalized description plus occurrence number. NOTE: when the architecture phase designs the ID algorithm, small trimmed or anonymized sample exports from each provider will be requested from the owner, because the legacy settings only show the date/description/amount/card column positions, not reference-number fields. Nothing is needed from the owner now.

### Q-042
QA finding QR-09 (S2) Concurrency and staleness

- **Where:** FR-IMP-05 (preview), FR-IMP-06, FR-IMP-12; NFR-AUD-01.
- **Problem:** two users share the system. Nothing says what happens when two imports commit concurrently, when the ledger changes between preview and confirm, or when two users edit the same transaction.
- **Fix:** add ACs: "confirming recomputes duplicates at commit time; the result never contains two rows with one ID"; "a concurrent edit of the same transaction is either rejected as stale or both changes are audited in order". Tests TC-IMP-039, TC-NEG-010..012, TC-APR-022, TC-ID-025. ARCHITECT INPUT (delivered): ADR 0013/0017 serialize commits per provider with an advisory lock and recompute duplicates at commit; stale edits are rejected by comparing `updated_at` in the command layer (ADR 0004); the PRD only needs the acceptance criteria.

### Q-047
QA finding QR-14 (S2) Security NFRs are thin

- **Where:** NFR-PRIV-01, NFR-SEC-01..03.
- **Problem:** only "authentication required" and "no hardcoded shared token" are stated. Missing and untestable as written: transport security, session lifetime and logout, brute-force protection, password/second-factor policy, individual accounts (needed for "who" in the audit), encryption at rest, secrets management for system secrets, dependency/vulnerability management, error-message leakage, log content, backup protection, account recovery.
- **Fix:** add NFR-SEC-04.. with measurable ACs (examples in TC-SEC-001..010) or point to a named baseline (for example "meets the Level 1 requirements of a recognised web application security standard"). ARCHITECT INPUT (delivered): ADR 0004 and 0022 (transport, sessions, throttling, CSRF, headers), ADR 0006 (uploads, logs), ADR 0005 (secrets), ADR 0008 (backups) give the mechanisms and numbers; the PRD needs the acceptance criteria.

Smaller QA note (QA PRD review, section 4): NFR-AUD-01 "user is owner or spouse" implies individual accounts; with a shared login the "who" is meaningless.

### Q-072
Plain language: if something breaks, two things matter. First, how much of your recent work could be lost (the technical name is the recovery point). Second, how long you would be without the application (the recovery time). A mistake noticed within 6 hours is undone with the database host's instant restore (minutes lost). Anything else is restored from the encrypted off-site copy made every day. Options: (a) lose at most about a day of manual classification and be back within about 4 hours, with an extra backup made automatically after every import, undo, migration step and bulk approval so imports are covered within seconds (recommended; free); (b) the same plus a backup every 6 hours (free, a little more of the free build allowance); (c) pay for the host's 7-day restore (a few dollars a month). The bank and card files can be downloaded again, so a lost day is normally recovered by importing them again. These are targets, not promises: the free hosting has no service guarantee. Blocks the acceptance criteria of NFR-BAK-01 (QR-16). Related: ADR 0008, ADR 0022.

### Q-073
Plain language: signing in is done with your Google account. Three things are not yet written down as requirements. (1) How long you stay signed in. Options: (a) stay signed in 14 days without use and at most 90 days in a row (most convenient); (b) 8 hours without use and at most 30 days in a row (recommended: Google sign-in is one click, so it costs little, and the home computers may be shared); (c) 30 minutes without use and at most 12 hours (strictest). For sensitive actions (undoing an import, changing who may sign in, downloading a backup, changing the extra percentage, large category changes) Google asks you to confirm again if the last sign-in was more than 15 minutes ago. (2) The connection is always encrypted (the address always starts with https). (3) Repeated failed attempts are slowed down (limits in ADR 0022). Blocks the acceptance criteria of NFR-AUTH-01 (QR-14). Related: Q-047. If you choose (b) or (c), ADR 0004's example of 14/90 days is replaced by ADR 0022.

## Changelog
- 2026-12-16: Created from the former central questions file (decentralized model).
- 2026-12-16: Merged main's owner decisions: Q-025..Q-029 and Q-040 answered (D-050, D-060, D-051, D-052, D-061, D-059) and removed; Q-007 details added; free-language answers allowed.
- 2026-12-16: Merged main round 3: Q-072 and Q-073 added.
- 2026-12-16: Architect (migration, recovery, sign-in): ADR 0022 proposals attached to Q-072 and Q-073; new Q-076 (adoption thresholds) and Q-077 (migration specification confirmations).
- 2026-12-16: Architect sync: Q-031 (answered by D-052, NFR-BAK-01), Q-054 (decided in ADR 0016), Q-061 (decided in ADR 0011), Q-076 and Q-077 (architect decisions, ADR 0021 and migration-spec) removed; Q-072 and Q-073 rewritten with the ADR 0022 options; architect input added to Q-042 and Q-047.
