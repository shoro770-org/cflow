import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  UPLOAD_LIMITS,
  UploadBusyError,
  UploadGuard,
  type UploadLimits,
} from "../src/import/index.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// M10-10: the uploads of one user are counted and files are read one at a time (ADR 0022). Invented rows only.
const OWNER = { sub: "sub-owner-901", email: "owner@example.test" };
const SPOUSE = { sub: "sub-spouse-902", email: "spouse@example.test" };
const TEMPLATE = {
  provider: "cal-style",
  kind: "card",
  header: { marker: "TxnDate" },
  dateFormat: "DD/MM/YYYY",
  columns: { date: "TxnDate", description: "Merchant", amount: "ChargeAmount", account: "Card" },
};
const FILE = "TxnDate,Merchant,ChargeAmount,Card\n01/03/2026,Alpha Market,100.00,CARD-A\n";

let db: ThrowawayDb;
let mock: MockOidc;
type Who = { cookie: string; csrf: string };

async function boot(uploadLimits?: Partial<UploadLimits>) {
  const t = await makeApp(db.app, mock, {}, undefined, {
    importTemplates: (provider) => (provider === "cal" ? TEMPLATE : undefined),
    uploadLimits: { ...UPLOAD_LIMITS, ...uploadLimits },
  });
  const enter = async (identity: typeof OWNER, ip: string): Promise<Who> => {
    const cookie = `__Host-session=${(await signIn(t, mock, identity, ip)).sessionToken ?? ""}`;
    const info = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
    return { cookie, csrf: (info.json() as { csrfToken: string }).csrfToken };
  };
  return { t, owner: await enter(OWNER, "10.0.0.1"), spouse: await enter(SPOUSE, "10.0.0.2") };
}

const upload = async (t: TestApp, who: Who, url = "/api/import/preview", json?: object) => {
  const response = await t.app.inject({
    method: "POST",
    url: json === undefined ? `${url}?provider=cal&account=cal-1&ext=csv` : url,
    headers: {
      cookie: who.cookie,
      "x-csrf-token": who.csrf,
      origin: "http://app.example.test",
      ...(json === undefined ? { "content-type": "application/octet-stream" } : {}),
    },
    payload: json ?? Buffer.from(FILE),
  });
  const body = response.json() as { error?: { code: string } };
  return {
    status: response.statusCode,
    code: body.error?.code,
    retryAfter: response.headers["retry-after"],
  };
};

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email}), (${SPOUSE.email})`;
  const app = await boot();
  for (const who of [app.owner, app.spouse])
    expect(
      (
        await app.t.app.inject({
          method: "POST",
          url: "/api/accounts",
          headers: {
            cookie: who.cookie,
            "x-csrf-token": who.csrf,
            origin: "http://app.example.test",
          },
          payload: { provider: "cal", name: "My card" },
        })
      ).statusCode,
    ).toBe(201);
  await app.t.app.close();
});
afterAll(async () => {
  await db?.drop();
  await mock?.close();
});

describe("uploads", () => {
  it(
    "TC-SEC-011 NFR-SEC-03#4 a user's uploads are counted, and another user's are not affected",
    { timeout: 20_000 },
    async () => {
      const { t, owner, spouse } = await boot();
      const sample = {
        template: TEMPLATE,
        ext: "csv",
        sample: Buffer.from(FILE).toString("base64"),
      };
      // Every way to upload a provider file counts together, also one that is refused.
      expect((await upload(t, owner)).status).toBe(200);
      expect((await upload(t, owner, "/api/templates/test", sample)).status).toBe(200);
      for (let n = 1; n <= 8; n += 1)
        expect((await upload(t, owner, "/api/import/preview", {})).status, String(n)).toBe(400);
      expect(await upload(t, owner)).toEqual({
        status: 429,
        code: "too_many_uploads",
        retryAfter: "600",
      });
      expect((await upload(t, owner, "/api/templates/test", sample)).status).toBe(429);
      expect((await upload(t, owner, "/api/migration/compat-check")).status).toBe(429);
      expect((await upload(t, spouse)).status).toBe(200);
      // The rest of the application still answers, and after ten minutes so does the upload.
      const page = await t.app.inject({
        method: "GET",
        url: "/api/accounts",
        headers: { cookie: owner.cookie },
      });
      expect(page.statusCode).toBe(200);
      t.clock.now = new Date(t.clock.now.getTime() + 10 * 60_000 + 1);
      expect((await upload(t, owner)).status).toBe(200);
      await t.app.close();
    },
  );

  it(
    "TC-SEC-011 NFR-SEC-03#4 files of different users wait in line; a full line says busy and keeps nothing",
    { timeout: 20_000 },
    async () => {
      // Two at the same moment: both are read, one after the other.
      const line = await boot();
      const both = await Promise.all([upload(line.t, line.owner), upload(line.t, line.spouse)]);
      expect(both.map((r) => r.status)).toEqual([200, 200]);
      // One user holds one place in the line.
      const twice = await Promise.all([upload(line.t, line.owner), upload(line.t, line.owner)]);
      expect(twice.map((r) => r.status).sort()).toEqual([200, 503]);
      await line.t.app.close();
      // No room to wait: the second is refused with a reason and the time to try again.
      const full = await boot({ maxWaiting: 0 });
      const results = await Promise.all([upload(full.t, full.owner), upload(full.t, full.spouse)]);
      expect(results).toContainEqual({ status: 200, code: undefined, retryAfter: undefined });
      expect(results).toContainEqual({ status: 503, code: "busy", retryAfter: "10" });
      expect((await upload(full.t, full.spouse)).status).toBe(200);
      await full.t.app.close();
    },
  );

  it("TC-SEC-011 NFR-SEC-03#4 one file is read at a time, in order, also after a failure or a wait that ran out", async () => {
    const guard = new UploadGuard(
      () => new Date(),
      () => {
        throw new Error("not used");
      },
      { maxWaiting: 2, maxWaitMs: 40 },
    );
    const log: string[] = [];
    let active = 0;
    const file = (name: string, ms: number, fails = false) =>
      guard.read(name, async () => {
        active += 1;
        expect(active).toBe(1);
        log.push(name);
        await new Promise((resolve) => setTimeout(resolve, ms));
        active -= 1;
        if (fails) throw new Error("unreadable");
        return name;
      });
    const settled = await Promise.allSettled([
      file("a", 5, true),
      file("b", 80),
      file("c", 1),
      file("d", 1),
    ]);
    // "d" finds the line full; "c" waits longer than allowed while "b" is read.
    expect(settled.map((s) => s.status)).toEqual(["rejected", "fulfilled", "rejected", "rejected"]);
    for (const index of [2, 3])
      expect((settled[index] as PromiseRejectedResult).reason).toBeInstanceOf(UploadBusyError);
    expect(log).toEqual(["a", "b"]);
    expect(await file("c", 1)).toBe("c");
  });
});
