# GitHub workflow recommendations for many parallel agents
Status: draft
Date: 2026-12-18
Owner: coordinator

Portable recommendations for repository settings, branch and pull-request handling, and which steps to automate with deterministic scripts instead of an LLM. Written so the file can be copied to another project together with the other guideline files. Nothing here is specific to cflow except the short "Lessons from cflow" section at the end. It is a draft: the owner plans a deeper research pass (see `ideas.md`).

## 1. The problem

Several agents (builder, developer, architect) work in parallel and each opens many small pull requests. Every merge changes `main`, so each other open PR becomes "dirty" (behind or conflicting) and needs a rebase. Done by an LLM coordinator, this costs tokens, time and context for work that is mostly mechanical.

## 2. Check the platform facts first (do not assume)

- Read the real repository facts with the API before writing any rule: `gh api repos/<owner>/<repo> --jq '{private,visibility,owner:.owner.type,allow_auto_merge,allow_update_branch}'` and `gh api repos/<owner>/<repo>/rulesets`.
- Facts that decide the design (GitHub documentation, read 2026-12-18; re-check before relying on them):
  - **Public repository:** rulesets, branch protection and required status checks are available on the free plan, and standard Actions runners are free.
  - **Private repository on the free plan:** no required checks or branch protection, and Actions has a monthly allowance. Rules there are procedural only.
  - **Merge queue:** needs a public repository owned by an **organization** (or a paid plan on a private one). It is not available on a repository owned by a user account.
- Record the facts you rely on, with the date, in the ADR that uses them. A wrong assumption written into an ADR spreads to every later document.

## 3. Recommended repository settings

| Setting | Recommendation | Why |
|---------|----------------|-----|
| Repository owner | An organization, not a personal account (when a merge queue is wanted) | Unlocks the merge queue |
| Allow update branch | On | Adds an "Update branch" button on each PR; a clean PR is brought up to date in one click, no agent |
| Allow auto-merge | On | A PR merges by itself once the required checks pass and the owner approved |
| Automatically delete head branches | On | No stale branches to track |
| Merge method | One method only (squash recommended) | Linear history, one commit per PR, simple rebases |
| Ruleset on `main` | Require a PR, require status checks (selected tests and FULL), require the branch to be up to date, block force-push and deletion | Turns "merge only when green" from a procedure into a lock |
| Merge queue (organization) | On, with the same required checks; workflows must also trigger on `merge_group` | Each PR is tested against the latest `main` and merged in order, with no manual rebase |
| Required reviewer | The owner for critical topics (CODEOWNERS for AUTH, RULES, HARNESS paths) | Replaces a free-text rule with an enforced one |

A settings change is outward-facing. An agent may be blocked from making it (in cflow the cloud proxy refuses repository-settings writes), so the owner applies it in Settings, General, Pull Requests.

## 4. Reduce conflicts at the source

Most conflicts come from a small set of shared files that every PR touches.

- **Find the hotspots with data:** `git log --since="5 days ago" --name-only --pretty=format: | sort | uniq -c | sort -rn | head -20`. Re-run it at every milestone.
- **Append-only logs and lists** (decision log, changelogs, index tables): mark them `merge=union` in `.gitattributes` so two PRs that add different lines merge without a conflict. Check the result for duplicates.
- **Lockfiles** (`pnpm-lock.yaml`): never resolve by hand. On conflict take the base version and run the package manager to regenerate it; script this.
- **Generated indexes and traceability tables:** generate them with a script and do not edit them by hand in feature PRs; a generator run after the merge removes the conflict.
- **Shared registries** (decision log, index): one PR owner updates them (for example the coordinator), not every builder PR.
- **One owner per file area** and small PRs per slice; two agents should not edit the same file in the same week.
- **Order of work:** dependent PRs are built as a stack (each branch starts from the previous one, the PR targets the previous branch) or on an integration branch per milestone. State the merge order once, up front.
- Avoid long-lived branches: the longer a branch lives, the more it conflicts.

## 5. Deterministic scripts instead of LLM work

Rule of thumb: if the correct action can be written as a fixed rule and checked by exit code, it is a script; the LLM is called only when the script reports a case it cannot decide, and then it receives only that case.

| Task | Script behaviour | LLM only when |
|------|------------------|---------------|
| Rebase all open PRs | For each open PR: fetch, `git rebase origin/main`, run the cheap check, `push --force-with-lease`; skip PRs authored by others | A real conflict remains |
| Resolve lockfile and generated-file conflicts | Take base, regenerate, continue the rebase | Never |
| Which PRs are behind or dirty | `gh api repos/<o>/<r>/pulls` plus `mergeable_state`, print a table | Never |
| Suggested merge order | Topological sort of PR base/head and declared dependencies, tie-break by size | A cycle |
| Status file update (`docs/coordination/status.md` rows) | Generate PR and branch columns from `gh`, keep text columns | Writing the "next step" note |
| Selected tests per PR | Existing `pnpm select-tests` | Never |
| PR description skeleton | Generate the critical-topics section from `scripts/critical-paths.txt` and the diff | The owner brief wording |
| Label or ready-for-owner when checks pass | GitHub Actions | Never |
| Stale branch and merged-PR cleanup | `gh` loop, or the delete-head-branch setting | Never |
| Docs checks (English only, sensitive data, index current) | Existing check scripts in CI | Never |

Implemented so far: `pnpm pr-status` (`scripts/pr-status/`) covers the rows "Which PRs are behind or dirty" and "Suggested merge order". It is read-only: it prints one table (merge order, state, commits behind, size, dependencies from a stacked base branch or a "Depends on #N" line in the description) and exits 0, 1 (a cycle or a conflicting PR needs a decision) or 2 (error). `pnpm pr-rebase` covers "Rebase all open PRs" and the lockfile row: dry run by default, `--apply` rebases your own behind PRs in a temporary worktree and pushes with `--force-with-lease`; a conflict only in `pnpm-lock.yaml` is resolved by taking the base version and regenerating it, any other conflict aborts that PR and exits 1 with the one case. It skips main, forks and other authors' branches. The status-file, PR-skeleton and stale-branch rows are still open.

Design rules for such scripts:
- Dry run by default, `--apply` to act; print one short table, not logs.
- Never force-push without `--force-with-lease`, never touch another author's branch or `main`.
- Exit codes: 0 done, 1 needs a decision (print the single case), 2 error. The coordinator reads only the exit code and the table.
- Scripts live under `scripts/` and are a HARNESS change (owner review). Test them on a throwaway repository first.

## 6. Roles and cost

- The agent that opened a PR rebases it (or runs the script); the coordinator does not carry other sessions' rebases.
- The coordinator reads the table the script prints, not diffs or transcripts.
- Report merges in batches: merge a group of independent PRs, then rebase once, not after every merge.
- Prefer a merge queue over a rebase routine once the repository is organization-owned.

## 7. Checklist for a new project

1. Create the repository under an organization; decide public or private knowingly (section 2).
2. Turn on update branch, auto-merge, delete head branches, one merge method.
3. Add the ruleset on `main` and, with an organization, the merge queue; make workflows trigger on `merge_group`.
4. Add `.gitattributes` for append-only logs and the lockfile policy; add CODEOWNERS for critical paths.
5. Generate indexes instead of editing them; assign registry files to one owner.
6. Add the rebase and PR-status scripts (section 5) before the second agent starts.
7. Write the real facts and dates into the first ADR on CI and deployment.
8. Never hardcode the owner or organization name in guideline files; derive `<owner>/<repo>` from `git remote get-url origin` so a transfer does not break them.

## 8. Lessons from cflow (2026-12-18)

- The documents assumed a private repository on the free plan ("required checks cannot be enforced"); the repository was public, so the lock was available all along. Verify with the API before writing a platform rule.
- Conflict hotspots were `CLAUDE.md`, `pnpm-lock.yaml`, `package.json`, `ci.yml`, the entry points of the server, and the docs index, decision log, traceability and open-questions files.
- Merge queue required moving the repository from a user account to an organization.
- The cloud proxy refuses writes to repository settings, so settings changes are owner actions.

## Changelog
- 2026-12-18: First draft (settings, conflict hotspots, deterministic script candidates, new-project checklist, cflow lessons).
- 2026-12-20: Added `pnpm pr-status` (read-only table and merge order); other section 5 rows remain open.
- 2026-12-20: Added `pnpm pr-rebase` (rebase behind PRs, lockfile regeneration).
