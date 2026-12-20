// Token and cost accounting from Claude Code transcripts (JSONL). Counts only: no message text is read into the output.

export interface Totals {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

export interface UsageRow extends Totals {
  session: string;
  model: string;
  firstSeen: string;
  messages: number;
}

/** Integer milli-USD per million tokens (0.30 USD = 300), per model id. Missing models are reported unpriced, never guessed. */
export type PriceTable = Record<
  string,
  { input: number; output: number; cacheRead: number; cacheWrite: number }
>;

interface Line {
  type?: string;
  sessionId?: string;
  timestamp?: string;
  message?: {
    id?: string;
    model?: string;
    usage?: {
      input_tokens?: number;
      output_tokens?: number;
      cache_read_input_tokens?: number;
      cache_creation_input_tokens?: number;
    };
  };
}

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/**
 * Sum usage per (session, model). A streamed reply is written several times with the same
 * message id; the last copy holds the final counts, so each id is counted once.
 */
export function summarizeTranscripts(texts: string[]): UsageRow[] {
  const byMessage = new Map<string, { session: string; model: string; ts: string; t: Totals }>();
  for (const text of texts) {
    for (const raw of text.split("\n")) {
      if (!raw.trim()) continue;
      let line: Line;
      try {
        line = JSON.parse(raw) as Line;
      } catch {
        continue;
      }
      const usage = line.message?.usage;
      if (line.type !== "assistant" || !usage || !line.sessionId) continue;
      const model = line.message?.model ?? "unknown";
      if (model === "<synthetic>") continue;
      const key = `${line.sessionId}\u0000${line.message?.id ?? raw.length + ":" + byMessage.size}`;
      byMessage.set(key, {
        session: line.sessionId,
        model,
        ts: line.timestamp ?? "",
        t: {
          input: num(usage.input_tokens),
          output: num(usage.output_tokens),
          cacheRead: num(usage.cache_read_input_tokens),
          cacheWrite: num(usage.cache_creation_input_tokens),
        },
      });
    }
  }
  const rows = new Map<string, UsageRow>();
  for (const m of byMessage.values()) {
    const k = `${m.session}\u0000${m.model}`;
    const row = rows.get(k) ?? {
      session: m.session,
      model: m.model,
      firstSeen: m.ts,
      messages: 0,
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
    };
    row.messages += 1;
    row.input += m.t.input;
    row.output += m.t.output;
    row.cacheRead += m.t.cacheRead;
    row.cacheWrite += m.t.cacheWrite;
    if (m.ts && (!row.firstSeen || m.ts < row.firstSeen)) row.firstSeen = m.ts;
    rows.set(k, row);
  }
  return [...rows.values()].sort((a, b) => a.firstSeen.localeCompare(b.firstSeen));
}

/** Estimated cost in nano-USD (1e-9 USD), or null when the model has no price entry. Prices are integer milli-USD per million tokens, so tokens times price is exactly nano-USD: no division or rounding (ADR 0015). */
export function estimateCost(row: Totals & { model: string }, prices: PriceTable): number | null {
  const p = prices[row.model];
  if (!p) return null;
  return (
    row.input * p.input +
    row.output * p.output +
    row.cacheRead * p.cacheRead +
    row.cacheWrite * p.cacheWrite
  );
}

export const LEDGER_HEADER =
  "date,task,role,session,model,messages,input,output,cache_read,cache_write,est_nano_usd";

/** One ledger line. `task` and `role` are labels chosen by the caller (task id or PR, builder/qa/...). */
export function toLedgerLine(
  row: UsageRow,
  label: { task: string; role: string },
  prices: PriceTable,
): string {
  const cost = estimateCost(row, prices);
  const clean = (s: string) => s.replace(/[^A-Za-z0-9._:/#-]/g, "_");
  return [
    row.firstSeen.slice(0, 10),
    clean(label.task),
    clean(label.role),
    clean(row.session),
    clean(row.model),
    row.messages,
    row.input,
    row.output,
    row.cacheRead,
    row.cacheWrite,
    cost === null ? "" : String(cost),
  ].join(",");
}
