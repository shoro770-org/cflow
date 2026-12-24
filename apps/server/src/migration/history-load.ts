import { randomUUID } from "node:crypto";
import {
  deriveTypeAndRefund,
  isCountedIncome,
  type CategoryKind,
  type ProviderKind,
  type TransactionType,
} from "@cflow/domain";
import { normalizeDescription } from "@cflow/domain/identity";
import { run, type Actor, type AuditDraft, type CommandDeps } from "../command/index.js";
import { lockOwned } from "../db/owner.js";
import { identifyRows } from "../import/staging/identify.js";
import type { ParsedRow } from "../import/types.js";
import type { LegacyRow, LegacyRowErrorCode, LegacySheetRead } from "./legacy-reader.js";
import {
  reconcile,
  type ReconciliationReport,
  type ReservedCategory,
  type SourceRow,
  type StoredRow,
} from "./reconciliation.js";
import {
  lockAccounts,
  openAccount,
  readNickname,
  type AccountError,
} from "../settings/accounts.js";
import { readIncomeCounts } from "../rules/repository.js";
import { SHEET_INTERNAL_TRANSFER, SHEET_UNCLASSIFIED } from "./vocabulary.js";

// M8-03: loads the rows of a legacy sheet read by M8-01 as ONE `migration` batch (migration-spec sections 3, 4,
// 6 and 10). The pipeline is the import pipeline's: same ID functions (ADR 0013), one transaction, audit through
// the command layer. Nothing is reclassified: the sheet's category is stored as it is (D-048).

const INSERT_CHUNK = 1000;

/**
 * One legacy source label mapped to an account (migration-spec section 3): one that exists, by its key, or a new one.
 * The key of a new account is made here, never sent, because the label holds digits of the card (ADR 0013). The
 * provider must exist (`amex` is history only, D-083).
 */
export type AccountMapping =
  | { readonly accountKey: string }
  | { readonly create: { readonly provider: string; readonly displayName: string } };

export interface HistoryLoadInput {
  readonly read: LegacySheetRead;
  /** Source label (the whole text of the source column) to account; every imported label must be mapped. */
  readonly accounts: Readonly<Record<string, AccountMapping>>;
  readonly fileName?: string | null;
  /**
   * Sheet category name to the name of an active sub category, for sheet names the ledger holds under another
   * name (the sheet's charity category is the reserved charity category). Applied to the row and to the
   * reconciliation alike, so the report compares like with like.
   */
  readonly categoryAliases?: Readonly<Record<string, string>>;
}

export type HistoryErrorCode =
  "account_unmapped" | "category_unknown" | "category_direction_mismatch";

/** Aggregates, line numbers and reason codes only: no description, amount text or file content. */
export interface HistoryLoadReport {
  readonly rowsRead: number;
  readonly outsideYear: Readonly<Record<string, number>>;
  readonly skippedLines: number;
  /** Unreadable rows: the reader's errors plus the rows this step could not place. */
  readonly unparseable: readonly { line: number; code: LegacyRowErrorCode | HistoryErrorCode }[];
  readonly perAccount: readonly { accountKey: string; added: number; duplicate: number }[];
  readonly approved: number;
  readonly unapproved: number;
  readonly zeroAmount: number;
  /** The sheet against the stored rows, by category and month on the original-date basis (M8-04). */
  readonly reconciliation: ReconciliationReport;
}

export interface HistoryLoadResult {
  readonly batchId: string;
  readonly added: number;
  readonly duplicate: number;
  readonly unparseable: number;
  readonly report: HistoryLoadReport;
}

export class HistoryLoadRefusedError extends Error {
  constructor(
    readonly code: "account_unusable" | "source_known" | "source_migrated" | AccountError,
    /** The source label whose mapping is refused. */
    readonly label: string,
  ) {
    super(code);
  }
}

interface CategoryRow {
  id: string;
  kind: CategoryKind;
}

/** Sheet category name to an active category: the two reserved names by marker, every other name as written. */
async function loadCategories(tx: Tx): Promise<{
  byName: Map<string, CategoryRow>;
  unclassified: CategoryRow;
  transfer: CategoryRow | undefined;
}> {
  const rows = await tx<
    { id: string; kind: CategoryKind; name: string; reserved_key: string | null }[]
  >`
    SELECT id, kind, name, reserved_key FROM category
    WHERE status = 'active' AND parent_id IS NOT NULL`;
  const byName = new Map<string, CategoryRow>();
  let unclassified: CategoryRow | undefined;
  let transfer: CategoryRow | undefined;
  for (const r of rows) {
    if (r.reserved_key === "unclassified") unclassified = { id: r.id, kind: r.kind };
    else if (r.reserved_key === "internal_transfer") transfer = { id: r.id, kind: r.kind };
    else byName.set(r.name, { id: r.id, kind: r.kind });
  }
  if (unclassified === undefined) throw new Error("the Unclassified category is missing");
  return { byName, unclassified, transfer };
}

type Tx = Parameters<Parameters<CommandDeps["sql"]["begin"]>[1]>[0];

/** The reserved category a sheet row names (an empty category cell means unclassified), else null. */
function reservedOf(row: LegacyRow): ReservedCategory {
  if (row.categoryName === null || row.categoryName === SHEET_UNCLASSIFIED) return "unclassified";
  return row.categoryName === SHEET_INTERNAL_TRANSFER ? "internal_transfer" : null;
}

/** The stored rows under the given ids, in the shape the reconciliation compares. */
async function loadStoredRows(tx: Tx, ids: readonly string[]): Promise<Map<string, StoredRow>> {
  const stored = new Map<string, StoredRow>();
  for (let from = 0; from < ids.length; from += INSERT_CHUNK) {
    const rows = await tx<
      {
        id: string;
        original_date: string;
        direction: "debit" | "credit";
        amount_minor: string;
        description: string;
        maaser_flag: boolean;
        is_refund: boolean;
        name: string;
        kind: CategoryKind;
        reserved_key: string | null;
      }[]
    >`
      SELECT t.id, to_char(t.original_date, 'YYYY-MM-DD') AS original_date, t.direction,
        t.amount_minor::text AS amount_minor, t.description, t.maaser_flag, t.is_refund,
        c.name, c.kind, c.reserved_key
      FROM transaction t JOIN category c ON c.id = t.category_id
      WHERE t.id = ANY(${ids.slice(from, from + INSERT_CHUNK)})`;
    for (const r of rows) {
      const reserved: ReservedCategory =
        r.reserved_key === "unclassified" || r.reserved_key === "internal_transfer"
          ? r.reserved_key
          : null;
      stored.set(r.id, {
        originalDate: r.original_date,
        direction: r.direction,
        amountMinor: BigInt(r.amount_minor),
        description: r.description,
        category: reserved ?? r.name,
        reserved,
        kind: r.kind,
        maaserFlag: r.maaser_flag,
        isRefund: r.is_refund,
      });
    }
  }
  return stored;
}

/** The identity view of a legacy row: the same shape the import pipeline identifies (ADR 0013). */
function asParsed(row: LegacyRow): ParsedRow {
  return {
    line: row.line,
    direction: row.direction,
    amountMinor: row.amountMinor,
    originalDate: row.originalDate,
    description: row.description,
    account: row.source,
    reference: null,
    billingDate: null,
    installmentNo: null,
    installmentTotal: null,
    extras: {},
    warnings: [],
    notes: [],
  };
}

interface MappedAccount {
  readonly id: string;
  readonly key: string;
  readonly provider: string;
  readonly kind: ProviderKind;
}

/**
 * The account of one source label. The account keeps the label (`source_identifiers`, never shown), so a second run
 * finds it again: "new account" for a label that already has one means that account, never a second one, which
 * would count every row twice.
 */
async function resolveAccount(
  tx: Tx,
  label: string,
  mapping: AccountMapping,
  audit: AuditDraft[],
): Promise<MappedAccount> {
  const refuse = (code: HistoryLoadRefusedError["code"]) =>
    new HistoryLoadRefusedError(code, label);
  const known = await tx<(MappedAccount & { labels: string[] })[]>`
    SELECT a.id, a.key, a.provider_code AS provider, p.kind, a.source_identifiers AS labels
    FROM account a JOIN provider p ON p.code = a.provider_code ORDER BY a.key`;
  const holder = known.find((account) => account.labels.includes(label));
  if ("create" in mapping) {
    if (holder !== undefined) {
      if (holder.provider !== mapping.create.provider) throw refuse("source_known");
      return holder;
    }
    const nickname = readNickname(mapping.create.displayName);
    if ("error" in nickname) throw refuse(nickname.error);
    const { provider } = mapping.create;
    const opened = await openAccount(
      tx,
      { provider, name: nickname.name, sourceLabel: label },
      { historyOnly: true },
    );
    if ("error" in opened) throw refuse(opened.error);
    audit.push(opened.audit);
    const [created] = await tx<{ kind: ProviderKind }[]>`
      SELECT kind FROM provider WHERE code = ${provider}`;
    return {
      id: opened.id,
      key: opened.key,
      provider,
      kind: (created as { kind: ProviderKind }).kind,
    };
  }
  const account = known.find((a) => a.key === mapping.accountKey);
  if (account === undefined) throw refuse("account_unusable");
  if (holder?.id !== account.id) {
    if (holder !== undefined) {
      // The same rows under another account have other ids, so they would stand in the ledger twice.
      const [migrated] = await tx`
        SELECT 1 FROM transaction t JOIN import_batch b ON b.id = t.import_batch_id
        WHERE t.account_id = ${holder.id} AND b.kind = 'migration' LIMIT 1`;
      if (migrated !== undefined) throw refuse("source_migrated");
      await tx`UPDATE account SET source_identifiers = array_remove(source_identifiers, ${label})
               WHERE id = ${holder.id}`;
    }
    await tx`UPDATE account SET source_identifiers = array_append(source_identifiers, ${label})
             WHERE id = ${account.id}`;
  }
  return account;
}

/**
 * Loads the legacy history as a `migration` batch under one advisory lock. A re-run computes the same ids and
 * skips every stored row without touching it (FR-MIG-05); only rows with new ids are added.
 */
export async function loadLegacyHistory(
  deps: CommandDeps,
  actor: Actor,
  input: HistoryLoadInput,
): Promise<HistoryLoadResult> {
  const { read } = input;
  return run(deps, actor, "migration.load", async (tx) => {
    await lockOwned(tx, "migration:legacy");

    // Accounts: every mapped label of the sheet must resolve; new accounts are created here, existing ones are used
    // as they are.
    await lockAccounts(tx);
    const accounts = new Map<string, MappedAccount>();
    const openedAudit: AuditDraft[] = [];
    for (const { label } of read.sources) {
      const mapping = input.accounts[label];
      if (mapping === undefined) continue;
      accounts.set(label, await resolveAccount(tx, label, mapping, openedAudit));
    }

    const { byName, unclassified, transfer } = await loadCategories(tx);
    // A sheet that marks rows decides by its marks. In one without any mark all income counts, where this user's
    // income counts by default (FR-SET-07#4).
    const incomeCounts = (await readIncomeCounts(tx)) && !read.rows.some((row) => row.maaserFlag);
    const flagOf = (row: LegacyRow, type: TransactionType, kind: CategoryKind): boolean =>
      row.maaserFlag || (incomeCounts && isCountedIncome(type, kind));

    // Each row is placed or listed with a reason code; none is dropped silently (FR-MIG-01).
    const unparseable: { line: number; code: LegacyRowErrorCode | HistoryErrorCode }[] =
      read.errors.map((e) => ({ ...e }));
    interface Placed {
      row: LegacyRow;
      account: MappedAccount;
      category: CategoryRow;
    }
    const placed: Placed[] = [];
    const nameOf = (row: LegacyRow): string | null =>
      row.categoryName === null
        ? null
        : (input.categoryAliases?.[row.categoryName] ?? row.categoryName);
    const resolveCategory = (row: LegacyRow): CategoryRow | undefined => {
      const name = nameOf(row);
      if (name === null || name === SHEET_UNCLASSIFIED) return unclassified;
      if (name === SHEET_INTERNAL_TRANSFER) return transfer;
      return byName.get(name);
    };
    for (const row of read.rows) {
      const account = accounts.get(row.source);
      if (account === undefined) {
        unparseable.push({ line: row.line, code: "account_unmapped" satisfies HistoryErrorCode });
        continue;
      }
      const category = resolveCategory(row);
      if (category === undefined) {
        unparseable.push({ line: row.line, code: "category_unknown" satisfies HistoryErrorCode });
        continue;
      }
      // The ledger refuses an income category on a debit; the row is listed, not forced into another category.
      if (category.kind === "income" && row.direction === "debit") {
        unparseable.push({
          line: row.line,
          code: "category_direction_mismatch" satisfies HistoryErrorCode,
        });
        continue;
      }
      placed.push({ row, account, category });
    }
    unparseable.sort((a, b) => a.line - b.line);

    // IDs per account, in sheet order, so identical rows get occurrences 1..n (migration-spec section 6).
    const identified = new Map<Placed, ReturnType<typeof identifyRows>[number]>();
    const byAccount = new Map<string, Placed[]>();
    for (const p of placed)
      byAccount.set(p.account.id, [...(byAccount.get(p.account.id) ?? []), p]);
    for (const group of byAccount.values()) {
      const first = group[0];
      if (first === undefined) continue;
      const ids = identifyRows(
        group.map((p) => asParsed(p.row)),
        first.account.provider,
        first.account.key,
      );
      group.forEach((p, i) => identified.set(p, ids[i] as ReturnType<typeof identifyRows>[number]));
    }

    const allIds = [...identified.values()].map((i) => i.id);
    const existing = new Set<string>();
    for (let from = 0; from < allIds.length; from += INSERT_CHUNK) {
      const rows = await tx<{ id: string }[]>`
        SELECT id FROM transaction WHERE id = ANY(${allIds.slice(from, from + INSERT_CHUNK)})`;
      for (const r of rows) existing.add(r.id);
    }
    const fresh = placed.filter((p) => !existing.has((identified.get(p) as { id: string }).id));

    const dates = placed.map((p) => p.row.originalDate).sort();
    const perAccount = new Map<string, { added: number; duplicate: number }>();
    for (const p of placed) {
      const entry = perAccount.get(p.account.key) ?? { added: 0, duplicate: 0 };
      if (existing.has((identified.get(p) as { id: string }).id)) entry.duplicate += 1;
      else entry.added += 1;
      perAccount.set(p.account.key, entry);
    }
    const isApproved = (p: Placed): boolean => p.category.kind !== "unclassified";
    const baseReport = {
      rowsRead: read.rowsRead,
      outsideYear: read.outsideYear,
      skippedLines: read.skippedLines.length,
      unparseable,
      perAccount: [...perAccount].map(([accountKey, v]) => ({ accountKey, ...v })),
      approved: fresh.filter(isApproved).length,
      unapproved: fresh.filter((p) => !isApproved(p)).length,
      zeroAmount: placed.filter((p) => p.row.amountMinor === 0n).length,
    };
    const duplicate = placed.length - fresh.length;

    const [batch] = await tx<{ id: string }[]>`
      INSERT INTO import_batch (kind, provider_code, file_name, committed_at, committed_by, rows_added,
        rows_duplicate, rows_unparseable, file_date_min, file_date_max, report)
      VALUES ('migration', NULL, ${input.fileName ?? null}, ${deps.now()}, ${actor.userId}, ${fresh.length},
        ${duplicate}, ${unparseable.length}, ${dates[0] ?? null}, ${dates[dates.length - 1] ?? null},
        ${tx.json(baseReport as never)})
      RETURNING id`;
    const batchId = batch?.id ?? "";

    const now = deps.now();
    for (let from = 0; from < fresh.length; from += INSERT_CHUNK) {
      const rows = fresh.slice(from, from + INSERT_CHUNK).map((p) => {
        const id = identified.get(p) as ReturnType<typeof identifyRows>[number];
        const derived = deriveTypeAndRefund({
          direction: p.row.direction,
          providerKind: p.account.kind,
          categoryKind: p.category.kind,
          description: p.row.description,
        });
        const approved = isApproved(p);
        return {
          id: id.id,
          content_key: id.contentKey,
          occurrence: id.occurrence,
          identity_status: "legacy",
          import_batch_id: batchId,
          account_id: p.account.id,
          original_date: p.row.originalDate,
          direction: p.row.direction,
          amount_minor: p.row.amountMinor.toString(),
          type: derived.type,
          is_refund: derived.isRefund,
          description: p.row.description,
          description_norm: normalizeDescription(p.row.description),
          provider_ref: null,
          id_extras: id.idExtras,
          category_id: p.category.id,
          maaser_flag: flagOf(p.row, derived.type, p.category.kind),
          classification_source: "migrated",
          notes: p.row.notes,
          approval_state: approved ? "approved" : "unapproved",
          approved_at: approved ? now : null,
          approved_by: approved ? actor.userId : null,
        };
      });
      await tx`INSERT INTO transaction ${tx(rows)}`;
    }

    // M8-04: compare the sheet with what is stored under the same ids now (new rows and re-run rows alike).
    const stored = await loadStoredRows(
      tx,
      placed.map((p) => (identified.get(p) as { id: string }).id),
    );
    const placedOf = new Map(placed.map((p) => [p.row.line, p]));
    const source: SourceRow[] = read.rows.map((row) => {
      const p = placedOf.get(row.line);
      const category = p?.category ?? resolveCategory(row);
      const reserved = reservedOf(row);
      const derived =
        p === undefined
          ? undefined
          : deriveTypeAndRefund({
              direction: row.direction,
              providerKind: p.account.kind,
              categoryKind: p.category.kind,
              description: row.description,
            });
      return {
        id: p === undefined ? null : (identified.get(p) as { id: string }).id,
        originalDate: row.originalDate,
        direction: row.direction,
        amountMinor: row.amountMinor,
        description: row.description,
        category: reserved ?? nameOf(row) ?? "",
        reserved,
        kind: category?.kind ?? null,
        maaserFlag:
          p === undefined || derived === undefined
            ? row.maaserFlag
            : flagOf(row, derived.type, p.category.kind),
        isRefund: derived?.isRefund ?? false,
      };
    });
    const reconciliation = reconcile(source, stored);
    const report: HistoryLoadReport = { ...baseReport, reconciliation };
    await tx`UPDATE import_batch SET report = ${tx.json(report as never)} WHERE id = ${batchId}`;

    const operationId = randomUUID();
    const audit: AuditDraft[] = openedAudit.map((opened) => ({ ...opened, operationId }));
    for (const p of fresh)
      audit.push({
        entityType: "transaction",
        entityId: (identified.get(p) as { id: string }).id,
        operationId,
        details: { importBatchId: batchId, line: p.row.line },
      });
    audit.push({
      entityType: "import_batch",
      entityId: batchId,
      operationId,
      details: { added: fresh.length, duplicate, unparseable: unparseable.length },
    });
    return {
      result: { batchId, added: fresh.length, duplicate, unparseable: unparseable.length, report },
      audit,
    };
  });
}
