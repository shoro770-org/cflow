# cflow documentation

## Start here

1. Goal: `product/goal.md` (why this exists, for whom, non-goals)
2. First usable version: `product/mvp.md`
3. PRD: `product/PRD.md` (what the product does, requirements, business rules)
4. Architecture overview: `architecture/overview.md` (current shape of the system)

Rules for writing and maintaining docs: [CONVENTIONS.md](CONVENTIONS.md). All docs are written in English.

## Index

| Doc | Purpose | Status | Last updated |
|-----|---------|--------|--------------|
| `product/goal.md` | Why, for whom, non-goals | draft | 2026-12-24 |
| `product/mvp.md` | First usable cut for the household: milestone in/after decisions, cut options (D-112) | accepted | 2026-12-24 |
| `product/PRD.md` | Living requirements, business rules, acceptance criteria | accepted | 2026-12-24 |
| `architecture/` | Architecture overview, data model, build plan, ID test vectors and the ADRs (see the rows below) | accepted | 2026-12-17 |
| `architecture/overview.md` | Current system shape | accepted | 2026-12-16 |
| `architecture/data-model.md` | Entities, fields, invariants | accepted | 2026-12-16 |
| `architecture/build-plan.md` | Technical task sequencing aligned to M1-M9 | accepted | 2026-12-17 |
| `architecture/id-test-vectors.md` | Fixed-ID test vectors and dedupe scenarios (synthetic) | accepted | 2026-12-16 |
| `reference/import-formats.md` | Per-provider import structure (Isracard, Max), invented examples | draft | 2026-12-16 |
| `architecture/phase-closure.md` | Architect phase exit criteria, what is met, hand-off to the next phase | accepted | 2026-12-17 |
| `architecture/migration-spec.md` | Migration specification skeleton (2026 history, mapping, reconciliation, compatibility check) | accepted | 2026-12-17 |
| `architecture/code-area-map.md` | Code paths to test areas, for test impact selection | accepted | 2026-12-16 |
| `architecture/adr/` | One technical decision per file (`NNNN-slug.md`), 0001-0023 (all accepted, D-101, D-136) | accepted | 2026-12-22 |
| `decisions/log.md` | Product/business-rule decisions (D-NNN), append-only | accepted | 2026-12-16 |
| `reference/glossary.md` | Hebrew terms, transliteration, English meaning (exempt from the English-only check) | accepted | 2026-12-17 |
| `reference/hebrew-allowlist.txt` | Hebrew words allowed in English-only files (owner decides additions) | accepted | 2026-12-17 |
| `ux/` | UX overview, information architecture, screen specs, wireframes, visual direction | draft | 2026-12-16 |
| `ux/style-direction-review.md` | Visual-direction choice: component set, four directions compared, owner questions (mockups in `ux/style-directions/`) | draft | 2026-12-17 |
| `qa/` | Test strategy, test cases, fixtures, acceptance plan, traceability (Hebrew test strings allowed in test cases and fixtures, D-103) | draft | 2026-12-17 |
| `guidelines/` | Role and working-style guidelines for Claude sessions (coordinator, ideas-list, journal-keeper, new-role, pr-owner-brief and english-only accepted; all-roles, architect, builder, QA, UX, owner-communication, lean-testing, github-workflow-recommendations, human-checkpoints drafts) | accepted | 2026-12-20 |
| `operations/runbook.md` | Deploy, rollback, Google sign-in set-up and the gate record (owner inputs) | draft | 2026-12-24 |
| `operations/cost-tracking.md` | How token and cost use is recorded per task (usage ledger, script, rules) | draft | 2026-12-20 |
| `operations/migration-log.md` | Finding a failed attempt at the history migration in the log of the host, and what each line means | accepted | 2026-12-24 |
| `runbooks/restore.md` | Restore from an off-site backup and the restore drill | draft | 2026-12-17 |
| `milestones/` | One end-to-end slice per file (`Mn-slug.md`), index with dependency order in `milestones/README.md` | draft | 2026-12-24 |
| `coordination/status.md` | Coordinator's live status and handoff: milestone status, stop points, open decisions, resume order (edited only by the coordinator) | accepted | 2026-12-24 |
| `journal.md` | Personal AI engineering journal: pain, solution, how, when | draft | 2026-12-16 |
| `risks.md` | Risk register (R-NNN): status, mitigation, next action; not owner-answered | draft | 2026-12-24 |
| `architecture/open-questions.md` | Architect's open questions for the owner (Q-NNN); three open (Q-091..Q-093) | draft | 2026-12-17 |
| `qa/lean-testing-research.md` | Lean test suite: rubric, budgets, agent rules, E2E scope (D-089 to D-093) | draft | 2026-12-17 |
| `qa/open-questions.md` | QA's open questions for the owner (Q-NNN) | draft | 2026-12-16 |
| `product/open-questions.md` | Product open questions for the owner (Q-NNN) | draft | 2026-12-17 |
| `ux/open-questions.md` | UX open questions for the owner (Q-NNN, Q-UX-NN) | draft | 2026-12-16 |

Files are created only when they have real content.

## Sensitive data reminder

Never put credentials, account/card numbers, IDs, real names of family members,
or real transactions/balances/export files in docs or anywhere in this repo.
Use invented, obviously fake examples. Run `scripts/check-docs-sensitive.sh`
before committing docs, and `scripts/check-english-only.py` before committing anything
(official files, comments, commits and PRs are English only; see `guidelines/english-only.md`).
