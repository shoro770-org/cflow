# The log of the history migration: finding a failed attempt
Status: accepted
Date: 2026-12-24
Owner: software architect

The server writes what happens in the migration wizard to its own output, and Render shows it: the service, then **Logs**. Choose the time range at the top right (the default is the last hour). The Hobby plan keeps 7 days, so look, or copy the lines, within a week. Beyond 6,000 lines in a minute Render drops lines; that is why there is one line per file and per kind of problem, not per row.

## What to search for
What to type in the search box:

| To find | Search |
|---|---|
| everything about the migration | `migration_` |
| only how each step ended | `migration_result` |
| only steps that did not work | `/"outcome":"(refused\|failed)"/` |
| one request | its `requestId`, which is also the `correlationId` in the error answer of the server |
| one attempt from start to end | its `attemptId`, copied from any line |

## What each event means
| Event | Meaning |
|---|---|
| `migration_step` | where the person is in the wizard. `move`: `open`, `next`, `back`, `skip` (went on without moving the rules), `files` (chose or cleared a file). `files` names the filled fields, so a missing one shows |
| `migration_started` | a request arrived. Without a `migration_result` of the same `requestId`, the server stopped or the browser left |
| `migration_file` | one file: `extension` (`other` when it is not a known type), `sizeKb`, `fileRows`, `columns` (the last one that holds anything; the rules have 3, the mapping 2, the transactions 9) and `header`, the first row: `template` (the titles of the template that the page offers), `data` (the titles are missing, so the first row is lost), `other` or `none` |
| `migration_problem` | one kind of problem in one file: `code`, `count`, `rows` (row numbers in the person's file) and `repeated`, whether the previous try of the same step had it too |
| `migration_left_out` | rules that the clean-up leaves out, by the same fields. Not an error |
| `migration_result` | how the request ended: `action`, `tryNumber`, `outcome` (`ok`, `refused` with a reason the person can act on, `failed` for a fault of ours), `stage` reached (`receiving`, `reading`, `checking`, `saving`, `done`), `code`, `durationMs` and counts |
| `request_error` | with `code` `internal_error`: a fault of ours. `errorType`, `errorCode` and `constraint` (of the database) and `where` (file and line in the code) say what to look at |

## What the person meant

- Many `columns` in a rules file: a whole tab was exported in place of the three columns.
- `repeated` is `yes`: they corrected the file and the problem is still there, so the message on the screen may not be clear enough.
- `rows` that cover nearly the whole file: a wrong file or a wrong column, not a typing mistake.
- `skip` followed by `category_unknown`: the rules and the mapping were not moved first.

An attempt gets a new `attemptId` after an hour without a request, and after a restart of the server (also when a free service falls asleep). The log never holds amounts, descriptions, keywords, category names, nicknames, column titles or file names; a user is an internal id. To know which row a problem is about, the person opens their own file at the row number.
