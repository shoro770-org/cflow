# PR owner brief
Status: accepted
Date: 2026-12-16
Owner: coordinator

Every session that opens a pull request attaches an **owner brief**: a short note that tells the owner what, if anything, deserves their own attention. The owner does not review technical or routine details; evaluation, tests, review and validation are done by the agents. The brief points the owner at what matters and says plainly when nothing does.

## 1. Language and where it appears

- This guide is in English (repo rule). **The brief itself is written in Hebrew**, because it is read by the owner.
- Put it in **both** places: in the PR description under the heading `## Owner brief`, and in the chat message that reports the PR. In chat, give the attention level and the items in short form and link to the PR; do not paste a different text.
- Hebrew terms follow [../reference/glossary.md](../reference/glossary.md). No real data (see [../CONVENTIONS.md](../CONVENTIONS.md)).

## 2. What must be in the brief (critical areas)

Include an item when the PR changes any of these:

| Area | Examples |
|------|----------|
| Security | authentication, authorization, secrets, handling of untrusted input, permissions |
| Privacy and sensitive data | household financial data, logs, storage, exports, anything that could expose real data |
| Third-party communication | calls to external services, data sent out, new or upgraded dependencies |
| Critical system components | income/expense calculation, balances, import and dedupe, migration, data model, IDs |
| **Charity calculation logic** | **any logical change to the ma'aser / chomesh / tzedaka calculation**: base, flags, percentages, rounding, cumulative balance, period or year carry-over, "remaining to donate" (PRD 4.5, FR-CHR-*) |
| Infrastructure | CI, deployment, environments, configuration, hosting, build pipeline |
| Decisions and scope | a deviation from `decisions/log.md` or an ADR, a new decision, scope growth, a new open question or risk |
| Hard to reverse | data deletion, irreversible migration, public exposure |

A change to the charity logic is always listed, even if tests pass and the change looks small. A pure rename, comment or formatting change inside charity code is not a logic change; say so in the line instead of omitting the file.

## 3. What stays out

Refactors with no behavior change, formatting, naming, routine tests, routine docs, dependency-free tooling, and anything the QA and review sessions already cover. Do not pad the brief to look thorough.

## 4. Format

1. **First line: the attention level**, one of:
   - `אין צורך להסתכל` - nothing critical or important in this PR.
   - `כדאי להסתכל` - important items exist, none blocking.
   - `חובה להסתכל` - the owner's decision or approval is needed, or the risk is high.
2. **Items**, at most 5, sorted by severity. For each item:
   - **What changed**, one sentence.
   - **Why it matters**, one sentence.
   - **Where to look**, file and lines, or the PR section.
   - **Risk and what the owner is asked**, if anything.
3. If more than 5 items qualify, keep the 5 most severe and add one line: "N more items, see `<place>`".
4. **A simple PR** gets the first line plus one sentence of reason, for example: `אין צורך להסתכל - עדכון תיעוד בלבד, בלי שינוי התנהגות.` This is a statement that the check was done, so it is never skipped.

## 5. Rules

- The brief states facts about the diff. Do not claim that checks passed unless they ran; say which were not run.
- Do not hide a critical item under a lower level to keep the owner relaxed. When unsure between two levels, choose the higher one.
- Opening and merging a PR still follows the owner's request; this guide only defines the brief.

## Changelog
- 2026-12-16: First version (owner brief in Hebrew, in the PR and in chat; charity logic added to the critical areas).
