import type { FastifyInstance, FastifyReply } from "fastify";
import { actorOf, type CommandDeps } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { readAs } from "../db/owner.js";
import { parseTables } from "../import/parse-upload.js";
import { FileError } from "../import/types.js";
import { HistoryLoadRefusedError, loadLegacyHistory, type AccountMapping } from "./history-load.js";
import type { UploadGuard } from "../import/upload-guard.js";
import { interpretLegacyTable, LEGACY_BODY_LIMIT, type LegacySheetRead } from "./legacy-reader.js";
import type { MigrationLog, MigrationTrace } from "./log.js";
import { SHEET_INTERNAL_TRANSFER, SHEET_UNCLASSIFIED } from "./vocabulary.js";

// HTTP surface of the history migration (M8-03 and M8-04, FR-MIG-01, FR-MIG-02, FR-MIG-05). The owner uploads
// the data sheet inside the app; the preview writes nothing, the load writes one `migration` batch. The sheet
// travels as base64 inside one JSON body (as for the rules migration). Only counts, line numbers, reason codes,
// source labels and category names come back, never a description, an amount text or a note.

export interface MigrationHistoryRouteDeps extends CommandDeps {
  sql: Sql;
  /** One file is read at a time, and each user has a number of uploads (ADR 0022). */
  uploads: UploadGuard;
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

async function readSheet(
  body: Body | undefined,
  gone: AbortSignal,
  trace: MigrationTrace,
): Promise<LegacySheetRead> {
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
  const file = { bytes: Buffer.from(field.data, "base64"), extension: field.ext };
  try {
    const [table] = await parseTables([file], {}, gone);
    trace.table("dataSheet", table);
    trace.at("checking");
    return interpretLegacyTable(table?.rows ?? [], table?.lines ?? []);
  } catch (caught) {
    if (caught instanceof FileError) trace.problem("dataSheet", caught.code);
    throw caught;
  }
}

function parseAccounts(value: unknown): Record<string, AccountMapping> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw bad();
  const out: Record<string, AccountMapping> = {};
  for (const [label, raw] of Object.entries(value)) {
    const { accountKey, create } = (raw ?? {}) as {
      accountKey?: unknown;
      create?: { provider?: unknown; displayName?: unknown } | null;
    };
    // An account that exists, by its key, or the details of a new one; never a key for a new one.
    if (create === undefined || create === null) {
      if (typeof accountKey !== "string" || !ACCOUNT_KEY.test(accountKey)) throw bad();
      out[label] = { accountKey };
      continue;
    }
    const { provider, displayName } = create;
    if (accountKey !== undefined || typeof provider !== "string" || typeof displayName !== "string")
      throw bad();
    out[label] = { create: { provider, displayName } };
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
  const config = { action: "migration.load" as const, upload: "sheets" as const };
  const bodyLimit = LEGACY_BODY_LIMIT;
  const error = (
    reply: FastifyReply,
    status: number,
    code: string,
    requestId: string,
    source?: string,
  ) =>
    reply.status(status).send({
      error: {
        code,
        message: code,
        correlationId: requestId,
        ...(source === undefined ? {} : { source }),
      },
    });

  // Providers, accounts and categories the mapping step offers. Nicknames only, never an account identifier. A
  // switched-off account is offered too: old rows may belong to a card that is no longer in use.
  app.get("/api/migration/options", async (request) =>
    readAs(deps.sql, request, async (db) => {
      const providers = await db<
        { code: string; kind: "bank" | "card"; historyOnly: boolean }[]
      >`SELECT code, kind, history_only AS "historyOnly" FROM provider ORDER BY kind DESC, code`;
      const accounts = await db<{ key: string; displayName: string; provider: string }[]>`
      SELECT key, display_name AS "displayName", provider_code AS provider
      FROM account ORDER BY display_name, key`;
      const categories = await db<{ name: string; kind: string }[]>`
      SELECT name, kind FROM category
      WHERE status = 'active' AND parent_id IS NOT NULL AND reserved_key IS DISTINCT FROM 'unclassified'
        AND reserved_key IS DISTINCT FROM 'internal_transfer'
      ORDER BY name`;
      return { providers, accounts, categories };
    }),
  );

  // The latest migration batch that is still committed: when it ran, its counts and its reconciliation.
  app.get("/api/migration/status", async (request) => {
    const [batch] = await readAs(
      deps.sql,
      request,
      (db) => db<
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
      ORDER BY committed_at DESC LIMIT 1`,
    );
    return { last: batch ?? null };
  });

  app.post<{ Body: Body }>(
    "/api/migration/history/preview",
    { config: { ...config, migration: "history_preview" }, bodyLimit },
    async (request, reply) => {
      const trace = deps.log.of(request);
      try {
        const read = await deps.uploads.read(request, (gone) =>
          readSheet(request.body, gone, trace),
        );
        const dates = read.rows.map((r) => r.originalDate).sort();
        const names = [...new Set(read.rows.map((r) => r.categoryName).filter((n) => n !== null))];
        const { known, holders } = await readAs(deps.sql, request, async (db) => ({
          known: await db<{ name: string }[]>`
            SELECT name FROM category WHERE status = 'active' AND parent_id IS NOT NULL`,
          // The accounts that an earlier run connected to these labels.
          holders: await db<{ key: string; labels: string[] }[]>`
            SELECT key, source_identifiers AS labels FROM account ORDER BY key`,
        }));
        const knownNames = new Set(known.map((k) => k.name));
        const isUnclassified = (name: string | null) =>
          name === null || name === SHEET_UNCLASSIFIED;
        const unknown = (name: string | null) =>
          !isUnclassified(name) && name !== SHEET_INTERNAL_TRANSFER && !knownNames.has(name ?? "");
        for (const { line, code } of read.errors) trace.problem("dataSheet", code, line);
        for (const { line, categoryName } of read.rows)
          if (unknown(categoryName)) trace.problem("dataSheet", "category_unknown", line);
        const sources = read.sources.map((s) => ({
          ...s,
          accountKey: holders.find((h) => h.labels.includes(s.label))?.key ?? null,
        }));
        const unclassified = read.rows.filter((r) => isUnclassified(r.categoryName)).length;
        const unknownCategories = names.filter(unknown);
        trace.count({
          ...sheetCounts(read),
          unclassified,
          unknownCategories: unknownCategories.length,
          sources: sources.length,
          sourcesKnown: sources.filter((s) => s.accountKey !== null).length,
        });
        return {
          rowsRead: read.rowsRead,
          rows: read.rows.length,
          dateMin: dates[0] ?? null,
          dateMax: dates[dates.length - 1] ?? null,
          outsideYear: read.outsideYear,
          skippedLines: read.skippedLines.length,
          errors: read.errors,
          sources,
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
      const accountsNew = choices.filter((choice) => "create" in choice).length;
      trace.count({
        accountsNew,
        accountsExisting: choices.length - accountsNew,
        renamedCategories: Object.keys(categoryAliases).length,
      });
      try {
        const read = await deps.uploads.read(request, (gone) =>
          readSheet(request.body, gone, trace),
        );
        trace.count(sheetCounts(read));
        trace.at("saving");
        const result = await loadLegacyHistory(deps, actorOf(request), {
          read,
          accounts,
          categoryAliases,
          fileName: typeof fileName === "string" ? fileName.slice(0, 200) : null,
        });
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
          return error(reply, 409, caught.code, request.id, caught.label);
        throw caught;
      }
    },
  );
}
