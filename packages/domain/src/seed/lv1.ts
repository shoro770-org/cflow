// Deterministic synthetic ledger generator "LV1+" (docs/qa/fixtures/README.md section 8, D-111).
// Invented data only (NFR-PRIV-01): the merchants below are made up and no value comes from any file.
// Pure and self-contained: a fresh generator state per call, so runs never influence each other.
import { toMinor, type Minor } from "../money/index.js";

export type SeedGroup = "ordinary" | "refund" | "transfer" | "unclassified" | "income";

export interface SeedRow {
  /** 0-based generation index. */
  readonly index: number;
  /** ISO date (YYYY-MM-DD) in 2026. */
  readonly date: string;
  /** "card-0", "card-1" or "card-2". */
  readonly card: string;
  readonly merchant: string;
  readonly amountMinor: Minor;
  readonly direction: "debit" | "credit";
  readonly group: SeedGroup;
  /** Name of the sub category the row belongs to (see SEED_TAXONOMY). */
  readonly category: string;
  /** True for the exact copies that force occurrence numbers. */
  readonly isCopy: boolean;
}

export const LV1_MERCHANTS = [
  "Alpha Market",
  "Beta Fuel",
  "Gamma Pharmacy",
  "Delta Course Center",
  "Epsilon Fund",
  "Eta Restaurant",
  "Theta Studio",
  "Iota Parking",
  "Kappa Kiosk",
  "Lambda Store",
  "Mu Cafe",
  "Nu Kiosk",
  "Xi Garage",
  "Omicron Books",
  "Pi Pizza",
  "Rho Hardware",
  "Sigma Laundry",
  "Tau Taxi",
  "Upsilon Toys",
  "Phi Florist",
] as const;

export const SEED_INCOME_MERCHANT = "Employer Payroll Alpha";

/** The fixed merchant-to-category table of the seed (sub category names of SEED_TAXONOMY). */
export const SEED_MERCHANT_CATEGORY: Readonly<Record<string, string>> = {
  "Alpha Market": "Groceries",
  "Beta Fuel": "Fuel",
  "Gamma Pharmacy": "Pharmacy",
  "Delta Course Center": "Courses",
  "Epsilon Fund": "Charity",
  "Eta Restaurant": "Eating out",
  "Theta Studio": "Courses",
  "Iota Parking": "Parking",
  "Kappa Kiosk": "Groceries",
  "Lambda Store": "Household goods",
  "Mu Cafe": "Eating out",
  "Nu Kiosk": "Groceries",
  "Xi Garage": "Maintenance",
  "Omicron Books": "Courses",
  "Pi Pizza": "Eating out",
  "Rho Hardware": "Tools",
  "Sigma Laundry": "Utilities",
  "Tau Taxi": "Fuel",
  "Upsilon Toys": "Household goods",
  "Phi Florist": "Household goods",
};

export interface SeedTaxonomyEntry {
  readonly parent: string;
  readonly kind: "income" | "expense";
  readonly subs: readonly string[];
}

/** Invented categories used by the seed (reserved categories come from migration 0004). */
export const SEED_TAXONOMY: readonly SeedTaxonomyEntry[] = [
  { parent: "Work", kind: "income", subs: ["Salary"] },
  { parent: "Food", kind: "expense", subs: ["Groceries", "Eating out"] },
  { parent: "Home", kind: "expense", subs: ["Utilities", "Maintenance", "Household goods"] },
  { parent: "Transport", kind: "expense", subs: ["Fuel", "Parking"] },
  { parent: "Health", kind: "expense", subs: ["Pharmacy"] },
  { parent: "Education", kind: "expense", subs: ["Courses"] },
  { parent: "Work costs", kind: "expense", subs: ["Tools"] },
];

/** Category names of the three reserved sub categories (labels of migration 0004). */
export const SEED_RESERVED = {
  unclassified: "Unclassified",
  internalTransfer: "Internal transfer",
  charity: "Charity",
} as const;

export const SEED_INCOME_CATEGORY = "Salary";
export const SEED_ACCOUNT_KEYS = ["card-0", "card-1", "card-2"] as const;

const LCG_MULTIPLIER = 1_103_515_245;
const LCG_INCREMENT = 12_345;
const LCG_MODULUS = 2_147_483_648; // 2^31
const YEAR_START_UTC = Date.UTC(2026, 0, 1);
const DAY_MS = 86_400_000;

function nextState(x: number): number {
  // 1,103,515,245 * x stays below 2^53 only for small x; BigInt keeps the arithmetic exact.
  return Number((BigInt(LCG_MULTIPLIER) * BigInt(x) + BigInt(LCG_INCREMENT)) % BigInt(LCG_MODULUS));
}

function isoDate(dayOffset: number): string {
  return new Date(YEAR_START_UTC + dayOffset * DAY_MS).toISOString().slice(0, 10);
}

/** Generates the first `count` rows of LV1+. Deterministic: same count, same rows. */
export function generateSeedRows(count: number): SeedRow[] {
  const rows: SeedRow[] = [];
  let x = 42;
  let expenseNo = 0;
  for (let i = 0; i < count; i++) {
    x = nextState(x);
    const a = x;
    x = nextState(x);
    const b = x;
    x = nextState(x);
    const c = x;
    const previous = rows[i - 1];
    const isCopy = i % 50 === 49 && previous !== undefined;
    // A copy row (i mod 50 = 49) also satisfies i mod 25 = 24; the copy wins, so it is an expense
    // (the reference checksums require this: last row of N = 2,000 is an expense).
    const isIncome = i % 25 === 24 && !isCopy;
    let date = isoDate(a % 365);
    let card = `card-${a % 3}`;
    let merchant = LV1_MERCHANTS[b % 20] ?? "";
    let cents = 100 + (c % 49_901);
    if (isCopy && previous) {
      date = previous.date;
      card = previous.card;
      merchant = previous.merchant;
      cents = Number(previous.amountMinor);
    }
    if (isIncome) {
      rows.push({
        index: i,
        date,
        card,
        merchant: SEED_INCOME_MERCHANT,
        amountMinor: toMinor(BigInt(cents) * 10n),
        direction: "credit",
        group: "income",
        category: SEED_INCOME_CATEGORY,
        isCopy,
      });
      continue;
    }
    expenseNo += 1;
    const base = {
      index: i,
      date,
      card,
      merchant,
      amountMinor: toMinor(BigInt(cents)),
      isCopy,
    };
    if (expenseNo % 80 === 0) {
      rows.push({
        ...base,
        direction: "debit",
        group: "unclassified",
        category: SEED_RESERVED.unclassified,
      });
    } else if (expenseNo % 60 === 0) {
      rows.push({
        ...base,
        direction: "debit",
        group: "transfer",
        category: SEED_RESERVED.internalTransfer,
      });
    } else if (expenseNo % 40 === 0) {
      rows.push({
        ...base,
        direction: "credit",
        group: "refund",
        category: SEED_MERCHANT_CATEGORY[merchant] ?? "",
      });
    } else {
      rows.push({
        ...base,
        direction: "debit",
        group: "ordinary",
        category: SEED_MERCHANT_CATEGORY[merchant] ?? "",
      });
    }
  }
  return rows;
}
