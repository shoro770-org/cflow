# Product (PRD) open questions

Status: draft
Date: 2026-12-17
Owner: product/PRD owner

Waiting for owner: 4

**How to answer.** Write your answer in the `Answer` column of the row. Answer in free language: `OK` accepts the recommended default, or write your own words; any clear intent is an answer, and the owning session restates its interpretation in the decision record if the wording was not exact. Several rows may be answered in one pass, but there is no blanket default: unmarked rows are NOT approved; "all recommended defaults except ..." is also valid for rows that have a default. The owning session (this file's owner) then updates the affected docs, records the decision in [decisions/log.md](../decisions/log.md), and deletes the row. A row is deleted only after the docs are updated and the decision is logged. There is no Q&A archive. One question lives in exactly one file; other roles refer to it by ID.

| ID | Question | Recommended default | Blocks | Details | Answer |
|----|----------|---------------------|--------|---------|--------|
| Q-094 | Do we start with a cutover month (2026 history stays in the spreadsheet until M8) and build categories and rules in the app as we go? | Yes: fresh start from a cutover month, with the opening charity balance entered by hand | M4 real use, M6 scope, D-105 | [Q-094](#q-094) | |
| Q-095 | Which providers must work on day one? | Max and Isracard (samples exist) plus Discount (you supply a sample); Poalei Agudat Israel and Cal join when their samples arrive | M7 scope, charity base, D-105 | [Q-095](#q-095) | |
| Q-096 | How long do we run in parallel with the spreadsheet before dropping it? | One full month close, then you sign off | End of MVP, D-105 | - | |
| Q-097 | Are you fine with no charts, effective dates or cash-flow view at first (matrix and tables only)? | Yes: they follow right after the MVP (M5) | M5 timing, D-105 | - | |

## Details

Context for the rows above. Answer in the table, not here.

### Q-094
The legacy spreadsheet holds 2026 rules, categories and history. Bringing them in (M8) is the riskiest milestone (R-004) and needs your migration input. With a cutover month, the app starts empty at that month, you enter the charity opening balance (FR-SET-06) and create categories in the app (M6-01); rules are built up from the unclassified queue ("create rule" when assigning, M3). Cost: some manual work in the first weeks. Alternative: wait for M8 before real use (option C in [mvp.md](mvp.md)).

### Q-095
The charity base is built from income, which comes from the bank; cards alone give expenses only. Isracard and Max samples exist (D-065). No bank sample exists yet. Please provide a Discount export outside the repo (structure only is recorded, with invented examples). If the household uses a different main bank, say so.

## Changelog
- 2026-12-16: Created from the former central questions file (decentralized model).
- 2026-12-16: Q-034 answered (D-058) and removed; free-language answers allowed.
- 2026-12-16: Merged main round 3: Q-051 narrowed (D-062); Q-074 added.
- 2026-12-16: Q-078 added (Amex status after D-065), then answered and removed (D-071: Amex is not a provider).
- 2026-12-16: 16 questions answered (D-072..D-080) and removed; Q-041 received the owner's examples; Q-079 added (legacy rows of a dropped provider).
- 2026-12-16: Q-074 (D-081, D-082) and Q-079 (D-083) answered by the owner and removed.
- 2026-12-17: Q-041 answered (D-084) and removed.
- 2026-12-17: Q-033 answered (D-085) and removed; no product question is open.
- 2026-12-17: Q-089 added (meaning of Chrome on mobile, after D-095).
- 2026-12-17: Q-089 (product: Chrome on mobile) answered by the owner (D-104) and removed. The ID Q-089 was also used earlier by an architecture question (D-101); it is not reused.
- 2026-12-17: Q-094..Q-097 added with the MVP cut proposal (D-105, [mvp.md](mvp.md)).
