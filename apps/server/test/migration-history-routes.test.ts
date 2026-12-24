import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  DIRECTION_EXPENSE_WORD,
  DIRECTION_INCOME_WORD,
  FLAG_YES_WORD,
  SHEET_INTERNAL_TRANSFER,
  SHEET_UNCLASSIFIED,
} from "../src/migration/vocabulary.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// M8-03 history migration over HTTP (FR-MIG-01, FR-MIG-05, TC-MIG-033): the in-app upload and only there. The invented fixtures are English; the
// uploads are built from them with the sheet's own Hebrew words taken from the vocabulary module, so this file
// stays English-only. Expected values come from docs/qa/test-cases/migration.md TC-MIG-008.
const OWNER = { sub: "sub-owner-802", email: "owner@example.test" };
const FIXTURES = join(import.meta.dirname, "../../../docs/qa/fixtures");

const rows = (file: string): string[][] =>
  readFileSync(join(FIXTURES, file), "utf8")
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => line.replace(/\r$/, "").split(","));

/** The sheet's name of a fixture category: the two reserved names are Hebrew in the real sheet. */
const sheetName = (name: string): string =>
  name === "Unclassified"
    ? SHEET_UNCLASSIFIED
    : name === "Internal transfer"
      ? SHEET_INTERNAL_TRANSFER
      : name;

function rulesFile(list: "expense" | "income"): string {
  const lines = rows("legacy-rules.csv")
    .filter((r) => r[0] === list)
    .map(([, , keyword = "", sub = "", flag = ""]) =>
      [keyword, sheetName(sub), flag === "1" ? FLAG_YES_WORD : ""].join(","),
    );
  return ["keyword,category,flag", ...lines].join("\n");
}

function mappingFile(): string {
  const lines = rows("legacy-mapping.csv").map(([sub = "", parent = ""]) =>
    [sheetName(sub), sheetName(parent)].join(","),
  );
  return ["sub,parent", ...lines].join("\n");
}

const field = (text: string) => ({
  ext: "csv",
  data: Buffer.from(text, "utf8").toString("base64"),
});
const upload = (override: Record<string, unknown> = {}) => ({
  expenseRules: field(rulesFile("expense")),
  incomeRules: field(rulesFile("income")),
  mapping: field(mappingFile()),
  ...override,
});

let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;
let cookie = "";
let csrf = "";

beforeAll(async () => {
  mock = await startMockOidc();
});
afterAll(async () => {
  await mock?.close();
});
beforeEach(async () => {
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  t = await makeApp(db.app, mock);
  cookie = `__Host-session=${(await signIn(t, mock, OWNER)).sessionToken ?? ""}`;
  const session = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  csrf = (session.json() as { csrfToken: string }).csrfToken;
});
afterEach(async () => {
  await t?.app.close();
  await db?.drop();
});

const post = (url: string, payload: object) =>
  t.app.inject({
    method: "POST",
    url,
    headers: { cookie, "x-csrf-token": csrf, origin: "http://app.example.test" },
    payload,
  });

const SOURCES: Record<string, string> = {
  Cal: "Cal 0001",
  Discount: "Discount 0002",
  Poalei: "Discount 0003",
};

/** The invented DS-LEGACY rows laid out as the real sheet's nine columns (words from the vocabulary module). */
function sheetFile(): string {
  const lines = rows("legacy-sheet-2026.csv").map((r) => {
    const [
      ,
      date = "",
      provider = "",
      ,
      description = "",
      direction = "",
      amount = "",
      sub = "",
      flag = "",
      notes = "",
    ] = r;
    const [y, m, d] = date.split("-");
    return [
      "",
      `${d}/${m}/${y}`,
      amount.replace("-", ""),
      description,
      SOURCES[provider] ?? provider,
      sheetName(sub),
      direction === "income" ? DIRECTION_INCOME_WORD : DIRECTION_EXPENSE_WORD,
      flag === "1" ? FLAG_YES_WORD : "",
      notes,
    ].join(",");
  });
  return ["id,date,amount,description,source,category,direction,flag,notes", ...lines].join("\n");
}

const accounts = {
  "Cal 0001": { create: { provider: "cal", displayName: "Cal one" } },
  "Discount 0002": { create: { provider: "discount", displayName: "Main" } },
  "Discount 0003": { create: { provider: "discount", displayName: "Other" } },
};
const sheet = () => ({ dataSheet: field(sheetFile()), fileName: "sheet.csv" });

// Each reading boots a worker thread with the tsx loader (ADR 0006): seconds, when CI runs other files in parallel.
describe("history migration upload", { timeout: 60_000 }, () => {
  it("TC-MIG-033 the history loads through the signed-in upload, once, with the reconciliation", async () => {
    const unauthenticated = await t.app.inject({ method: "GET", url: "/api/migration/status" });
    expect(unauthenticated.statusCode).toBe(401);

    expect((await post("/api/migration/rules/apply", upload())).statusCode).toBe(200);
    const preview = await post("/api/migration/history/preview", sheet());
    expect(preview.statusCode).toBe(200);
    expect(preview.json()).toMatchObject({
      rows: 24,
      dateMin: "2026-01-05",
      dateMax: "2026-03-31",
      classified: 22,
      unclassified: 2,
      internalTransfers: 2,
      unknownCategories: ["Donations"],
    });
    expect(await db.sql`SELECT count(*)::int AS n FROM transaction`).toEqual([{ n: 0 }]);

    const aliases = { categoryAliases: { Donations: "Charity" } };
    const load = (changed: object = {}) =>
      post("/api/migration/history/load", {
        ...sheet(),
        ...aliases,
        accounts: { ...accounts, ...changed },
      });
    const stored = () =>
      db.sql`SELECT a.key, a.display_name AS name, count(t.id)::int AS rows
             FROM account a LEFT JOIN transaction t ON t.account_id = a.id GROUP BY a.id ORDER BY a.key`;
    const sources = async () =>
      (await post("/api/migration/history/preview", sheet())).json<{
        sources: { label: string; accountKey: string | null }[];
      }>().sources;
    // A card added with the form before the migration keeps its own key and gets no row.
    const added = await post("/api/accounts", { provider: "cal", name: "New card" });
    expect(added.json()).toMatchObject({ account: { key: "cal-1" } });
    expect((await sources()).map((s) => s.accountKey)).toEqual([null, null, null]);

    // The nickname follows the rules of the form, and nobody chooses a key. A refusal saves nothing.
    const other = { provider: "discount", displayName: "Main" };
    for (const [create, code] of [
      [{ provider: "cal", displayName: "Cal 1234 5678" }, "name_has_number"],
      [{ provider: "cal", displayName: " " }, "name_invalid"],
      [{ provider: "cal", displayName: "new CARD" }, "name_taken"],
      [{ provider: "cal\u0000", displayName: "Cal one" }, "provider_unknown"],
    ] as const) {
      const refused = await load({ "Cal 0001": { create } });
      expect([refused.statusCode, refused.json().error], code).toMatchObject([
        409,
        { code, source: "Cal 0001" },
      ]);
    }
    expect((await load({ "Cal 0001": { accountKey: "cal-1", create: other } })).statusCode).toBe(
      400,
    );
    expect(await stored()).toEqual([{ key: "cal-1", name: "New card", rows: 0 }]);

    const first = await load();
    expect(first.statusCode).toBe(200);
    const body = first.json() as {
      added: number;
      report: { reconciliation: { matches: boolean; differences: number } };
    };
    expect(body.added).toBe(24);
    expect(body.report.reconciliation).toMatchObject({ matches: true, differences: 0 });

    const loaded = await stored();
    expect(loaded.map(({ key, name }) => [key, name])).toEqual([
      ["cal-1", "New card"],
      ["cal-2", "Cal one"],
      ["discount-1", "Main"],
      ["discount-2", "Other"],
    ]);
    expect(loaded[0]?.rows).toBe(0);

    // A second run finds the accounts by their labels, even when it says "new" and the nickname has changed since.
    await db.sql`UPDATE account SET display_name = 'Renamed' WHERE key = 'cal-2'`;
    expect((await sources()).map((s) => [s.label, s.accountKey]).sort()).toEqual([
      ["Cal 0001", "cal-2"],
      ["Discount 0002", "discount-1"],
      ["Discount 0003", "discount-2"],
    ]);
    expect((await load()).json()).toMatchObject({ added: 0, duplicate: 24 });

    // The same rows never go under a second account, where they would count twice.
    for (const [mapping, code] of [
      [{ create: other }, "source_known"],
      [{ accountKey: "cal-1" }, "source_migrated"],
      [{ accountKey: "nobody" }, "account_unusable"],
    ] as const) {
      const refused = await load({ "Cal 0001": mapping });
      expect([refused.statusCode, refused.json().error.code]).toEqual([409, code]);
    }
    expect((await stored()).map((a) => a.rows)).toEqual(loaded.map((a) => a.rows));

    const status = await t.app.inject({
      method: "GET",
      url: "/api/migration/status",
      headers: { cookie },
    });
    expect(status.json()).toMatchObject({
      last: { report: { reconciliation: { matches: true } } },
    });
  });
});
