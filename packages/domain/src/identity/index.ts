// Transaction identity (ADR 0013, ID v1): pure functions, frozen once real data exists.
export { normalizeDescription } from "./normalize.js";
export { parseAmountMinor } from "./amount.js";
export { assignOccurrences, buildContentKey, transactionId, type RowContent } from "./id.js";
export * from "./adoption/index.js";
