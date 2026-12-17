# cflow: guidance for Claude sessions

Planning phase (no code yet): a household income/expense dashboard; the UI is Hebrew (RTL).

- All documentation and guidelines are written in English.
- Start from `docs/README.md` (index) and `docs/CONVENTIONS.md` (doc rules, including the sensitive-data rule: no real data).
- Role and working-style guidelines: `docs/guidelines/README.md`.
- If you are the **coordinator** (you coordinate sub sessions/agents): read `docs/guidelines/coordinator.md` before acting.
- Every PR you open must carry an owner brief (English in the PR description, the owner's language in chat): `docs/guidelines/pr-owner-brief.md`.
- Decisions: `docs/decisions/log.md`. Open questions live with their owning role (one question, one file): `docs/architecture/open-questions.md`, `docs/qa/open-questions.md`, `docs/product/open-questions.md`, `docs/ux/open-questions.md`. Risks: `docs/risks.md`. See "Questions and risks" in `docs/CONVENTIONS.md`.
- Before committing docs: `scripts/check-docs-sensitive.sh` must print `ok`.
- Git in cloud sessions: a clone made with `--depth 1` is single-branch, so pushing a NEW branch does not create `origin/<branch>` and the Stop hook then reports "N unpushed commit(s) and no remote branch" although the branch is on GitHub. Right after cloning run `git config remote.origin.fetch '+refs/heads/*:refs/remotes/origin/*'`; if you forgot, run `git fetch origin <branch>:refs/remotes/origin/<branch>`. Details: `docs/guidelines/all-roles.md` section 7. Never edit `~/.claude/stop-hook-git-check.sh`.

