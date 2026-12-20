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

const mock = await startMockOidc("e2e-client", MOCK_PORT);
const db = await createThrowawayDb();
await db.sql`INSERT INTO app_user (email) VALUES ('owner@example.test'), ('spouse@example.test')`;
// The synthetic DS-CORE ledger (33 invented rows): the data of the dashboard journey, the oracle of its numbers.
await loadCore(db.sql);
const config = loadConfig({
  NODE_ENV: "test",
  PORT: String(APP_PORT),
  HOST: "127.0.0.1",
  COOKIE_SECURE: "false",
  TRUST_PROXY: "true",
  PUBLIC_BASE_URL: `http://localhost:${APP_PORT}`,
  OIDC_ISSUER: mock.issuer,
  OIDC_CLIENT_ID: mock.clientId,
  OIDC_CLIENT_SECRET: mock.clientSecret,
  WEB_DIST_DIR: new URL("../../apps/web/dist", import.meta.url).pathname,
});
const app = await buildApp({ config, logSink: { write: () => undefined }, db: db.sql });
await app.listen({ port: APP_PORT, host: "127.0.0.1" });

const stop = async () => {
  await app.close();
  await mock.close();
  await db.drop();
  process.exit(0);
};
process.on("SIGTERM", () => void stop());
process.on("SIGINT", () => void stop());
