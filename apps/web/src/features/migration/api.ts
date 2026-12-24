// Client of the migration endpoints (M8-02, M8-03, M8-04). Files go up as base64 inside one JSON body; the
// server answers with counts, line numbers, reason codes and names only, never a description; the rules step also
// gets the keywords of the rules it has to point at.
import { retryOf, type Retry } from "../../format/retry.js";

export interface RulesPlanSummary {
  counts: {
    rulesRead: { expense: number; income: number };
    mappingRead: number;
    rulesAdded: number;
    rulesAlreadyPresent: number;
    parentsCreated: number;
    subsCreated: number;
    subsAlreadyPresent: number;
  };
  cleanup: { list: "expense" | "income"; position: number; code: string; duplicateOf?: number }[];
  issues: {
    code: string;
    name: string;
    list?: string;
    position?: number;
    subs?: { name: string; kind: string }[];
  }[];
  /** The text of the rules that `cleanup` and `issues` point at; `line` is the row in the person's file. */
  rules: { list: string; position: number; line: number; keyword: string; category: string }[];
}

export interface MigrationOptions {
  providers: { code: string; kind: "bank" | "card"; historyOnly: boolean }[];
  accounts: { key: string; displayName: string; provider: string }[];
  categories: { name: string; kind: string }[];
}

export interface HistoryPreview {
  rowsRead: number;
  rows: number;
  dateMin: string | null;
  dateMax: string | null;
  outsideYear: Record<string, number>;
  skippedLines: number;
  errors: { line: number; code: string }[];
  /** `accountKey`: the account that an earlier run connected to this label. */
  sources: { label: string; rows: number; accountKey: string | null }[];
  classified: number;
  unclassified: number;
  internalTransfers: number;
  withNotes: number;
  unknownCategories: string[];
}

/** An account that exists, by its key, or the details of a new one, whose key the server makes. */
export type AccountChoice =
  { accountKey: string } | { create: { provider: string; displayName: string } };

export interface ReconciliationCell {
  category: string;
  reserved: boolean;
  month: string;
  source: string;
  migrated: string;
  difference: string;
}
export interface ReconciliationLine {
  month: string;
  sourceCount: number;
  sourceTotal: string;
  migratedCount: number;
  migratedTotal: string;
}
export interface ReconciliationReport {
  cells: ReconciliationCell[];
  differences: number;
  differencesWithoutTransfers: number;
  internalTransfers: ReconciliationLine[];
  refunds: ReconciliationLine[];
  unclassified: ReconciliationLine[];
  sourceRows: number;
  missingFromLedger: number;
  differingFromStored: number;
  matches: boolean;
}
export interface HistoryReport {
  rowsRead: number;
  approved: number;
  unapproved: number;
  zeroAmount: number;
  unparseable: { line: number; code: string }[];
  perAccount: { accountKey: string; added: number; duplicate: number }[];
  reconciliation: ReconciliationReport;
}
export interface HistoryResult {
  batchId: string;
  added: number;
  duplicate: number;
  unparseable: number;
  report: HistoryReport;
}
export interface MigrationStatus {
  last: {
    id: string;
    committedAt: string;
    rowsAdded: number;
    rowsDuplicate: number;
    rowsUnparseable: number;
    report: HistoryReport;
  } | null;
}

export interface CompatCounts {
  matchedById: number;
  looseA: number;
  looseB: number;
  ambiguousGroups: number;
  newInExport: number;
  missingFromExport: number;
}
export interface CompatAccount {
  key: string;
  displayName: string;
  latest: { passed: boolean; counts: CompatCounts; checkedAt: string } | null;
}
export interface CompatChecks {
  providers: { code: string; kind: "bank" | "card"; accounts: CompatAccount[] }[];
}
export interface CompatResult {
  passed: boolean;
  adoptionNeeded: boolean;
  counts: CompatCounts;
}
export interface Acceptance {
  accepted: { acceptedAt: string } | null;
  blocking: { key: string; displayName: string }[];
  unchecked: { key: string; displayName: string }[];
  canAccept: boolean;
}

/** The file fields of the wizard, by the names the server knows. */
export type SheetField = "expenseRules" | "incomeRules" | "mapping" | "dataSheet";

export interface StepReport {
  step: string;
  move: "open" | "next" | "back" | "skip" | "files";
  files: SheetField[];
}

export interface RulesFiles {
  expenseRules: File;
  incomeRules: File;
  mapping: File;
  dataSheet: File | null;
}

/** A refusal with the server's error code (and unreadable rows, when it lists them); never file content. */
export class MigrationApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    readonly rows: { file?: string; line: number; code: string }[] = [],
    /** When the server takes the file again. */
    readonly retry?: Retry,
    /** The source label whose account mapping was refused. */
    readonly source?: string,
    /** Which of the uploaded files was refused, when the step takes several. */
    readonly file?: string,
  ) {
    super(code);
  }
}

export interface MigrationApi {
  options(): Promise<MigrationOptions>;
  status(): Promise<MigrationStatus>;
  rules(mode: "preview" | "apply", files: RulesFiles): Promise<RulesPlanSummary>;
  compatChecks(): Promise<CompatChecks>;
  compatCheck(provider: string, account: string, file: File): Promise<CompatResult>;
  acceptance(): Promise<Acceptance>;
  accept(): Promise<Acceptance>;
  historyPreview(sheet: File): Promise<HistoryPreview>;
  historyLoad(input: {
    sheet: File;
    accounts: Record<string, AccountChoice>;
    categoryAliases: Record<string, string>;
  }): Promise<HistoryResult>;
  /** For the server's log only: sent and forgotten, it never disturbs the wizard. */
  reportStep?(report: StepReport): void;
}

const extensionOf = (name: string): string => {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
};

async function encode(file: File): Promise<{ ext: string; data: string }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return { ext: extensionOf(file.name), data: btoa(binary) };
}

async function fail(response: Response): Promise<never> {
  const body = (await response.json().catch(() => ({}))) as {
    error?: {
      code?: string;
      rows?: { file?: string; line: number; code: string }[];
      source?: string;
      file?: string;
    };
  };
  throw new MigrationApiError(
    body.error?.code ?? "failed",
    response.status,
    body.error?.rows,
    retryOf(response),
    body.error?.source,
    body.error?.file,
  );
}

export function httpMigrationApi(csrfToken: string): MigrationApi {
  const post = async (url: string, body: object): Promise<unknown> => {
    const response = await fetch(url, {
      method: "POST",
      credentials: "same-origin",
      headers: { "x-csrf-token": csrfToken, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) return fail(response);
    return response.json();
  };
  const get = async (url: string): Promise<unknown> => {
    const response = await fetch(url, { credentials: "same-origin" });
    if (!response.ok) return fail(response);
    return response.json();
  };
  return {
    options: async () => (await get("/api/migration/options")) as MigrationOptions,
    status: async () => (await get("/api/migration/status")) as MigrationStatus,
    async rules(mode, files) {
      const body = {
        expenseRules: await encode(files.expenseRules),
        incomeRules: await encode(files.incomeRules),
        mapping: await encode(files.mapping),
        ...(files.dataSheet === null ? {} : { dataSheet: await encode(files.dataSheet) }),
      };
      return (await post(`/api/migration/rules/${mode}`, body)) as RulesPlanSummary;
    },
    compatChecks: async () => (await get("/api/migration/compat-checks")) as CompatChecks,
    async compatCheck(provider, account, file) {
      const query = new URLSearchParams({ provider, account, ext: extensionOf(file.name) });
      const response = await fetch(`/api/migration/compat-check?${query.toString()}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "x-csrf-token": csrfToken, "content-type": "application/octet-stream" },
        body: await file.arrayBuffer(),
      });
      if (!response.ok) return fail(response);
      return (await response.json()) as CompatResult;
    },
    acceptance: async () => (await get("/api/migration/acceptance")) as Acceptance,
    accept: async () => (await post("/api/migration/accept", {})) as Acceptance,
    async historyPreview(sheet) {
      return (await post("/api/migration/history/preview", {
        dataSheet: await encode(sheet),
      })) as HistoryPreview;
    },
    async historyLoad({ sheet, accounts, categoryAliases }) {
      return (await post("/api/migration/history/load", {
        dataSheet: await encode(sheet),
        fileName: sheet.name,
        accounts,
        categoryAliases,
      })) as HistoryResult;
    },
    reportStep(report) {
      void fetch("/api/migration/step", {
        method: "POST",
        credentials: "same-origin",
        headers: { "x-csrf-token": csrfToken, "content-type": "application/json" },
        body: JSON.stringify(report),
        keepalive: true,
      }).catch(() => undefined);
    },
  };
}
