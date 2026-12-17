import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/index.js";
import { buildApp } from "../src/http/app.js";

// Canaries: values that must never appear in a response body or a log line.
const CANARY = {
  description: "CANARY-DESCRIPTION-Zeta-Market",
  amount: "CANARY-AMOUNT-98765.43",
  file: "CANARY-FILE-march-statement.csv",
  token: "CANARY-TOKEN-abc123",
  cookie: "CANARY-COOKIE-sess9",
  query: "CANARY-QUERY-filter-9",
  sql: "SELECT * FROM transactions WHERE CANARY-SQL",
};
const ALL_CANARIES = Object.values(CANARY);

async function run() {
  const lines: string[] = [];
  const app = await buildApp({
    config: loadConfig({ NODE_ENV: "test" }),
    logSink: { write: (line) => lines.push(line) },
  });
  // Forced failures: an internal failure whose message carries data, and an invalid-input failure.
  app.post("/test/internal", async () => {
    throw new Error(
      `failed ${CANARY.description} ${CANARY.amount} /uploads/${CANARY.file} ${CANARY.sql}`,
    );
  });
  app.post("/test/invalid", async () => {
    throw Object.assign(new Error(`bad row ${CANARY.description} ${CANARY.amount}`), {
      statusCode: 400,
    });
  });
  const headers = {
    authorization: `Bearer ${CANARY.token}`,
    cookie: `session=${CANARY.cookie}`,
    "content-type": "application/json",
  };
  const payload = JSON.stringify({
    description: CANARY.description,
    amount: CANARY.amount,
    file: CANARY.file,
  });
  const responses = [
    await app.inject({ method: "POST", url: `/test/internal?q=${CANARY.query}`, headers, payload }),
    await app.inject({ method: "POST", url: `/test/invalid?q=${CANARY.query}`, headers, payload }),
    await app.inject({ method: "GET", url: `/missing/${CANARY.file}?q=${CANARY.query}`, headers }),
    await app.inject({ method: "POST", url: "/test/invalid", headers, payload: "{not json" }),
    await app.inject({ method: "GET", url: "/health", headers }),
  ];
  await app.close();
  return { responses, lines };
}

describe("logging skeleton with canaries", () => {
  it("TC-SEC-009 FR-IMP-11#3 NFR-PRIV-01 errors do not leak data", async () => {
    const { responses } = await run();
    const failures = responses.slice(0, 4);
    for (const response of failures) {
      const text = response.body;
      for (const canary of ALL_CANARIES) expect(text).not.toContain(canary);
      expect(text).not.toMatch(/\bat .*\(.*:\d+:\d+\)/); // no stack frame
      expect(text).not.toMatch(/select |\/uploads\//i);
      const body = JSON.parse(text) as {
        error: { code: string; message: string; correlationId: string };
      };
      expect(Object.keys(body)).toEqual(["error"]);
      expect(Object.keys(body.error).sort()).toEqual(["code", "correlationId", "message"]);
      expect(body.error.correlationId).toMatch(/^[0-9a-f-]{36}$/);
    }
    expect(failures.map((r) => r.statusCode)).toEqual([500, 400, 404, 400]);
    expect(
      failures.map((r) => (JSON.parse(r.body) as { error: { code: string } }).error.code),
    ).toEqual(["internal_error", "invalid_request", "not_found", "invalid_request"]);
  });

  it("TC-SEC-010 FR-IMP-11#3 FR-IMP-10#7 no sensitive data in logs", async () => {
    const { responses, lines } = await run();
    expect(responses[4]?.json()).toEqual({ status: "ok" });
    expect(lines.length).toBeGreaterThanOrEqual(5);
    const all = lines.join("\n");
    for (const canary of ALL_CANARIES) expect(all).not.toContain(canary);
    const allowed = new Set([
      "level",
      "time",
      "event",
      "requestId",
      "userId",
      "route",
      "method",
      "status",
      "durationMs",
      "count",
      "rowNumber",
      "reason",
      "code",
    ]);
    for (const line of lines) {
      for (const key of Object.keys(JSON.parse(line) as Record<string, unknown>)) {
        expect(allowed.has(key)).toBe(true);
      }
    }
  });
});
