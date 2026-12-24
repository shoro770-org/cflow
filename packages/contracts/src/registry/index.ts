import { HISTORY_VIEW } from "./history.js";
import { LEDGER_VIEW } from "./ledger.js";
import { validateView } from "./spec.js";
import type { ViewDef } from "./types.js";

export * from "./types.js";
export * from "./spec.js";
export { DELETED_USER_EMAIL, HISTORY_VIEW } from "./history.js";
export { LEDGER_VIEW } from "./ledger.js";

/** Every view of the product that has a table. M1 has the ledger, M2 the import history; later milestones add entries here. */
export const VIEWS: readonly ViewDef[] = [LEDGER_VIEW, HISTORY_VIEW];

for (const view of VIEWS) validateView(view);

export function getView(id: string): ViewDef | undefined {
  return VIEWS.find((v) => v.id === id);
}
export * from "./results.js";
