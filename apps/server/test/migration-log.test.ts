import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createLogger, failureFields, LOG_FIELDS } from "../src/logging/index.js";
import {
  DIRECTION_EXPENSE_WORD as EXPENSE,
  DIRECTION_INCOME_WORD as INCOME,
  FLAG_YES_WORD as YES,
  TEMPLATE_HEADERS,
} from "../src/migration/vocabulary.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// The history migration part of TC-SEC-010: one attempt with every kind of trouble goes through the real app with
// invented personal-looking values in every cell, title, name and file name. The log tells the attempt from start
// to end, and none of the values is in it.
const OWNER = { sub: "sub-owner-937", email: "canary.owner@example.test" };
const CANARY = {
  keyword: "Zebulon Bakery",
  keyword2: "Quillfeather Loan",
  category: "Yarrow Flat Costs",
  category2: "Umberto Alimony",
  parent: "Osric Household",
  parent2: "Nimue Earnings",
  unknown: "Vexford Clinic",
  description: "Hyacinth Therapy Dr Plum",
  note: "Marigold owes me",
  label: "Cal 8642",
  nickname: "Petronella card",
  badProvider: "Bertram Savings",
  title: "Lorelei private title",
  fileName: "Balthazar-2026-final.csv",
  extension: "ben7",
  amount: "4917.35",
  amountMinor: "491735",
  amount2: "88231.07",
  date: "17/02/2026",
  storedDate: "2026-02-17",
  reason: "Wolfgang asked",
  owner: "canary.owner",
};

// The complete list, on purpose a second time: a field that is added to the logger alone fails here.
const FIELDS =
  "requestId userId route method status durationMs count rowNumber reason code errorType errorCode constraint where " +
  "attemptId action tryNumber outcome stage step move files file extension sizeKb columns fileRows header rows " +
  "repeated problems leftOut rulesRead rulesAdded rulesPresent categoriesAdded categoriesPresent rowsRead rowsKept " +
  "otherYears skippedLines unclassified unknownCategories sources accountsNew accountsExisting " +
  "renamedCategories added duplicate unparseable missing differing differences";

const csv = (lines: string[][]) => lines.map((cells) => cells.join(",")).join("\n");
const field = (lines: string[][], ext = "csv") => ({
  ext,
  data: Buffer.from(csv(lines), "utf8").toString("base64"),
});

let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;
let headers: Record<string, string>;

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  t = await makeApp(db.sql, mock, {}, undefined, {
    importTemplates: (provider) =>
      provider === "cal"
        ? {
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
          }
        : undefined,
  });
  const cookie = `__Host-session=${(await signIn(t, mock, OWNER)).sessionToken ?? ""}`;
  const session = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  headers = {
    cookie,
    "x-csrf-token": session.json<{ csrfToken: string }>().csrfToken,
    origin: "http://app.example.test",
  };
});
afterAll(async () => {
  await t?.app.close();
  await db?.drop();
  await mock?.close();
});

type Line = Record<string, unknown>;
const all: string[] = [];

/** Sends one request of the wizard and returns its answer with the lines that the migration wrote for it. */
async function send(url: string, payload: object | string, type?: string) {
  t.logs.length = 0;
  const response = await t.app.inject({
    method: "POST",
    url,
    headers: { ...headers, ...(type === undefined ? {} : { "content-type": type }) },
    payload,
  });
  all.push(...t.logs);
  const lines = t.logs
    .map((line) => JSON.parse(line) as Line)
    .filter((line) => String(line["event"]).startsWith("migration_"));
  return { status: response.statusCode, body: response, lines };
}
const only = (lines: Line[], event: string, fields: string[]) =>
  lines
    .filter((line) => line["event"] === `migration_${event}`)
    .map((line) => Object.fromEntries(fields.map((name) => [name, line[name]])));
const PROBLEM = ["file", "code", "count", "rows", "repeated"];

// Each reading boots a worker thread with the tsx loader (ADR 0006).
describe("the log of the history migration", { timeout: 120_000 }, () => {
  it("TC-SEC-010 FR-IMP-11#3 one attempt can be followed, and nothing from the files is in the log", async () => {
    const opened = await send("/api/migration/step", {
      step: "rules",
      move: "files",
      files: ["expenseRules", CANARY.fileName, "mapping"],
      note: CANARY.note,
    });
    expect(opened.status).toBe(204);
    expect(only(opened.lines, "step", ["step", "move", "files"])).toEqual([
      { step: "rules", move: "files", files: "expenseRules,mapping" },
    ]);
    // Words that are not ours are not written at all.
    const strange = await send("/api/migration/step", { step: CANARY.category, move: "next" });
    expect(strange.lines).toEqual([]);

    // The whole settings tab in place of the rules: many columns, another word in the third one.
    const rule = (keyword: string, category: string, flag = "") => [keyword, category, flag];
    const income = [[...TEMPLATE_HEADERS.rules[0]], rule(CANARY.keyword2, CANARY.category2, YES)];
    const mapping = [
      [...TEMPLATE_HEADERS.mapping[0]],
      [CANARY.category, CANARY.parent],
      [CANARY.category2, CANARY.parent2],
    ];
    const wide = [
      [CANARY.title, "", "", "", "", "", CANARY.title],
      [CANARY.keyword, CANARY.category, CANARY.amount, "", "", "", CANARY.note],
      [CANARY.keyword, CANARY.category, CANARY.amount],
      [CANARY.keyword, "", ""],
      [CANARY.keyword, CANARY.category, CANARY.note],
    ];
    const files = (expense: string[][], more: object = {}) => ({
      expenseRules: field(expense),
      incomeRules: field(income),
      mapping: field(mapping),
      fileName: CANARY.fileName,
      ...more,
    });
    const settings = await send("/api/migration/rules/preview", files(wide));
    expect(settings.status).toBe(422);
    expect(
      only(settings.lines, "file", [
        "file",
        "extension",
        "sizeKb",
        "fileRows",
        "columns",
        "header",
      ]),
    ).toEqual([
      {
        file: "expenseRules",
        extension: "csv",
        sizeKb: 1,
        fileRows: 5,
        columns: 7,
        header: "other",
      },
      {
        file: "incomeRules",
        extension: "csv",
        sizeKb: 1,
        fileRows: 2,
        columns: 3,
        header: "template",
      },
      { file: "mapping", extension: "csv", sizeKb: 1, fileRows: 3, columns: 2, header: "template" },
    ]);
    expect(only(settings.lines, "problem", PROBLEM)).toEqual([
      { file: "expenseRules", code: "flag_invalid", count: 3, rows: "2-3,5", repeated: "no" },
      { file: "expenseRules", code: "category_empty", count: 1, rows: "4", repeated: "no" },
    ]);
    const [result] = settings.lines.slice(-1);
    expect(result).toMatchObject({
      event: "migration_result",
      action: "rules_preview",
      tryNumber: 1,
      outcome: "refused",
      stage: "checking",
      status: 422,
      code: "unreadable_rows",
      problems: 4,
    });
    // The number of the case in the answer finds the lines, and one attempt ties the requests together.
    expect(result?.["requestId"]).toBe(settings.body.json().error.correlationId);
    expect(result?.["attemptId"]).toBe(opened.lines[0]?.["attemptId"]);
    expect(settings.lines[0]).toMatchObject({ event: "migration_started", tryNumber: 1 });

    // A file that cannot be read at all, with an ending of its own: which one it was, and nothing more.
    const broken = await send(
      "/api/migration/rules/preview",
      files(wide, { mapping: field(mapping, CANARY.extension) }),
    );
    expect(only(broken.lines, "file", ["file", "extension", "columns"])[2]).toEqual({
      file: "mapping",
      extension: "other",
      columns: undefined,
    });
    expect(only(broken.lines, "problem", PROBLEM)).toEqual([
      { file: "mapping", code: "unsupported_type", count: 1, rows: undefined, repeated: "no" },
    ]);

    // Corrected files, whose rules name a category that the mapping lacks; then the same problem again.
    const expense = [
      [...TEMPLATE_HEADERS.rules[0]],
      rule(CANARY.keyword, CANARY.category),
      rule(CANARY.description, CANARY.unknown),
      rule(CANARY.keyword, CANARY.category),
    ];
    const blocked = await send("/api/migration/rules/preview", files(expense));
    expect(blocked.status).toBe(200);
    const unknown = { file: "expenseRules", code: "unknown_category", count: 1, rows: "3" };
    expect(only(blocked.lines, "problem", PROBLEM)).toEqual([{ ...unknown, repeated: "no" }]);
    expect(only(blocked.lines, "left_out", PROBLEM)).toEqual([
      { file: "expenseRules", code: "exact_duplicate", count: 1, rows: "4", repeated: undefined },
    ]);
    const again = await send("/api/migration/rules/apply", files(expense));
    expect(again.status).toBe(409);
    expect(only(again.lines, "problem", PROBLEM)).toEqual([{ ...unknown, repeated: "yes" }]);
    expect(again.lines.at(-1)).toMatchObject({
      outcome: "refused",
      stage: "saving",
      code: "migration_blocked",
    });
    const moved = await send("/api/migration/rules/apply", files(expense.slice(0, 2)));
    expect(moved.lines.at(-1)).toMatchObject({
      action: "rules_apply",
      tryNumber: 2,
      outcome: "ok",
      stage: "done",
      rulesRead: 2,
      rulesAdded: 2,
      categoriesAdded: 4,
      problems: 0,
    });

    // The sheet: no title row, a row that cannot be read, a category that is not there, another year.
    const row = (
      category: string,
      more: Partial<Record<"date" | "amount" | "word", string>> = {},
    ) => [
      "",
      more.date ?? CANARY.date,
      more.amount ?? CANARY.amount,
      CANARY.description,
      CANARY.label,
      category,
      more.word ?? EXPENSE,
      "",
      CANARY.note,
    ];
    const sheet = {
      dataSheet: field([
        row(CANARY.category),
        row(CANARY.category),
        row(CANARY.category, { amount: CANARY.title }),
        row(CANARY.unknown, { amount: CANARY.amount2 }),
        row(CANARY.category, { date: "17/02/2025" }),
        row(CANARY.category2, { word: INCOME }),
        row(""),
      ]),
      fileName: CANARY.fileName,
    };
    const preview = await send("/api/migration/history/preview", sheet);
    expect(preview.status).toBe(200);
    expect(only(preview.lines, "file", ["columns", "header"])).toEqual([
      { columns: 9, header: "data" },
    ]);
    expect(only(preview.lines, "problem", ["code", "rows"])).toEqual([
      { code: "amount_not_a_number", rows: "3" },
      { code: "category_unknown", rows: "4" },
    ]);
    expect(preview.lines.at(-1)).toMatchObject({
      outcome: "ok",
      rowsRead: 5,
      rowsKept: 3,
      // The second row repeats the first, which is read as the titles.
      skippedLines: 1,
      otherYears: 1,
      unclassified: 1,
      unknownCategories: 1,
      sources: 1,
    });

    const load = (provider: string) =>
      send("/api/migration/history/load", {
        ...sheet,
        accounts: {
          [CANARY.label]: {
            accountKey: "cal-1",
            create: { provider, displayName: CANARY.nickname },
          },
        },
        categoryAliases: { [CANARY.unknown]: CANARY.category },
      });
    const refused = await load(CANARY.badProvider);
    expect(refused.lines.at(-1)).toMatchObject({
      outcome: "refused",
      stage: "saving",
      code: "provider_unknown",
      accountsNew: 1,
      renamedCategories: 1,
    });
    const loaded = await load("cal");
    expect(loaded.lines.at(-1)).toMatchObject({
      action: "history_load",
      tryNumber: 2,
      outcome: "ok",
      added: 3,
      duplicate: 0,
      unparseable: 1,
      differences: 0,
    });

    const [account] = await db.sql<{ key: string }[]>`SELECT key FROM account`;
    const check = await send(
      `/api/migration/compat-check?provider=cal&account=${account?.key ?? ""}&ext=csv`,
      csv([
        ["TxnDate", "Merchant", "ChargeAmount", "CardLabel"],
        [CANARY.date, CANARY.description, CANARY.amount, CANARY.label],
        [CANARY.date, CANARY.description, CANARY.title, CANARY.label],
      ]),
      "application/octet-stream",
    );
    expect(check.status).toBe(200);
    expect(only(check.lines, "problem", ["file", "code", "rows"])).toEqual([
      { file: "export", code: "amount_not_a_number", rows: "3" },
    ]);
    const accepted = await send("/api/migration/accept", {});
    expect(accepted.lines.at(-1)).toMatchObject({ action: "accept", code: "compat_check_failed" });

    const [batch] = await db.sql<{ id: string }[]>`SELECT id FROM import_batch`;
    const warning = await t.app.inject({
      method: "GET",
      url: `/api/import/history/${batch?.id ?? ""}/undo-preview`,
      headers,
    });
    const { preview: undo } = warning.json<{
      preview: Record<"modified" | "approved" | "effectiveDated", unknown[]>;
    }>();
    const undone = await send(`/api/import/history/${batch?.id ?? ""}/undo`, {
      reason: CANARY.reason,
      confirm: {
        rows: 3,
        modified: undo.modified.length,
        approved: undo.approved.length,
        effectiveDated: undo.effectiveDated.length,
      },
    });
    expect(undone.lines).toMatchObject([
      { event: "migration_result", action: "undo", outcome: "ok", count: 3 },
    ]);

    // A failure that nobody planned: the kind and the place, never the message.
    await db.sql`ALTER TABLE import_batch ADD CONSTRAINT no_more_batches CHECK (rows_added < 0) NOT VALID`;
    t.logs.length = 0;
    const failed = await load("cal");
    expect(failed.status).toBe(500);
    expect(failed.lines.at(-1)).toMatchObject({
      outcome: "failed",
      stage: "saving",
      code: "internal_error",
    });
    expect(
      t.logs.map((l) => JSON.parse(l) as Line).find((l) => l["event"] === "request_error"),
    ).toMatchObject({
      requestId: failed.lines[0]?.["requestId"],
      errorType: "postgresError",
      errorCode: "23514",
      constraint: "no_more_batches",
    });

    // After an hour without a request, another attempt.
    t.clock.now = new Date(t.clock.now.getTime() + 61 * 60_000);
    const later = await send("/api/migration/step", { step: "intro", move: "open", files: [] });
    expect(later.lines[0]).toMatchObject({ files: "none" });
    expect(later.lines[0]?.["attemptId"]).not.toBe(opened.lines[0]?.["attemptId"]);

    const text = all.join("\n");
    for (const canary of Object.values(CANARY)) expect(text).not.toContain(canary);
    const allowed = new Set(["level", "time", "event", ...FIELDS.split(" ")]);
    for (const line of all)
      for (const key of Object.keys(JSON.parse(line) as Line)) expect(allowed, key).toContain(key);
  });

  it("TC-SEC-010 FR-IMP-11#3 a field takes only its own kind of value, and the list of fields is closed", () => {
    expect([...LOG_FIELDS].sort()).toEqual(FIELDS.split(" ").sort());
    const written: string[] = [];
    const logger = createLogger({ write: (line) => written.push(line) });
    const log = (fields: object) => {
      logger.log("migration_result", fields as never);
      const { level, time, event, ...rest } = JSON.parse(written.pop() ?? "{}") as Line;
      expect([level, typeof time, event]).toEqual([30, "string", "migration_result"]);
      return rest;
    };
    expect(log({ amount: 12, description: "a", keyword: "b", fileName: "c.csv" })).toEqual({});
    expect(
      log({
        file: CANARY.fileName,
        code: CANARY.description,
        extension: "8642",
        added: 491_735,
        rowsRead: "24",
        columns: 1.5,
        rows: "8642",
        files: ["mapping", CANARY.fileName],
        where: "/home/someone/file.ts:3",
        constraint: CANARY.category,
      }),
    ).toEqual({});
    // Many scattered rows stay one short value.
    const scattered = Array.from({ length: 50 }, (_, i) => i * 2 + 1);
    expect(String(log({ rows: scattered })["rows"])).toBe(
      `${scattered.slice(0, 20).join(",")},more`,
    );

    // Of an error: the place in our code, even when the message itself looks like one.
    const error = new RangeError(`${CANARY.note} /apps/server/src/fake/place.ts:99`);
    error.stack = `RangeError: ${error.message}\n    at plan (/x/apps/server/src/migration/rules-plan.ts:212:7)`;
    expect(log(failureFields(error))).toEqual({
      errorType: "rangeError",
      where: "migration/rules-plan.ts:212",
    });
    error.stack = `RangeError: something else ${error.message.slice(5)}`;
    expect(log(failureFields(error))).toEqual({ errorType: "rangeError" });
    expect(log(failureFields(CANARY.note))).toEqual({ errorType: "unknown" });
  });
});
