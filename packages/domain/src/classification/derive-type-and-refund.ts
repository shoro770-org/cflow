// The single place where a row's type and refund indicator are derived (D-043, data-model section 3).
// A credit is income or a refund according to the KIND of the category it lands in, never by text matching,
// except for the provisional rule of an unclassified bank credit.

export type CategoryKind = "income" | "expense" | "transfer" | "unclassified";
export type Direction = "debit" | "credit";
export type ProviderKind = "bank" | "card";
export type TransactionType = "income" | "expense";

// The word "credit note" as a bank writes it, kept as escapes so source files stay English-only.
const BANK_REFUND_WORD = "\u05D6\u05D9\u05DB\u05D5\u05D9";

export interface DeriveInput {
  readonly direction: Direction;
  readonly providerKind: ProviderKind;
  readonly categoryKind: CategoryKind;
  readonly description: string;
}

export interface DeriveResult {
  readonly type: TransactionType;
  readonly isRefund: boolean;
}

export function deriveTypeAndRefund(input: DeriveInput): DeriveResult {
  if (input.direction === "debit") return { type: "expense", isRefund: false };
  switch (input.categoryKind) {
    case "income":
    case "transfer":
      return { type: "income", isRefund: false };
    case "expense":
      return { type: "expense", isRefund: true };
    case "unclassified": {
      const refund = input.providerKind === "card" || input.description.includes(BANK_REFUND_WORD);
      return refund ? { type: "expense", isRefund: true } : { type: "income", isRefund: false };
    }
  }
}
