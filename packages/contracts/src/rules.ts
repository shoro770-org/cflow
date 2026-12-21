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
}
