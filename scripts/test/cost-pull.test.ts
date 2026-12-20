import { describe, expect, it } from "vitest";
import {
  DEFAULT_CONFIG,
  ledgerSessions,
  samplesToRows,
  taskBySession,
  toLedgerLines,
  type Sample,
} from "../cost/pull-lib.js";

const s = (session: string, type: string, v: string, model = "claude-opus-5-5"): Sample => ({
  metric: { ccr_session_id: session, model, type },
  value: [0, v],
});

describe("usage pull", () => {
  const values = [
    s("session_A", "input", "10"),
    s("session_A", "output", "20"),
    s("session_A", "cacheRead", "300"),
    s("session_B", "output", "5"),
  ];
  const seen = values.map((x) => ({
    ...x,
    value: [0, x.metric["ccr_session_id"] === "session_A" ? "1000" : "9990"] as [number, string],
  }));

  it("groups per session and model, skips running and already recorded sessions", () => {
    const rows = samplesToRows(values, seen, DEFAULT_CONFIG);
    const lines = toLedgerLines(rows, {
      nowEpoch: 10_000,
      quietSeconds: 600,
      prices: {},
      known: new Set(),
      tasks: new Map([["session_A", "M1-01"]]),
      role: "builder",
    });
    // session_B was seen 10 s ago and is still running; session_A is finished.
    expect(lines).toEqual(["1970-01-01,M1-01,builder,session_A,claude-opus-5-5,,10,20,300,0,"]);
    const again = toLedgerLines(rows, {
      nowEpoch: 10_000,
      quietSeconds: 600,
      prices: {},
      known: ledgerSessions(`session\nsession_A\n`),
      tasks: new Map(),
      role: "builder",
    });
    expect(again).toEqual([]);
  });

  it("maps a session to the task named in its commit subject via the trailer", () => {
    const log =
      "M1-01: ledger schema\n\nbody\nClaude-Session: https://claude.ai/code/session_AbC123\n\u001eFix typo\n\nClaude-Session: https://claude.ai/code/session_Zzz\n\u001e";
    const map = taskBySession(log);
    expect(map.get("session_AbC123")).toBe("M1-01");
    expect(map.get("session_Zzz")).toBe("unmapped");
  });
});
