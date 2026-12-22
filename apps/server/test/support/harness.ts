import type { FastifyInstance } from "fastify";
import { loadConfig, type Config } from "../../src/config/index.js";
import { buildApp, type AppOptions } from "../../src/http/app.js";
import type { Sql } from "../../src/db/client.js";
import type { MockIdentity, MockOidc } from "./mock-oidc.js";

export const BASE_URL = "http://app.example.test";

export interface TestApp {
  app: FastifyInstance;
  logs: string[];
  clock: { now: Date };
  config: Config;
}

export function envFor(
  mock: MockOidc,
  overrides: Record<string, string> = {},
): Record<string, string> {
  return {
    NODE_ENV: "test",
    COOKIE_SECURE: "true",
    PUBLIC_BASE_URL: BASE_URL,
    OIDC_ISSUER: mock.issuer,
    OIDC_CLIENT_ID: mock.clientId,
    OIDC_CLIENT_SECRET: mock.clientSecret,
    ...overrides,
  };
}

export async function makeApp(
  sql: Sql,
  mock: MockOidc,
  overrides: Record<string, string> = {},
  setup?: (app: FastifyInstance) => void,
  extra: Partial<AppOptions> = {},
): Promise<TestApp> {
  const logs: string[] = [];
  const clock = { now: new Date("2026-03-01T08:00:00Z") };
  const config = loadConfig(envFor(mock, overrides));
  const app = await buildApp({
    config,
    logSink: { write: (line) => logs.push(line) },
    db: sql,
    now: () => clock.now,
    // Tests send many files at one moment of the fake clock; the real limits are TC-SEC-011.
    uploadLimits: { files: 10_000, sheets: 10_000 },
    ...extra,
  });
  setup?.(app);
  return { app, logs, clock, config };
}

export function cookieHeader(setCookie: string | string[] | undefined): string {
  return [setCookie ?? []]
    .flat()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

export function cookieValue(
  setCookie: string | string[] | undefined,
  name: string,
): string | undefined {
  return [setCookie ?? []]
    .flat()
    .map((cookie) => cookie.split(";")[0] ?? "")
    .find((pair) => pair.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

export interface SignInResult {
  location: string;
  sessionToken: string | undefined;
  setCookie: string[];
}

/** Walks the whole flow against the mock provider, as a browser would, and returns where it ended. */
export async function signIn(
  t: TestApp,
  mock: MockOidc,
  identity: MockIdentity,
  ip = "10.0.0.1",
): Promise<SignInResult> {
  mock.signInAs(identity);
  const start = await t.app.inject({
    method: "GET",
    url: "/api/auth/google/start",
    remoteAddress: ip,
  });
  if (start.statusCode !== 303)
    return { location: `status:${start.statusCode}`, sessionToken: undefined, setCookie: [] };
  const toProvider = await fetch(String(start.headers.location), { redirect: "manual" });
  const callback = new URL(toProvider.headers.get("location") ?? "");
  const done = await t.app.inject({
    method: "GET",
    url: callback.pathname + callback.search,
    remoteAddress: ip,
    headers: { cookie: cookieHeader(start.headers["set-cookie"]) },
  });
  const setCookie = [done.headers["set-cookie"] ?? []].flat();
  if (done.statusCode === 429)
    return { location: "status:429", sessionToken: undefined, setCookie };
  return {
    location: String(done.headers.location),
    sessionToken: cookieValue(setCookie, "__Host-session"),
    setCookie,
  };
}
