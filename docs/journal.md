# AI engineering journal
Status: draft
Date: 2026-12-17
Owner: owner

A personal log of achievements and progress in AI engineering. Each entry records the pain, the solution, how it was done, and when. Starts simple; the format can grow later. Maintained by the Journal Keeper role: [guidelines/journal-keeper.md](guidelines/journal-keeper.md).

## Entry format

- **When**: date.
- **Pain**: what was going wrong or costing time.
- **Solution**: what fixes it, in one or two lines.
- **How**: how it was implemented.

## Entries (newest last)

### 1. Language enforcement hook for official documents
- **When**: 2026-12-16
- **Pain**: Official documents, documentation, guidelines and PR summaries must be in English, but sessions drifted into the owner's language (Hebrew).
- **Solution**: A hook that enforces English for those artifacts, while leaving the final call to the owner.
- **How**:
  - The hook detects a violation and shows it to the owner, who chooses to enforce or allow.
  - An allowlist of permitted words is exempt from enforcement (for example product terms that stay in Hebrew).

### 2. Owner brief on every PR
- **When**: 2026-12-16
- **Pain**: Valuable time was spent reviewing PRs that had nothing critical to look at.
- **Solution**: Every PR carries an owner brief that says whether anything needs the owner's attention, and what.
- **How**:
  - The brief is short, and the verdict (none / worth a look / must look) is the first line.
  - Critical areas, format and language rules are defined in [guidelines/pr-owner-brief.md](guidelines/pr-owner-brief.md).

### 3. Role setup as slash skills
- **When**: 2026-12-17
- **Pain**: Every new session needed the owner to define its role by pointing it at a guideline document each time.
- **Solution**: Each role is a slash skill (/qa, /coordinator, ...) that loads its guideline.
- **How**:
  - A thin skill in `.claude/skills/<role>/SKILL.md` reads the shared rules and the role guideline.
  - The guideline in `docs/guidelines/` stays the single source of truth.

### 4. Guide for creating a new role
- **When**: 2026-12-17
- **Pain**: Creating a role showed the same needs each time (guideline, skill, index, test), so the steps were rediscovered.
- **Solution**: A guide that gathers what was learned.
- **How**:
  - [guidelines/new-role.md](guidelines/new-role.md) covers the guideline and the skill, the steps, a checklist, and a test.
  - The test runs in a fresh session on the branch that has the skill.

### 5. Balanced test writing for QA
- **When**: 2026-12-17
- **Pain**: QA test cases ballooned and slowed the process.
- **Solution**: The owner researched the right balance for agent-written test cases and E2E tests, and applied the conclusions.
- **How**:
  - Duplicate tests add no confidence; they slow the work and burn CI minutes.
  - Every test must cite a requirement, decision, risk or bug, catch a failure no other test catches, and run at one level only (the cheapest that proves it).
  - About 500 test cases were merged into about 240 tables of examples.
  - About 20 browser user journeys prove the on-screen numbers against an independent calculation.

## Changelog
- 2026-12-16: First version with two entries.
- 2026-12-16: Linked the Journal Keeper guide.
- 2026-12-17: Added entries 3 to 5 (role slash skills, new-role guide, balanced QA tests).
