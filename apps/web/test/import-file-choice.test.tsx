// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import type { ImportApi } from "../src/features/import/api.js";
import { ImportPage } from "../src/features/import/ImportPage.js";
import { createI18n } from "../src/i18n/index.js";

afterEach(() => vi.unstubAllGlobals());

it("TC-E2E-002 FR-IMP-05#1 screen part: closing the file picker without a choice keeps the file chosen before", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  const api = { options: async () => ({ providers: [], accounts: [] }) } as unknown as ImportApi;
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () =>
    root.render(
      <I18nextProvider i18n={createI18n("en")}>
        <MantineProvider env="test">
          <MemoryRouter>
            <ImportPage csrfToken="c" api={api} />
          </MemoryRouter>
        </MantineProvider>
      </I18nextProvider>,
    ),
  );
  // What the browser reports when the picker closes: the chosen files, or an empty list.
  const pickerCloses = (files: File[]) =>
    act(async () => {
      const input = document.querySelector('[data-testid="import-file-input"]');
      if (input === null) throw new Error("no file input");
      Object.defineProperty(input, "files", { configurable: true, value: files });
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  const chosen = () =>
    document.querySelector('[data-testid="import-file-name"]')?.textContent ?? "";

  await pickerCloses([new File(["a,b"], "invented.csv")]);
  expect(chosen()).toContain("invented.csv");
  await pickerCloses([]);
  expect(chosen()).toContain("invented.csv");
  await act(async () => root.unmount());
});
