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
let sent: unknown[];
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
  sent = [];
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
    if (init?.method === "PATCH") {
      sent.push([url, JSON.parse(String(init.body))]);
      return new Promise((resolve) => (release = resolve));
    }
    if (url === "/api/session")
      return Promise.resolve(
        json({ user: { id: "u1", displayName: "New" }, csrfToken: "c", charityTracking: tracking }),
      );
    if (url === "/api/settings" && !settingsFail)
      return Promise.resolve(
        json({ language: "en", direction: "auto", charityTracking: tracking }),
      );
    if (url === "/api/settings/extra-percentage") return Promise.resolve(json({ percent: "0" }));
    if (url === "/api/accounts") return Promise.resolve(json({ accounts: [] }));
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
  expect(find("charity-question").textContent).toContain("10% of the income you flag");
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
  expect(find("charity-message").textContent).toMatch(/Only income flagged for ma'aser counts/);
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
