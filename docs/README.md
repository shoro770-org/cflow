# cflow documentation

## Start here

1. Goal: `product/goal.md` (why this exists, for whom, non-goals)
2. PRD: `product/PRD.md` (what the product does, requirements, business rules)
3. Architecture overview: `architecture/overview.md` (current shape of the system)

Rules for writing and maintaining docs: [CONVENTIONS.md](CONVENTIONS.md). All docs are written in English.

## Index

| Doc | Purpose | Status | Last updated |
|-----|---------|--------|--------------|
| `product/goal.md` | Why, for whom, non-goals | planned | - |
| `product/PRD.md` | Living requirements, business rules, acceptance criteria | accepted | 2026-12-16 |
| `architecture/` | Architecture overview, data model, build plan, ID test vectors and the ADRs (see the rows below) | draft | 2026-12-16 |
| `architecture/overview.md` | Current system shape | draft | 2026-12-15 |
| `architecture/data-model.md` | Entities, fields, invariants | draft | 2026-12-15 |
| `architecture/build-plan.md` | Technical task sequencing aligned to M1-M9 | draft | 2026-12-15 |
| `architecture/id-test-vectors.md` | Fixed-ID test vectors and dedupe scenarios (synthetic) | draft | 2026-12-15 |
| `architecture/adr/` | One technical decision per file (`NNNN-slug.md`), 0001-0017 | draft | 2026-12-15 |
| `decisions/log.md` | Product/business-rule decisions (D-NNN), append-only | accepted | 2026-12-16 |
| `reference/glossary.md` | Hebrew terms, transliteration, English meaning | accepted | 2026-12-16 |
| `reference/import-formats.md` | Per-provider import structure, synthetic samples only | planned | - |
| `ux/` | UX overview, information architecture, screen specs, wireframes, visual direction, UX open questions | draft | 2026-12-16 |
| `qa/` | Test strategy, test cases, fixtures, acceptance plan, traceability, PRD testability review | draft | 2026-12-16 |
| `guidelines/` | Role and working-style guidelines for Claude sessions (coordinator accepted; all-roles, architect, QA, UX, owner-communication drafts) | accepted | 2026-12-16 |
| `milestones/` | One end-to-end slice per file (`Mn-slug.md`) | planned | - |
| `tracker/SCHEMA.md` | Contract for the tracker YAML (questions, risks, answer vocabulary, quick-answer block) | draft | 2026-12-16 |
| `tracker/questions.yaml`, `tracker/risks.yaml` | Source of truth for open questions (Q-NNN) and risks (R-NNN); edited by any role | draft | 2026-12-16 |
| `risks-and-questions.md` | GENERATED view of the tracker (do not edit; `python3 scripts/rq.py build`) | accepted | 2026-12-16 |
| `risks-and-questions.html` | GENERATED single-file answer page for the owner (do not edit) | accepted | 2026-12-16 |
| `risks-and-questions-archive.md` | Resolved, withdrawn and superseded questions, plus the QA/UX disposition (history) | accepted | 2026-12-16 |

Files are created only when they have real content.

## Sensitive data reminder

Never put credentials, account/card numbers, IDs, real names of family members,
or real transactions/balances/export files in docs or anywhere in this repo.
Use invented, obviously fake examples. Run `scripts/check-docs-sensitive.sh`
before committing docs.
