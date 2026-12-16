# Questions archive (resolved, withdrawn, superseded)

Status: accepted
Date: 2026-12-16
Owner: product owner (household finance)

History only. Open questions and risks are in [risks-and-questions.md](risks-and-questions.md), which is the single place where the owner answers. Entries here were moved without editing their text; IDs are unchanged and never reused. The decisions themselves are in [decisions/log.md](decisions/log.md).

Rule: when the coordinator marks a question `RESOLVED <date> (D-NNN)` (or withdrawn, or superseded), it moves the entry here in the same commit, and the main file keeps only the ID in its "Archived IDs" line.

## Resolved, withdrawn and superseded questions
- Q-025: RESOLVED 2026-12-16 (owner, relayed by the coordinator): free-first hosting accepted: Render Free web service + Neon Free Postgres, Frankfurt, host-provided address, no custom domain; gates: restore drill and re-reading the providers' terms (Q-064); paid fallback about 7-12 USD per month (ADR 0002).
- Q-026: RESOLVED 2026-12-16 (ADR 0002, 0014): staging copy with invented data on the free tiers, no cost.
- Q-027: SUPERSEDED 2026-12-16 by Q-066 (login method).
- Q-028: RESOLVED 2026-12-16: free encrypted off-site backups to Cloudflare R2; the owner keeps the decryption key on paper and in a password manager (ADR 0008).
- Q-029: RESOLVED 2026-12-16: no custom domain; the host-provided address is used; no reputable free top-level domain exists (ADR 0002).
- Q-034: RESOLVED 2026-12-16: rounding superseded by D-044; a negative charity month is allowed, exact, no floor (ADR 0015, vectors C4 to C6).
- Q-039: RESOLVED 2026-12-16: display option A, as many decimals as needed (minimum 2, maximum 6), nothing hidden (ADR 0015).
- Q-040: RESOLVED 2026-12-16: installments adopted as in ADR 0019 (purchase date, identity n of N, automatic billing-date effective date for installment rows only); samples per provider still confirm the formats (Q-007).
- Q-064: RESOLVED 2026-12-16: re-reading the free providers' current terms and recording the date is a gate before the first real file (ADR 0002).
- Q-065: RESOLVED 2026-12-16: the extra charity percentage accepts at most two decimals (ADR 0015).
- Q-066: RESOLVED 2026-12-16: Sign in with Google for the two household accounts, Google 2-Step Verification on in both (ADR 0004).
- Q-067: RESOLVED 2026-12-16: the billing-date effective date for ALL card rows stays off in V1; only installment rows get it automatically (ADR 0019).
- Q-068: RESOLVED 2026-12-16: rules move to the replacement; reports change retroactively with preview and audit; cancelled categories can be reactivated; never-used categories can be deleted (ADR 0018).
- Q-069: RESOLVED 2026-12-16: installments behave like any other transaction for charity: the charity period uses the original (purchase) date (D-041); the billing-date effective date affects only cash-flow and date-basis views (ADR 0019).
- Q-070: RESOLVED 2026-12-16: the adoption step and the owner-run compatibility check are accepted (ADR 0013).
- Q-001, Q-002, Q-003, Q-008: RESOLVED 2026-12-15 (see D-002, D-016, D-017).
- Q-004: RESOLVED 2026-12-15 (D-020, FR-IMP-12): deterministic IDs with occurrence numbers; earlier proposed default replaced.
- Q-005: RESOLVED 2026-12-15 (D-021, FR-IMP-13): undo removes the whole batch after a row-level warning and confirmation; earlier proposed default replaced.
- Q-006: RESOLVED 2026-12-15 (D-019): uploaded files are not retained.
- Q-010: RESOLVED 2026-12-15 (D-022, FR-SET-06): opening balances default to zero; optional manual balance per bank account/card and optional opening charity balance.
- Q-013: RESOLVED 2026-12-15 (D-022): confirmed; optional opening balances cover both per-account balances and the opening charity balance; default zero, changeable any time.
- Q-009: RESOLVED 2026-12-15 (D-018): refunds are negative expense.
- Q-011: RESOLVED 2026-12-15 (D-023, FR-IMP-14): "זיכוי" wording = refund; plain "זכות" = income; rules/manual into an expense-side category also = refund; card credits = refunds.
- Q-014: WITHDRAWN 2026-12-15: no per-rule verdict/review during migration; migration transfers data as it is (FR-MIG-06 withdrawn).
- Q-015: RESOLVED 2026-12-15 (D-030): accepted by the owner (see the decision log).
- Q-016: RESOLVED 2026-12-15 (D-031): accepted by the owner (see the decision log).
- Q-017: RESOLVED 2026-12-15 (D-041): the charity period uses the original date; confirmed by the owner.
- Q-022: RESOLVED 2026-12-15 (D-037): the undone batch stays in the history, marked undone, keeps its file name and first/last snapshot, and records the reason for the cancellation.
- Q-023: RESOLVED 2026-12-15 (D-040): current and previous major versions of the mainstream desktop browsers.
- Q-024: RESOLVED 2026-12-15 (D-042): the reason fields are optional.
- Q-018: RESOLVED 2026-12-15 (D-032); the re-parent part is SUPERSEDED 2026-12-16 by D-045 (re-parenting always applies to all transactions); renaming is under redesign (D-046).
- Q-019: RESOLVED 2026-12-15 (D-033): accepted by the owner (see the decision log).
- Q-020: RESOLVED 2026-12-15 (D-034): accepted by the owner (see the decision log).
- Q-021: RESOLVED 2026-12-15 (D-035): accepted by the owner (see the decision log).
- Q-032: RESOLVED 2026-12-16 (D-049): the provider reference is optional and not part of the ID unless proven reliable.
- Q-035: RESOLVED 2026-12-16 (D-043): an unclassified credit counts provisionally as a refund if its description contains "זיכוי" or it is a card credit, otherwise as income, until classified; a matching rule wins.

Partly resolved questions stay in the main file until fully resolved: Q-012 (the part designed by ADR 0013 and `architecture/id-test-vectors.md`, 2026-12-15) and Q-034 (the rounding part, superseded by D-044, 2026-12-16). Their full history is kept there, unedited.

## Disposition of the QA and UX review findings (2026-12-16)
Resolved by the owner's decisions or fixed as editorial changes in this change set; the rest are the open items in the main file, or existing questions.
- Resolved by decision: QR-01 and P-01 (D-045); QR-03 and P-10 (D-043); QR-04 (D-044, display Q-039); QR-05 (D-048, D-049, FR-MIG-07, FR-IMP-05); QR-08 (D-048, FR-MIG-02, FR-DASH-05; representation Q-041); QR-06 (D-047; installments Q-040).
- Under redesign: QR-02 and P-02 (D-046, FR-CAT-05 placeholder).
- Fixed as editorial: QR-27 stale wording (BR-09, section 7, FR-MIG-04, glossary); QR-26 batch-reference wording (FR-IMP-08); QR-29 (NFR-PLAT-01 names the browser list); QR-33 (FR-IMP-05 AC for identical groups); P-03 (FR-RUL-11); P-05 and P-06 (FR-XC-01); P-09 (FR-APR-02); P-14 (FR-SET-06); P-15 (FR-XC-02).
- Existing questions: QR-07 (Q-034), QR-16 and OQ-5 (Q-031), QR-25 (Q-037, Q-057), QR-32 (Q-036).
- New open questions with proposed defaults: QR-09 Q-042; QR-10, P-08 Q-043; QR-11 Q-044; QR-12 Q-045; QR-13 Q-046; QR-14 Q-047; QR-15, P-12 Q-048; QR-17 Q-049; QR-18 Q-050; QR-19, P-07 Q-051; QR-20 Q-052; QR-21 Q-053; QR-22 Q-054; QR-23 Q-055; QR-24, P-04 Q-056; QR-26, P-11 Q-058; QR-27 (milestones) Q-059; QR-28 Q-060; QR-30 Q-061; QR-31 Q-062; P-13 Q-063.
- Product questions for the owner in `ux/open-questions.md` (Q-UX-01..16) stay there.

## Changelog
- 2026-12-16: Created. Moved the resolved, withdrawn and superseded entries and the QA/UX disposition block out of risks-and-questions.md, unedited, to make the owner's file shorter.
