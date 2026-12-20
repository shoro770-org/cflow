// Pure helpers for pulling session usage from a Prometheus-compatible API (Grafana Cloud) into the usage ledger.
import { LEDGER_HEADER, estimateCost, type PriceTable, type UsageRow } from "./lib.js";

/** Prometheus instant-vector sample, as returned by /api/v1/query. */
export interface Sample {
  metric: Record<string, string>;
  value: [number, string];
}

export interface PullConfig {
  /** Metric name as stored by the backend (verify on real data; OTLP names are rewritten by the backend). */
  tokenMetric: string;
  /** Label that holds the cloud session id. */
  sessionLabel: string;
  /** Label that holds the token kind (input, output, cacheRead, cacheCreation). */
  typeLabel: string;
  modelLabel: string;
}

export const DEFAULT_CONFIG: PullConfig = {
  tokenMetric: "claude_code_token_usage_tokens_total",
  sessionLabel: "ccr_session_id",
  typeLabel: "type",
  modelLabel: "model",
};

/** Query for the last known cumulative value per (session, model, type) in the retention window, plus its sample time. */
export function buildQueries(cfg: PullConfig, window = "14d"): { value: string; seen: string } {
  const by = `${cfg.sessionLabel}, ${cfg.modelLabel}, ${cfg.typeLabel}`;
  const inner = `last_over_time(${cfg.tokenMetric}[${window}])`;
  return {
    value: `max by (${by}) (${inner})`,
    seen: `max by (${by}) (timestamp(${inner}))`,
  };
}

export interface PulledRow extends UsageRow {
  lastSeenEpoch: number;
}

/** Group samples into one row per (session, model). Unknown token types are ignored. */
export function samplesToRows(values: Sample[], seen: Sample[], cfg: PullConfig): PulledRow[] {
  const lastSeen = new Map<string, number>();
  for (const s of seen) {
    lastSeen.set(key(s, cfg), Number(s.value[1]));
  }
  const rows = new Map<string, PulledRow>();
  for (const s of values) {
    const session = s.metric[cfg.sessionLabel];
    const model = s.metric[cfg.modelLabel];
    const type = s.metric[cfg.typeLabel];
    if (!session || !model || !type) continue;
    const n = Number(s.value[1]);
    if (!Number.isFinite(n)) continue;
    const k = `${session}\u0000${model}`;
    const ts = lastSeen.get(key(s, cfg)) ?? 0;
    const row = rows.get(k) ?? {
      session,
      model,
      firstSeen: "",
      messages: 0,
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      lastSeenEpoch: 0,
    };
    // Counters hold whole tokens; keep integers.
    const whole = Number.parseInt(String(s.value[1]), 10);
    if (type === "input") row.input = whole;
    else if (type === "output") row.output = whole;
    else if (type === "cacheRead") row.cacheRead = whole;
    else if (type === "cacheCreation") row.cacheWrite = whole;
    else continue;
    row.lastSeenEpoch = Math.max(row.lastSeenEpoch, ts);
    rows.set(k, row);
  }
  return [...rows.values()];
}

const key = (s: Sample, cfg: PullConfig): string =>
  [s.metric[cfg.sessionLabel], s.metric[cfg.modelLabel], s.metric[cfg.typeLabel]].join("\u0000");

/** Extract the session ids already in the ledger text (column "session"). */
export function ledgerSessions(ledger: string): Set<string> {
  const [header = "", ...lines] = ledger.trim().split("\n");
  const col = header.split(",").indexOf("session");
  const out = new Set<string>();
  if (col < 0) return out;
  for (const l of lines) {
    const v = l.split(",")[col];
    if (v) out.add(`${v}`);
  }
  return out;
}

/** Map session id to task label from commit trailers "Claude-Session: https://claude.ai/code/session_..." and subject lines. */
export function taskBySession(gitLog: string): Map<string, string> {
  // Input format: records separated by \u001e, each "subject\n\nbody".
  const map = new Map<string, string>();
  for (const rec of gitLog.split("\u001e")) {
    const sess = /Claude-Session:\s*\S*?\/(session_[A-Za-z0-9]+)/.exec(rec)?.[1];
    if (!sess || map.has(sess)) continue;
    const subject = rec.trim().split("\n")[0] ?? "";
    const task = /^([A-Z][A-Z0-9]{0,5}-\d{1,3})\b/.exec(subject)?.[1] ?? "unmapped";
    map.set(sess, task);
  }
  return map;
}

export interface PullOptions {
  nowEpoch: number;
  /** A session whose last sample is newer than this many seconds is still running and is skipped. */
  quietSeconds: number;
  prices: PriceTable;
  known: Set<string>;
  tasks: Map<string, string>;
  role: string;
  /** Date label for rows (YYYY-MM-DD) derived from the sample time. */
}

const clean = (s: string): string => s.replace(/[^A-Za-z0-9._:/#-]/g, "_");
const day = (epoch: number): string => new Date(epoch * 1000).toISOString().slice(0, 10);

/** Ledger lines for finished, not yet recorded sessions. */
export function toLedgerLines(rows: PulledRow[], o: PullOptions): string[] {
  const out: string[] = [];
  for (const r of rows) {
    if (o.known.has(r.session)) continue;
    if (o.nowEpoch - r.lastSeenEpoch < o.quietSeconds) continue;
    const cost = estimateCost(r, o.prices);
    out.push(
      [
        day(r.lastSeenEpoch),
        clean(o.tasks.get(r.session) ?? "unmapped"),
        clean(o.role),
        clean(r.session),
        clean(r.model),
        "",
        r.input,
        r.output,
        r.cacheRead,
        r.cacheWrite,
        cost === null ? "" : String(cost),
      ].join(","),
    );
  }
  return out;
}

export { LEDGER_HEADER };
