# PR owner brief
Status: accepted
Date: 2026-12-17
Owner: coordinator

Every session that opens a pull request attaches an **owner brief**: a short note that tells the owner what, if anything, deserves their own attention. The owner does not review technical or routine details; evaluation, tests, review and validation are done by the agents. The brief points the owner at what matters and says plainly when nothing does.

## 1. Language and where it appears

- This guide is in English (repo rule).
- **In the PR: always English.** The brief goes in the PR description under the heading `## Owner brief`, whatever language the owner writes in. CI enforces it ([english-only.md](english-only.md)); there is no exception for the brief.
- **In chat: the owner's language.** Give the same brief in the language the owner is currently writing in (Hebrew if they write Hebrew, English if they write English), in short form, with a link to the PR. It carries the same attention level and the same items as the PR; do not add or drop content.
- Hebrew product terms follow [../reference/glossary.md](../reference/glossary.md). No real data (see [../CONVENTIONS.md](../CONVENTIONS.md)).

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

0. **Before the level, the critical topics** (section 6), when the PR touches AUTH, RULES or HARNESS.
1. **First line: the attention level**, one of (in a Hebrew chat use the Hebrew labels in the glossary, section "PR owner brief levels"):
   - `No need to look`: nothing critical or important in this PR.
   - `Worth a look`: important items exist, none blocking.
   - `Must look`: the owner's decision or approval is needed, or the risk is high.
2. **Items**, at most 5, sorted by severity. For each item:
   - **What changed**, one sentence.
   - **Why it matters**, one sentence.
   - **Where to look**, file and lines, or the PR section.
   - **Risk and what the owner is asked**, if anything.
3. If more than 5 items qualify, keep the 5 most severe and add one line: "N more items, see `<place>`".
4. **A simple PR** gets the first line plus one sentence of reason, for example: `No need to look: documentation-only change, no behavior change.` This is a statement that the check was done, so it is never skipped.

## 5. Rules

- The brief states facts about the diff. Do not claim that checks passed unless they ran; say which were not run.
- Do not hide a critical item under a lower level to keep the owner relaxed. When unsure between two levels, choose the higher one.
- Opening and merging a PR still follows the owner's request; this guide only defines the brief.

## 6. Critical topics (standing owner rule)

Three topics always need a human owner's eye, even when the diff looks small:

| Area | Covers |
|------|--------|
| **AUTH** | authentication, sign-in, sessions, permissions, the allow-list, re-confirmation with Google, anything in ADR 0004, 0005 or 0022 |
| **RULES** | classification rules, rule matching, rule seeds and the migration of rules, anything that decides how money is categorised |
| **HARNESS** | anything that enforces or steers how sessions and CI behave: `CLAUDE.md`, `docs/guidelines/**`, CI workflows and required checks, the check scripts (sensitive-data, English-only, critical-topics), permission settings, hooks, test-selection config, branch and merge rules, deploy controls |

The path patterns are in `scripts/critical-paths.txt` (changing them is itself a HARNESS change).

**What the PR author does.** When the PR touches any of the three:
1. The PR description starts with a `## Critical topics` section, **before** `## Owner brief` (the template in `.github/pull_request_template.md` has it).
2. The section has one line per touched area, ticked, saying **what exactly changed, why it matters, and what the owner should verify**.
3. The attention level of the brief is `Must look` or `Worth a look`; `No need to look` is not allowed. Lowering a critical topic to routine is the failure this rule exists to stop (section 5 applies).
4. If none of the three is touched, write `None of AUTH, RULES, HARNESS is touched.` (the section is optional then, the line is the explicit statement).

Checklist for the author, tick before opening the PR:
- [ ] Did I change sign-in, sessions, permissions, the allow-list or re-confirmation (AUTH)?
- [ ] Did I change classification rules, matching, seeds or rule migration (RULES)?
- [ ] Did I change `CLAUDE.md`, a guideline, CI, a check script, a setting, a hook, test selection, branch or merge rules, or a deploy control (HARNESS)?
- [ ] For every yes: one line with what changed, why it matters, what the owner should verify.
- [ ] The level is not `No need to look`.

**Enforcement.** `scripts/check-critical-topics.py`, run by `.github/workflows/critical-topics.yml` ("Critical-topics check"), fails a PR that touches a path of `scripts/critical-paths.txt` and lacks the section, lacks a line for a touched area, puts the section after the brief, or has `No need to look` as the level (first line of the brief). The script and the path list are read from the base branch, so a PR cannot weaken them for itself. The check is only as strong as its path list: a change outside the listed paths that still affects one of the three topics is the author's duty to declare. In chat the same items are given in the owner's language, first.

## Changelog
- 2026-12-16: Brief in the PR is always English; in chat it follows the owner's language.
- 2026-12-16: First version (owner brief in Hebrew, in the PR and in chat; charity logic added to the critical areas).
- 2026-12-17: PR description brief is now English (enforced by CI, D-087); the chat brief stays Hebrew.
- 2026-12-17: Section 6, critical topics (AUTH, RULES, HARNESS): mandatory section before the brief, author checklist, CI check `Critical-topics check`.
