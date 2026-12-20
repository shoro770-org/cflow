import { describe, expect, it } from "vitest";
import { estimateCost, summarizeTranscripts, toLedgerLine, type UsageRow } from "../cost/lib.js";

const msg = (id: string, out: number, extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    type: "assistant",
    sessionId: "s1",
    timestamp: "2026-12-20T10:00:00Z",
    message: {
      id,
      model: "model-a",
      usage: { input_tokens: 10, output_tokens: out, cache_read_input_tokens: 100 },
    },
    ...extra,
  });

describe("usage summary", () => {
  it("counts each streamed message once and ignores non-assistant lines", () => {
    const text = [
      msg("m1", 5),
      msg("m1", 50), // same id again: final copy wins
      msg("m2", 7),
      JSON.stringify({ type: "user", sessionId: "s1", message: { content: "text" } }),
      "not json",
    ].join("\n");
    const [row] = summarizeTranscripts([text]);
    expect(row).toMatchObject({ messages: 2, input: 20, output: 57, cacheRead: 200 });
  });

  it("leaves unpriced models blank instead of guessing", () => {
    const row = summarizeTranscripts([msg("m1", 1_000_000)])[0] as UsageRow;
    expect(estimateCost(row, {})).toBeNull();
    const prices = { "model-a": { input: 1000, output: 2000, cacheRead: 0, cacheWrite: 0 } };
    expect(estimateCost(row, prices)).toBe(2_000_010_000);
    expect(toLedgerLine(row, { task: "T-1", role: "builder" }, {}).endsWith(",")).toBe(true);
  });
});
