import { randomUUID } from "node:crypto";
import { classify, type ProviderKind } from "@cflow/domain";
import { normalizeDescription } from "@cflow/domain/identity";
import { run, type Actor, type AuditDraft, type CommandDeps } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { loadClassifier } from "../rules/repository.js";
import { identifyRows } from "./staging/identify.js";
import { sqlLedgerReader } from "./staging/ledger-reader.js";
import { buildPreview, type Preview } from "./staging/preview.js";
import type { StagedImport } from "./staging/store.js";
import type { ParsedRow } from "./types.js";

const INSERT_CHUNK = 1000;

/** What the batch keeps about the file: row numbers, reason codes, counts and ids only (data-model import_batch.report). */
export type ImportReport = Omit<Preview, "sample" | "groups"> & {
  /** Identical-row groups by the file line of their first row; the row text stays out of the history. */
  readonly groups: readonly { line: number; inFile: number; inLedger: number; toAdd: number }[];
};

export interface CommitResult {
  readonly batchId: string;
  readonly added: number;
  readonly duplicate: number;
  readonly unparseable: number;
  readonly report: ImportReport;
}

export class CommitRefusedError extends Error {
  constructor(readonly code: "unknown_account") {
    super(code);
  }
}

/** The history snapshot of one parsed row: no classification, no extras (data-model import_batch.first_row). */
function rowSnapshot(row: ParsedRow) {
  return {
    line: row.line,
    date: row.originalDate,
    direction: row.direction,
    amountMinor: row.amountMinor.toString(),
    description: row.description,
    account: row.account,
    reference: row.reference,
  };
}

/**
 * Commit of a staged import (ADR 0017 stage 6, FR-IMP-06/08/10): one database transaction under a per-provider
 * advisory lock. The duplicates are decided again under the lock, only new rows are inserted and classified
 * (M3-03, FR-IMP-07/14): the rules and category states are read inside the same transaction, the engine's first
 * match sets category, flag, source "rule" and the rule id; no match stores Unclassified, flag 0, source "default".
 * An existing row is never touched, so a duplicate is never classified again (FR-RUL-05).
 */
export async function commitImport(
  deps: CommandDeps,
  actor: Actor,
  staged: StagedImport,
  meta: { fileName: string | null; templateSnapshot: unknown },
): Promise<CommitResult> {
  const { provider, accountKey, parsed } = staged;
  return run(deps, actor, "import.commit", async (tx) => {
    // The lock is released with the transaction; a second confirm of the same provider waits here and then
    // finds the rows of the first as duplicates.
    await tx`SELECT pg_advisory_xact_lock(hashtextextended(${`import:${provider}`}, 0))`;

    const [account] = await tx<{ id: string; kind: ProviderKind }[]>`
      SELECT a.id, p.kind FROM account a JOIN provider p ON p.code = a.provider_code
      WHERE a.key = ${accountKey} AND a.provider_code = ${provider}`;
    if (account === undefined) throw new CommitRefusedError("unknown_account");
    const [unclassified] = await tx<{ id: string }[]>`
      SELECT id FROM category WHERE reserved_key = 'unclassified'`;
    const { rules, categories } = await loadClassifier(tx);

    // The same read-only computation as the preview, now under the lock.
    const preview = await buildPreview(staged, sqlLedgerReader(tx as unknown as Sql));
    // Sample rows and the text of group rows are preview-only; the stored report holds numbers and codes.
    const { sample, groups, ...rest } = preview;
    void sample;
    const report: ImportReport = {
      ...rest,
      groups: groups.map(({ line, inFile, inLedger, toAdd }) => ({
        line,
        inFile,
        inLedger,
        toAdd,
      })),
    };
    const skipped = new Set(report.duplicates.map((d) => d.line));
    const fresh = identifyRows(parsed.rows, provider, accountKey).filter(
      (r) => !skipped.has(r.row.line),
    );

    const dates = parsed.rows.map((r) => r.originalDate).sort();
    const first = parsed.rows[0];
    const last = parsed.rows[parsed.rows.length - 1];
    const [batch] = await tx<{ id: string }[]>`
      INSERT INTO import_batch (kind, provider_code, file_name, committed_at, committed_by, rows_added,
        rows_duplicate, rows_unparseable, file_date_min, file_date_max, first_row, last_row, report, template_snapshot)
      VALUES ('file', ${provider}, ${meta.fileName}, ${deps.now()}, ${actor.userId}, ${fresh.length},
        ${report.counts.duplicate}, ${report.counts.unparseable}, ${dates[0] ?? null},
        ${dates[dates.length - 1] ?? null},
        ${first === undefined ? null : tx.json(rowSnapshot(first))},
        ${last === undefined ? null : tx.json(rowSnapshot(last))},
        ${tx.json(report as never)}, ${tx.json((meta.templateSnapshot ?? null) as never)})
      RETURNING id`;
    const batchId = batch?.id ?? "";

    // Only the new rows are classified (FR-IMP-07#2); one rule snapshot serves the whole batch.
    const classified = fresh.map((r) => ({
      r,
      c: classify({
        direction: r.row.direction,
        providerKind: account.kind,
        description: r.row.description,
        rules,
        categories,
      }),
    }));

    for (let from = 0; from < classified.length; from += INSERT_CHUNK) {
      const rows = classified.slice(from, from + INSERT_CHUNK).map(({ r, c }) => {
        return {
          id: r.id,
          content_key: r.contentKey,
          occurrence: r.occurrence,
          import_batch_id: batchId,
          account_id: account.id,
          original_date: r.row.originalDate,
          billing_date: r.row.billingDate,
          installment_no: r.row.installmentNo,
          installment_total: r.row.installmentTotal,
          direction: r.row.direction,
          amount_minor: r.row.amountMinor.toString(),
          type: c.type,
          is_refund: c.isRefund,
          description: r.row.description,
          description_norm: normalizeDescription(r.row.description),
          provider_ref: r.row.reference,
          id_extras: r.idExtras,
          category_id: c.categoryId ?? unclassified?.id ?? "",
          maaser_flag: c.maaserFlag,
          classification_source: c.source,
          classified_rule_id: c.ruleId,
        };
      });
      await tx`INSERT INTO transaction ${tx(rows)}`;
    }

    // One entry per added row plus one summary with the operation id (Action catalog); ids and counts only.
    const operationId = randomUUID();
    // The rule id records which rule classified the row (null: no rule matched).
    const audit: AuditDraft[] = classified.map(({ r, c }) => ({
      entityType: "transaction",
      entityId: r.id,
      operationId,
      details: { importBatchId: batchId, line: r.row.line, ruleId: c.ruleId },
    }));
    audit.push({
      entityType: "import_batch",
      entityId: batchId,
      operationId,
      details: {
        provider,
        added: fresh.length,
        duplicate: report.counts.duplicate,
        unparseable: report.counts.unparseable,
      },
    });
    return {
      result: {
        batchId,
        added: fresh.length,
        duplicate: report.counts.duplicate,
        unparseable: report.counts.unparseable,
        report,
      },
      audit,
    };
  });
}
