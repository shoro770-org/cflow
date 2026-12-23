// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "../src/App.js";
import { signedOutHere, useSession } from "../src/session/index.js";

// The page a sign-out leaves behind can come back whole from the browser's memory. The browser of the journeys
// never does that (Playwright starts it without that memory), so this is the only test of it. It must show nothing until the server has said again who is signed in.
let root: Root;
let answer: () => Promise<Response>;
const signedIn = () =>
  Promise.resolve(
    new Response(
      JSON.stringify({ user: { id: "u1", displayName: "Owner Display" }, csrfToken: "c" }),
    ),
  );

function Probe() {
  const { state } = useSession(true);
  return <p>{state.status}</p>;
}
const shown = () => document.body.textContent;
const show = (persisted: boolean) =>
  act(async () => {
    window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted }));
  });

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  answer = signedIn;
  vi.stubGlobal("fetch", () => answer());
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(<Probe />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it("TC-E2E-001 NFR-PRIV-01#1 a page restored from the browser's memory asks the server again before it shows data", async () => {
  expect(shown()).toBe("signedIn");
  let refuse: () => void = () => {};
  answer = () =>
    new Promise((resolve) => {
      refuse = () => resolve(new Response(null, { status: 401 }));
    });
  await show(true);
  expect(shown()).toBe("loading");
  await act(async () => refuse());
  expect(shown()).toBe("signedOut");
  expect(signedOutHere()).toBe(false);
});

it("TC-E2E-001 NFR-PRIV-01#1 no screen is built and nothing else is asked before the server says who is signed in", async () => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  const asked: string[] = [];
  vi.stubGlobal("fetch", (url: string) => {
    asked.push(url);
    return new Promise(() => undefined);
  });
  window.history.replaceState({}, "", "/import?lng=en");
  await act(async () => root.render(<App />));
  expect(asked).toEqual(["/api/session"]);
  expect(document.querySelector("[data-testid]")).toBeNull();
});
