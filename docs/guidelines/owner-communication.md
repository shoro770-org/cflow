# Owner communication
Status: draft
Date: 2026-12-16
Owner: coordinator

How the owner and Claude sessions talk to each other so that decisions are correct, cheap to process and recorded. Part A is a checklist for the owner. Part B is the rules a session follows when it receives the owner's message. The two are paired: Part A reduces the load, Part B catches what still slips through.

Source: a review of the coordinator session (2026-12-16) that found where messages and decisions created overhead.

## Part A. For the owner (checklist before sending)

1. **One topic, or labeled topics.** Start each topic with its target: `Architect: ...`, `QA: ...`, `UX: ...`, `Coordinator: ...`. A message with several topics is fine if each is labeled and numbered.
2. **Finish reading, then send one numbered message.** Refer to items by their ID (`Q-056`, `D-043`, "question 32"). If you must send something early, mark it `PARTIAL, do not act yet` and send `FINAL` when done. A later message replaces an earlier one only if it says so.
3. **Answer in your own words.** Any clear intent is an answer; "OK" is not required. Mark each row you answer, or say "all recommended defaults except 3, 7 and 9" (only rows that have a default). There is no blanket default: a row you did not mark is never approved. Sessions will echo back the list of what was approved (section B3).
4. **Re-read dictated messages once**, especially when they contain decisions. Dictation errors turn into wrong decisions or clarification rounds. If you cannot re-read, mark the message `DICTATED`; sessions will confirm every unusual term before acting.
5. **Give criteria with open requests.** "Define it yourself" is good for a first draft. For anything after that, say what to compare on and how many open questions you are willing to receive (for example "one comparison table, at most 5 questions").
6. **Answer in the file that holds the question** (the `open-questions.md` of the owning role), not in chat. Put the answer in the `Answer` column; the session that owns the file handles it and deletes the row.
7. **Check what is waiting for you** at least a few times a day. The coordinator lists it at the end of each reply, per owning file (`Waiting for you: Architect (n), QA (n), Product (n), UX (n)`), with links; the `Waiting for owner:` line at the top of each file has the same count.

## Part B. Rules for sessions receiving the owner's message

### B1. Route, do not relay
- The coordinator splits a mixed message by target session, sends each part to its owner, and replies with **one line** per target (`Architect: items 1-3; QA: 4`). The owner can correct a misrouting immediately.
- Do not paraphrase the owner's text when forwarding; quote the relevant part with its ID.

### B2. Partial and evolving feedback
- If the owner says they are mid-reading, or marks a message `PARTIAL`, acknowledge in one line and **do not act or forward**. Act when `FINAL` arrives, or when the owner clearly finished.
- When several messages overlap or correct each other, build one consolidated list (latest wins), show it as a numbered table, and ask for confirmation only if two messages truly conflict.

### B3. Approvals: no blanket default
- The owner may answer in free language: any clear intent is an answer, and the owning session restates its interpretation in the decision record when the wording was not exact. Approval is only by rows the owner answered, or an explicit "all recommended defaults except ..." that covers rows with a recommended default. "Everything I did not mention is approved" is **not** accepted; unmarked rows are never approved, and rows without a default or costly to reverse always need an explicit answer.
- Before the session acts, it echoes the approval once as a list: "Approved: <ID list>. Not approved / still open: <ID list>". Then, in this order: it updates the affected docs, records each decision with its basis (`Basis: owner, explicit` or `Basis: owner, approval of <date>`), and only then deletes the row. A promise to update is not enough.
- Items the owner discussed individually are `explicit`.

### B4. Dictation and unclear terms
- Treat a word that is not in the glossary, the PRD, or ordinary Hebrew usage in context as a possible dictation error. Do not build a decision on it.
- Ask **one batched clarification**: "I read X as Y; correct?" for every doubtful term, in one message, before acting. If the guess is obvious and the cost of being wrong is low, act and state the interpretation in the report.
- Messages that contain decisions are always checked this way.

### B5. Do not let the owner's question load grow
- Apply the question budget and the one-table rule from [all-roles.md](all-roles.md) sections 2 and 3 to every sub-session prompt.
- The coordinator passes the owner links and one table; it does not copy the content of sub-session reports into chat.
- Every reply ends with a single line "Waiting for you: Architect (n), QA (n), Product (n), UX (n)" (counts from each open-questions file's `Waiting for owner:` line, with links), or "nothing".

## Changelog
- 2026-12-16: First draft (owner checklist and session rules from the coordinator review).
- 2026-12-16: Decentralized questions model: Part A items 3, 6, 7 and B3 (no blanket default, approval echoed as a list, handled by the owning session) and B5 (per-file "Waiting for you") aligned.
- 2026-12-16: Owner rulings: free-language answers are valid (interpretation restated in the decision record); next-free-number rule covers Q-NNN and Q-UX-nn.
