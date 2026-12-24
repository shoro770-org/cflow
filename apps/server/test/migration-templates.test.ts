import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  templateCsv,
  templateLayout,
  type TemplateFile,
} from "../../web/src/features/migration/templates.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// What the migration wizard tells people to upload (docs/qa/test-cases/migration.md TC-MIG-019): the template it
// offers for download, and a file filled with the example rows it shows, in both languages of the page.
const OWNER = { sub: "sub-owner-819", email: "owner@example.test" };
const LOCALES = join(import.meta.dirname, "../../web/src/i18n/locales");

function translator(language: string) {
  const catalog = JSON.parse(readFileSync(join(LOCALES, `${language}.json`), "utf8")) as object;
  return (key: string, values: Record<string, string>): string => {
    const text = key
      .split(".")
      .reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], catalog) as string;
    return text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => values[name] ?? "");
  };
}

/** The upload of one wizard file: its header row, and the example rows when it is filled. */
function file(name: TemplateFile, language: string, filled: boolean) {
  const { columns, examples } = templateLayout(name, translator(language));
  const text = templateCsv([columns.map((c) => c.name), ...(filled ? examples : [])]);
  return { ext: "csv", data: Buffer.from(text, "utf8").toString("base64") };
}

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
  it("TC-MIG-019 the wizard accepts its own template, empty and filled with its example rows", async () => {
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

    for (const language of ["he", "en"]) {
      for (const filled of [false, true]) {
        const dataSheet = file("sheet", language, filled);
        const rules = await post("/api/migration/rules/preview", {
          expenseRules: file("expense", language, filled),
          incomeRules: file("income", language, filled),
          mapping: file("mapping", language, filled),
          dataSheet,
        });
        expect(rules.statusCode).toBe(200);
        expect(rules.json()).toMatchObject({
          counts: {
            rulesRead: filled ? { expense: 2, income: 2 } : { expense: 0, income: 0 },
            rulesAdded: filled ? 4 : 0,
            parentsCreated: filled ? 2 : 0,
            subsCreated: filled ? 4 : 0,
          },
          issues: [],
          cleanup: [],
        });

        // The log knows its own template by the titles (TEMPLATE_HEADERS).
        const titles = t.logs
          .splice(0)
          .map((line) => JSON.parse(line) as { event: string; header?: string })
          .filter((line) => line.event === "migration_file")
          .map((line) => line.header);
        expect(titles).toEqual(["template", "template", "template", "template"]);

        const history = await post("/api/migration/history/preview", { dataSheet });
        expect(history.statusCode).toBe(200);
        expect(history.json()).toMatchObject({
          rowsRead: filled ? 3 : 0,
          rows: filled ? 3 : 0,
          unclassified: filled ? 1 : 0,
          errors: [],
          outsideYear: {},
        });
        t.logs.length = 0;
      }
    }
  });
});
