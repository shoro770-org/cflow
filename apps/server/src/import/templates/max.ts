import { validateTemplate } from "../template.js";

/**
 * First provider template: Max card export (docs/reference/import-formats.md). Column labels are the
 * invented ones of the synthetic fixtures; the provider's own category column is deliberately not
 * mapped, so it can reach no stored field. The date pattern, footer rule and per-row card digits are
 * data, not code.
 */
export const MAX_TEMPLATE = validateTemplate({
  provider: "max",
  kind: "card",
  // The header is found by its marker, so an extra preamble line does not break the import.
  header: { marker: "Transaction date" },
  // The footer is a total row whose first cell is the marker.
  footer: { stopMarkers: ["Total"], afterStop: "report" },
  dateFormat: "DD-MM-YYYY",
  billingDateFormat: "DD-MM-YYYY",
  columns: {
    date: "Transaction date",
    description: "Business name",
    account: "Card last four",
    transactionType: "Transaction type",
    amount: "Charge amount",
    chargeCurrency: "Charge currency",
    billingDate: "Billing date",
  },
  chargeCurrency: "\u20aa",
  knownTransactionTypes: ["regular"],
});
