# cflow: guidance for Claude sessions

Planning phase (no code yet): a household income/expense dashboard; the UI is Hebrew (RTL).

- Everything official is English only: docs, guidelines, code comments, commit messages, PR title/description (including the owner brief); only invented Hebrew test strings in test cases and fixtures are allowed. Chat may use Hebrew. CI enforces it; see `docs/guidelines/english-only.md`.
- Start from `docs/README.md` (index) and `docs/CONVENTIONS.md` (doc rules, including the sensitive-data rule: no real data).
- Role and working-style guidelines: `docs/guidelines/README.md`.
- Writing, changing or reviewing tests or test cases (any role): follow `docs/guidelines/lean-testing.md` (skill `lean-testing`; reviews by the agent `test-case-reviewer`).
- If you are the **coordinator** (you coordinate sub sessions/agents): read `docs/guidelines/coordinator.md` before acting.
- Every PR you open must carry an owner brief (English in the PR description, the owner's language in chat): `docs/guidelines/pr-owner-brief.md`.
- Critical topics: a PR that touches AUTH (sign-in, sessions, permissions, allow-list, re-confirmation), RULES (classification rules, matching, seeds, anything deciding how money is categorised) or HARNESS (CLAUDE.md, guidelines, CI and checks, scripts, settings, hooks, test selection, branch/merge rules, deploy controls) must start its description with a `## Critical topics` section before the brief: what exactly changed, why it matters, what the owner should verify; the brief level is never "No need to look". Tick the checklist in `docs/guidelines/pr-owner-brief.md` section 6. CI runs `scripts/check-critical-topics.py` on every PR.
- Decisions: `docs/decisions/log.md`. Open questions live with their owning role (one question, one file): `docs/architecture/open-questions.md`, `docs/qa/open-questions.md`, `docs/product/open-questions.md`, `docs/ux/open-questions.md`. Risks: `docs/risks.md`. See "Questions and risks" in `docs/CONVENTIONS.md`.
- Before committing docs: `scripts/check-docs-sensitive.sh` must print `ok`.
- Before committing anything: run `scripts/check-english-only.py`. If it finds Hebrew, stop and show the owner the findings in chat; never decide alone, never add the `hebrew-approved` label or allowlist words yourself.
- Git in cloud sessions: a clone made with `--depth 1` is single-branch, so pushing a NEW branch does not create `origin/<branch>` and the Stop hook then reports "N unpushed commit(s) and no remote branch" although the branch is on GitHub. Right after cloning run `git config remote.origin.fetch '+refs/heads/*:refs/remotes/origin/*'`; if you forgot, run `git fetch origin <branch>:refs/remotes/origin/<branch>`. Details: `docs/guidelines/all-roles.md` section 7. Never edit `~/.claude/stop-hook-git-check.sh`.

