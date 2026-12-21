import type { RuleView } from "@cflow/contracts";

/**
 * The default place of a new rule (D-132, UXD-12): right after the system rules ("bit", "paybox") of its list, so
 * a new rule never wins over the payment-app rules unless it is moved above them on purpose. With no system rule
 * in the list it is the top. `rules` holds the rules of one list, in any order.
 */
export function afterSystemRules(rules: readonly Pick<RuleView, "system" | "position">[]): number {
  return rules.reduce((at, r) => (r.system ? Math.max(at, r.position + 1) : at), 1);
}
