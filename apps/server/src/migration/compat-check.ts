import type { FastifyInstance, FastifyReply } from "fastify";
import { identifyRows } from "../import/staging/identify.js";
import { computeAdoption, type AdoptionGroupView } from "../import/staging/adoption.js";
import { sqlLedgerReader, type LedgerReader } from "../import/staging/ledger-reader.js";
import type { UploadGuard } from "../import/upload-guard.js";
import { parseUpload } from "../import/parse-upload.js";
import { actorOf, run, type CommandDeps } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { readAs } from "../db/owner.js";
import type { MigrationLog } from "./log.js";
import { DEFAULT_LIMITS, FileError, type ImportLimits, type ParsedRow } from "../import/types.js";

// The owner-run compatibility check (M8-05, FR-MIG-07, D-057, D-085, ADR 0021 section 6): a dry run of the
// adoption engine on one real export per provider and account. Nothing is written to the ledger. Per-row
// detail is for the owner's screen only; the stored record holds pass/fail and counts.

/** Counts of one check; the only numbers that are recorded. */
export interface CompatibilityCounts {
  /** Export rows whose ID is already stored (migrated rows recognised as the same transaction). */
  readonly matchedById: number;
  /** Rows proposed by the looser comparison, per class (ADR 0021 section 2). */
  readonly looseA: number;
  readonly looseB: number;
  readonly ambiguousGroups: number;
  /** Export rows with no legacy row at all. */
  readonly newInExport: number;
  /** Migrated rows in the export's date range that nothing matched. */
  readonly missingFromExport: number;
}

export interface CompatibilityResult {
  /** Pass: no ambiguous group and no migrated row left unmatched in the range (ADR 0021 section 6). */
  readonly passed: boolean;
  /** "Pass, adoption needed": the loose matches go through the adoption step at the first real import. */
  readonly adoptionNeeded: boolean;
  readonly counts: CompatibilityCounts;
  /** Side-by-side detail of the loose matches, for the screen only. */
  readonly groups: readonly AdoptionGroupView[];
  /** Export rows that match no migrated row (capped), for the screen only. */
  readonly newRows: readonly {
    line: number;
    date: string;
    direction: "debit" | "credit";
    amountMinor: string;
    description: string;
  }[];
}

const NEW_ROWS_CAP = 200;

/** The dry run: read-only questions to the ledger, no write. */
export async function checkCompatibility(input: {
  readonly provider: string;
  readonly accountKey: string;
  readonly rows: readonly ParsedRow[];
  readonly ledger: LedgerReader;
}): Promise<CompatibilityResult> {
  const { provider, accountKey, rows, ledger } = input;
  const identified = identifyRows(rows, provider, accountKey);
  const existing = await ledger.existingIds(identified.map((r) => r.id));
  const { preview } = await computeAdoption({ accountKey, identified, existing, ledger });
  const c = preview.counters;
  const inGroup = new Set(preview.groups.flatMap((g) => g.pairs.map((p) => p.line)));
  const newRows = identified
    .filter((r) => !existing.has(r.id) && !inGroup.has(r.row.line))
    .slice(0, NEW_ROWS_CAP)
    .map(({ row }) => ({
      line: row.line,
      date: row.originalDate,
      direction: row.direction,
      amountMinor: row.amountMinor.toString(),
      description: row.description,
    }));
  const counts: CompatibilityCounts = {
    matchedById: c.duplicateById,
    looseA: c.proposedA,
    looseB: c.proposedB,
    ambiguousGroups: c.ambiguousGroups,
    newInExport: c.new,
    missingFromExport: c.legacyUnmatchedInRange,
  };
  const passed = counts.ambiguousGroups === 0 && counts.missingFromExport === 0;
  return {
    passed,
    adoptionNeeded: passed && counts.looseA + counts.looseB > 0,
    counts,
    groups: preview.groups,
    newRows,
  };
}

export interface CompatibilityRouteDeps extends CommandDeps {
  sql: Sql;
  /** One file is read at a time, and each user has a number of uploads (ADR 0022). */
  uploads: UploadGuard;
  log: MigrationLog;
  /** The template of a provider code; undefined while the provider has none (M7 providers come later). */
  templates: (provider: string) => unknown;
  limits?: Partial<ImportLimits>;
  fail: (reply: FastifyReply, status: number, code: string, requestId: string) => FastifyReply;
}

const EXTENSION = /^[a-z0-9]{1,5}$/;

export function registerCompatibilityRoutes(
  app: FastifyInstance,
  deps: CompatibilityRouteDeps,
): void {
  const { sql, templates, fail } = deps;
  const limits: ImportLimits = { ...DEFAULT_LIMITS, ...deps.limits };

  app.register(async (scope) => {
    scope.addContentTypeParser(
      "application/octet-stream",
      { parseAs: "buffer", bodyLimit: limits.maxBytes + 1 },
      (_request, body, done) => done(null, body),
    );

    // Providers whose template exists, with their accounts and the latest recorded result of each account.
    // Pass/fail and counts only.
    scope.get("/api/migration/compat-checks", async (request) => {
      const { providers, accounts } = await readAs(sql, request, async (db) => {
        const providers = await db<{ code: string; kind: "bank" | "card" }[]>`
        SELECT code, kind FROM provider WHERE NOT history_only ORDER BY kind DESC, code`;
        const accounts = await db<
          {
            key: string;
            displayName: string;
            provider: string;
            passed: boolean | null;
            counts: CompatibilityCounts | null;
            checkedAt: Date | null;
          }[]
        >`
        SELECT a.key, a.display_name AS "displayName", a.provider_code AS provider,
          c.passed, c.counts, c.checked_at AS "checkedAt"
        FROM account a
        LEFT JOIN LATERAL (
          SELECT passed, counts, checked_at FROM migration_check
          WHERE account_id = a.id ORDER BY checked_at DESC, id DESC LIMIT 1
        ) c ON true
        WHERE a.active ORDER BY a.display_name, a.key`;
        return { providers, accounts };
      });
      return {
        providers: providers
          .filter((p) => templates(p.code) !== undefined)
          .map((p) => ({
            code: p.code,
            kind: p.kind,
            accounts: accounts
              .filter((a) => a.provider === p.code)
              .map((a) => ({
                key: a.key,
                displayName: a.displayName,
                latest:
                  a.passed === null || a.counts === null || a.checkedAt === null
                    ? null
                    : { passed: a.passed, counts: a.counts, checkedAt: a.checkedAt.toISOString() },
              })),
          })),
      };
    });

    scope.post<{ Querystring: { provider?: string; account?: string; ext?: string } }>(
      "/api/migration/compat-check",
      {
        config: { action: "migration.check", upload: "files", migration: "compat_check" },
        bodyLimit: limits.maxBytes + 1,
      },
      async (request, reply) => {
        const session = request.session;
        if (session === null) return fail(reply, 401, "unauthenticated", request.id);
        const { provider, account, ext } = request.query;
        const body: unknown = request.body;
        const trace = deps.log.of(request);
        trace.at("reading");
        trace.received("export", ext, Buffer.isBuffer(body) ? body.length : 0);
        if (
          typeof provider !== "string" ||
          typeof account !== "string" ||
          typeof ext !== "string" ||
          !EXTENSION.test(ext) ||
          !Buffer.isBuffer(body)
        ) {
          return fail(reply, 400, "invalid_request", request.id);
        }
        const template = templates(provider);
        if (
          template === undefined ||
          (await readAs(sql, request, (db) => sqlLedgerReader(db).accountProvider(account))) !==
            provider
        ) {
          return fail(reply, 400, "invalid_request", request.id);
        }
        let parsed;
        try {
          parsed = await deps.uploads.read(request, (gone) =>
            parseUpload({ bytes: body, extension: ext, template, limits }, gone),
          );
        } catch (error) {
          // A refused file keeps nothing: only a code comes back (FR-IMP-11).
          if (error instanceof FileError) {
            trace.problem("export", error.code);
            return fail(reply, 422, error.code, request.id);
          }
          throw error;
        }
        trace.at("checking");
        for (const { line, code } of parsed.errors) trace.problem("export", code, line);
        const result = await readAs(sql, request, (db) =>
          checkCompatibility({
            provider,
            accountKey: account,
            rows: parsed.rows,
            ledger: sqlLedgerReader(db),
          }),
        );
        trace.at("saving");
        trace.count({
          rowsKept: parsed.rows.length,
          duplicate: result.counts.matchedById,
          added: result.counts.newInExport,
          missing: result.counts.missingFromExport,
          differing: result.counts.looseA + result.counts.looseB + result.counts.ambiguousGroups,
        });
        // The record: pass/fail and counts, with one audit entry (the dry run itself writes nothing else).
        await run(deps, actorOf(request), "migration.check", async (tx) => {
          const [row] = await tx<{ id: string }[]>`
            INSERT INTO migration_check (account_id, passed, counts, checked_by, checked_at)
            SELECT a.id, ${result.passed}, ${tx.json(result.counts as never)}, ${session.userId},
              ${deps.now()}
            FROM account a WHERE a.key = ${account}
            RETURNING id`;
          const id = row?.id ?? "";
          return {
            result: undefined,
            audit: [
              {
                entityType: "migration_check",
                entityId: id,
                details: { account, passed: result.passed, ...result.counts },
              },
            ],
          };
        });
        return result;
      },
    );
  });
}
