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

const row = (id: string) => ({ id, category: "c1", flag: false, notes: null, approved: false });

/** Opens each row in turn in one drawer, as the person does, and reads its history part. */
async function open(...rows: { id: string; history: () => Promise<HistoryEntry[]> }[]) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const history = (id: string) =>
    rows.find((r) => r.id === id)?.history() ?? Promise.reject(new Error("unknown row"));
  const api = { history } as unknown as TransactionApi;
  const categoriesApi = { list: async () => [] } as never;
  const shown = [];
  for (const { id } of rows) {
    await act(async () => {
      root.render(
        <MantineProvider env="test">
          <TransactionDrawer
            row={row(id)}
            onClose={() => undefined}
            onSaved={() => undefined}
            api={api}
            categoriesApi={categoriesApi}
          />
        </MantineProvider>,
      );
    });
    shown.push({
      failed: document.querySelector('[data-testid="tx-history-failed"]') !== null,
      entries: document.querySelectorAll('[data-testid="tx-history-entry"]').length,
      text: document.querySelector('[data-testid="tx-history"]')?.textContent ?? "",
    });
  }
  await act(async () => {
    root.unmount();
  });
  return shown;
}

const failing = async () => {
  throw new Error("request failed: 500");
};
const pending = () => new Promise<HistoryEntry[]>(() => undefined);
const ENTRY: HistoryEntry = {
  id: "1",
  occurredAt: "2026-01-05T10:00:00.000Z",
  action: "transaction.note",
  actorId: "u1",
  actorName: "Owner Display",
  changes: [{ field: "notes", old: null, new: "check" }],
  reason: null,
};

describe("the history of a transaction on the screen", () => {
  it("TC-AUD-009 screen part: a change by a deleted user says so", async () => {
    const entry = { id: "1", occurredAt: "2026-03-01T08:00:00Z", actorId: "u", actorName: "" };
    const { text } = await open(async () => [
      { ...entry, action: "transaction.note", reason: null, changes: [] },
    ]);
    expect(text).toContain("access.users.deleted");
  });

  it("TC-AUD-009 screen part: a history that cannot be loaded says so instead of showing no changes", async () => {
    const [empty] = await open({ id: "t1_a", history: async () => [] });
    expect(empty?.failed).toBe(false);
    const [failed] = await open({ id: "t1_a", history: failing });
    expect(failed?.failed).toBe(true);
    expect(failed?.text).not.toBe("");
    expect(failed?.text).not.toContain(empty?.text);
  });

  it("TC-AUD-009 screen part: the next transaction shows nothing of the one before while its own history loads", async () => {
    const loading = { failed: false, entries: 0, text: "" };
    const afterFailure = await open(
      { id: "t1_a", history: failing },
      { id: "t1_b", history: pending },
    );
    expect(afterFailure.map((shown) => shown.failed)).toEqual([true, false]);
    expect(afterFailure[1]).toEqual(loading);
    const afterEntries = await open(
      { id: "t1_a", history: async () => [ENTRY] },
      { id: "t1_b", history: pending },
    );
    expect(afterEntries[0]?.entries).toBe(1);
    expect(afterEntries[1]).toEqual(loading);
  });
});
