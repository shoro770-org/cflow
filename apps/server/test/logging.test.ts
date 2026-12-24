import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/index.js";
import { buildApp } from "../src/http/app.js";
import { makeApp, signIn } from "./support/harness.js";
import { startMockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb } from "./support/test-db.js";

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

// The full run of TC-SEC-010 (M2): every import outcome through the real app, with canaries in a description,
// a card label, an amount, a file name, a note and an undo reason; the log scan then covers all of it.
const RUN_CANARY = {
  description: "CANARY-DESC-Omicron-4T2",
  card: "CANARY-CARD-8W5",
  file: "CANARY-FILE-april-9P3.csv",
  note: "CANARY-NOTE-6H1",
  reason: "CANARY-REASON-2J7",
  amount: "7313.29",
  amountMinor: "731329",
};

async function fullImportRun() {
  const mock = await startMockOidc();
  const db = await createThrowawayDb();
  const template = {
    provider: "cal-style",
    kind: "card",
    header: { marker: "TxnDate" },
    dateFormat: "DD/MM/YYYY",
    columns: {
      date: "TxnDate",
      description: "Merchant",
      amount: "ChargeAmount",
      account: "CardLabel",
    },
  };
  const t = await makeApp(db.app, mock, {}, undefined, {
    importTemplates: (p) => (p === "cal" ? template : undefined),
  });
  try {
    const owner = { sub: "sub-owner-610", email: "owner@example.test" };
    await db.sql`INSERT INTO app_user (email) VALUES (${owner.email})`;
    await db.sql`INSERT INTO account (key, provider_code, display_name) VALUES ('acct-log', 'cal', 'acct-log')`;
    const session = await signIn(t, mock, owner, "10.0.0.7");
    const token = session.sessionToken ?? "";
    const cookie = `__Host-session=${token}`;
    const info = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
    const csrf = (info.json() as { csrfToken: string }).csrfToken;
    const headers = (type?: string) => ({
      cookie,
      "x-csrf-token": csrf,
      ...(type === undefined ? {} : { "content-type": type }),
    });
    const call = (
      method: "GET" | "POST" | "PATCH" | "DELETE",
      url: string,
      body?: string | object,
    ) =>
      t.app.inject({
        method,
        url,
        headers: headers(
          body === undefined
            ? undefined
            : typeof body === "string"
              ? "application/octet-stream"
              : "application/json",
        ),
        ...(body === undefined
          ? {}
          : { payload: typeof body === "string" ? body : JSON.stringify(body) }),
      });
    const csv = [
      "TxnDate,Merchant,ChargeAmount,CardLabel",
      `05/04/2026,${RUN_CANARY.description},${RUN_CANARY.amount},${RUN_CANARY.card}`,
      `06/04/2026,Beta Fuel,250.00,${RUN_CANARY.card}`,
      "07/04/2026,Broken Row,not-an-amount,CARD-A",
    ].join("\n");
    const preview = "/api/import/preview?provider=cal&account=acct-log";
    const statuses: number[] = [];
    const step = async (res: Awaited<ReturnType<typeof call>>) => {
      statuses.push(res.statusCode);
      return res;
    };
    // refused: wrong type, then a file that is not a table
    await step(await call("POST", `${preview}&ext=pdf`, csv));
    await step(await call("POST", `${preview}&ext=xlsx`, csv));
    // preview, then cancel
    const cancelled = (await step(await call("POST", `${preview}&ext=csv`, csv))).json<{
      token: string;
    }>();
    await step(await call("DELETE", `/api/import/preview/${cancelled.token}`));
    // preview, then confirm under a canary file name
    const staged = (await step(await call("POST", `${preview}&ext=csv`, csv))).json<{
      token: string;
    }>();
    const committed = (
      await step(
        await call("POST", "/api/import/commit", {
          token: staged.token,
          fileName: RUN_CANARY.file,
        }),
      )
    ).json<{ batchId: string }>();
    // a note on a row, then the batch, the undo warning, the undo with a reason and the history list
    const [row] = await db.sql<
      { id: string }[]
    >`SELECT id FROM transaction WHERE description = ${RUN_CANARY.description}`;
    await step(
      await call("PATCH", `/api/transactions/${row?.id ?? ""}/notes`, { notes: RUN_CANARY.note }),
    );
    await step(await call("GET", `/api/import/history/${committed.batchId}`));
    const warning = (
      await step(await call("GET", `/api/import/history/${committed.batchId}/undo-preview`))
    ).json<{
      preview: {
        rowCount: number;
        modified: unknown[];
        approved: unknown[];
        effectiveDated: unknown[];
      };
    }>().preview;
    await step(
      await call("POST", `/api/import/history/${committed.batchId}/undo`, {
        reason: RUN_CANARY.reason,
        confirm: {
          rows: warning.rowCount,
          modified: warning.modified.length,
          approved: warning.approved.length,
          effectiveDated: warning.effectiveDated.length,
        },
      }),
    );
    // the history list, filtered by the reason (the filter value travels in the query string)
    const spec = { filters: [{ column: "undo_reason", op: "contains", value: RUN_CANARY.reason }] };
    await step(
      await call("GET", `/api/views/history/rows?spec=${encodeURIComponent(JSON.stringify(spec))}`),
    );
    // an expired preview
    const late = (await step(await call("POST", `${preview}&ext=csv`, csv))).json<{
      token: string;
    }>();
    t.clock.now = new Date(t.clock.now.getTime() + 16 * 60_000);
    await step(
      await call("POST", "/api/import/commit", { token: late.token, fileName: RUN_CANARY.file }),
    );
    return { lines: t.logs, statuses, secrets: [token, csrf] };
  } finally {
    await t.app.close();
    await mock.close();
    await db.drop();
  }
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

  it(
    "TC-SEC-010 FR-IMP-11#3 FR-IMP-10#7 no sensitive data in logs",
    { timeout: 120_000 },
    async () => {
      const { responses, lines: skeleton } = await run();
      expect(responses[4]?.json()).toEqual({ status: "ok" });
      expect(skeleton.length).toBeGreaterThanOrEqual(5);
      const full = await fullImportRun();
      // refused twice, preview, cancel, preview, commit, note, batch, warning, undo, history, preview, expired
      expect(full.statuses).toEqual([
        422, 422, 200, 204, 200, 200, 200, 200, 200, 200, 200, 200, 404,
      ]);
      const lines = [...skeleton, ...full.lines];
      const all = lines.join("\n");
      for (const canary of [...ALL_CANARIES, ...Object.values(RUN_CANARY), ...full.secrets]) {
        expect(all).not.toContain(canary);
      }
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
        // The forced failure: its class only (the rest of the list is in migration-log.test.ts).
        "errorType",
      ]);
      for (const line of lines) {
        for (const key of Object.keys(JSON.parse(line) as Record<string, unknown>)) {
          expect(allowed.has(key)).toBe(true);
        }
      }
    },
  );
});
