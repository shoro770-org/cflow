import type { CharityResponse } from "@cflow/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { allowEverything, type Actor, type CommandDeps } from "../src/command/index.js";
import { createRule, updateRuleFields } from "../src/rules/index.js";
import { classify } from "../src/transactions/index.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";
import { loadCore } from "./support/ds-core.js";

// TC-CHR-030: a stored category or flag change moves the charity figures at once; a later rule change rewrites
// no stored row (FR-CHR-05#1, FR-RUL-08#1). Expected figures come from docs/qa/test-cases/charity.md (rows a to e)
// and docs/qa/fixtures/README.md, never from the code under test. Invented data only.
const OWNER = { sub: "sub-owner-330", email: "owner@example.test" };
let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;
let cookie = "";
let deps: CommandDeps;
let actor: Actor;
let chr: Map<string, string>;
let core: Map<string, string>;

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  const [user] = await db.sql<{ id: string }[]>`
    INSERT INTO app_user (email) VALUES (${OWNER.email}) RETURNING id`;
  actor = { userId: user?.id ?? "" };
  deps = { sql: db.sql, policy: allowEverything, now: () => new Date() };
  core = await loadCore(db.sql, ["ds-core-ledger.csv", "ds-chr-a.csv"]);
  chr = core;
  t = await makeApp(db.sql, mock);
  cookie = `__Host-session=${(await signIn(t, mock, OWNER)).sessionToken ?? ""}`;
});
afterAll(async () => {
  await t?.app.close();
  await db?.drop();
  await mock?.close();
});

const micro = (agorot: bigint): string => (agorot * 10_000n).toString();
const month = async (m: string) =>
  (
    (
      await t.app.inject({ method: "GET", url: "/api/charity", headers: { cookie } })
    ).json() as CharityResponse
  ).months.find((x) => x.month === m);
const sub = async (name: string): Promise<string> =>
  (
    await db.sql<{ id: string }[]>`
      SELECT id FROM category WHERE name = ${name} AND status = 'active' AND reserved_key IS NULL`
  )[0]?.id ?? "";
const row = async (id: string) =>
  (
    await db.sql<{ maaser_flag: boolean; source: string }[]>`
      SELECT maaser_flag, classification_source AS source FROM transaction WHERE id = ${id}`
  )[0];

describe("charity figures follow stored edits", () => {
  it("TC-CHR-030 rows a, b: reclassifying into and out of Donations moves donated and remaining at once", async () => {
    const may = await month("2026-05");
    const donated0 = BigInt(may?.donated ?? "0");
    const remaining0 = BigInt(may?.remaining ?? "0");
    expect([donated0, remaining0]).toEqual([BigInt(micro(30000n)), BigInt(micro(130000n))]);
    // Row a: H05 (groceries 800.00) into Donations.
    await classify(deps, actor, {
      transactionId: chr.get("H05") ?? "",
      categoryId: await sub("Donations"),
    });
    const a = await month("2026-05");
    expect([a?.donated, a?.remaining]).toEqual([micro(110000n), micro(50000n)]);
    // Row b: H06 (300.00) from Donations to Groceries.
    await classify(deps, actor, {
      transactionId: chr.get("H06") ?? "",
      categoryId: await sub("Groceries"),
    });
    const b = await month("2026-05");
    expect([b?.donated, b?.remaining]).toEqual([micro(80000n), micro(80000n)]);
  });

  it("TC-CHR-030 rows c to e: a flag change or a swap of two rows moves the January figures; a rule change rewrites no stored row", async () => {
    // Row c: the flag of C05 (Courses 600.00) from 1 to 0.
    const before = await month("2026-01");
    expect(before?.required).toBe(micro(145600n));
    await classify(deps, actor, { transactionId: core.get("C05") ?? "", maaserFlag: false });
    const c = await month("2026-01");
    expect([c?.base, c?.maaser, c?.extra, c?.required]).toEqual([
      "788000",
      micro(78800n),
      micro(78800n),
      micro(157600n),
    ]);
    expect((await row(core.get("C05") ?? ""))?.source).toBe("manual");

    // Row e: C02 into Donations, then C06 (a donation) into Groceries.
    const donated0 = BigInt(c?.donated ?? "0");
    await classify(deps, actor, {
      transactionId: core.get("C02") ?? "",
      categoryId: await sub("Donations"),
    });
    await classify(deps, actor, {
      transactionId: core.get("C06") ?? "",
      categoryId: await sub("Groceries"),
    });
    const e = await month("2026-01");
    expect(BigInt(e?.donated ?? "0") - donated0).toBe(BigInt(micro(12050n)));
    expect(e?.required).toBe(c?.required);

    // Row d: changing the flag of the rule that set a stored flag leaves the stored row alone.
    const rule = await createRule(deps, actor, {
      list: "expense",
      keyword: "kiosk",
      targetCategoryId: await sub("Eating out"),
      maaserFlag: true,
    });
    const id = core.get("C07") ?? "";
    await db.sql`UPDATE transaction SET maaser_flag = true, classification_source = 'rule' WHERE id = ${id}`;
    await updateRuleFields(deps, actor, { ruleId: rule.id, maaserFlag: false });
    expect(await row(id)).toEqual({ maaser_flag: true, source: "rule" });
  });
});
