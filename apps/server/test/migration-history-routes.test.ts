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
  "Cal 0001": { accountKey: "cal-1", create: { provider: "cal", displayName: "Cal one" } },
  "Discount 0002": {
    accountKey: "disc-main",
    create: { provider: "discount", displayName: "Main" },
  },
  "Discount 0003": {
    accountKey: "poal-main",
    create: { provider: "discount", displayName: "Other" },
  },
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
    const first = await post("/api/migration/history/load", { ...sheet(), accounts, ...aliases });
    expect(first.statusCode).toBe(200);
    const body = first.json() as {
      added: number;
      report: { reconciliation: { matches: boolean; differences: number } };
    };
    expect(body.added).toBe(24);
    expect(body.report.reconciliation).toMatchObject({ matches: true, differences: 0 });

    const again = await post("/api/migration/history/load", { ...sheet(), accounts, ...aliases });
    expect(again.json()).toMatchObject({ added: 0, duplicate: 24 });

    const status = await t.app.inject({
      method: "GET",
      url: "/api/migration/status",
      headers: { cookie },
    });
    expect(status.json()).toMatchObject({
      last: { report: { reconciliation: { matches: true } } },
    });

    const refused = await post("/api/migration/history/load", {
      ...sheet(),
      ...aliases,
      accounts: { ...accounts, "Cal 0001": { accountKey: "nobody" } },
    });
    expect(refused.statusCode).toBe(409);
  });
});
