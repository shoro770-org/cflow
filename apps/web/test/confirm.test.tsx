// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MantineProvider } from "@mantine/core";
import { beforeAll, describe, expect, it, vi } from "vitest";
import "../src/i18n/index.js";
import { ConfirmDialog } from "../src/confirm/ConfirmDialog.js";

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    onchange: null,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

// TC-MGT-006 is absorbed by journey TC-E2E-016; this is the component-level part of FR-MGT-06#1.
describe("destructive confirmation", () => {
  it("TC-MGT-006 FR-MGT-06#1 states the effect size; Cancel changes nothing; confirm applies once", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    await act(async () => {
      createRoot(document.body.appendChild(document.createElement("div"))).render(
        <MantineProvider>
          <ConfirmDialog
            title="Remove user"
            effect="Ends 3 active sessions."
            confirmLabel="Remove user"
            onConfirm={onConfirm}
            onCancel={onCancel}
          />
        </MantineProvider>,
      );
    });
    expect(document.querySelector('[data-testid="confirm-effect"]')?.textContent).toBe(
      "Ends 3 active sessions.",
    );
    const click = async (id: string) =>
      act(async () => {
        (document.querySelector(`[data-testid="${id}"]`) as HTMLElement).click();
      });
    await click("confirm-cancel");
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    await click("confirm-apply");
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
