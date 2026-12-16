# AI engineering journal
Status: draft
Date: 2026-12-16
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

## Changelog
- 2026-12-16: First version with two entries.
- 2026-12-16: Linked the Journal Keeper guide.
