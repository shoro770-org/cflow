import { randomUUID } from "node:crypto";
import { classify, type ProviderKind } from "@cflow/domain";
import { normalizeDescription } from "@cflow/domain/identity";
import { run, type Actor, type AuditDraft, type CommandDeps, type Tx } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { lockOwned } from "../db/owner.js";
import { loadClassifier } from "../rules/repository.js";
import type { AdoptionPlan } from "./staging/adoption.js";
import { identifyRows, type IdentifiedRow } from "./staging/identify.js";
import { sqlLedgerReader } from "./staging/ledger-reader.js";
import { buildPreviewWithPlan, type Preview } from "./staging/preview.js";
import type { StagedImport } from "./staging/store.js";
import type { ParsedRow } from "./types.js";

const INSERT_CHUNK = 1000;

/** What the batch keeps about the file: row numbers, reason codes, counts and ids only (data-model import_batch.report). */
export type ImportReport = Omit<Preview, "sample" | "groups" | "adoption"> & {
  /** Identical-row groups by the file line of their first row; the row text stays out of the history. */
  readonly groups: readonly { line: number; inFile: number; inLedger: number; toAdd: number }[];
  /** The adoption step (ADR 0021) as counts only: what was proposed and how many legacy rows were adopted. */
  readonly adoption: Preview["adoption"]["counters"] & {
    readonly adopted: number;
    /** Legacy rows marked `confirmed` because the file holds their ID. */
    readonly confirmedById: number;
  };
};

/** The owner's confirmed adoptions: the file line of the incoming row and the ID of the legacy row it adopts. */
export interface AdoptionChoice {
  readonly line: number;
  readonly legacyId: string;
}

export interface CommitResult {
  readonly batchId: string;
  readonly added: number;
  readonly duplicate: number;
  readonly unparseable: number;
  readonly report: ImportReport;
}

export class CommitRefusedError extends Error {
  constructor(readonly code: "unknown_account" | "adoption_changed") {
    super(code);
  }
}

function validateAdoptions(adoptions: readonly AdoptionChoice[], plan: AdoptionPlan): void {
  const lines = new Set<number>();
  const legacyIds = new Set<string>();
  for (const choice of adoptions) {
    const proposed = plan.groups.some((g) =>
      g.pairs.some((p) => p.line === choice.line && p.legacyId === choice.legacyId),
    );
    if (!proposed || lines.has(choice.line) || legacyIds.has(choice.legacyId)) {
      throw new CommitRefusedError("adoption_changed");
    }
    lines.add(choice.line);
    legacyIds.add(choice.legacyId);
  }
}

/**
 * The audited re-key of confirmed adoptions (ADR 0021 section 5): the legacy row takes the ID and the file-only
 * attributes of the incoming row; category, flag, notes, classification, approval, original date, amount,
 * direction and batch stay. The legacy text is kept in the audit entry only.
 */
async function applyAdoptions(
  tx: Tx,
  input: {
    adoptions: readonly AdoptionChoice[];
    plan: AdoptionPlan;
    identified: readonly IdentifiedRow[];
    batchId: string;
    operationId: string;
  },
): Promise<AuditDraft[]> {
  const byLine = new Map(input.identified.map((r) => [r.row.line, r]));
  const audit: AuditDraft[] = [];
  for (const choice of input.adoptions) {
    const incoming = byLine.get(choice.line);
    const legacy = input.plan.legacy.get(choice.legacyId);
    const pair = input.plan.groups
      .flatMap((g) => g.pairs)
      .find((p) => p.line === choice.line && p.legacyId === choice.legacyId);
    if (incoming === undefined || legacy === undefined || pair === undefined) {
      throw new CommitRefusedError("adoption_changed");
    }
    const { row } = incoming;
    const installment = row.installmentNo !== null && row.billingDate !== null;
    const updated = await tx<{ id: string }[]>`
      UPDATE transaction SET
        id = ${incoming.id}, content_key = ${incoming.contentKey}, occurrence = ${incoming.occurrence},
        id_extras = ${incoming.idExtras}, identity_status = 'confirmed',
        provider_ref = ${row.reference}, billing_date = ${row.billingDate},
        installment_no = ${row.installmentNo}, installment_total = ${row.installmentTotal},
        description = ${row.description}, description_norm = ${normalizeDescription(row.description)},
        effective_date = CASE WHEN ${installment} AND effective_date IS NULL THEN ${row.billingDate}::date ELSE effective_date END,
        effective_date_source = CASE WHEN ${installment} AND effective_date IS NULL THEN 'import' ELSE effective_date_source END,
        effective_date_reason = CASE WHEN ${installment} AND effective_date IS NULL THEN 'installment' ELSE effective_date_reason END,
        updated_at = now()
      WHERE id = ${choice.legacyId} AND identity_status = 'legacy'
      RETURNING id`;
    if (updated.length !== 1) throw new CommitRefusedError("adoption_changed");
    audit.push({
      entityType: "transaction",
      entityId: incoming.id,
      operationId: input.operationId,
      changes: [
        { field: "id", old: choice.legacyId, new: incoming.id },
        { field: "description", old: legacy.description, new: row.description },
      ],
      details: {
        operation: "rekey",
        importBatchId: input.batchId,
        line: choice.line,
        class: pair.class,
      },
    });
  }
  return audit;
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
 * Commit of a staged import (ADR 0017 stage 6, FR-IMP-06/08/10): one database transaction under a lock of the
 * provider in the open data set. The duplicates are decided again under the lock, only new rows are inserted and classified
 * (M3-03, FR-IMP-07/14): the rules and category states are read inside the same transaction, the engine's first
 * match sets category, flag, source "rule" and the rule id; no match stores Unclassified, flag 0, source "default".
 * An existing row is never touched, so a duplicate is never classified again (FR-RUL-05).
 */
export async function commitImport(
  deps: CommandDeps,
  actor: Actor,
  staged: StagedImport,
  meta: { fileName: string | null; templateSnapshot: unknown },
  adoptions: readonly AdoptionChoice[] = [],
): Promise<CommitResult> {
  const { provider, accountKey, parsed } = staged;
  return run(deps, actor, "import.commit", async (tx) => {
    // The lock is released with the transaction; a second confirm of the same provider waits here and then
    // finds the rows of the first as duplicates.
    await lockOwned(tx, `import:${provider}`);

    const [account] = await tx<{ id: string; kind: ProviderKind }[]>`
      SELECT a.id, p.kind FROM account a JOIN provider p ON p.code = a.provider_code
      WHERE a.key = ${accountKey} AND a.provider_code = ${provider}`;
    if (account === undefined) throw new CommitRefusedError("unknown_account");
    const [unclassified] = await tx<{ id: string }[]>`
      SELECT id FROM category WHERE reserved_key = 'unclassified'`;
    const { rules, categories, incomeCounts } = await loadClassifier(tx);

    // The same read-only computation as the preview, now under the lock.
    const { preview, plan } = await buildPreviewWithPlan(
      staged,
      sqlLedgerReader(tx as unknown as Sql),
    );
    // The confirmed pairs must be pairs this very computation proposes (ADR 0021 section 5): a ledger that
    // changed since the preview refuses the commit instead of applying a stale choice.
    validateAdoptions(adoptions, plan);
    // Sample rows and the text of group rows are preview-only; the stored report holds numbers and codes.
    const { sample, groups, adoption, ...rest } = preview;
    void sample;
    const adoptedLines = new Set(adoptions.map((a) => a.line));
    const report: ImportReport = {
      ...rest,
      groups: groups.map(({ line, inFile, inLedger, toAdd }) => ({
        line,
        inFile,
        inLedger,
        toAdd,
      })),
      adoption: { ...adoption.counters, adopted: adoptions.length, confirmedById: 0 },
    };
    const skipped = new Set(report.duplicates.map((d) => d.line));
    const identifiedRows = identifyRows(parsed.rows, provider, accountKey);
    const fresh = identifiedRows.filter(
      (r) => !skipped.has(r.row.line) && !adoptedLines.has(r.row.line),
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
        incomeCounts,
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
    const rekeyAudit = await applyAdoptions(tx, {
      adoptions,
      plan,
      identified: identifiedRows,
      batchId,
      operationId,
    });
    // A legacy row whose ID the file holds is matched by that ID: it is confirmed (ADR 0013 rule 3).
    const confirmed = await tx<{ id: string }[]>`
      UPDATE transaction SET identity_status = 'confirmed', updated_at = ${deps.now()}
      WHERE id = ANY(${report.duplicates.map((d) => d.existingId)}) AND identity_status = 'legacy'
      RETURNING id`;
    const finalReport: ImportReport = {
      ...report,
      adoption: { ...report.adoption, confirmedById: confirmed.length },
    };
    await tx`UPDATE import_batch SET report = ${tx.json(finalReport as never)} WHERE id = ${batchId}`;
    // The rule id records which rule classified the row (null: no rule matched).
    const audit: AuditDraft[] = classified.map(({ r, c }) => ({
      entityType: "transaction",
      entityId: r.id,
      operationId,
      details: { importBatchId: batchId, line: r.row.line, ruleId: c.ruleId },
    }));
    audit.push(...rekeyAudit);
    audit.push(
      ...confirmed.map(({ id }) => ({
        entityType: "transaction",
        entityId: id,
        operationId,
        changes: [{ field: "identity_status", old: "legacy", new: "confirmed" }],
        details: { importBatchId: batchId, matchedBy: "id" },
      })),
    );
    audit.push({
      entityType: "import_batch",
      entityId: batchId,
      operationId,
      details: {
        provider,
        added: fresh.length,
        duplicate: report.counts.duplicate,
        unparseable: report.counts.unparseable,
        adopted: adoptions.length,
      },
    });
    return {
      result: {
        batchId,
        added: fresh.length,
        duplicate: report.counts.duplicate,
        unparseable: report.counts.unparseable,
        report: finalReport,
      },
      audit,
    };
  });
}
