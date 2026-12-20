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

## 2b. Cloud sessions: OpenTelemetry to Grafana Cloud, then a script pulls into the ledger
**Status: blocked (2026-12-20).** Four verification sessions with all variables set sent no metrics. In a project-thread session the container runs only a tool server (`claude mcp serve --session-tunnel`); the model loop, which would export the metrics, runs outside it, so `OTEL_*` variables of the environment have no effect there. The pull script and the Grafana stack are kept for when such sessions can export, or for sessions started with Claude Code running inside the environment. Until then use section 2 (transcripts) where a transcript exists; otherwise a gap is recorded as a gap. Do not add more environment settings for this.

Owner decision 2026-12-20: cloud sessions export token metrics with OpenTelemetry to a free Grafana Cloud stack; a deterministic script copies finished sessions into the ledger (no LLM involved). Grafana keeps data for 14 days on the free plan, so the ledger in git is the archive and the pull must run at least every two weeks (each close-out, or a scheduled weekly run).

Environment variables of the cloud environment (settings, not the repository):
- Export, set once: `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `OTEL_METRICS_EXPORTER=otlp`, `OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf`, `OTEL_EXPORTER_OTLP_ENDPOINT` (the stack's OTLP gateway), `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE=cumulative`, `OTEL_EXPORTER_OTLP_HEADERS` (a secret; holds the write-only credential). The collector domain `*.grafana.net` must be in the environment's allowed domains.
- Pull: `GRAFANA_PROM_URL` and `GRAFANA_PROM_USER` (not secret) and `GRAFANA_READ_TOKEN` (secret, read-only).

Pull (after a session has been quiet for 30 minutes, default):
```
pnpm exec tsx scripts/cost/pull.ts --role coordinator --dry-run
pnpm exec tsx scripts/cost/pull.ts --role coordinator
```
Each cloud session is labelled with the task named in the subject of its commits (`M1-01: ...`) through the `Claude-Session` trailer; a session without such a commit gets the task `unmapped`. Sessions already in the ledger are skipped. The metric and label names in `scripts/cost/pull-lib.ts` (`DEFAULT_CONFIG`) are the expected OTLP-to-Prometheus names and must be verified against the first real data.

## 3. Rules
- No message text, file content, e-mail, name or secret in the ledger. Labels contain ids only (characters outside letters, digits and `._:/#-` are replaced).
- Never edit or delete existing ledger lines; correct by adding a line with a note in the PR.
- Re-running `cli.ts` over the same transcripts creates duplicate lines: record each finished session once. `pull.ts` skips sessions already in the ledger.
- No token, header or credential in the repository, chat or ledger; credentials only in the environment settings.

## 4. Known limits
- Only sessions whose transcripts are reachable are counted; a cloud session that ended without recording is a gap, not a zero.
- Per-task totals: `pnpm exec tsx scripts/cost/report.ts` (sums the ledger by task, role or model with `--by`).
- Recording at close-out is required by coordinator.md section 8.7 (a HARNESS change, approved by the owner on 2026-12-20).

## 5. Close-out duty
Owner decision 2026-12-20: the coordinator close-out ([coordinator.md](../guidelines/coordinator.md) section 8.7) records usage per task.

## Changelog
- 2026-12-20: First version.
- 2026-12-20: Prices filled from the official pricing page; close-out duty added.
- 2026-12-20: Cloud path added (OpenTelemetry to Grafana Cloud, `scripts/cost/pull.ts`).
- 2026-12-20: Section 2b marked blocked after verification.
