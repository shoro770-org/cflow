// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createI18n } from "../src/i18n/index.js";
import { Access } from "../src/shell/Access.js";

// TC-AUTH-007 (screen part): what the operator sees of the people they manage. Invented people.
const person = (id: string, displayName: string | null, more: object = {}) => ({
  id,
  email: `${id}@example.test`,
  displayName,
  active: true,
  signIn: "bound",
  activeSessions: 1,
  isSelf: false,
  ...more,
});
const LIST = {
  canManage: true,
  maxActive: 10,
  users: [
    person("ann", "Ann", { isSelf: true }),
    person("sam.a", "Sam"),
    person("sam.b", "Sam"),
    person("typo", null, { signIn: "invited" }),
    person("gone", "Gil", { signIn: "expired" }),
  ],
};

let root: Root;
let users: () => Promise<Response>;
let sent: string[];
const ended = vi.fn(async () => undefined);
const text = () => document.body.textContent ?? "";
const all = (id: string) => [...document.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)];
const press = (element: HTMLElement | undefined) => act(async () => element?.click());

async function open() {
  await act(async () =>
    root.render(
      <I18nextProvider i18n={createI18n("en")}>
        <MantineProvider env="test">
          <Access csrfToken="c" onOwnSessionsEnded={ended} />
        </MantineProvider>
      </I18nextProvider>,
    ),
  );
}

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
  sent = [];
  ended.mockClear();
  users = async () => new Response(JSON.stringify(LIST));
  vi.stubGlobal("fetch", (url: string, init?: { method?: string }) => {
    if (init?.method !== undefined) {
      sent.push(`${init.method} ${url}`);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    return url === "/api/users" ? users() : Promise.resolve(new Response(null, { status: 404 }));
  });
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it("TC-AUTH-007 NFR-EXT-01#3 screen part: the operator can tell people apart and is asked with the address", async () => {
  await open();
  const rows = all("user-row").map((row) => row.textContent ?? "");
  expect(rows).toHaveLength(5);
  expect(rows[1]).toContain("sam.a@example.test");
  expect(rows[2]).toContain("sam.b@example.test");
  expect(rows[3]).toContain("has not signed in yet");
  expect(rows[4]).toContain("The reset has expired");
  // Nobody resets or removes themselves; everyone else can be.
  expect(all("user-reset")).toHaveLength(4);
  expect(all("user-remove")).toHaveLength(4);
  await press(all("user-reset")[1]);
  expect(text()).toContain("Sam (sam.b@example.test)");
  expect(all("confirm-effect")[0]?.textContent).toContain("signs in with Google as sam.b@");
  expect(sent).toEqual([]);
  await press(all("confirm-apply")[0]);
  expect(sent).toEqual(["POST /api/users/sam.b/reset"]);
  expect(ended).not.toHaveBeenCalled();
  // Signing oneself out everywhere ends this page too.
  await press(all("user-sign-out-all")[0]);
  await press(all("confirm-apply")[0]);
  expect(ended).toHaveBeenCalledTimes(1);
});

it("TC-AUTH-007 NFR-EXT-01#3 screen part: nobody is told that someone else runs the application before the server says so", async () => {
  let refuse: () => void = () => undefined;
  users = () =>
    new Promise((resolve) => {
      refuse = () => resolve(new Response(null, { status: 500 }));
    });
  await open();
  const others = "The person who runs the app";
  expect(text()).not.toContain(others);
  expect(all("users-failed")).toHaveLength(0);
  await act(async () => refuse());
  expect(text()).not.toContain(others);
  expect(all("users-failed")).toHaveLength(1);
});
