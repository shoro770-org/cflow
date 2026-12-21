import { column, type ViewDef } from "./types.js";

// The ledger view (transactions, dashboard drill-downs). Aliases: t transaction, a account, p provider,
// c stored category with parent cp, r roll-up category (category_resolved) with parent rp, b import batch.
// Totals use the signed effect (data-model section 3): income +amount, expense +amount, refund -amount;
// rows of kind transfer are excluded (FR-CAT-04). The parent of a row is never stored (D-045).
const SIGNED_EFFECT = "CASE WHEN t.is_refund THEN -t.amount_minor ELSE t.amount_minor END";

export const LEDGER_VIEW: ViewDef = {
  id: "ledger",
  labelKey: "view.ledger",
  from: `transaction t
    JOIN account a ON a.id = t.account_id
    JOIN provider p ON p.code = a.provider_code
    JOIN category c ON c.id = t.category_id
    LEFT JOIN category cp ON cp.id = c.parent_id
    JOIN category_resolved cr ON cr.category_id = t.category_id
    JOIN category r ON r.id = cr.active_category_id
    LEFT JOIN category rp ON rp.id = r.parent_id
    JOIN import_batch b ON b.id = t.import_batch_id`,
  controls: ["select", "actions"],
  helpers: { category_kind: "r.kind" },
  tieBreak: ["date", "id"],
  totals: {
    incomeExpr:
      "CASE WHEN type_label = 'income' AND category_kind <> 'transfer' THEN signed_effect END",
    expenseExpr:
      "CASE WHEN type_label <> 'income' AND category_kind <> 'transfer' THEN signed_effect END",
  },
  columns: [
    column({
      id: "approved",
      labelKey: "col.ledger.approved",
      type: "boolean",
      expr: "t.approval_state = 'approved'",
      // "✓ approved" or "○ pending" as text, never a bare yes/no (docs/ux/screens/approval.md section 1).
      valueLabelKey: "approval.state",
      defaultVisible: true,
    }),
    column({
      id: "date",
      labelKey: "col.ledger.date",
      type: "date",
      expr: "t.original_date",
      followsDateBasis: true,
      defaultVisible: true,
    }),
    column({
      id: "effective_date",
      labelKey: "col.ledger.effective_date",
      type: "date",
      expr: "t.effective_date",
      defaultVisible: false,
    }),
    column({
      id: "description",
      labelKey: "col.ledger.description",
      type: "text",
      expr: "t.description",
      defaultVisible: true,
    }),
    column({
      id: "provider",
      labelKey: "col.ledger.provider",
      type: "enum",
      expr: "p.code",
      labelExpr: "p.name_he",
      defaultVisible: true,
    }),
    column({
      id: "account",
      labelKey: "col.ledger.account",
      type: "enum",
      expr: "t.account_id::text",
      labelExpr: "a.display_name",
      defaultVisible: true,
    }),
    column({
      id: "category",
      labelKey: "col.ledger.category",
      type: "enum",
      expr: "t.category_id::text",
      labelExpr: "COALESCE(cp.name || ' > ', '') || c.name",
      defaultVisible: true,
    }),
    column({
      id: "category_rollup",
      labelKey: "col.ledger.category_rollup",
      type: "enum",
      expr: "r.id::text",
      labelExpr: "COALESCE(rp.name || ' > ', '') || r.name",
      defaultVisible: false,
    }),
    column({
      id: "parent_category",
      labelKey: "col.ledger.parent_category",
      type: "enum",
      expr: "COALESCE(rp.id, r.id)::text",
      labelExpr: "COALESCE(rp.name, r.name)",
      defaultVisible: false,
    }),
    column({
      id: "installment_no",
      labelKey: "col.ledger.installment_no",
      type: "number",
      expr: "t.installment_no",
      defaultVisible: true,
    }),
    column({
      id: "flag",
      labelKey: "col.ledger.flag",
      type: "boolean",
      expr: "t.maaser_flag",
      defaultVisible: true,
    }),
    column({
      id: "amount",
      labelKey: "col.ledger.amount",
      type: "money",
      expr: "t.amount_minor",
      defaultVisible: false,
    }),
    column({
      id: "signed_effect",
      labelKey: "col.ledger.signed_effect",
      type: "money",
      expr: SIGNED_EFFECT,
      computed: true,
      defaultVisible: true,
    }),
    column({
      id: "type_label",
      labelKey: "col.ledger.type",
      type: "enum",
      expr: "CASE WHEN t.is_refund THEN 'refund' ELSE t.type END",
      defaultVisible: false,
    }),
    column({
      id: "classification_source",
      labelKey: "col.ledger.classification_source",
      type: "enum",
      expr: "t.classification_source",
      defaultVisible: true,
    }),
    column({
      id: "notes",
      labelKey: "col.ledger.notes",
      type: "text",
      expr: "t.notes",
      defaultVisible: true,
    }),
    column({
      id: "import",
      labelKey: "col.ledger.import",
      type: "enum",
      expr: "t.import_batch_id::text",
      labelExpr: "COALESCE(b.file_name, b.kind)",
      defaultVisible: true,
    }),
    column({
      id: "running_balance",
      labelKey: "col.ledger.running_balance",
      type: "money",
      // Cash balance of the account: opening balance plus credits minus debits up to this row, in
      // (original date, id) order. It does not change when the table is filtered.
      expr: `a.opening_balance_minor + SUM(CASE WHEN t.direction = 'credit' THEN t.amount_minor ELSE -t.amount_minor END)
        OVER (PARTITION BY t.account_id ORDER BY t.original_date, t.id)`,
      computed: true,
      defaultVisible: false,
    }),
    column({
      id: "id",
      labelKey: "col.ledger.id",
      type: "text",
      expr: "t.id",
      defaultVisible: false,
    }),
  ],
};
