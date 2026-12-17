# Creating a new role
Status: accepted
Date: 2026-12-17
Owner: coordinator

How to add a new role (a kind of Claude session with its own working style) to cflow. Written after the first six roles were set up: the pain was that the owner had to tell every new session its role by hand, each time, by pointing it at a guideline document. The fix is a role guideline plus a slash skill that loads it. This guide collects what we learned so the next role costs minutes, not a conversation.

Shared rules for every role: [all-roles.md](all-roles.md). The coordinator decides whether the work needs a sub agent or a sub session: [coordinator.md](coordinator.md) section 3.

## 1. A role is two files, not a prompt

| Part | Path | Holds |
|------|------|-------|
| Guideline | `docs/guidelines/<role>.md` | The whole role definition: scope, do/don't rules with a short reason, files it owns, report format. The source of truth. |
| Skill | `.claude/skills/<role>/SKILL.md` | A thin loader: the owner types `/<role>` and the session reads CLAUDE.md, README, CONVENTIONS, `all-roles.md` and the guideline. No role rules here. |

- **Do:** put every rule in the guideline. If the skill and the guideline disagree, the guideline wins (say so in the skill).
- **Don't:** paste the guideline into the skill or into a prompt; two copies drift.
- **Don't:** ask the owner to define the role in chat each time. That was the original pain.

## 2. Decide first: is it a role?

- **Create a role** when the work repeats, needs a stable working style, and a human wants to talk to the session (see the sub-session rule in coordinator.md section 3).
- **Use a sub agent** for a one-off mechanical task: no role, no skill. Put it in the coordinator prompt template instead.
- **Check for overlap:** read [README.md](README.md) first; extend an existing role rather than add a near-duplicate.

## 3. Steps

1. Pick a short lowercase English name (it becomes the slash command and the file names).
2. Write `docs/guidelines/<role>.md` with the standard header (Status, Date, Owner), the sections below, and a changelog. Start with `Status: draft`; the coordinator sets `accepted` only after the owner confirms.
3. Create `.claude/skills/<role>/SKILL.md` by copying an existing skill (for example [qa](../../.claude/skills/qa/SKILL.md)). Change only the name, description, role title and guideline path.
4. If the role has its own commands or files, name them in the guideline, not in the skill.
5. Add a row to the table in [README.md](README.md) (this folder) and update the `guidelines/` row in [../README.md](../README.md).
6. Add the changelog line to every doc you touched; run `scripts/check-docs-sensitive.sh` (must print `ok`) and `scripts/check-english-only.py`.
7. Test it: open a **fresh session on the branch that contains the skill**, type `/<role>`, and check that it reports ready. Do not call the role done before this.
8. Commit and push. The skill and guideline are HARNESS files (see `scripts/critical-paths.txt`): a PR for them opens with a `## Critical topics` section ([pr-owner-brief.md](pr-owner-brief.md) section 6).

## 4. What a role guideline must contain

- **Scope:** what the role does and does not do; what it never decides alone.
- **Files:** what it reads and writes; where its open questions live (one file, per [all-roles.md](all-roles.md) section 3).
- **Model:** only if the role must run on a specific model (set `model:` in the skill header and state it in the guideline; example: [journal-keeper.md](journal-keeper.md)).
- **Output rules:** report format (5 lines plus a file path), language, commit and PR rules.
- **Escalation:** when it asks the owner, using the question budget of all-roles.md section 2. Checklist item for every new role guide: a "when blocked" rule that points to the BLOCKED message to the coordinator ([all-roles.md](all-roles.md) section 4), never to chat or to the final report, and does not contradict it.

## 5. Skill file rules

- Header: `name`, `description` (one line: "Start this session as the <role> ... Loads the role definition from docs/guidelines/<role>.md"), `disable-model-invocation: true` so only the owner starts it.
- Body: the numbered read list, the "guideline wins" sentence, and `$ARGUMENTS` for the owner's task. If no task is given, the session reports ready and waits.
- Skills live in the repository on a branch. A session started on a branch or checkout that lacks `.claude/skills/` will not offer the command. This is the first thing to check when `/<role>` is not recognised (open case: the owner reported skills not working in a fresh session; check `ls .claude/skills` and the branch before assuming a harness bug).

## 5b. Procedure skills and agents (not roles)

- A repeatable **procedure** that several roles follow (for example writing and reviewing tests) is a guideline plus a thin skill that any session may load by itself (no `disable-model-invocation`), not a role. Example: [lean-testing.md](lean-testing.md) and `.claude/skills/lean-testing/SKILL.md`.
- A **check that needs a clean context** (a review of a diff) is a sub agent in `.claude/agents/<name>.md`: frontmatter `name`, `description` (when to use it), `tools` (read-only tools for a reviewer); the body points to the guideline for the rules and says what to report. Example: `.claude/agents/test-case-reviewer.md`.
- The rules stay in the guideline in both cases; the skill or agent file only says what to read and what to return.

## 6. Journal and records

- When a new role or a notable working method is introduced, ask the owner whether to record it in the journal ([journal-keeper.md](journal-keeper.md)); the owner starts that entry.
- Decisions about the role go in `decisions/log.md` only after owner confirmation.

## Changelog
- 2026-12-17: First version (new-role guide: guideline plus skill, steps, checklist, testing in a fresh session).
- 2026-12-17: Accepted by the owner.
- 2026-12-17: Section 5b: procedure skills and sub agents for reviews (QA lead).
- 2026-12-17: Section 4: every new role guide must carry the BLOCKED rule (D-113).
