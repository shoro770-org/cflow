import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// The example files that the migration wizard offers for download, uploaded as they are over HTTP
// (docs/qa/test-cases/migration.md TC-MIG-019).
const OWNER = { sub: "sub-owner-819", email: "owner@example.test" };
const TEMPLATES = join(import.meta.dirname, "../../web/src/i18n/locales/he/migration-templates");
const template = (name: string) => ({
  ext: "csv",
  data: readFileSync(join(TEMPLATES, name)).toString("base64"),
});

let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  t = await makeApp(db.sql, mock);
});
afterAll(async () => {
  await t?.app.close();
  await db?.drop();
  await mock?.close();
});

describe("migration templates", { timeout: 60_000 }, () => {
  it("TC-MIG-019 the example files the wizard offers are accepted by its own upload", async () => {
    const cookie = `__Host-session=${(await signIn(t, mock, OWNER)).sessionToken ?? ""}`;
    const session = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
    const { csrfToken } = session.json() as { csrfToken: string };
    const post = (url: string, payload: object) =>
      t.app.inject({
        method: "POST",
        url,
        headers: { cookie, "x-csrf-token": csrfToken, origin: "http://app.example.test" },
        payload,
      });

    const rules = await post("/api/migration/rules/preview", {
      expenseRules: template("1-expense-rules.csv"),
      incomeRules: template("2-income-rules.csv"),
      mapping: template("3-category-mapping.csv"),
      dataSheet: template("4-history-sheet.csv"),
    });
    expect(rules.statusCode).toBe(200);
    expect(rules.json()).toMatchObject({ issues: [], cleanup: [] });

    const history = await post("/api/migration/history/preview", {
      dataSheet: template("4-history-sheet.csv"),
    });
    expect(history.statusCode).toBe(200);
    expect(history.json()).toMatchObject({ rowsRead: 116, rows: 116, errors: [], outsideYear: {} });
  });
});
