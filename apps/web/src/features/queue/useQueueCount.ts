import { useEffect, useState } from "react";
import { httpCategoriesApi, type CategoriesApi, type CategoryItem } from "../../categories/api.js";
import { httpApi, type QueryApi } from "../../table/api.js";
import { QUEUE_CHANGED } from "./api.js";

/** The reserved top-level "Unclassified" category; the queue is the ledger filtered to it (FR-RUL-06). */
export const unclassifiedRoot = (categories: readonly CategoryItem[]): CategoryItem | undefined =>
  categories.find((c) => c.kind === "unclassified" && c.parentId === null);

/**
 * The live count of the navigation badge (docs/ux/screens/work-queue.md: header count = Overview tile = badge):
 * every unclassified row, whatever the period. Counted again on each navigation and after each assignment; null
 * while unknown or when the server cannot be asked.
 */
export function useQueueCount(
  trigger: unknown,
  api: QueryApi = httpApi,
  categoriesApi: CategoriesApi = httpCategoriesApi,
): number | null {
  const [count, setCount] = useState<number | null>(null);
  const [changed, setChanged] = useState(0);
  useEffect(() => {
    const bump = () => setChanged((n) => n + 1);
    window.addEventListener(QUEUE_CHANGED, bump);
    return () => window.removeEventListener(QUEUE_CHANGED, bump);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void (async () => {
      try {
        const root = unclassifiedRoot(await categoriesApi.list(signal));
        if (root === undefined) return;
        const totals = await api.totals(
          "ledger",
          { filters: [{ column: "parent_category", op: "in", values: [root.id] }] },
          signal,
        );
        if (!signal.aborted) setCount(totals.count);
      } catch {
        // No badge rather than a wrong one.
      }
    })();
    return () => controller.abort();
  }, [api, categoriesApi, trigger, changed]);
  return count;
}
