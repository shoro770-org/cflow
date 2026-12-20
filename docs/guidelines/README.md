# Guidelines: roles and working style
Status: accepted
Date: 2026-12-16
Owner: coordinator

Index of "role definition and working style" documents for Claude sessions in this project. Each document defines how one role behaves. New documents are added to the table.

| Doc | Role / topic | Status | Last updated |
|-----|--------------|--------|--------------|
| [coordinator.md](coordinator.md) | coordinator: sub agent vs sub session, clean context, handoff, status file, prompt template | accepted | 2026-12-17 |
| [all-roles.md](all-roles.md) | Shared rules for every sub-session: question budget, reporting, no waiting, quality bar | draft | 2026-12-17 |
| [architect.md](architect.md) | software architect: what it decides vs asks, ADR discipline, testability | draft | 2026-12-17 |
| [qa.md](qa.md) | QA lead: PRD testability review, test cases, impact selection, data | draft | 2026-12-17 |
| [ux.md](ux.md) | UX/UI designer: options without flooding the owner, iteration, Hebrew RTL checklist | draft | 2026-12-17 |
| [owner-communication.md](owner-communication.md) | Owner checklist and the rules sessions follow on receiving the owner's messages | draft | 2026-12-16 |
| [pr-owner-brief.md](pr-owner-brief.md) | PR owner brief and critical topics (AUTH, RULES, HARNESS): what the owner should look at in a PR (English in the PR, owner's language in chat), critical areas incl. charity logic | accepted | 2026-12-17 |
| [english-only.md](english-only.md) | English-only rule for files, PRs and commits; the check, the allowlist, the owner's approval flow, making it a required check | accepted | 2026-12-17 |
| [ideas-list.md](ideas-list.md) | Idea Keeper: a session that keeps the owner's personal ideas list (grouping, sub-agents on haiku, own branch per change from `main`, merge on request) | accepted | 2026-12-17 |
| [journal-keeper.md](journal-keeper.md) | Journal Keeper: a session that records the owner's AI engineering achievements in `docs/journal.md` (always on Haiku; entry format, language, commits) | accepted | 2026-12-16 |
| [github-workflow-recommendations.md](github-workflow-recommendations.md) | GitHub settings, branch and PR handling for many parallel agents, deterministic scripts instead of LLM work, new-project checklist (portable) | draft | 2026-12-18 |
| [lean-testing.md](lean-testing.md) | Lean testing for every role: rubric for a case, one level per case, vector tables, journeys, absorbed IDs, checks, builder rules, review checklist (skill `lean-testing`, agent `test-case-reviewer`) | draft | 2026-12-17 |
| [builder.md](builder.md) | Builder (developer): reading order, one test per assigned case ID, small PRs per milestone slice, critical topics for builder work, when to stop and ask, final report (skill `builder`) | draft | 2026-12-17 |
| [human-checkpoints.md](human-checkpoints.md) | Human checkpoints: choose the recommended option; the eight triggers that stop work for the owner; what is not a checkpoint; how to stop; merge approval by a short owner reply | draft | 2026-12-20 |
| [new-role.md](new-role.md) | Creating a new role: guideline plus slash skill, steps, checklist, test in a fresh session | accepted | 2026-12-17 |

## Rules
- All documentation and guidelines are written in English.
- Structure and naming follow [../CONVENTIONS.md](../CONVENTIONS.md): lowercase English file names, header block, changelog.
- A new document: add a row to the table here and a row in [../README.md](../README.md).
- Do not duplicate product decisions or open questions here; they live in `decisions/log.md`, the per-role `open-questions.md` files and `risks.md` (see "Questions and risks" in [../CONVENTIONS.md](../CONVENTIONS.md)).

## Changelog
- 2026-12-16: First index (coordinator.md).
- 2026-12-16: Rewritten in English; added the language rule.
- 2026-12-16: Added all-roles, architect, qa, ux and owner-communication (drafts).
- 2026-12-16: coordinator.md extended (4.6, 4.7, answer sheet, question rules).
- 2026-12-16: Decentralized questions model: coordinator.md, all-roles.md and owner-communication.md updated (no central questions file, no archive).
- 2026-12-16: Added ideas-list.md (personal ideas list sessions).
- 2026-12-16: ideas-list.md role named Idea Keeper.
- 2026-12-16: Added pr-owner-brief.md (owner brief on every PR).
- 2026-12-16: ideas-list.md: guide read from `main`, ideas branch rules, single final report from sub-agents.
- 2026-12-16: Added journal-keeper.md (Journal Keeper role).
- 2026-12-17: Added english-only.md (English-only rule with an enforced check, D-087); pr-owner-brief.md: PR brief in English.
- 2026-12-17: pr-owner-brief.md: critical topics (AUTH, RULES, HARNESS) with a CI check.
- 2026-12-17: coordinator.md: status file for task/session tracking (4.8).
- 2026-12-17: ideas-list.md simplified: no fixed ideas branch and no no-merge rule; each change starts from `origin/main` on a new branch; PR and merge only on the owner's request, for `ideas.md` only.
- 2026-12-17: Added new-role.md (how to create a new role: guideline plus slash skill).
- 2026-12-17: new-role.md accepted.
- 2026-12-17: Added lean-testing.md (procedure loaded by the `lean-testing` skill; reviews by the `test-case-reviewer` agent in `.claude/agents/`).
- 2026-12-17: Added builder.md (Builder role) and the `builder` skill.
- 2026-12-17: BLOCKED-message rule added to coordinator, all-roles, role guides and new-role (D-113).
- 2026-12-18: Added github-workflow-recommendations.md; coordinator.md and builder.md use `<owner>` instead of a hardcoded repository owner.
- 2026-12-20: Added human-checkpoints.md (ideas-list item 10, D-117).
