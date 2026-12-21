// Pure domain logic (ADR 0012): no I/O, imports nothing from apps.
export * from "./money/index.js";
export * from "./classification/derive-type-and-refund.js";
export * from "./seed/lv1.js";
export * from "./charity/index.js";
export * from "./classification/classify.js";
export * from "./classification/order-preview.js";
// The description normalization of the rule matcher (no node imports), for the rules screen's tester.
export { normalizeDescription } from "./identity/normalize.js";
