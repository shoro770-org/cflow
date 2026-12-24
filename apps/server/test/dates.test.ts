import type { DashboardSummary, QuerySpec, RowsResult } from "@cflow/contracts";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Sql } from "../src/db/client.js";
import { readOwner } from "../src/db/owner.js";
import { loadCore } from "./support/ds-core.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, MAIN_USER_ID, type ThrowawayDb } from "./support/test-db.js";

// TC-DATE-029 (FR-DATE-01#7, D-078): transaction dates are calendar dates without a time or a time zone. The
// server process and the database session are put in three time zones in turn; no date, total or filter may
// move, and event times (audit) stay in one unambiguous zone. The device-side "current month" default is the
// web part of the case (apps/web/test/period.test.tsx).

const OWNER = { sub: "sub-owner-529", email: "owner@example.test" };
const ZONES = ["Etc/GMT+8", "Asia/Jerusalem", "Pacific/Kiritimati"] as const; // UTC-8, UTC+3, UTC+14
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const cal = {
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

let db: ThrowawayDb;
let mock: MockOidc;
const originalTz = process.env["TZ"];

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  await loadCore(db.sql);
});
afterAll(async () => {
  if (originalTz === undefined) delete process.env["TZ"];
  else process.env["TZ"] = originalTz;
  await mock?.close();
  await db?.drop();
});

interface Zoned {
  t: TestApp;
  sql: Sql;
  cookie: string;
  csrf: string;
}

/** An app whose process and database session both run in `zone`. */
async function inZone(zone: string): Promise<Zoned> {
  process.env["TZ"] = zone;
  const sql = postgres(db.appUrl, {
    onnotice: () => undefined,
    types: { bigint: postgres.BigInt },
    connection: { TimeZone: zone },
  });
  const t = await makeApp(sql, mock, {}, undefined, {
    importTemplates: (p) => (p === "cal" ? cal : undefined),
  });
  const z: Zoned = { t, sql, cookie: "", csrf: "" };
  await signInAt(z, t.clock.now.toISOString());
  return z;
}

/** Moves the server clock and signs in again there, so the session is fresh at that time. */
async function signInAt(z: Zoned, clock: string) {
  z.t.clock.now = new Date(clock);
  z.cookie = `__Host-session=${(await signIn(z.t, mock, OWNER)).sessionToken ?? ""}`;
  const info = await z.t.app.inject({
    method: "GET",
    url: "/api/session",
    headers: { cookie: z.cookie },
  });
  z.csrf = (info.json() as { csrfToken: string }).csrfToken;
}

async function close(z: Zoned) {
  await z.t.app.close();
  await z.sql.end();
}

async function get<T>(z: Zoned, path: string, spec: Partial<QuerySpec> = {}): Promise<T> {
  const res = await z.t.app.inject({
    method: "GET",
    url: `${path}?spec=${encodeURIComponent(JSON.stringify(spec))}`,
    headers: { cookie: z.cookie },
  });
  expect(res.statusCode).toBe(200);
  return res.json() as T;
}
const period = (min: string, max: string): Partial<QuerySpec> => ({
  filters: [{ column: "date", op: "range", min, max }],
});
const ledger = (z: Zoned, spec: Partial<QuerySpec> = {}) =>
  get<RowsResult>(z, "/api/views/ledger/rows", { limit: 1000, ...spec });

function send(z: Zoned, method: "POST" | "PATCH", url: string, body: string | object) {
  return z.t.app.inject({
    method,
    url,
    headers: {
      cookie: z.cookie,
      "x-csrf-token": z.csrf,
      "content-type": typeof body === "string" ? "application/octet-stream" : "application/json",
    },
    payload: typeof body === "string" ? body : JSON.stringify(body),
  });
}

/** Preview and commit one CSV on a new cal account at the given server clock; returns the account key. */
async function importAt(z: Zoned, clock: string, merchant: string): Promise<string> {
  z.t.clock.now = new Date(clock);
  const key = `date-${merchant.toLowerCase().replace(/\W/g, "-")}`;
  await db.sql`INSERT INTO account (key, provider_code, display_name) VALUES (${key}, 'cal', ${key})`;
  const csv = `TxnDate,Merchant,ChargeAmount,CardLabel\n31/03/2026,${merchant},10.00,CARD-A\n`;
  const staged = await send(
    z,
    "POST",
    `/api/import/preview?provider=cal&account=${key}&ext=csv`,
    csv,
  );
  expect(staged.statusCode).toBe(200);
  const { token } = staged.json<{ token: string }>();
  const committed = await send(z, "POST", "/api/import/commit", { token, fileName: "march.csv" });
  expect(committed.statusCode).toBe(200);
  return key;
}

describe("TC-DATE-029 calendar dates in every time zone", () => {
  it("TC-DATE-029 FR-DATE-01#7 the schema keeps transaction dates as dates, not timestamps", async () => {
    const columns = await db.sql<{ c: string; type: string }[]>`
      SELECT table_name || '.' || column_name AS c, data_type AS type FROM information_schema.columns
      WHERE table_schema = 'public' AND (table_name, column_name) IN (
        ('transaction', 'original_date'), ('transaction', 'effective_date'), ('transaction', 'billing_date'),
        ('import_batch', 'file_date_min'), ('import_batch', 'file_date_max'))
      ORDER BY 1`;
    expect(columns).toEqual([
      { c: "import_batch.file_date_max", type: "date" },
      { c: "import_batch.file_date_min", type: "date" },
      { c: "transaction.billing_date", type: "date" },
      { c: "transaction.effective_date", type: "date" },
      { c: "transaction.original_date", type: "date" },
    ]);
    // Event times, by contrast, are instants (timestamptz).
    const [audit] = await db.sql<{ type: string }[]>`
      SELECT data_type AS type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'audit_entry' AND column_name = 'occurred_at'`;
    expect(audit?.type).toBe("timestamp with time zone");
  });

  it("TC-DATE-029 FR-DATE-01#7 D-078 dates, totals and period filters do not move with the zone", async () => {
    let baseline: { march: DashboardSummary; april: DashboardSummary } | undefined;
    for (const zone of ZONES) {
      const z = await inZone(zone);
      // C27: original 2026-03-31, effective 2026-04-01, read as bare dates.
      const rows = (await ledger(z)).rows;
      const c27 = rows.find((r) => r["id"] === "disc-main:C27");
      expect(c27, zone).toMatchObject({ date: "2026-03-31", effective_date: "2026-04-01" });
      for (const r of rows) expect(String(r["date"]), zone).toMatch(ISO_DAY);
      // March totals and the period filter (original date) do not move.
      const march = await get<DashboardSummary>(
        z,
        "/api/dashboard/summary",
        period("2026-03-01", "2026-03-31"),
      );
      const april = await get<DashboardSummary>(
        z,
        "/api/dashboard/summary",
        period("2026-04-01", "2026-04-30"),
      );
      baseline ??= { march, april };
      expect({ march, april }, zone).toEqual(baseline);
      const inMarch = (await ledger(z, period("2026-03-31", "2026-03-31"))).rows.map(
        (r) => r["id"],
      );
      expect(inMarch, zone).toContain("disc-main:C27");
      const inApril = (await ledger(z, period("2026-04-01", "2026-04-01"))).rows.map(
        (r) => r["id"],
      );
      expect(inApril, zone).not.toContain("disc-main:C27");
      await close(z);
    }
  }, 60_000);

  it("TC-DATE-029 FR-DATE-01#7 imports near midnight and audit times do not move with the zone", async () => {
    for (const zone of ZONES) {
      const z = await inZone(zone);
      await signInAt(z, "2026-03-31T23:30:00Z");
      // A file row dated 31/03/2026 stores 2026-03-31 whether the server clock is just before or just after
      // midnight UTC.
      for (const [clock, merchant] of [
        ["2026-03-31T23:59:00Z", `Before Midnight ${zone}`],
        ["2026-04-01T00:01:00Z", `After Midnight ${zone}`],
      ] as const) {
        const key = await importAt(z, clock, merchant);
        const stored = await readOwner(
          z.sql,
          MAIN_USER_ID,
          (own) => own<{ d: string }[]>`
            SELECT to_char(t.original_date, 'YYYY-MM-DD') AS d FROM transaction t
            JOIN account a ON a.id = t.account_id WHERE a.key = ${key}`,
        );
        expect(stored, `${zone} ${clock}`).toEqual([{ d: "2026-03-31" }]);
        const viaApi = (await ledger(z)).rows.find((r) => r["description"] === merchant);
        expect(viaApi?.["date"], `${zone} ${clock}`).toBe("2026-03-31");
      }
      // Audit times are instants in UTC ("Z"), whatever the zone of the process or the database session.
      await signInAt(z, "2026-12-31T23:59:00Z");
      const note = await send(z, "PATCH", "/api/transactions/disc-main:C27/notes", {
        notes: `zone ${zone}`,
      });
      expect(note.statusCode, zone).toBe(200);
      const history = await get<{ entries: { occurredAt: string }[] }>(
        z,
        "/api/transactions/disc-main:C27/history",
      );
      expect(history.entries.at(-1)?.occurredAt, zone).toBe("2026-12-31T23:59:00.000Z");
      await close(z);
    }
  }, 60_000);
});
