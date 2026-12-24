import type { FastifyInstance, FastifyReply } from "fastify";
import type { CommandDeps } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { DEFAULT_LIMITS, FileError } from "../import/types.js";
import { HistoryLoadRefusedError, loadLegacyHistory, type AccountMapping } from "./history-load.js";
import {
  interpretLegacyTable,
  loadLegacyTable,
  MIGRATION_YEAR,
  type LegacySheetRead,
} from "./legacy-reader.js";
import type { MigrationLog, MigrationTrace } from "./log.js";
import { SHEET_INTERNAL_TRANSFER, SHEET_UNCLASSIFIED } from "./vocabulary.js";

// HTTP surface of the history migration (M8-03 and M8-04, FR-MIG-01, FR-MIG-02, FR-MIG-05). The owner uploads
// the data sheet inside the app; the preview writes nothing, the load writes one `migration` batch. The sheet
// travels as base64 inside one JSON body (as for the rules migration). Only counts, line numbers, reason codes,
// source labels and category names come back, never a description, an amount text or a note.

export interface MigrationHistoryRouteDeps extends CommandDeps {
  sql: Sql;
  log: MigrationLog;
}

interface Body {
  dataSheet?: { ext?: unknown; data?: unknown };
  fileName?: unknown;
  accounts?: unknown;
  categoryAliases?: unknown;
}

const EXTENSION = /^[a-z0-9]{1,5}$/;
const ACCOUNT_KEY = /^[a-z0-9][a-z0-9-]{0,39}$/;
const bad = (): Error => Object.assign(new Error("invalid request"), { statusCode: 400 });

async function readSheet(body: Body | undefined, trace: MigrationTrace): Promise<LegacySheetRead> {
  trace.at("reading");
  trace.receivedIn({ dataSheet: body?.dataSheet });
  const field = body?.dataSheet;
  if (
    field === undefined ||
    typeof field.ext !== "string" ||
    !EXTENSION.test(field.ext) ||
    typeof field.data !== "string"
  ) {
    throw bad();
  }
  try {
    const table = await loadLegacyTable(Buffer.from(field.data, "base64"), field.ext);
    trace.table("dataSheet", table);
    trace.at("checking");
    return interpretLegacyTable(table.rows, table.lines, MIGRATION_YEAR);
  } catch (caught) {
    if (caught instanceof FileError) trace.problem("dataSheet", caught.code);
    throw caught;
  }
}

function parseAccounts(value: unknown): Record<string, AccountMapping> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw bad();
  const out: Record<string, AccountMapping> = {};
  for (const [label, raw] of Object.entries(value)) {
    const m = raw as {
      accountKey?: unknown;
      create?: { provider?: unknown; displayName?: unknown };
    };
    if (typeof m.accountKey !== "string" || !ACCOUNT_KEY.test(m.accountKey)) throw bad();
    if (m.create === undefined) {
      out[label] = { accountKey: m.accountKey };
      continue;
    }
    const { provider, displayName } = m.create;
    if (
      typeof provider !== "string" ||
      typeof displayName !== "string" ||
      displayName.trim() === "" ||
      displayName.length > 80
    )
      throw bad();
    out[label] = {
      accountKey: m.accountKey,
      create: { provider, displayName: displayName.trim() },
    };
  }
  return out;
}

function parseAliases(value: unknown): Record<string, string> {
  if (value === undefined) return {};
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw bad();
  const out: Record<string, string> = {};
  for (const [from, to] of Object.entries(value)) {
    if (typeof to !== "string" || to === "") throw bad();
    out[from] = to;
  }
  return out;
}

/** The rows of the sheet by what became of them, for the log. */
const sheetCounts = (read: LegacySheetRead) => ({
  rowsRead: read.rowsRead,
  rowsKept: read.rows.length,
  otherYears: Object.values(read.outsideYear).reduce((sum, rows) => sum + rows, 0),
  skippedLines: read.skippedLines.length,
});

export function registerMigrationHistoryRoutes(
  app: FastifyInstance,
  deps: MigrationHistoryRouteDeps,
): void {
  const config = { action: "migration.load" as const };
  const bodyLimit = DEFAULT_LIMITS.maxBytes * 2 + 65536;
  const error = (reply: FastifyReply, status: number, code: string, requestId: string) =>
    reply.status(status).send({ error: { code, message: code, correlationId: requestId } });

  // Providers, accounts and categories the mapping step offers. Nicknames only, never an account identifier.
  app.get("/api/migration/options", async () => {
    const providers = await deps.sql<
      { code: string; kind: "bank" | "card"; historyOnly: boolean }[]
    >`SELECT code, kind, history_only AS "historyOnly" FROM provider ORDER BY kind DESC, code`;
    const accounts = await deps.sql<{ key: string; displayName: string; provider: string }[]>`
      SELECT key, display_name AS "displayName", provider_code AS provider
      FROM account WHERE active ORDER BY display_name, key`;
    const categories = await deps.sql<{ name: string; kind: string }[]>`
      SELECT name, kind FROM category
      WHERE status = 'active' AND parent_id IS NOT NULL AND reserved_key IS DISTINCT FROM 'unclassified'
        AND reserved_key IS DISTINCT FROM 'internal_transfer'
      ORDER BY name`;
    return { providers, accounts, categories };
  });

  // The latest migration batch that is still committed: when it ran, its counts and its reconciliation.
  app.get("/api/migration/status", async () => {
    const [batch] = await deps.sql<
      {
        id: string;
        committedAt: Date;
        rowsAdded: number;
        rowsDuplicate: number;
        rowsUnparseable: number;
        report: unknown;
      }[]
    >`
      SELECT id, committed_at AS "committedAt", rows_added AS "rowsAdded",
        rows_duplicate AS "rowsDuplicate", rows_unparseable AS "rowsUnparseable", report
      FROM import_batch WHERE kind = 'migration' AND status = 'committed'
      ORDER BY committed_at DESC LIMIT 1`;
    return { last: batch ?? null };
  });

  app.post<{ Body: Body }>(
    "/api/migration/history/preview",
    { config: { ...config, migration: "history_preview" }, bodyLimit },
    async (request, reply) => {
      const trace = deps.log.of(request);
      try {
        const read = await readSheet(request.body, trace);
        const dates = read.rows.map((r) => r.originalDate).sort();
        const names = [...new Set(read.rows.map((r) => r.categoryName).filter((n) => n !== null))];
        const known = await deps.sql<{ name: string }[]>`
          SELECT name FROM category WHERE status = 'active' AND parent_id IS NOT NULL`;
        const knownNames = new Set(known.map((k) => k.name));
        const isUnclassified = (name: string | null) =>
          name === null || name === SHEET_UNCLASSIFIED;
        const unknown = (name: string | null) =>
          !isUnclassified(name) && name !== SHEET_INTERNAL_TRANSFER && !knownNames.has(name ?? "");
        for (const { line, code } of read.errors) trace.problem("dataSheet", code, line);
        for (const { line, categoryName } of read.rows)
          if (unknown(categoryName)) trace.problem("dataSheet", "category_unknown", line);
        const unclassified = read.rows.filter((r) => isUnclassified(r.categoryName)).length;
        const unknownCategories = names.filter(unknown);
        trace.count({
          ...sheetCounts(read),
          unclassified,
          unknownCategories: unknownCategories.length,
          sources: read.sources.length,
        });
        return {
          rowsRead: read.rowsRead,
          rows: read.rows.length,
          dateMin: dates[0] ?? null,
          dateMax: dates[dates.length - 1] ?? null,
          outsideYear: read.outsideYear,
          skippedLines: read.skippedLines.length,
          errors: read.errors,
          sources: read.sources,
          classified: read.rows.length - unclassified,
          unclassified,
          internalTransfers: read.rows.filter((r) => r.categoryName === SHEET_INTERNAL_TRANSFER)
            .length,
          withNotes: read.rows.filter((r) => r.notes !== null).length,
          // Names the ledger does not have yet: the rules and mapping step must run first.
          unknownCategories,
        };
      } catch (caught) {
        if (caught instanceof FileError) return error(reply, 422, caught.code, request.id);
        throw caught;
      }
    },
  );

  app.post<{ Body: Body }>(
    "/api/migration/history/load",
    { config: { ...config, migration: "history_load" }, bodyLimit },
    async (request, reply) => {
      const trace = deps.log.of(request);
      const accounts = parseAccounts(request.body?.accounts);
      const categoryAliases = parseAliases(request.body?.categoryAliases);
      const fileName = request.body?.fileName;
      const choices = Object.values(accounts);
      const accountsNew = choices.filter((choice) => choice.create !== undefined).length;
      trace.count({
        accountsNew,
        accountsExisting: choices.length - accountsNew,
        renamedCategories: Object.keys(categoryAliases).length,
      });
      try {
        const read = await readSheet(request.body, trace);
        trace.count(sheetCounts(read));
        trace.at("saving");
        const result = await loadLegacyHistory(
          deps,
          { userId: request.session?.userId ?? "" },
          {
            read,
            accounts,
            categoryAliases,
            fileName: typeof fileName === "string" ? fileName.slice(0, 200) : null,
          },
        );
        const { unparseable, reconciliation } = result.report;
        for (const { line, code } of unparseable) trace.problem("dataSheet", code, line);
        trace.count({
          added: result.added,
          duplicate: result.duplicate,
          unparseable: result.unparseable,
          missing: reconciliation.missingFromLedger,
          differing: reconciliation.differingFromStored,
          differences: reconciliation.differences,
        });
        return result;
      } catch (caught) {
        if (caught instanceof FileError) return error(reply, 422, caught.code, request.id);
        if (caught instanceof HistoryLoadRefusedError)
          return error(reply, 409, caught.code, request.id);
        throw caught;
      }
    },
  );
}
