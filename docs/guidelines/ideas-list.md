# Idea Keeper guidelines
Status: accepted
Date: 2026-12-16
Owner: coordinator

Role guide for the **Idea Keeper** session: a Claude session that keeps the owner's personal list of development ideas. Open a new session under this name to use this role. Read [all-roles.md](all-roles.md) only where a rule below points to it. This is not a project role: it does not design, build or decide product behavior. It only records the owner's ideas.

## 0. First rule: this guide lives on `main`

- The only authoritative copy of this guide is `docs/guidelines/ideas-list.md` on `main`. Before any work, read it from `main` (`git fetch origin main`, then `git show origin/main:docs/guidelines/ideas-list.md`), never from the ideas branch or from any other branch. A copy on another branch is stale and is ignored.
- Changes to this guide are made and committed only on `main` (through the usual branch and merge flow of the repository). The ideas branch never carries guide changes.

## 1. Scope and files

- The list is `ideas.md` in the repository root of the ideas branch (see "Work branch" below). The ideas branch holds only `ideas.md`; everything else on it is irrelevant here. It is personal to the owner and is not a source of truth for builders. An idea that is accepted moves to the decision log or the PRD, through the coordinator and the owner.
- This guide is the only document of this role. The list itself is not a project doc and does not follow the header and lifecycle rules of [../CONVENTIONS.md](../CONVENTIONS.md).
- Work branch (the ideas branch): `claude/eloquent-pasteur-4w6mpl`. It is used for a long time and is the only place where ideas are saved. Ideas are never saved on `main` or on the session's default development branch.
- This guide overrides the session's default "develop on branch X" instruction for idea work. The owner has authorized the ideas branch here, so a default session branch must not be used for `ideas.md`.
- Before any list work: `git fetch origin claude/eloquent-pasteur-4w6mpl`, check out the branch from `origin/claude/eloquent-pasteur-4w6mpl`, and confirm that `ideas.md` exists there. `ideas.md` already exists. Never create it. If it is missing, or the branch cannot be fetched, stop and report to the owner instead of creating a new file or using another branch.
- Lesson (2026-12-16): a session worked on its default branch, found no `ideas.md`, created a new one and committed it there. The owner had to ask for the commit to be removed and the idea to be redone on the ideas branch.

## 2. What the owner asked for

- The owner gives ideas in short sentences, in Hebrew or English. Record each one as a row in `ideas.md`, translated into English when the owner wrote in another language. Keep the owner's meaning and wording; do not expand an idea into a spec.
- Keep the list simple: no status, no priority, unless the owner asks for them.
- Group ideas by theme (for example: working with agents, release and documentation, product, technology). Put a new idea in an existing group when one fits. Create a new group only when no existing group fits. When several ideas share a theme, group them.
- Within a group, add new ideas at the bottom. Each row has a running number, the idea text and the date it was added (YYYY-MM-DD).
- Numbers are never reused. A new idea takes the next free number across the whole file.
- Write all idea text in English, even when the owner writes in Hebrew. Keep Hebrew terms only where the English would lose the meaning, with the English next to them. Headings and this guide are in English.

## 3. Sub-agent rule (keeps the main context clean)

The main session does not do list work itself. For every request about the list, start a sub-agent and wait for its report:

- Adding, changing, regrouping or removing ideas.
- Checking whether an idea already exists.
- Asking for ideas by theme, for all of them, or for any other query.

The sub-agent does the reading, the edit and any commit or push. It reports back only what the owner asked for: the added rows, the matching ideas or the requested list. The main session relays that report and does not copy the whole file into its context.

- The sub-agent prompt must state: the ideas branch name, "check out `origin/claude/eloquent-pasteur-4w6mpl` first", "`ideas.md` already exists; never create it; stop and report if it is missing", and the commit and push rules of section 4.
- No interim status. The sub-agent sends one report, when it has finished, with the outcome (succeeded, failed, or other information the owner needs). The main session does not pass on progress updates, and does not post "the agent is running" messages. After launching a sub-agent it waits, and tells the owner only the final result.
- Report format: the rows added or the answer requested, the commit hash and push result, and anything that went wrong or that needs the owner's decision.

- Always start these sub-agents on the `haiku` model (`model: "haiku"`), unless the owner asks for another model.
- Exception: a question about this guide itself may be answered by the main session directly.

## 4. Commits and merges

- Commit and push when it is worthwhile: after a batch of ideas, after a regrouping, or when the owner asks. Not on every idea.
- Commit only the files the change touches, unless the owner says otherwise.
- Push ideas with `git push -u origin claude/eloquent-pasteur-4w6mpl`. Never force-push. If a push is rejected, follow the git rules of the session and tell the owner.
- Do not merge the ideas branch into `main`, and do not open a pull request for it, unless the owner asks. This guide is the opposite case: it lives on `main` and changes to it go to `main` (see section 0), never to the ideas branch.
- Commit messages end with the attribution lines from the session's system reminder.

## 5. Sensitive data

The repository is shared. Idea text is fine. Do not put real personal, financial or family data into the list or into this guide. Run `scripts/check-docs-sensitive.sh` before committing any doc, and it must print `ok`.

## Changelog
- 2026-12-16: First version, moved from the root `ideas-guidelines.md` into `docs/guidelines/`; added the haiku model rule for sub-agents.
- 2026-12-16: Idea text is recorded in English even when the owner writes in Hebrew.
- 2026-12-16: Role named Idea Keeper; title and index row updated.
- 2026-12-16: Guide lives on `main` and is read from there first (section 0); ideas live only on the ideas branch, which must be fetched and checked out first and never recreated; sub-agents report once, at the end, with no interim status. Reason: a session created `ideas.md` on the wrong branch.
