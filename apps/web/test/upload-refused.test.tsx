// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "../src/App.js";
import { ImportPage } from "../src/features/import/ImportPage.js";
import { MigrationPage } from "../src/features/migration/MigrationPage.js";
import { retryOf } from "../src/format/retry.js";
import { createI18n } from "../src/i18n/index.js";
import { Templates } from "../src/templates/Templates.js";

// The screens that send a file, against a server that refuses it (the server's side of TC-SEC-011): the person reads
// the reason and when to try again, and never a bare key. Invented names only.
let root: Root;
let refusal: () => Response;
const json = (body: unknown) => new Response(JSON.stringify(body));
const TEMPLATE = {
  provider: "cal",
  kind: "card",
  header: {},
  dateFormat: "DD/MM/YYYY",
  columns: {},
};
const READS: Record<string, unknown> = {
  "/api/session": {
    user: { id: "u1", displayName: "Owner Display" },
    csrfToken: "c",
    charityTracking: "off",
  },
  "/api/import/options": {
    providers: [{ code: "cal", kind: "card", ready: true }],
    accounts: [{ key: "cal-1", displayName: "My card", provider: "cal" }],
  },
  "/api/migration/options": { providers: [], accounts: [], categories: [] },
  "/api/migration/status": { last: null },
  "/api/templates": { templates: [{ provider: "cal", kind: "card", status: "ready" }] },
  "/api/templates/cal": { template: TEMPLATE },
};

const find = (selector: string) => {
  const found = document.querySelector<HTMLElement>(selector);
  if (found === null) throw new Error(`Not on the screen: ${selector}`);
  return found;
};
const id = (name: string) => `[data-testid="${name}"]`;
const click = (selector: string) => act(async () => find(selector).click());
/** Chooses a file in the nth file input of the screen. */
const choose = (n = 0) =>
  act(async () => {
    const input = document.querySelectorAll<HTMLInputElement>('input[type="file"]')[n];
    if (input === undefined) throw new Error("No file input");
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [new File(["a,b\n"], "invented.csv")],
    });
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });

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
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) =>
    init?.method === "POST" ? refusal() : json(READS[url]),
  );
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const show = (screen: ReactElement) =>
  act(async () =>
    root.render(
      <I18nextProvider i18n={createI18n("en")}>
        <MantineProvider>
          <MemoryRouter>{screen}</MemoryRouter>
        </MantineProvider>
      </I18nextProvider>,
    ),
  );

const SCREENS = {
  import: async () => {
    await show(<ImportPage csrfToken="c" />);
    await choose();
    await click('input[type="radio"]');
    await click(id("import-account"));
    await click('[role="option"]');
    return { send: () => click(id("import-continue")), error: id("import-error") };
  },
  templates: async () => {
    await show(<Templates />);
    await click(id("template-provider"));
    await click('[role="option"]');
    await choose();
    return { send: () => click(id("template-test")), error: id("template-error") };
  },
  migration: async () => {
    await show(<MigrationPage csrfToken="c" />);
    await click(id("migration-start"));
    for (const n of [0, 1, 2]) await choose(n);
    return { send: () => click(id("migration-rules-preview")), error: id("migration-error") };
  },
};

it.each(Object.entries(SCREENS))(
  "TC-SEC-011 NFR-SEC-03#4 the %s screen says why a file was refused and when to try again",
  async (_name, prepare) => {
    const { send, error } = await prepare();
    const answer = async (status: number, code: string, wait?: string) => {
      refusal = () =>
        new Response(JSON.stringify({ error: { code } }), {
          status,
          ...(wait === undefined ? {} : { headers: { "retry-after": wait } }),
        });
      await send();
      return find(error).textContent;
    };
    expect(await answer(429, "too_many_uploads", "300")).toMatch(/ at \d\d:\d\d\.$/);
    expect(await answer(503, "busy", "10")).toMatch(/^Other files .* in 10 seconds\.$/);
    expect(await answer(503, "previous_upload", "10")).toMatch(
      /^Your previous .* in 10 seconds\.$/,
    );
    expect(await answer(422, "too_many_columns")).toMatch(/far to the side/);
    // A code that no screen names gets a sentence too.
    for (const [status, code] of [
      [500, "internal_error"],
      [429, "too_many_requests"],
    ] as const)
      expect(await answer(status, code)).toMatch(/^[A-Z][^_]+\.$/);
  },
);

it("TC-SEC-011 NFR-SEC-03#4 the time to try again is never earlier than the server's", () => {
  const at = (iso: string) => new Date(`2026-03-01T${iso}`).getTime();
  const answer = (seconds: string) => new Response(null, { headers: { "retry-after": seconds } });
  expect(retryOf(answer("300"), at("10:00:00")).time).toBe("10:05");
  expect(retryOf(answer("300"), at("10:00:01")).time).toBe("10:06");
  expect(retryOf(answer("10"), at("23:59:55"))).toEqual({ time: "00:01", seconds: 10 });
});

it("TC-E2E-002 FR-IMP-05#1 a file chosen before the stored language arrives stays chosen", async () => {
  let arrive: () => void = () => {};
  vi.stubGlobal("fetch", (url: string) =>
    url === "/api/settings"
      ? new Promise((resolve) => {
          arrive = () => resolve(json({ language: "en", direction: "auto" }));
        })
      : Promise.resolve(json(READS[url])),
  );
  window.history.replaceState({}, "", "/import");
  await act(async () => root.render(<App />));
  await choose();
  expect(find(id("import-file-name")).textContent).toContain("invented.csv");
  expect(document.documentElement.dir).toBe("rtl");
  await act(async () => arrive());
  expect(document.documentElement.dir).toBe("ltr");
  expect(find("h2").textContent).toBe("Import");
  expect(find(id("import-file-name")).textContent).toContain("invented.csv");
});
