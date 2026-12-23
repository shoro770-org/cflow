// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeAll, describe, expect, it } from "vitest";
import "../src/i18n/index.js";
import type { HistoryEntry } from "@cflow/contracts";
import type { TransactionApi } from "../src/transactions/api.js";
import { TransactionDrawer } from "../src/transactions/TransactionDrawer.js";

// TC-AUD-009 (screen part): a history that cannot be read is reported as a failure, never as "no changes".
beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = ResizeObserverStub;
});

async function open(history: () => Promise<HistoryEntry[]>) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const row = { id: "t1_a", category: "c1", flag: false, notes: null, approved: false };
  await act(async () => {
    root.render(
      <MantineProvider env="test">
        <TransactionDrawer
          row={row}
          onClose={() => undefined}
          onSaved={() => undefined}
          api={{ history } as unknown as TransactionApi}
          categoriesApi={{ list: async () => [] } as never}
        />
      </MantineProvider>,
    );
  });
  const shown = {
    failed: document.querySelector('[data-testid="tx-history-failed"]') !== null,
    text: document.querySelector('[data-testid="tx-history"]')?.textContent ?? "",
  };
  await act(async () => {
    root.unmount();
  });
  return shown;
}

describe("the history of a transaction on the screen", () => {
  it("TC-AUD-009 screen part: a change by a deleted user says so", async () => {
    const entry = { id: "1", occurredAt: "2026-03-01T08:00:00Z", actorId: "u", actorName: "" };
    const { text } = await open(async () => [
      { ...entry, action: "transaction.note", reason: null, changes: [] },
    ]);
    expect(text).toContain("access.users.deleted");
  });

  it("TC-AUD-009 screen part: a history that cannot be loaded says so instead of showing no changes", async () => {
    const empty = await open(async () => []);
    expect(empty.failed).toBe(false);
    const failed = await open(async () => {
      throw new Error("request failed: 500");
    });
    expect(failed.failed).toBe(true);
    expect(failed.text).not.toBe("");
    expect(failed.text).not.toContain(empty.text);
  });
});
