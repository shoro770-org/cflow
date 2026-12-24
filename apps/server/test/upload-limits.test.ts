import { request } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ReadingLine,
  UPLOAD_LIMITS,
  UploadBusyError,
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

const sample = { template: TEMPLATE, ext: "csv", sample: Buffer.from(FILE).toString("base64") };
const file = (text: string) => ({ ext: "csv", data: Buffer.from(text).toString("base64") });
const lists = {
  expenseRules: file("Keyword,Category,Flag\n"),
  incomeRules: file("Keyword,Category,Flag\n"),
  mapping: file("Sub,Parent\n"),
};
const sheet = { dataSheet: file("Id,Date,Amount,Description,Source,Category,Kind,Flag,Notes\n") };

/** Every route that takes a file, with a request that is read; compared below with the routes of the application. */
const UPLOADS: Record<string, object | undefined> = {
  "/api/import/preview": undefined,
  "/api/migration/compat-check": undefined,
  "/api/templates/test": sample,
  "/api/migration/rules/preview": lists,
  "/api/migration/rules/apply": lists,
  "/api/migration/history/preview": sheet,
  "/api/migration/history/load": { ...sheet, accounts: {} },
};

const kept = async () => {
  const [row] = await db.sql`
    SELECT (SELECT count(*) FROM import_batch) AS batches, (SELECT count(*) FROM migration_check) AS checks,
      (SELECT count(*) FROM audit_entry WHERE action NOT LIKE 'auth.%') AS entries`;
  return row;
};
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// A worker thread reads each file and boots with the tsx loader: seconds, when other files run at the same time.
describe("uploads", { timeout: 60_000 }, () => {
  it("TC-SEC-011 NFR-SEC-03#4 a user's uploads are counted, and another user's are not affected", async () => {
    const { t, owner, spouse } = await boot();
    // Every way to upload a provider file counts together, also one that is refused for what it holds.
    expect((await upload(t, owner)).status).toBe(200);
    expect((await upload(t, owner, "/api/templates/test", sample)).status).toBe(200);
    const broken = () => upload(t, owner, "/api/import/preview", {});
    const later = (seconds: number) => {
      t.clock.now = new Date(t.clock.now.getTime() + seconds * 1000);
    };
    // Ten seconds apart: the first two at 0:00, the thirtieth at 4:40.
    for (let n = 1; n <= 28; n += 1) {
      later(10);
      expect((await broken()).status, String(n)).toBe(400);
    }
    later(20);
    const refused = { status: 429, code: "too_many_uploads", retryAfter: "300" };
    expect(await upload(t, owner)).toEqual(refused);
    expect(await upload(t, owner, "/api/templates/test", sample)).toEqual(refused);
    expect(await upload(t, owner, "/api/migration/compat-check")).toEqual(refused);
    expect((await upload(t, spouse)).status).toBe(200);
    // The rest of the application still answers.
    const page = await t.app.inject({
      method: "GET",
      url: "/api/accounts",
      headers: { cookie: owner.cookie },
    });
    expect(page.statusCode).toBe(200);
    // A second early it is still refused; at the stated time it is taken, and so is the next that became free.
    later(299);
    expect(await broken()).toEqual({ ...refused, retryAfter: "1" });
    later(1);
    expect([(await broken()).status, (await broken()).status]).toEqual([400, 400]);
    expect(await broken()).toEqual({ ...refused, retryAfter: "10" });
    later(10);
    expect((await broken()).status).toBe(400);
    await t.app.close();
  });

  it("TC-SEC-011 NFR-SEC-03#4 every route that takes a file has the count and the line, and a refused one keeps nothing", async () => {
    const urls = Object.keys(UPLOADS);
    const all = async (t: TestApp, who: Who) => {
      const answers: Record<string, string> = {};
      for (const url of urls) {
        const { status, code, retryAfter } = await upload(t, who, url, UPLOADS[url]);
        answers[url] = `${status} ${code ?? ""} ${retryAfter ?? ""}`.trim();
      }
      return answers;
    };
    const each = (answer: string) => Object.fromEntries(urls.map((url) => [url, answer]));
    const before = await kept();

    // A new route for large bodies cannot leave the guard out.
    const bare = await makeApp(db.app, mock, {}, (app) => {
      expect(() =>
        app.post(
          "/api/test/large",
          { config: { action: "import.stage" }, bodyLimit: 2 * 1024 * 1024 },
          async () => ({}),
        ),
      ).toThrow(/upload kind/);
    });
    await bare.app.close();

    const counted = await boot({ files: 0, sheets: 0 });
    expect([...counted.t.app.uploadRoutes.keys()].sort()).toEqual(
      urls.map((url) => `POST ${url}`).sort(),
    );
    expect(await all(counted.t, counted.owner)).toEqual(each("429 too_many_uploads 600"));
    await counted.t.app.close();

    // No room at all: refused before the body is received, and not counted.
    const full = await boot({ maxWaiting: -1, files: 1 });
    expect(await all(full.t, full.owner)).toEqual(each("503 busy 10"));
    await full.t.app.close();

    // Someone else's file is being read: every route waits for its turn, then gives up.
    const line = await boot({ maxWaitMs: 50 });
    const other = line.t.app.uploads?.line;
    if (other === undefined) throw new Error("no line");
    let finish = () => {};
    const reading = other.read(
      other.enter("someone-else"),
      () => new Promise<void>((resolve) => (finish = resolve)),
    );
    expect(await all(line.t, line.owner)).toEqual(each("503 busy 10"));
    expect(await kept()).toEqual(before);
    finish();
    await reading;
    for (const url of urls)
      expect([429, 503], url).not.toContain(
        (await upload(line.t, line.spouse, url, UPLOADS[url])).status,
      );
    await line.t.app.close();
  });

  it("TC-SEC-011 NFR-SEC-03#4 a user holds one place, and a closed or stalled connection gives it back", async () => {
    const { t, owner, spouse } = await boot({ maxReceiveMs: 2000 });
    // Two at the same moment from two users: both are read. Two from one user: the second is refused.
    const both = await Promise.all([upload(t, owner), upload(t, spouse)]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    const twice = await Promise.all([upload(t, owner), upload(t, owner)]);
    expect(twice).toContainEqual({ status: 200, code: undefined, retryAfter: undefined });
    expect(twice).toContainEqual({ status: 503, code: "previous_upload", retryAfter: "10" });

    // Over a real connection, while another file is read: the browser is closed, then a file that never arrives.
    const base = await t.app.listen({ port: 0, host: "127.0.0.1" });
    const line = t.app.uploads?.line;
    if (line === undefined) throw new Error("no line");
    const [user] = await db.sql<
      { id: string }[]
    >`SELECT id FROM app_user WHERE email = ${OWNER.email}`;
    const ownerId = user?.id ?? "";
    let finish = () => {};
    const reading = line.read(
      line.enter("someone-else"),
      () => new Promise<void>((resolve) => (finish = resolve)),
    );
    const headers = {
      cookie: owner.cookie,
      "x-csrf-token": owner.csrf,
      origin: "http://app.example.test",
      "content-type": "application/octet-stream",
    };
    const url = `${base}/api/import/preview?provider=cal&account=cal-1&ext=csv`;
    const closing = new AbortController();
    const closed = fetch(url, { method: "POST", headers, body: FILE, signal: closing.signal });
    // Asked of the line itself: a request that asks would take the place for a moment and refuse the one under test.
    const held = () => {
      try {
        line.leave(line.enter(ownerId));
        return false;
      } catch {
        return true;
      }
    };
    while (!held()) await pause(5);
    const tried = async () => (await upload(t, owner, "/api/import/preview", {})).code;
    expect(await tried()).toBe("previous_upload");
    closing.abort();
    await expect(closed).rejects.toThrow();
    while (held()) await pause(5);

    const stalled = request(url, {
      method: "POST",
      headers: { ...headers, "content-length": "1000" },
    });
    const cut = new Promise((resolve) => stalled.once("error", resolve));
    stalled.write("TxnDate");
    while (!held()) await pause(5);
    await cut;
    while (held()) await pause(5);
    expect(await tried()).toBe("invalid_request");
    finish();
    await reading;
    expect((await upload(t, owner)).status).toBe(200);
    await t.app.close();
  });

  it("TC-SEC-011 NFR-SEC-03#4 one file is read at a time, in order, also after a failure, a wait that ran out and a sender who left", async () => {
    const line = new ReadingLine({ maxWaiting: 4, maxWaitMs: 60, maxReceiveMs: 1_000 });
    const log: string[] = [];
    let active = 0;
    const read = (place: ReturnType<ReadingLine["enter"]>, ms: number, fails = false) =>
      line
        .read(place, async () => {
          active += 1;
          expect(active).toBe(1);
          log.push(place.userId);
          await pause(ms);
          active -= 1;
          if (fails) throw new Error("unreadable");
        })
        .finally(() => line.leave(place));
    const [a, b, c, d, e] = ["a", "b", "c", "d", "e"].map((name) => line.enter(name));
    if (!a || !b || !c || !d || !e) throw new Error("no place");
    expect(() => line.enter("f")).toThrow(new UploadBusyError("busy"));
    expect(() => line.enter("a")).toThrow(new UploadBusyError("previous_upload"));
    const first = [read(a, 5, true), read(b, 5), read(c, 120), read(d, 1), read(e, 1)];
    // "d" leaves while it waits; "e" waits longer than allowed while "c" is read.
    line.drop(d);
    const settled = await Promise.allSettled(first);
    expect(settled.map((s) => s.status)).toEqual([
      "rejected",
      "fulfilled",
      "fulfilled",
      "rejected",
      "rejected",
    ]);
    for (const index of [3, 4])
      expect((settled[index] as PromiseRejectedResult).reason).toBeInstanceOf(UploadBusyError);
    expect(log).toEqual(["a", "b", "c"]);
    await read(line.enter("e"), 1);
    expect(log).toEqual(["a", "b", "c", "e"]);
  });
});
