# Ideas

Personal running list of development ideas, grouped by theme. Within a group, newest at the bottom.
Not a source of truth for builders. Ideas that get accepted move to the decision log or the PRD.
Rules for sessions that maintain this file: see `docs/guidelines/ideas-list.md`.

## Working with agents

| # | Idea | Added |
|---|------|-------|
| 3 | HOOKS: on every PR, surface the critical items (security, infrastructure changes, communication with third parties) so the owner knows where to focus. If nothing critical is found and the PR is a small technical change, say so explicitly. | 2026-12-16 |
| 5 | In the context of agent management: define which test cases get written and run, and when (at which stage/trigger), according to what was discussed in the podcast. | 2026-12-17 |
| 6 | Go through the podcast and write down all the important points from it. | 2026-12-17 |
| 16 | Deep research on branch and pull-request management for many parallel agents (merge order, stacked PRs, integration branches, merge queue after moving the repository to a GitHub organization, update-branch and auto-merge, deterministic scripts instead of LLM rebases, conflict hotspots such as indexes, logs and the lockfile). REMINDER: when the branch/PR instruction docs are defined (coordinator.md and builder.md), remind the owner to schedule this research. | 2026-12-18 |
| 17 | Move mechanical coordination work from the LLM to deterministic scripts: rebase all open PRs (LLM only on a real conflict), lockfile conflict resolution, table of behind/dirty PRs, suggested merge order, status.md rows from gh, critical-topics skeleton for PR descriptions, stale-branch cleanup. Full list: docs/guidelines/github-workflow-recommendations.md section 5. | 2026-12-18 |

## Release and documentation

| # | Idea | Added |
|---|------|-------|
| 1 | An agent that creates a tutorial video for every new release | 2026-12-16 |
| 2 | A release journal: which key features and bug fixes each version includes | 2026-12-16 |

## Product and technology

| # | Idea | Added |
|---|------|-------|
| 4 | All user-facing texts must be translatable: code contains only keys, and the texts live in managed Hebrew and English text files. Relevant to architecture and product. | 2026-12-16 |

## Code Factory (agent pipeline)

| # | Idea | Added |
|---|------|-------|
| 15 | FIRST TASK of the Code Factory, or even earlier: keep a record of costs, token consumption, model usage and similar, for debugging, logging and simply staying on top of things (knowing what everything costs). Lets us check afterwards what each feature cost, what we did right and what we did not. | 2026-12-17 |
| 7 | Automatic trigger: when a PRD is marked ready for action (not a draft), a coordinator is triggered automatically and carries out all the tasks. | 2026-12-17 |
| 8 | Document the code structure (services, components, DB, schemas, etc.) so agents can understand how to fit in correctly. Must come before the agent pipeline (#9): the architect and the developer read it first. Open: who updates this documentation after a change (architect, developer or a dedicated agent), at what stage, and whether it becomes a dependency or part of the Definition of Done. | 2026-12-17 |
| 9 | Agent pipeline, in order: (1) an agent that checks the produced document against the original requirement and finds gaps; for every gap it shows 3 answer options, the first being the recommended and most sensible one, for fast answers. Then architect, software tester, software developer, UI/UX and so on. Before starting a task, the architect and the developer check the documented code standardization to understand which areas they need to touch. | 2026-12-17 |
| 10 | Human checkpoint in the Code Factory stage, for technical questions and unclear matters. If there is no answer, the agent waits (no automatic continuation). | 2026-12-17 |
| 11 | Validation / Definition of Done agent in the loop: defines what proves a task was completed successfully, so it can be marked done and a PR opened. If validation fails, the loop runs again with a limited number of iterations (to avoid burning tokens and getting lost); the coordinator manages the loop and decides where to return (architect, developer or another step) according to the failure. When the iteration limit is reached, the loop stops and moves to a human checkpoint. Open: whether the limit is one per task or separate per return type. | 2026-12-17 |
| 12 | Code Factory end-to-end flow, to be planned and developed (extends #7-#11). Steps: (1) Intake: receive requirements such as a PRD, an epic or a Jira ticket. (2) Checkpoint 1: developer, PM and designer align on the requirements and validation. (3) Planning: the agent produces a technical spec and design. (4) Checkpoint 2: the developer approves the technical spec. (5) Implementation: the agent writes the code. (6) Validation and tests: end-to-end tests and bug-fix loops. (7) Multi-agent review: security, performance and code quality. (8) Open PR: the agent opens a PR to merge into the main codebase. (9) Checkpoint 3: final human review and merge approval. (10) Documentation and retrospective: run files, feedback journal and a summary of the process. Goal: make it automatic. A main manager agent moves the task from one step to the next and sends it back when needed. Additional agents challenge decisions and ideas to find problems early, but not on everything: only around important decisions, architecture and design. | 2026-12-17 |
| 13 | Develop end-to-end tests for some of the processes, mainly the central ones, as part of the workflow. | 2026-12-17 |
| 14 | Code Factory retrospective: needs planning for how we learn from the process, from the decisions and from user feedback, and how to document and embed what we learn. Possibly open a journal per ticket that collects feedback and lessons, for fast learning. | 2026-12-17 |
