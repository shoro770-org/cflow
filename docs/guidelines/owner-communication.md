# Owner communication
Status: draft
Date: 2026-12-16
Owner: coordinator

How the owner and Claude sessions talk to each other so that decisions are correct, cheap to process and recorded. Part A is a checklist for the owner. Part B is the rules a session follows when it receives the owner's message. The two are paired: Part A reduces the load, Part B catches what still slips through.

Source: a review of the coordinator session (2026-12-16) that found where messages and decisions created overhead.

## Part A. For the owner (checklist before sending)

1. **One topic, or labeled topics.** Start each topic with its target: `Architect: ...`, `QA: ...`, `UX: ...`, `Coordinator: ...`. A message with several topics is fine if each is labeled and numbered.
2. **Finish reading, then send one numbered message.** Refer to items by their ID (`Q-056`, `D-043`, "question 32"). If you must send something early, mark it `PARTIAL, do not act yet` and send `FINAL` when done. A later message replaces an earlier one only if it says so.
3. **Approve by exception, with a list.** Prefer "I approve all the recommended defaults except 3, 7 and 9". Avoid "anything I did not mention is approved". The answer page supports this directly ("OK all eligible except ..."; eligible = items marked `bulk_ok`). Sessions will echo back the list of what was approved (section B3).
4. **Re-read dictated messages once**, especially when they contain decisions. Dictation errors turn into wrong decisions or clarification rounds. If you cannot re-read, mark the message `DICTATED`; sessions will confirm every unusual term before acting.
5. **Give criteria with open requests.** "Define it yourself" is good for a first draft. For anything after that, say what to compare on and how many open questions you are willing to receive (for example "one comparison table, at most 5 questions").
6. **Answer in the question file**, not in chat, when there is one. Put the answer in the `Answer` column.
7. **Check what is waiting for you** (sessions in "waiting for you" state) at least a few times a day. The coordinator lists them at the end of each reply.

## Part B. Rules for sessions receiving the owner's message

### B1. Route, do not relay
- The coordinator splits a mixed message by target session, sends each part to its owner, and replies with **one line** per target (`Architect: items 1-3; QA: 4`). The owner can correct a misrouting immediately.
- Do not paraphrase the owner's text when forwarding; quote the relevant part with its ID.

### B2. Partial and evolving feedback
- If the owner says they are mid-reading, or marks a message `PARTIAL`, acknowledge in one line and **do not act or forward**. Act when `FINAL` arrives, or when the owner clearly finished.
- When several messages overlap or correct each other, build one consolidated list (latest wins), show it as a numbered table, and ask for confirmation only if two messages truly conflict.

### B3. Blanket approvals
- "Everything I did not mention is approved" is accepted only for items that carry a recommended default, and **never** for questions that have no default or for decisions that are costly to reverse.
- Before items become `accepted`, the coordinator echoes them once: "Approved by your blanket approval: <ID list>. Exceptions: <ID list>". It then records each as a decision with the basis noted (`Basis: owner, explicit` or `Basis: owner, blanket approval of <date>`).
- Items the owner discussed individually are `explicit`.

### B4. Dictation and unclear terms
- Treat a word that is not in the glossary, the PRD, or ordinary Hebrew usage in context as a possible dictation error. Do not build a decision on it.
- Ask **one batched clarification**: "I read X as Y; correct?" for every doubtful term, in one message, before acting. If the guess is obvious and the cost of being wrong is low, act and state the interpretation in the report.
- Messages that contain decisions are always checked this way.

### B5. Do not let the owner's question load grow
- Apply the question budget and the one-table rule from [all-roles.md](all-roles.md) sections 2 and 3 to every sub-session prompt.
- The coordinator passes the owner links and one table; it does not copy the content of sub-session reports into chat.
- Every reply ends with a single line "Waiting for you: ..." listing sessions or questions blocked on the owner (or "nothing").

## Changelog
- 2026-12-16: First draft (owner checklist and session rules from the coordinator review).
