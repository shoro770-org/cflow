import { readFileSync } from "node:fs";
import { join } from "node:path";
import { classify, type Direction } from "@cflow/domain";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readOwner } from "../src/db/owner.js";
import {
  FLAG_YES_WORD,
  SHEET_INTERNAL_TRANSFER,
  SHEET_UNCLASSIFIED,
} from "../src/migration/vocabulary.js";
import { loadClassifier } from "../src/rules/index.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, MAIN_USER_ID, type ThrowawayDb } from "./support/test-db.js";

// M8-02 rules and mapping migration (FR-MIG-03, TC-MIG-008) over HTTP. The invented fixtures are English; the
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

const stored = (list: string) =>
  db.sql<{ position: number; keyword: string; target: string; maaser: boolean; system: boolean }[]>`
    SELECT r.position, r.keyword, c.name AS target, r.maaser_flag AS maaser, r.is_system AS system
    FROM rule r JOIN category c ON c.id = r.target_category_id
    WHERE r.list = ${list} ORDER BY r.position`;

// Each reading boots a worker thread with the tsx loader (ADR 0006): seconds, when CI runs other files in parallel.
describe("rules and mapping migration", { timeout: 60_000 }, () => {
  it("TC-MIG-008 rules migrate in order behind the seeded rules, with the clean-up report and classification parity", async () => {
    const res = await post("/api/migration/rules/apply", upload());
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      counts: { rulesRead: { expense: number; income: number }; rulesAdded: number };
      cleanup: { list: string; position: number; code: string; duplicateOf?: number }[];
      issues: unknown[];
      rules: { list: string; position: number; line: number; keyword: string }[];
    };

    // 17 source rules, 13 stored; exactly four report lines.
    expect(body.counts.rulesRead).toEqual({ expense: 15, income: 2 });
    expect(body.counts.rulesAdded).toBe(13);
    expect(body.issues).toEqual([]);
    expect(body.cleanup).toEqual([
      { list: "expense", position: 1, code: "replaced_by_system_rule" },
      { list: "expense", position: 2, code: "replaced_by_system_rule" },
      { list: "expense", position: 10, code: "empty_keyword" },
      { list: "expense", position: 11, code: "exact_duplicate", duplicateOf: 5 },
    ]);

    // The report points at each rule by its text and its row in the file; the audit entry keeps no keyword.
    expect(body.rules.map((r) => [r.list, r.position, r.line, r.keyword])).toEqual([
      ["expense", 1, 2, "bit"],
      ["expense", 2, 3, "paybox"],
      ["expense", 5, 6, "course"],
      ["expense", 10, 11, ""],
      ["expense", 11, 12, "course"],
    ]);
    const [entry] = await db.sql<{ details: { cleanup: object[] } }[]>`
      SELECT details FROM audit_entry WHERE entity_type = 'migration'`;
    expect(entry?.details.cleanup).toEqual(body.cleanup);

    // The legacy order after the two seeded whole-word rules; the second "shop" (Groceries) is kept.
    const expense = await stored("expense");
    expect(expense.map((r) => [r.position, r.keyword, r.system])).toEqual([
      [1, "bit", true],
      [2, "paybox", true],
      [3, "card bill", false],
      [4, "donation", false],
      [5, "course", false],
      [6, "fuel", false],
      [7, "shop", false],
      [8, "pharm", false],
      [9, "market", false],
      [10, "parking", false],
      [11, "shop", false],
      [12, "tools", false],
      [13, "own savings", false],
    ]);
    expect(expense.filter((r) => r.keyword === "shop").map((r) => r.target)).toEqual([
      "Maintenance",
      "Groceries",
    ]);
    expect(expense.filter((r) => r.maaser).map((r) => r.keyword)).toEqual(["course", "tools"]);
    expect(
      (await stored("income")).map((r) => [r.position, r.keyword, r.target, r.maaser]),
    ).toEqual([
      [1, "payroll", "Salary", true],
      [2, "rent received", "Rent income", false],
    ]);

    // Classification parity: the legacy descriptions, by direction, with the stored rules equal the sheet
    // (the charity rule lands on the reserved charity category, which the sheet calls Donations).
    const { rules, categories } = await readOwner(db.app, MAIN_USER_ID, loadClassifier);
    const names = new Map(
      (await db.sql<{ id: string; name: string }[]>`SELECT id, name FROM category`).map(
        (c) => [c.id, c.name] as const,
      ),
    );
    const sheet = rows("legacy-sheet-2026.csv");
    expect(sheet).toHaveLength(24);
    let compared = 0;
    for (const [row, , , , description = "", direction = "", , category = ""] of sheet) {
      if (row === "L14") continue; // hand-classified in the source: listed as manual, excluded
      const result = classify({
        direction: (direction === "income" ? "credit" : "debit") as Direction,
        providerKind: "card",
        description,
        rules,
        categories,
      });
      const got =
        result.categoryId === null ? "Unclassified" : (names.get(result.categoryId) ?? "?");
      expect(got === "Charity" ? "Donations" : got, row).toBe(category);
      compared += 1;
    }
    expect(compared).toBe(23);
  });

  it("FR-MIG-05 a second rules run adds nothing, even after a rule was edited", async () => {
    expect((await post("/api/migration/rules/apply", upload())).statusCode).toBe(200);
    const categoriesBefore = (await db.sql`SELECT count(*)::int AS n FROM category`)[0];

    // The user edits one migrated rule: the re-run must not bring the original back.
    await db.sql`UPDATE rule SET keyword = 'fuel station', keyword_norm = 'fuel station' WHERE keyword = 'fuel'`;
    const preview = await post("/api/migration/rules/preview", upload());
    expect(
      (preview.json() as { counts: { rulesAdded: number; rulesAlreadyPresent: number } }).counts,
    ).toMatchObject({ rulesAdded: 0, rulesAlreadyPresent: 13 });

    const again = await post("/api/migration/rules/apply", upload());
    expect(again.statusCode).toBe(200);
    expect(await db.sql`SELECT count(*)::int AS n FROM rule`).toEqual([{ n: 15 }]);
    expect(await db.sql`SELECT count(*)::int AS n FROM category`).toEqual([categoriesBefore]);
    expect(await stored("expense").then((r) => r.some((x) => x.keyword === "fuel station"))).toBe(
      true,
    );
  });

  it("FR-MIG-03 the preview writes nothing; a sheet problem blocks the run before anything is written", async () => {
    const preview = await post("/api/migration/rules/preview", upload());
    expect(preview.statusCode).toBe(200);
    expect(await db.sql`SELECT count(*)::int AS n FROM rule`).toEqual([{ n: 2 }]);
    expect(
      await db.sql`SELECT count(*)::int AS n FROM audit_entry WHERE entity_type = 'migration'`,
    ).toEqual([{ n: 0 }]);

    // A rule whose category is in no mapping row: unknown names are never created silently.
    const broken = upload({
      expenseRules: field(`keyword,category,flag\nzzz,No Such Category,`),
    });
    const blocked = await post("/api/migration/rules/apply", broken);
    expect(blocked.statusCode).toBe(409);
    expect(
      (blocked.json() as { error: { code: string; issues: { code: string }[] } }).error,
    ).toMatchObject({
      code: "migration_blocked",
      issues: [{ code: "unknown_category" }],
    });
    expect(await db.sql`SELECT count(*)::int AS n FROM rule`).toEqual([{ n: 2 }]);

    // A sub category of both lists is in the mapping: its rules are listed under that problem, not as unknown.
    const mixed = await post(
      "/api/migration/rules/preview",
      upload({
        expenseRules: field("keyword,category,flag\nplumber,Lake house,\nladder,Repairs,"),
        incomeRules: field("keyword,category,flag\ntenant,Lake house,\nlease,Rent paid in,"),
        mapping: field("sub,parent\nLake house,Second home\nRepairs,Estate\nRent paid in,Estate"),
      }),
    );
    expect((mixed.json() as { issues: object[] }).issues).toEqual([
      { code: "sub_kind_conflict", name: "Lake house" },
      {
        code: "parent_kind_conflict",
        name: "Estate",
        subs: [
          { name: "Repairs", kind: "expense" },
          { name: "Rent paid in", kind: "income" },
        ],
      },
      { code: "sub_kind_conflict", name: "Lake house", list: "expense", position: 1 },
      { code: "sub_kind_conflict", name: "Lake house", list: "income", position: 1 },
    ]);

    // An unreadable row is listed by file and line, with no row text.
    const unreadable = await post(
      "/api/migration/rules/preview",
      upload({ incomeRules: field("keyword,category,flag\npayroll,Salary,maybe") }),
    );
    expect(unreadable.statusCode).toBe(422);
    expect(unreadable.json()).toMatchObject({
      error: {
        code: "unreadable_rows",
        rows: [{ file: "incomeRules", line: 2, code: "flag_invalid" }],
      },
    });

    // A file that cannot be read at all is named by its place in the form.
    const empty = await post(
      "/api/migration/rules/preview",
      upload({ mapping: { ext: "csv", data: "" } }),
    );
    expect(empty.statusCode).toBe(422);
    expect(empty.json()).toMatchObject({ error: { code: "empty_file", file: "mapping" } });
    // Also when only the reading finds the fault, not the first look at its size and type.
    const wide = await post(
      "/api/migration/rules/preview",
      upload({ incomeRules: field(`keyword${",".repeat(5_000)}\na,b,`) }),
    );
    expect(wide.json()).toMatchObject({ error: { code: "too_many_columns", file: "incomeRules" } });
  });
});
