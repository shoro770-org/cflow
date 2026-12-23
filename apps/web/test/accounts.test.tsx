// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ImportPage } from "../src/features/import/ImportPage.js";
import { MigrationPage } from "../src/features/migration/MigrationPage.js";
import { createI18n } from "../src/i18n/index.js";
import { Settings } from "../src/settings/Settings.js";

// The screens that open or change an account, against a server whose answers the test gives (the server's side of
// TC-MGT-012 and TC-MIG-033 is in apps/server/test). Invented names only.
const PROVIDERS = [
  { code: "max", kind: "card", ready: true },
  { code: "cal", kind: "card", ready: false },
];
const ACCOUNT = {
  id: "a1",
  name: "My card",
  providerCode: "max",
  provider: "Stored name",
  active: true,
  openingBalance: "0.00",
  changedAt: null,
};
let root: Root;
let answers: Record<string, unknown>;
let write: (url: string, body: Record<string, unknown>) => Response | Promise<Response>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const refused = (code: string, status = 400) => json({ error: { code } }, status);

const id = (name: string) => `[data-testid="${name}"]`;
const maybe = (selector: string) => document.querySelector<HTMLElement>(selector);
const find = (selector: string) => {
  const found = maybe(selector);
  if (found === null) throw new Error(`Not on the screen: ${selector}`);
  return found;
};
const click = (selector: string) => act(async () => find(selector).click());
const type = (selector: string, value: string) =>
  act(async () => {
    const input = find(selector) as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
const option = (text: string) =>
  act(async () => {
    const all = [...document.querySelectorAll<HTMLElement>('[role="option"]')];
    const found = all.filter((o) => o.textContent === text).at(-1);
    if (found === undefined) throw new Error(`No option ${text}`);
    found.click();
  });
/** Enter in a field: the browser submits the form around it. */
const enter = (selector: string) =>
  act(async () => (find(selector).closest("form") as HTMLFormElement).requestSubmit());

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
  Element.prototype.scrollIntoView = () => undefined;
  // jsdom's File has no arrayBuffer.
  File.prototype.arrayBuffer = async () => new ArrayBuffer(4);
  answers = {
    "/api/settings": { language: "en", direction: "auto", charityTracking: "off" },
    "/api/accounts": { accounts: [ACCOUNT] },
    "/api/import/options": { providers: PROVIDERS, accounts: [] },
    "/api/migration/status": { last: null },
  };
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (init?.method !== undefined)
      return write(url, JSON.parse(String(init.body)) as Record<string, unknown>);
    return url in answers ? json(answers[url]) : refused("internal_error", 500);
  });
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});
const show = (screen: ReactElement, language: "en" | "he" = "en") =>
  act(async () =>
    root.render(
      <I18nextProvider i18n={createI18n(language)}>
        <MantineProvider>
          <MemoryRouter>{screen}</MemoryRouter>
        </MantineProvider>
      </I18nextProvider>,
    ),
  );
const settings = (language?: "en" | "he") =>
  show(<Settings csrfToken="c" onApply={() => undefined} onCharity={() => undefined} />, language);
const added = (name: string, provider: string) =>
  json({ account: { id: "a2", key: `${provider}-1`, name, provider } }, 201);

it.each([
  ["name_taken", "add-account-name", /already have/],
  ["name_has_number", "add-account-name", /card or account number/],
  ["name_invalid", "add-account-name", /60 characters/],
  ["balance_invalid", "add-account-balance", /99,999,999\.99/],
  ["provider_unknown", null, /from the list/],
  ["too_many_accounts", null, /highest number/],
  ["internal_error", null, /could not be added/],
  ["network", null, /could not be added/],
] as const)(
  "TC-MGT-012 FR-MGT-07#4 the form explains %s at the field it is about",
  async (code, field, text) => {
    write = () => {
      if (code === "network") throw new TypeError("no connection");
      return refused(code);
    };
    for (const language of ["en", "he"] as const) {
      await settings(language);
      await click(id("add-account-provider"));
      await option(createI18n(language).t("import.provider.max"));
      await type(id("add-account-name"), "Second card");
      await enter(id("add-account-name"));
      const shown = find(id("add-account-error"));
      expect(shown.textContent).toMatch(language === "en" ? text : /[\u05D0-\u05EA]/);
      expect(shown.textContent).not.toMatch(/_|settings\./);
      const described = field === null ? null : find(id(field)).getAttribute("aria-describedby");
      const holder = shown.closest("[id]")?.id ?? "none";
      expect((described ?? "").split(" ").includes(holder)).toBe(field !== null);
      expect((find(id("add-account-name")) as HTMLInputElement).value).toBe("Second card");
      await act(async () => root.render(null));
    }
  },
);

it("TC-MGT-012 FR-MGT-07#4 after adding, the page says whether the company's files can be imported", async () => {
  write = (_url, body) => added(String(body.name), String(body.provider));
  await settings();
  const add = async (company: string) => {
    await click(id("add-account-provider"));
    await option(company);
    await type(id("add-account-name"), `A ${company} card`);
    await click(id("add-account-save"));
  };
  await add("Max");
  expect(find(id("add-account-message")).textContent).toBe(
    '"A Max card" was added. You can import its files now.',
  );
  await add("Cal");
  expect(find(id("add-account-message")).textContent).toBe(
    '"A Cal card" was added. Files of this company cannot be imported yet.',
  );
  // The next attempt fails: the message of the last one is gone.
  write = () => refused("name_taken", 409);
  await add("Max");
  expect(maybe(id("add-account-message"))).toBeNull();
  expect(maybe(id("add-account-not-ready"))).toBeNull();
});

it("TC-MGT-012 FR-MGT-07#4 a company list that does not load says so and loads again", async () => {
  const options = answers["/api/import/options"];
  delete answers["/api/import/options"];
  await settings();
  answers["/api/import/options"] = options;
  await click(`${id("add-account-list-failed")} button`);
  expect(maybe(id("add-account-list-failed"))).toBeNull();
  await click(id("add-account-provider"));
  await option("Max");
});

it("TC-MGT-012 FR-MGT-07#2 the list renames an account and switches it off", async () => {
  const sent: unknown[] = [];
  write = (url, body) => {
    sent.push([url, body]);
    if (body.name === "Taken") return refused("name_taken", 409);
    if (body.active === false) return refused("internal_error", 500);
    answers["/api/accounts"] = { accounts: [{ ...ACCOUNT, ...body }] };
    return json({ ok: true });
  };
  await settings();
  // The company reads as in the form above, not as the database holds it.
  expect(find(id("balance-row")).textContent).toContain("Max");
  expect(find(id("balance-row")).textContent).not.toContain("Stored name");
  await click(id("account-rename"));
  await type(id("account-name-input"), "Taken");
  await enter(id("account-name-input"));
  expect(find(id("account-change-error")).textContent).toMatch(/already have/);
  await type(id("account-name-input"), "Family card");
  await enter(id("account-name-input"));
  expect(maybe(id("account-name-input"))).toBeNull();
  expect(find(id("balance-row")).textContent).toContain("Family card");
  await click(id("account-active"));
  expect(find(id("account-change-error")).textContent).toMatch(/could not be saved/);
  expect((find(id("account-active")) as HTMLInputElement).checked).toBe(true);
  expect(sent).toEqual([
    ["/api/accounts/a1", { name: "Taken" }],
    ["/api/accounts/a1", { name: "Family card" }],
    ["/api/accounts/a1", { active: false }],
  ]);
});

it("TC-MGT-012 FR-MGT-07#4 on the import screen a new account is chosen only under its own company", async () => {
  answers["/api/import/options"] = {
    providers: PROVIDERS.map((p) => ({ ...p, ready: true })),
    accounts: [{ key: "cal-0", displayName: "Old card", provider: "cal" }],
  };
  let arrive: () => void = () => undefined;
  write = (_url, body) =>
    new Promise((resolve) => {
      arrive = () => resolve(added(String(body.name), String(body.provider)));
    });
  await show(<ImportPage csrfToken="c" />);
  const company = (code: string) => click(`input[type="radio"][value="${code}"]`);
  await company("max");
  await type(id("add-account-name"), "Max card");
  await click(id("add-account-save"));
  await company("cal");
  await click(id("import-add-account"));
  expect((find(id("add-account-name")) as HTMLInputElement).value).toBe("");
  await act(async () => arrive());
  expect((find(id("import-account")) as HTMLInputElement).value).toBe("");
  expect(maybe(id("import-account-added"))).toBeNull();
  await type(id("add-account-name"), "Cal card");
  await click(id("add-account-save"));
  await act(async () => arrive());
  expect((find(id("import-account")) as HTMLInputElement).value).toBe("Cal card");
  expect(document.activeElement).toBe(find(id("import-account")));
  expect(find(id("import-account-added")).textContent).toContain("Cal card");
  // A second form can be closed again.
  await click(id("import-add-account"));
  await click(id("add-account-close"));
  expect(maybe(id("add-account"))).toBeNull();
});

it("TC-MIG-033 FR-MGT-07#3 the wizard proposes no digits of the sheet's label and knows a label from an earlier run", async () => {
  answers["/api/migration/options"] = {
    providers: [{ code: "cal", kind: "card", historyOnly: false }],
    accounts: [{ key: "max-1", displayName: "My card", provider: "max" }],
    categories: [],
  };
  let load: Record<string, unknown> = {};
  write = (url, body) => {
    if (url.endsWith("/preview"))
      return json({
        ...{ rowsRead: 2, rows: 2, dateMin: "2026-01-05", dateMax: "2026-01-06", outsideYear: {} },
        ...{ skippedLines: 0, errors: [], classified: 2, unclassified: 0, internalTransfers: 0 },
        ...{ withNotes: 0, unknownCategories: [] },
        sources: [
          { label: "Cal 0001", rows: 1, accountKey: null },
          { label: "Max 0002", rows: 1, accountKey: "max-1" },
        ],
      });
    load = body;
    return json({ error: { code: "name_has_number", source: "Cal 0001" } }, 409);
  };
  await show(<MigrationPage csrfToken="c" />);
  await click(id("migration-start"));
  await click(id("migration-to-transactions"));
  await act(async () => {
    const input = find('input[type="file"]');
    Object.defineProperty(input, "files", { value: [new File(["a,b\n"], "invented.csv")] });
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await click(id("migration-history-preview"));
  const [fresh, known] = [...document.querySelectorAll(id("migration-account-row"))].map((row) =>
    [...row.querySelectorAll<HTMLInputElement>("input:not([type=hidden])")].map((i) => i.value),
  );
  expect(fresh).toEqual(["New account", "", ""]);
  expect(known).toEqual(["Existing account", "My card"]);
  expect((find(id("migration-history-load")) as HTMLButtonElement).disabled).toBe(true);
  await click('[aria-label="Provider"]');
  await option("Cal");
  await type('[aria-label="Account name"]', "Card 1234 5678");
  await click(id("migration-history-load"));
  expect(load.accounts).toEqual({
    "Cal 0001": { create: { provider: "cal", displayName: "Card 1234 5678" } },
    "Max 0002": { accountKey: "max-1" },
  });
  expect(find(id("migration-error")).textContent).toMatch(/^Cal 0001: .*card or account number/);
});
