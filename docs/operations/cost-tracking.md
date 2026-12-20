# Cost and token tracking
Status: draft
Date: 2026-12-20
Owner: coordinator

Implements idea 15: know what each task, role and model cost, so we can see afterwards what a feature cost and where effort was wasted. This is process tooling, not product code, and no household data is involved.

## 1. Decisions taken (owner can correct)
- **What is measured:** tokens per (session, model): input, output, cache read, cache write, and the number of assistant messages. Tokens are the source of truth. Cost is an estimate in nano-USD (integer, no rounding of money, ADR 0015; prices are integer milli-USD per million tokens) and is only filled when `scripts/cost/prices.json` has a price for the model; otherwise the cell stays empty. Reason: prices change and a stale hardcoded price would look authoritative.
- **Where it is stored:** `docs/operations/usage-ledger.csv`, one line per (session, model), append-only, in git. Reason: reviewable, diffable, survives container loss, no new service and no secret.
- **Source:** the Claude Code transcript files (`*.jsonl`, normally under `~/.claude/projects/`). The script reads only usage counters and ids; it never copies message text.
- **Labels:** the person recording passes `--task` (task id, PR number or milestone slice, such as `M1-01`) and `--role` (coordinator, builder, qa, architect, ux, other). Per-feature cost is the sum over a task label.

## 2. How to record
Transcripts of cloud sessions are lost when the container is reclaimed, so record before a session ends (for example in the close-out step of a task). On the machine that holds the transcripts:

```
pnpm exec tsx scripts/cost/cli.ts --task M1-01 --role builder --prices scripts/cost/prices.json ~/.claude/projects/<project-dir> >> docs/operations/usage-ledger.csv
```

Use `--header` only if the ledger file is empty. Commit the new lines with the task's PR or in a small docs PR.

## 3. Rules
- No message text, file content, e-mail, name or secret in the ledger. Labels contain ids only (characters outside letters, digits and `._:/#-` are replaced).
- Never edit or delete existing ledger lines; correct by adding a line with a note in the PR.
- Re-running the script over the same transcripts creates duplicate lines: record each finished session once.

## 4. Known limits
- Only sessions whose transcripts are reachable are counted; a cloud session that ended without recording is a gap, not a zero.
- Reading the ledger is manual for now (sum by `task`, `role` or `model`). A report command is a follow-up if the ledger grows.
- Wiring the recording step into the coordinator and builder guidelines is a HARNESS change and is not part of this change; it needs the owner's decision (section 5).

## 5. Open question for the owner
Should the coordinator's close-out step (guidelines/coordinator.md section 8) require recording usage per task? Recommendation: yes, one line in the close-out list.

## Changelog
- 2026-12-20: First version.
