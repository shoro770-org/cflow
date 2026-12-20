// Starts everything the sign-in journey needs in ONE process: a local mock identity provider (never Google), a
// throwaway PostgreSQL database with the two household users, and the application serving the built web app.
// Used by the Playwright web server; ports are fixed so the tests and the provider agree.
import { loadConfig } from "../../apps/server/src/config/index.js";
import { buildApp } from "../../apps/server/src/http/app.js";
import { startMockOidc } from "../../apps/server/test/support/mock-oidc.js";
import { loadCore } from "../../apps/server/test/support/ds-core.js";
import { createThrowawayDb } from "../../apps/server/test/support/test-db.js";

const APP_PORT = 4180;
const MOCK_PORT = 4181;
// Extra ledgers, one application and database each, behind the same mock identity provider: the specs that need
// a different ledger than DS-CORE point their base URL at one of these ports (e2e/tests/charity-ledgers.spec.ts).
const EXTRA_LEDGERS: { port: number; files: string[] }[] = [
  { port: 4182, files: ["ds-chr-carry.csv", "ds-chr-carry-over-addon.csv"] }, // DS-CHR-OVER
  { port: 4183, files: ["ds-chr-round.csv"] }, // DS-CHR-ROUND
];

const mock = await startMockOidc("e2e-client", MOCK_PORT);
const databases: { drop(): Promise<void> }[] = [];
const apps: { close(): Promise<unknown> }[] = [];

async function serve(port: number, files: string | string[]): Promise<void> {
  const db = await createThrowawayDb();
  databases.push(db);
  await db.sql`INSERT INTO app_user (email) VALUES ('owner@example.test'), ('spouse@example.test')`;
  // A synthetic ledger (invented rows): the data of a journey, the oracle of its numbers.
  await loadCore(db.sql, files);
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
  const app = await buildApp({ config, logSink: { write: () => undefined }, db: db.sql });
  await app.listen({ port, host: "127.0.0.1" });
  apps.push(app);
}

// The main application listens last: the Playwright web server waits for its /health, so the others are ready too.
for (const ledger of EXTRA_LEDGERS) await serve(ledger.port, ledger.files);
await serve(APP_PORT, "ds-core-ledger.csv"); // DS-CORE: 33 invented rows

const stop = async () => {
  for (const app of apps) await app.close();
  await mock.close();
  for (const db of databases) await db.drop();
  process.exit(0);
};
process.on("SIGTERM", () => void stop());
process.on("SIGINT", () => void stop());
