// Shapes of the rules endpoints (M3-02, FR-RUL-01..04, FR-MGT-02). A rule belongs to one of two ordered
// lists; positions are 1..n per list and the first match in position order wins (FR-RUL-02).

export type RuleListName = "income" | "expense";

export const RULE_KEYWORD_MAX = 500;

export interface RuleView {
  id: string;
  list: RuleListName;
  /** 1-based, contiguous per list. */
  position: number;
  keyword: string;
  /** Whole-word mode (D-081); off by default for a new rule, on for the seeded payment-app rules. */
  wholeWord: boolean;
  /** A seeded rule, shown with the "system rule" label; moving or deleting it needs confirmation. */
  system: boolean;
  targetCategoryId: string;
  targetCategoryName: string;
  targetParentName: string;
  maaserFlag: boolean;
}

export interface RuleListResponse {
  rules: RuleView[];
}

export interface RuleCreateRequest {
  list: RuleListName;
  keyword: string;
  targetCategoryId: string;
  maaserFlag?: boolean;
  wholeWord?: boolean;
  /** 1..n+1; the end of the list when omitted. */
  position?: number;
  /** Needed when the new rule would shift a system rule down. */
  confirm?: boolean;
}

export interface RuleUpdateRequest {
  keyword?: string;
  targetCategoryId?: string;
  maaserFlag?: boolean;
  wholeWord?: boolean;
}

export interface RuleMoveRequest {
  /** 1..n of the rule's own list. */
  position: number;
  /** Needed when the move changes the position of a system rule. */
  confirm?: boolean;
}

export interface RuleDeleteRequest {
  /** Needed to delete a system rule or to shift one up. */
  confirm?: boolean;
}

/** Stable error codes of the rules endpoints; each comes with a message the screen can show. */
export type RuleErrorCode =
  | "not_found"
  | "category_not_found"
  | "category_cancelled"
  | "invalid_keyword"
  | "invalid_target"
  | "invalid_position"
  | "charity_flag"
  | "confirmation_required";

/**
 * How many stored rows a candidate rule keyword would match (M3-05, FR-RUL-07, UXD-06), for the live hint of
 * "create a rule from this fix": `queue` counts unclassified rows, `other` the rest. A rule of the income list is
 * searched by credits only (FR-RUL-01); the transaction being fixed is not counted.
 */
export interface RuleMatchCount {
  queue: number;
  other: number;
  /**
   * Only when the request names the candidate's position (M3-08, UXD-06): the existing rules that would win first
   * for some of those rows, each with how many rows it takes; in search order (income list first, then position).
   * Empty when no earlier rule catches any of them.
   */
  earlier?: RuleEarlierMatch[];
}

/** An existing rule that would catch rows before a candidate rule (the shadow warning of UXD-06). */
export interface RuleEarlierMatch {
  ruleId: string;
  list: RuleListName;
  position: number;
  keyword: string;
  rows: number;
}

/**
 * The rule-order preview of one rule (M3-08, UXD-06, R-003), for the rules list: an informational computation
 * that never changes behavior.
 */
export interface RuleOrderInfo {
  ruleId: string;
  /**
   * The earliest rule of the same list that catches every description this rule could match, so this rule can
   * never be the first match (the "shadowed by #N" tag); null when none does.
   */
  shadowedBy: { ruleId: string; position: number; keyword: string } | null;
  /** Stored rows this rule classified and that still carry its classification (the "affects" column). */
  affects: number;
  /** Stored rows whose description this rule's keyword matches, ignoring order; 0 is the "matches nothing" tag. */
  matching: number;
}

export interface RuleOrderResponse {
  /** In list order (income, then expense) and position order. */
  rules: RuleOrderInfo[];
}
