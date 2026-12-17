# cflow: guidance for Claude sessions

Planning phase (no code yet): a household income/expense dashboard; the UI is Hebrew (RTL).

- Everything official is English only: docs, guidelines, code comments, commit messages, PR title/description (including the owner brief). Chat may use Hebrew. CI enforces it; see `docs/guidelines/english-only.md`.
- Start from `docs/README.md` (index) and `docs/CONVENTIONS.md` (doc rules, including the sensitive-data rule: no real data).
- Role and working-style guidelines: `docs/guidelines/README.md`.
- If you are the **coordinator** (you coordinate sub sessions/agents): read `docs/guidelines/coordinator.md` before acting.
- Every PR you open must carry an owner brief (English in the PR description, Hebrew in chat): `docs/guidelines/pr-owner-brief.md`.
- Decisions: `docs/decisions/log.md`. Open questions live with their owning role (one question, one file): `docs/architecture/open-questions.md`, `docs/qa/open-questions.md`, `docs/product/open-questions.md`, `docs/ux/open-questions.md`. Risks: `docs/risks.md`. See "Questions and risks" in `docs/CONVENTIONS.md`.
- Before committing docs: `scripts/check-docs-sensitive.sh` must print `ok`.
- Before committing anything: run `scripts/check-english-only.py`. If it finds Hebrew, stop and show the owner the findings in chat; never decide alone, never add the `hebrew-approved` label or allowlist words yourself.
