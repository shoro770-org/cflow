// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "../src/App.js";

// The choice to track charity on the screens (the server's side is TC-SET-010 in apps/server/test): the whole
// application against a server whose answers the test gives.
let root: Root;
let tracking: string;
let settingsFail: boolean;
let incomeCounts: boolean;
let sent: unknown[];
/** What the reads of the ledger and the rules answer, by the start of the address. */
let reads: [string, unknown][];
/** The answer to a saved choice; the test releases it. */
let release: (response: Response) => void;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

const id = (name: string) => `[data-testid="${name}"]`;
const maybe = (name: string) => document.querySelector<HTMLElement>(id(name));
const find = (name: string) => {
  const found = maybe(name);
  if (found === null) throw new Error(`Not on the screen: ${name}`);
  return found;
};
const click = (name: string) => act(async () => find(name).click());
const answer = (response: Response) => act(async () => release(response));
const disabled = (name: string) => (find(name) as HTMLButtonElement | HTMLInputElement).disabled;
const open = async (path: string) => {
  window.history.replaceState({}, "", `${path}?lng=en`);
  await act(async () => root.render(<App />));
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  tracking = "ask";
  settingsFail = false;
  incomeCounts = true;
  sent = [];
  reads = [];
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
    if (init?.method === "PATCH") {
      sent.push([url, JSON.parse(String(init.body))]);
      return new Promise((resolve) => (release = resolve));
    }
    if (url === "/api/session")
      return Promise.resolve(
        json({
          user: { id: "u1", displayName: "New" },
          csrfToken: "c",
          charityTracking: tracking,
          incomeCounts,
        }),
      );
    if (url === "/api/settings" && !settingsFail)
      return Promise.resolve(
        json({ language: "en", direction: "auto", charityTracking: tracking }),
      );
    if (url === "/api/settings/extra-percentage") return Promise.resolve(json({ percent: "0" }));
    if (url === "/api/accounts") return Promise.resolve(json({ accounts: [] }));
    // No earlier row has the chosen category.
    if (url.includes("classification_source")) return Promise.resolve(json({ rows: [], count: 0 }));
    const read = reads.find(([start]) => url.startsWith(start));
    if (read !== undefined) return Promise.resolve(json(read[1]));
    return Promise.resolve(json({ error: { code: "internal_error" } }, 500));
  });
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(async () => {
  await act(async () => root.unmount());
  // Mantine's AppShell starts a timer that it does not clear (see i18n.test.tsx).
  await new Promise((resolve) => setTimeout(resolve, 250));
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it("TC-SET-010 FR-SET-07#1 the answer yes is saved and brings the charity screens; a refused answer keeps the question", async () => {
  await open("/templates");
  expect(find("charity-question").textContent).toContain("10% of your income");
  expect(maybe("nav-charity")).toBeNull();

  await click("charity-yes");
  expect(sent).toEqual([["/api/settings", { charityTracking: "on" }]]);
  // While it is being saved no second answer can be given.
  expect([disabled("charity-yes"), disabled("charity-no")]).toEqual([true, true]);
  await answer(json({}, 500));
  expect(find("charity-question").querySelector('[role="alert"]')?.textContent).toMatch(
    /not saved/,
  );
  expect(maybe("nav-charity")).toBeNull();

  await click("charity-yes");
  expect(find("charity-question").querySelector('[role="alert"]')).toBeNull();
  await answer(json({ charityTracking: "on" }));
  expect(maybe("charity-question")).toBeNull();
  find("nav-charity");
});

it("TC-SET-010 FR-SET-07#1 FR-SET-07#3 with tracking off nothing of it shows until the switch turns it on, which says what counts", async () => {
  tracking = "off";
  await open("/charity");
  expect(find("charity-off").textContent).toContain("Ma'aser tracking is off");
  expect(maybe("charity-question")).toBeNull();
  expect(maybe("nav-charity")).toBeNull();

  await click("nav-settings");
  expect(maybe("extra-percent-input")).toBeNull();
  await click("setting-charity");
  expect(sent).toEqual([["/api/settings", { charityTracking: "on" }]]);
  expect(disabled("setting-charity")).toBe(true);
  expect(find("charity-message").textContent).toBe("Saving...");
  await answer(json({ charityTracking: "on" }));
  expect(disabled("setting-charity")).toBe(false);
  expect(find("charity-message").textContent).toMatch(/All your income counts/);
  find("extra-percent-input");
  find("nav-charity");
});

it("TC-SET-010 FR-SET-07#2 the menu is complete when it is first drawn, whatever becomes of the settings", async () => {
  settingsFail = true;
  for (const [choice, shown] of [
    ["on", true],
    ["off", false],
    ["ask", false],
  ] as const) {
    tracking = choice;
    const drawn: boolean[] = [];
    const watch = new MutationObserver(() => {
      if (maybe("nav-settings") !== null) drawn.push(maybe("nav-charity") !== null);
    });
    watch.observe(document.body, { childList: true, subtree: true });
    await open("/templates");
    watch.disconnect();
    expect(drawn.length).toBeGreaterThan(0);
    expect(new Set(drawn), choice).toEqual(new Set([shown]));
    expect(maybe("charity-question") !== null).toBe(choice === "ask");
    await act(async () => root.unmount());
    root = createRoot(document.body.appendChild(document.createElement("div")));
  }
});

const category = (id: string, name: string, kind: string, parentId: string | null) => ({
  id,
  name,
  kind,
  parentId,
  status: "active",
  reserved: kind === "unclassified",
});
const ENTRY = { occurredAt: "2026-03-02T10:00:00Z", actorName: "New", reason: null };
const FLAG_CHANGE = { field: "maaser_flag", old: false, new: true };
const LEDGER: [string, unknown][] = [
  [
    "/api/categories",
    {
      categories: [
        category("u0", "Unclassified", "unclassified", null),
        category("u1", "Unclassified", "unclassified", "u0"),
        category("w0", "Work", "income", null),
        category("w1", "Salary", "income", "w0"),
      ],
    },
  ],
  [
    "/api/views/ledger/rows",
    {
      rows: [
        {
          id: "t1",
          date: "2026-03-01",
          description: "Invented payer",
          type_label: "income",
          category: "u1",
          flag: true,
          approved: false,
          classification_source: "default",
        },
      ],
      count: 1,
    },
  ],
  ["/api/views/ledger/totals", { count: 1 }],
  [
    "/api/transactions/t1/history",
    {
      entries: [
        { ...ENTRY, id: "1", action: "transaction.flag", changes: [FLAG_CHANGE] },
        {
          ...ENTRY,
          id: "2",
          action: "transaction.note",
          changes: [{ field: "notes", old: null, new: "x" }],
        },
      ],
    },
  ],
  ["/api/rules/order", { rules: [] }],
  [
    "/api/rules/r1/history",
    { entries: [{ ...ENTRY, id: "3", action: "rule.change", changes: [FLAG_CHANGE] }] },
  ],
  [
    "/api/rules",
    {
      rules: [
        {
          id: "r1",
          list: "expense",
          position: 1,
          keyword: "payer",
          wholeWord: false,
          system: false,
          targetCategoryId: "w1",
          targetCategoryName: "Salary",
          targetParentName: "Work",
          maaserFlag: true,
        },
      ],
    },
  ],
];
const mentionsFlag = () => /ma'aser flag|flagged/i.test(document.body.textContent ?? "");
const until = async (name: string) => {
  for (let i = 0; i < 40 && maybe(name) === null; i += 1)
    await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 25))));
  return find(name);
};

it.each([
  ["off", false],
  ["on", true],
] as const)(
  "TC-SET-011 FR-SET-07#4 with tracking %s the ma'aser flag shows on the screens: %s",
  async (choice, shown) => {
    tracking = choice;
    reads = LEDGER;
    // The queue: the strip, the details with the history, and what assigning sends.
    await open("/queue");
    await until("queue-assign");
    expect(find("queue-hint").textContent?.includes("F flag")).toBe(shown);
    expect(maybe("queue-flag") !== null).toBe(shown);
    expect(mentionsFlag()).toBe(shown);
    await click("queue-details");
    await until("tx-history-entry");
    expect(document.querySelectorAll(id("tx-history-entry"))).toHaveLength(shown ? 2 : 1);
    expect(maybe("tx-flag") !== null).toBe(shown);
    expect(mentionsFlag()).toBe(shown);
    await act(async () => find("tx-drawer").querySelector<HTMLElement>("button")?.click());

    // Income starts flagged; hidden, nothing is sent and the server decides.
    await click("queue-category");
    await act(async () =>
      [...document.querySelectorAll<HTMLElement>('[role="option"]')]
        .find((o) => o.textContent === "Work › Salary")
        ?.click(),
    );
    if (shown) expect((find("queue-flag") as HTMLInputElement).checked).toBe(true);
    await click("queue-assign");
    expect(sent).toEqual([
      [
        "/api/transactions/t1/classification",
        { categoryId: "w1", ...(shown ? { maaserFlag: true } : {}) },
      ],
    ]);
    await act(async () => root.unmount());
    document.body.replaceChildren();

    // The rules: the column, the description check and the form with its history.
    root = createRoot(document.body.appendChild(document.createElement("div")));
    await open("/rules");
    await until("rule-row");
    expect(mentionsFlag()).toBe(shown);
    await act(async () =>
      find("rule-row").dispatchEvent(new MouseEvent("dblclick", { bubbles: true })),
    );
    await until("rule-history");
    expect(maybe("rule-flag") !== null).toBe(shown);
    expect(document.querySelectorAll(id("rule-history-entry"))).toHaveLength(shown ? 1 : 0);
    expect(mentionsFlag()).toBe(shown);
  },
);
