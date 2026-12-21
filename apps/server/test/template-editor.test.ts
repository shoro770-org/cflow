import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// Synthetic data only: the fixture under docs/qa/fixtures is invented.
const OWNER = { sub: "sub-owner-602", email: "owner@example.test", name: "Owner" };
const sample = readFileSync(
  fileURLToPath(new URL("../../../docs/qa/fixtures/imp-cal-a.csv", import.meta.url)),
);

const cal = {
  provider: "cal",
  kind: "card",
  delimiter: ",",
  header: { marker: "TxnDate" },
  dateFormat: "DD/MM/YYYY",
  columns: {
    date: "TxnDate",
    description: "Merchant",
    amount: "ChargeAmount",
    account: "CardLabel",
  },
};

let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;
let cookie = "";
let csrf = "";

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  t = await makeApp(db.sql, mock, {}, undefined, {
    importTemplates: (p) => (p === "cal" ? cal : undefined),
    importProviders: ["cal"],
  });
  cookie = `__Host-session=${(await signIn(t, mock, OWNER)).sessionToken ?? ""}`;
  const session = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  csrf = (session.json() as { csrfToken: string }).csrfToken;
});
afterAll(async () => {
  await t?.app.close();
  await db?.drop();
  await mock?.close();
});

async function auditCount(): Promise<number> {
  const rows = await db.sql<{ n: number }[]>`SELECT count(*)::int AS n FROM audit_entry`;
  return rows[0]?.n ?? -1;
}
const post = (url: string, payload: object) =>
  t.app.inject({
    method: "POST",
    url,
    headers: { cookie, "x-csrf-token": csrf, origin: "http://app.example.test" },
    payload,
  });
const test = (template: unknown) =>
  post("/api/templates/test", { template, ext: "csv", sample: sample.toString("base64") });
type Preview = {
  rows: { description: string; amountMinor: string }[];
  errors: unknown[];
  rowCount: number;
};

// Each template test parses the sample in a fresh worker thread (ADR 0006), which boots with the tsx
// loader and slows down when CI runs the import files in parallel; same limit as the import files.
describe("template editor", { timeout: 120_000 }, () => {
  it("TC-IMP-057 template changes: next preview only, validated, nothing stored", async () => {
    const auditBefore = await auditCount();

    // The stored mapping parses the sample correctly.
    const good = (await test(cal)).json() as Preview;
    expect(good.rowCount).toBe(8);
    expect(good.rows[0]).toMatchObject({ description: "Alpha Market", amountMinor: "42050" });

    // Swapping the description and amount columns changes this preview only, visibly wrong.
    const swapped = {
      ...cal,
      columns: { ...cal.columns, description: "ChargeAmount", amount: "Merchant" },
      columnOrder: ["date", "amount", "description", "account"],
    };
    const bad = (await test(swapped)).json() as Preview;
    expect(bad.rowCount).toBe(0);
    expect(bad.errors.length).toBe(8);

    // The stored template is unchanged, nothing was written, and restoring the mapping restores parsing.
    const stored = await t.app.inject({
      method: "GET",
      url: "/api/templates/cal",
      headers: { cookie },
    });
    expect((stored.json() as { template: unknown }).template).toEqual(cal);
    const auditAfter = await auditCount();
    expect(auditAfter).toBe(auditBefore);
    expect(((await test(cal)).json() as Preview).rowCount).toBe(8);

    // Invalid templates are refused with a message naming the field, also by direct request.
    const invalid: [string, unknown, string][] = [
      [
        "missing column",
        { ...cal, columns: { description: "Merchant", amount: "ChargeAmount" } },
        "columns.date",
      ],
      ["empty date format", { ...cal, dateFormat: "" }, "dateFormat"],
      ["non-date format", { ...cal, dateFormat: "hello" }, "dateFormat"],
      ["negative header line", { ...cal, header: { line: -1 } }, "header.line"],
      [
        "billing date as date column",
        { ...cal, columns: { ...cal.columns, billingDate: "TxnDate" } },
        "",
      ],
    ];
    for (const [, template, path] of invalid) {
      for (const url of ["/api/templates/validate", "/api/templates/test"]) {
        const response = await post(url, { template, ext: "csv", sample: "" });
        expect(response.statusCode).toBe(422);
        const body = response.json() as { error: { code: string; paths: string[] } };
        expect(body.error.code).toBe("template_invalid");
        expect(body.error.paths).toContain(path);
      }
    }
    expect((await post("/api/templates/validate", { template: cal })).json()).toEqual({
      valid: true,
    });
  });
});
