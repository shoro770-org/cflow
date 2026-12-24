// Starts everything the sign-in journey needs in ONE process: a local mock identity provider (never Google), a
// throwaway PostgreSQL database with two users (the data belongs to the first), and the application serving the built web app.
// Used by the Playwright web server; ports are fixed so the tests and the provider agree.
import { loadConfig } from "../../apps/server/src/config/index.js";
import { buildApp } from "../../apps/server/src/http/app.js";
import { startMockOidc } from "../../apps/server/test/support/mock-oidc.js";
import { loadCore } from "../../apps/server/test/support/ds-core.js";
import { createThrowawayDb } from "../../apps/server/test/support/test-db.js";
import type { Sql } from "../../apps/server/src/db/client.js";
import { applyApproval } from "../../apps/server/src/approval/index.js";
import { allowEverything } from "../../apps/server/src/command/index.js";
import { addCalAccount, CAL_TEMPLATE, importFixture, loadRules, scenarioU1 } from "./ledgers.js";

const APP_PORT = 4180;
const MOCK_PORT = 4181;
// Extra ledgers, one application and database each, behind the same mock identity provider: the specs that need
// a different ledger than DS-CORE point their base URL at one of these ports (e2e/tests/charity-ledgers.spec.ts,
// e2e/tests/import-*.spec.ts).
type Setup = (sql: Sql) => Promise<unknown>;
const ledger =
  (files: string[]): Setup =>
  (sql) =>
    loadCore(sql, files);
const EXTRA_LEDGERS: { port: number; setup: Setup }[] = [
  { port: 4182, setup: ledger(["ds-chr-carry.csv", "ds-chr-carry-over-addon.csv"]) }, // DS-CHR-OVER
  { port: 4183, setup: ledger(["ds-chr-round.csv"]) }, // DS-CHR-ROUND
  // TC-E2E-002: DS-CORE without the Cal rows the journey imports (C33, set by hand, stays) and the rule set.
  {
    port: 4184,
    setup: async (sql) => {
      await loadCore(
        sql,
        "ds-core-ledger.csv",
        (row) => row.provider !== "Cal" || row.key === "C33",
      );
      await loadRules(sql);
    },
  },
  // TC-E2E-003: imp-ovl-1 already imported into an empty ledger; the journey imports imp-ovl-2.
  {
    port: 4185,
    setup: async (sql) => {
      await addCalAccount(sql, "cal-ovl");
      await importFixture(sql, "cal-ovl", "imp-ovl-1.csv", "ovl-1.csv");
    },
  },
  { port: 4186, setup: (sql) => addCalAccount(sql, "cal-bad") }, // TC-E2E-004: an empty ledger
  { port: 4187, setup: (sql) => scenarioU1(sql, "cal-u1") }, // TC-E2E-005: scenario U1
  // TC-E2E-008: DS-CORE on its own, so approving March leaves the shared ledger of the other specs unapproved.
  { port: 4188, setup: ledger(["ds-core-ledger.csv"]) },
  // TC-E2E-019: DS-CORE with January approved, so C02 starts with an approval in its history.
  {
    port: 4189,
    setup: async (sql) => {
      await loadCore(sql, ["ds-core-ledger.csv"]);
      const [owner] = await sql<{ id: string }[]>`
        SELECT id FROM app_user WHERE email = 'owner@example.test'`;
      await applyApproval(
        { sql, policy: allowEverything, now: () => new Date() },
        { userId: owner?.id ?? "" },
        {
          action: "approve",
          scope: { kind: "period", from: "2026-01-01", to: "2026-01-31" },
          confirm: true,
        },
      );
    },
  },
  // TC-E2E-006: DS-CORE on its own, so classifying from the work queue leaves the shared ledger unchanged.
  { port: 4190, setup: ledger(["ds-core-ledger.csv"]) },
  // TC-E2E-007: DS-APR (P1 and P2 approved) under the reference rule set ds-rules.csv.
  {
    port: 4191,
    setup: async (sql) => {
      const ids = await loadCore(sql, "ds-apr-ledger.csv");
      await sql`UPDATE transaction SET approval_state = 'approved', approved_at = now()
                WHERE id IN ${sql([ids.get("P1") ?? "", ids.get("P2") ?? ""])}`;
      await loadRules(sql);
    },
  },
  // TC-E2E-018: an empty ledger; the journey migrates the invented legacy sheet through the wizard.
  { port: 4192, setup: async () => undefined },
  // TC-E2E-021: the first user has already imported imp-ovl-1 into an account with the key a new user gets too.
  // The journey changes the data set of its user for good, so a second attempt signs in as somebody else.
  {
    port: 4193,
    setup: async (sql) => {
      await sql`INSERT INTO app_user (email) VALUES ('newcomer@example.test')`;
      await addCalAccount(sql, "cal-1");
      await importFixture(sql, "cal-1", "imp-ovl-1.csv", "ovl-1.csv");
    },
  },
];

const mock = await startMockOidc("e2e-client", MOCK_PORT);
const databases: { drop(): Promise<void> }[] = [];
const apps: { close(): Promise<unknown> }[] = [];

async function serve(port: number, setup: Setup): Promise<void> {
  const db = await createThrowawayDb();
  databases.push(db);
  await db.sql`INSERT INTO app_user (email) VALUES ('owner@example.test'), ('spouse@example.test')`;
  // A synthetic ledger (invented rows): the data of a journey, the oracle of its numbers.
  await setup(db.sql);
  const config = loadConfig({
    NODE_ENV: "test",
    PORT: String(port),
    HOST: "127.0.0.1",
    COOKIE_SECURE: "false",
    TRUST_PROXY: "true",
    PUBLIC_BASE_URL: `http://localhost:${port}`,
    OIDC_ISSUER: mock.issuer,
    OIDC_CLIENT_ID: mock.clientId,
    OIDC_CLIENT_SECRET: mock.clientSecret,
    WEB_DIST_DIR: new URL("../../apps/web/dist", import.meta.url).pathname,
  });
  // Every ledger reads Cal-style files (the invented layout of the import fixtures); no other provider is ready.
  const app = await buildApp({
    config,
    logSink: { write: () => undefined },
    db: db.app,
    importTemplates: (provider) => (provider === "cal" ? CAL_TEMPLATE : undefined),
  });
  await app.listen({ port, host: "127.0.0.1" });
  apps.push(app);
}

// The main application listens last: the Playwright web server waits for its /health, so the others are ready too.
for (const extra of EXTRA_LEDGERS) await serve(extra.port, extra.setup);
await serve(APP_PORT, ledger(["ds-core-ledger.csv"])); // DS-CORE: 33 invented rows

const stop = async () => {
  for (const app of apps) await app.close();
  await mock.close();
  for (const db of databases) await db.drop();
  process.exit(0);
};
process.on("SIGTERM", () => void stop());
process.on("SIGINT", () => void stop());
