# Documentation conventions

Status: accepted
Date: 2026-12-15
Owner: coordinator

Lean documentation rules for a small family project. Only create a file when it has real content.

## Folder tree

```
docs/
  README.md                    index
  CONVENTIONS.md               this file
  product/
    goal.md
    PRD.md
  architecture/
    overview.md
    adr/NNNN-slug.md
  decisions/
    log.md
  reference/
    glossary.md
    import-formats.md
  milestones/
    Mn-slug.md
  tracker/
    SCHEMA.md                  contract for the tracker YAML files
    questions.yaml             open questions (source of truth)
    risks.yaml                 risks (source of truth)
  risks-and-questions.md       GENERATED view of the tracker (never edit by hand)
  risks-and-questions.html     GENERATED answer page for the owner (never edit by hand)
  risks-and-questions-archive.md   resolved/withdrawn/superseded questions (history)
```

## Document types

| Type | Content | Change behavior |
|------|---------|-----------------|
| Goal | Why, for whom, non-goals | Rarely changes |
| PRD | Requirements with stable IDs (`FR-AREA-NN`), business rules, acceptance criteria, V1 vs later | Living |
| Architecture overview | Current shape of the system | Living; always describes the present |
| ADR | One technical decision: context, options, decision, why, consequences, optional critical question | Immutable once accepted |
| Decision log | Product/business-rule decisions, `D-NNN`, 4-8 lines each | Append-only |
| Glossary | Hebrew term, transliteration, English meaning, where used | Living |
| Import-format notes | Per provider, structure only, synthetic samples | Living |
| Milestone plan | One end-to-end slice: goal, scope, tasks, done criteria, outcome notes | Outcome notes filled after the milestone |
| Risks and questions | `Q-NNN`, `R-NNN`, each with owner and what it blocks; open items only. Source is YAML in `docs/tracker/` (schema in `tracker/SCHEMA.md`); `risks-and-questions.md` and `.html` are generated views; the owner answers on the HTML page | Living (edit the YAML, regenerate) |
| Questions archive | Resolved, withdrawn or superseded `Q-NNN` entries, moved unedited, IDs unchanged | Append-only |

## Where things go

- What the product does, or a business rule: PRD (plus the decision log if it was a real choice).
- How / with what we build: ADR, and update the overview.
- Meaning of a Hebrew term: glossary.
- Unsure: decision log; promote to an ADR only if it is technical and costly to reverse.

## Generated files

- `docs/risks-and-questions.md` and `docs/risks-and-questions.html` are generated from `docs/tracker/*.yaml` by `python3 scripts/rq.py build`. Never edit them by hand.
- Add or change an item in the YAML, run `python3 scripts/rq.py build`, and commit the YAML and the regenerated views together. `python3 scripts/rq.py build --check` must pass.

## Language

All documentation and guidelines are written in English (Hebrew product terms are explained in the glossary). Chat with the owner may use another language; files in the repo do not.

## Naming

- Lowercase, hyphenated English file names.
- ADRs: `NNNN-slug.md`, sequential, numbers never reused.
- Decisions `D-NNN`; milestones `M1`, `M2`, ...; questions `Q-NNN`; risks `R-NNN`.
- Requirement IDs are stable and never renumbered (retire instead).

## Header block and lifecycle

Every doc starts with:

```
Status: draft | accepted | superseded | rejected
Date: YYYY-MM-DD
Owner: <role, not a personal name>
```

- Living docs carry a **Changelog** at the bottom: one dated line per change, with the reason.
- Lifecycle: `draft` -> `accepted` (the owner approved) -> `superseded`. `rejected` is for considered-and-declined proposals worth remembering.
- Only accepted content is a source of truth for builders.

## Superseding, never deleting

- Make a new decision with a new number stating `Supersedes: <id>`.
- The old item gets `Status: superseded` and `Superseded by: <id>`; its body is not edited.
- Update the PRD / overview and add a changelog line.
- Fix only typos and links in place.

Record only final decisions, plus the answer to a critical question when it genuinely shaped the decision. Not brainstorming, not every Q&A.

## Roles

- **Coordinator**: keeps the index current and keeps the risks/questions tracker (`docs/tracker/*.yaml`) and its generated views current, applies the owner's answers and archives resolved questions; confirms with the owner that something is final before it becomes accepted.
- **Planner sessions**: write drafts and propose log entries.
- **Builder sessions**: read only accepted docs; stop and report if reality diverges (fix the doc first, then the code); after a milestone, fill outcome notes and update the overview and ADRs.
- **Owner**: has the final say.

## Consistency with code

- A change that alters behavior, structure or a format updates the matching doc in the same commit.
- If code and an accepted doc disagree, treat it as a bug in one of them and decide which is right.
- At each milestone close, skim the overview, PRD changelog and open questions for staleness.

## Sensitive data rule

Docs and the repository must NEVER contain:

- Credentials, tokens, API keys, session cookies, or anything that gives access to a bank or card account.
- Bank account numbers, card numbers (even partial), or IDs.
- Personal names or details of family members or other people (use "owner" and "spouse").
- Real transactions, balances, amounts, merchants tied to real spending, or real export files, including pasted samples.

Real categories, rules, flags and settings are user data kept in the app, not in the repo. Docs describe structure and rationale with invented, obviously fake examples.

If something sensitive lands in a doc by accident, remove it and treat it as exposed: rewrite history if it was pushed; rotate it if it was a credential.

### Pre-commit checklist

- [ ] Run `scripts/check-docs-sensitive.sh` (flags 9+ digit sequences and secret-like strings in `docs/`; must print `ok`).
- [ ] If `docs/tracker/` files changed: `python3 scripts/rq.py check` and `python3 scripts/rq.py build --check` pass (generated views are up to date).
- [ ] Header block present; changelog line added for living docs.
- [ ] Matching docs updated for any behavior/structure/format change.

## Templates

### PRD skeleton

```
# <Product> PRD
Status: draft
Date: YYYY-MM-DD
Owner: <role>

## 1 Summary and goal
## 2 Users and usage
## 3 Scope: V1 / Later / Non-goals
## 4 Functional requirements        (FR-AREA-NN)
## 5 Business rules
## 6 Non-functional requirements
## 7 Data and sources overview
## 8 Milestone outline
## 9 Open questions and risks

## Changelog
- YYYY-MM-DD: <change> (<reason>)
```

### ADR template (`architecture/adr/NNNN-slug.md`)

```
# NNNN <Title>
Status: draft | accepted | superseded | rejected
Date: YYYY-MM-DD
Owner: <role>
Supersedes: <id, optional>
Superseded by: <id, only when superseded>

## Context
## Options considered
## Decision
## Why
## Consequences
## Critical question (optional)
Question, and the owner's answer, if it shaped the decision.
```

### Decision-log entry (`decisions/log.md`)

```
## D-NNN <Short title>
Status: accepted
Date: YYYY-MM-DD
Area: <e.g. categorization, ma'aser, import>
Decision: <one or two lines>
Critical question: <optional>
Owner's answer: <optional>
Rationale / consequences: <1-3 lines>
```

### Milestone template (`milestones/Mn-slug.md`)

```
# Mn <Title>
Status: draft | accepted
Date: YYYY-MM-DD
Owner: <role>

## Goal
One end-to-end slice, in a sentence or two.
## Scope
In / out.
## Tasks
- [ ] ...
## Done criteria
- ...
## Outcome notes
(Filled after the milestone: what shipped, what diverged, follow-ups.)
```
