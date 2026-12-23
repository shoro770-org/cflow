import { column, type ViewDef } from "./types.js";

/** The address that stands for a deleted user whose name another user's history still needs (LIKE pattern). */
export const DELETED_USER_EMAIL = "%@removed.invalid";

const person = (alias: string) =>
  `COALESCE(${alias}.display_name, CASE WHEN ${alias}.email NOT LIKE '${DELETED_USER_EMAIL}' THEN ${alias}.email END)`;

// The import history view (FR-IMP-10, FR-IMP-13): one row per import batch, committed and undone. Aliases:
// b import batch, p provider, cu committing user, uu undoing user. Every field of the history is a registered
// column, so each one sorts and filters like any other table (FR-XC-01/02). The export date and time is the
// naive text of the file (no zone conversion, D-073); the time of commit and undo is shown in UTC.
export const HISTORY_VIEW: ViewDef = {
  id: "history",
  labelKey: "view.history",
  from: `import_batch b
    LEFT JOIN provider p ON p.code = b.provider_code
    LEFT JOIN app_user cu ON cu.id = b.committed_by
    LEFT JOIN app_user uu ON uu.id = b.undone_by`,
  controls: ["actions"],
  tieBreak: ["batch"],
  columns: [
    column({
      id: "committed_date",
      labelKey: "col.history.committed_date",
      type: "date",
      expr: "(b.committed_at AT TIME ZONE 'UTC')::date",
      defaultVisible: true,
    }),
    column({
      id: "committed_at",
      labelKey: "col.history.committed_at",
      type: "text",
      expr: "to_char(b.committed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')",
      defaultVisible: false,
    }),
    column({
      id: "status",
      labelKey: "col.history.status",
      type: "enum",
      expr: "b.status",
      valueLabelKey: "import.history.status",
      defaultVisible: true,
    }),
    column({
      id: "provider",
      labelKey: "col.history.provider",
      type: "enum",
      expr: "b.provider_code",
      labelExpr: "COALESCE(p.name_he, b.kind)",
      defaultVisible: true,
    }),
    column({
      id: "file_name",
      labelKey: "col.history.file_name",
      type: "text",
      expr: "b.file_name",
      defaultVisible: true,
    }),
    column({
      id: "committed_by",
      labelKey: "col.history.committed_by",
      type: "enum",
      expr: "b.committed_by::text",
      labelExpr: person("cu"),
      missingLabelKey: "access.users.deleted",
      defaultVisible: true,
    }),
    column({
      id: "rows_added",
      labelKey: "col.history.rows_added",
      type: "number",
      expr: "b.rows_added",
      defaultVisible: true,
    }),
    column({
      id: "rows_duplicate",
      labelKey: "col.history.rows_duplicate",
      type: "number",
      expr: "b.rows_duplicate",
      defaultVisible: true,
    }),
    column({
      id: "rows_unparseable",
      labelKey: "col.history.rows_unparseable",
      type: "number",
      expr: "b.rows_unparseable",
      defaultVisible: true,
    }),
    column({
      id: "date_min",
      labelKey: "col.history.date_min",
      type: "date",
      expr: "b.file_date_min",
      defaultVisible: true,
    }),
    column({
      id: "date_max",
      labelKey: "col.history.date_max",
      type: "date",
      expr: "b.file_date_max",
      defaultVisible: true,
    }),
    column({
      id: "export_at",
      labelKey: "col.history.export_at",
      type: "text",
      expr: "to_char(b.export_local_at, 'YYYY-MM-DD HH24:MI')",
      defaultVisible: false,
    }),
    column({
      id: "undone_date",
      labelKey: "col.history.undone_date",
      type: "date",
      expr: "(b.undone_at AT TIME ZONE 'UTC')::date",
      defaultVisible: true,
    }),
    column({
      id: "undone_at",
      labelKey: "col.history.undone_at",
      type: "text",
      expr: "to_char(b.undone_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')",
      defaultVisible: false,
    }),
    column({
      id: "undone_by",
      labelKey: "col.history.undone_by",
      type: "enum",
      expr: "b.undone_by::text",
      labelExpr: person("uu"),
      missingLabelKey: "access.users.deleted",
      defaultVisible: false,
    }),
    column({
      id: "undo_reason",
      labelKey: "col.history.undo_reason",
      type: "text",
      expr: "b.undo_reason",
      defaultVisible: true,
    }),
    column({
      id: "batch",
      labelKey: "col.history.batch",
      type: "text",
      expr: "b.id::text",
      defaultVisible: false,
    }),
  ],
};
