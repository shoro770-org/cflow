// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { act } from "react";
import { I18nextProvider } from "react-i18next";
import { createRoot } from "react-dom/client";
import { beforeAll, describe, expect, it } from "vitest";
import { LEDGER_VIEW, type QuerySpec, type RowsResult, type TotalsResult } from "@cflow/contracts";
import { createI18n } from "../src/i18n/index.js";
import type { QueryApi } from "../src/table/api.js";
import { DataTable } from "../src/table/DataTable.js";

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
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = ResizeObserverStub;
});

// A server stand-in whose answers are released by the test, in any order. Expected figures are the DS-CORE
// oracle of TC-XC-005 (rows b and c), written from the case, not computed by the code under test.
interface Pending {
  spec: QuerySpec;
  kind: "rows" | "totals" | "groups";
  release: () => void;
}

function controlledApi() {
  const pending: Pending[] = [];
  const answer = <T,>(kind: Pending["kind"], spec: SpecLike, make: (s: QuerySpec) => T) =>
    new Promise<T>((resolve) => {
      const full = { filters: [], sort: [], offset: 0, limit: 50, ...spec } as QuerySpec;
      pending.push({ spec: full, kind, release: () => resolve(make(full)) });
    });
  type SpecLike = Partial<QuerySpec>;
  const expenseFor = (spec: QuerySpec): string => {
    const columns = spec.filters.map((f) => f.column);
    if (columns.includes("description")) return "219615"; // text "market": 2,196.15
    if (columns.includes("flag")) return "50000"; // flag yes: 500.00
    return "564315"; // no filter: 5,643.15
  };
  const api: QueryApi = {
    rows: (_view, spec) =>
      answer("rows", spec, (s): RowsResult => ({
        rows: [],
        count: expenseFor(s) === "219615" ? 3 : 5,
        offset: 0,
        limit: 50,
      })),
    totals: (_view, spec) =>
      answer("totals", spec, (s): TotalsResult => ({
        count: expenseFor(s) === "219615" ? 3 : 5,
        incomeMinor: "0",
        expenseMinor: expenseFor(s),
      })),
    groups: (_view, spec) =>
      answer("groups", spec, (s) => {
        const total = BigInt(expenseFor(s));
        const first = total / 2n;
        return {
          groups: [
            {
              key: "cal",
              label: "Cal",
              count: 1,
              incomeMinor: "0",
              expenseMinor: first.toString(),
            },
            {
              key: "discount",
              label: "Discount",
              count: 1,
              incomeMinor: "0",
              expenseMinor: (total - first).toString(),
            },
          ],
        };
      }),
    values: () => Promise.resolve({ values: [] }),
  };
  return { api, pending };
}

function setValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement;

describe("DataTable totals", () => {
  it("TC-XC-005 row h: rapid filter changes, the last filter wins and the totals match it", async () => {
    const { api, pending } = controlledApi();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const i18n = createI18n("en");
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <I18nextProvider i18n={i18n}>
          <MantineProvider env="test">
            <DataTable view={LEDGER_VIEW} api={api} />
          </MantineProvider>
        </I18nextProvider>,
      );
    });
    const release = async (filter: (p: Pending) => boolean) => {
      const batch = pending.filter(filter);
      for (const p of batch) pending.splice(pending.indexOf(p), 1);
      await act(async () => batch.forEach((p) => p.release()));
    };
    await release(() => true); // initial load
    expect(byId("table-footer").textContent).toContain("5,643.15");

    await act(async () => byId("group-by").click());
    await act(async () =>
      [...document.querySelectorAll<HTMLElement>("[role='option']")]
        .find((o) => o.textContent === "Provider")
        ?.click(),
    );
    await release(() => true);

    // Filter 1: flag = yes. Filter 2 (before the server answers): description contains "market".
    await act(async () => byId("funnel-flag").click());
    await act(async () =>
      byId("filter-flag").querySelector<HTMLElement>("input[value='true']")?.click(),
    );
    await act(async () => byId("apply-flag").click());
    const stale = [...pending]; // everything asked for filter 1 only
    await act(async () => byId("funnel-description").click());
    await act(async () =>
      setValue(byId("filter-description").querySelector("input") as HTMLInputElement, "market"),
    );
    await act(async () => byId("apply-description").click());

    const isStale = (p: Pending) => stale.includes(p);
    // The newer answer arrives first, the stale one last.
    await release((p) => !isStale(p));
    await release(() => true);
    const footer = byId("table-footer").textContent ?? "";
    expect(footer).toContain("2,196.15");
    expect(footer).not.toContain("500.00");
    expect(byId("result-count").textContent).toContain("3");
    // Group subtotals follow the same filters and add up to the footer (2,196.15 = 1,098.07 + 1,098.08).
    const groups = byId("group-subtotals").textContent ?? "";
    expect(groups).toContain("-1,098.07");
    expect(groups).toContain("-1,098.08");
    // A popover that is still closing holds a timer, which would fire after the test environment is gone.
    await act(async () => root.unmount());
  });
});
