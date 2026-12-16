# Guidelines for sessions that maintain the ideas list

Scope: the owner's personal list of development ideas in `ideas.md`. These rules apply to any Claude session that reads or updates that list. They do not replace `CLAUDE.md` or `docs/guidelines/README.md`.

## Where to work

- Branch: `claude/eloquent-pasteur-4w6mpl`. This is the branch the work is done on, and it is expected to be used for a long time. Do not switch branches.
- Files: `ideas.md` (the list) and `ideas-guidelines.md` (this file).
- Do not merge this branch into any other branch. Do not open a pull request unless the owner asks for one.

## What the owner asked for

- The owner throws in ideas in short sentences. Record each one as a line in `ideas.md`. Keep the owner's wording; do not expand it into a spec.
- Keep a simple list. No status tracking, no priorities, unless the owner asks for them.
- Group ideas by theme (for example: working with agents, release and documentation, product, technology). When an idea fits an existing group, add it there. When several ideas share a theme, group them under that theme. Create a new group only when no existing group fits.
- Within a group, add new ideas at the bottom. Each row has a running number, the idea text, and the date it was added (YYYY-MM-DD).
- Numbers are never reused. A new idea takes the next free number across the whole file.
- Write idea text in the language the owner used. The headings and this guidelines file are in English.

## Commits

- The owner allows commit and push when it is worthwhile, not on every idea. Good moments: a batch of ideas has been added, the groups have been reorganized, or the owner asks.
- Commit only `ideas.md` and `ideas-guidelines.md` unless the owner says otherwise.
- Push to `claude/eloquent-pasteur-4w6mpl` with `git push -u origin claude/eloquent-pasteur-4w6mpl`.
- Commit messages end with the attribution lines given in the session's system reminder.
- Never force-push. If the push is rejected, follow the git rules in the session instructions (fetch, merge, push) and tell the owner.

## Sub-agent rule (keeps the main context clean)

The main session does not do the list work itself. For every request about the list, delegate it to a sub-agent and wait for its report:

- Adding one or more ideas, or changing, regrouping, or removing ideas.
- Checking whether an idea already exists, or searching for it.
- Asking for ideas by theme, or for all of them, or for any other query about the list.

The sub-agent does the reading, the edit, and any commit or push. It reports back only the result the owner asked for: the added lines, the matching ideas, or the requested list. The main session relays that report and does not copy the full file into its own context.

Always start these sub-agents on the `haiku` model (pass `model: "haiku"` to the Agent tool). Do not use another model for them unless the owner asks.

Exception: if the owner asks a question about these guidelines themselves, the main session may answer directly.

## Sensitive data

The list is personal, but the repository is shared. Do not put real personal, financial, or family data into it. Idea text is fine.
