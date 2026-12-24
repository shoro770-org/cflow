// Client of the import endpoints (M2-04, M2-05). The screen talks to this interface only. The file goes up as a
// raw body (no multipart, nothing written to disk on the server); its name is sent only with the commit, where
// it becomes the history label, and is never put into an error text (FR-IMP-11).
import { retryOf, type Retry } from "../../format/retry.js";

export interface ProviderOption {
  code: string;
  kind: "bank" | "card";
  ready: boolean;
}
export interface AccountOption {
  key: string;
  displayName: string;
  provider: string;
}
export interface ImportOptions {
  providers: ProviderOption[];
  accounts: AccountOption[];
}
export interface PreviewRow {
  line: number;
  date: string;
  direction: "debit" | "credit";
  amountMinor: string;
  description: string;
}
/** A run of a loose key; `changed` marks the characters the other text does not have (ADR 0021 section 4). */
export interface DiffSegment {
  text: string;
  changed: boolean;
}
export interface AdoptionPair {
  line: number;
  legacyId: string;
  class: "A" | "B";
  /** "date differs: sheet used the billing date". */
  dateDiffers: boolean;
  direction: "debit" | "credit";
  amountMinor: string;
  incoming: {
    date: string;
    billingDate: string | null;
    installmentNo: number | null;
    installmentTotal: number | null;
    description: string;
    normalized: string;
    diff: DiffSegment[];
  };
  legacy: {
    date: string;
    description: string;
    normalized: string;
    diff: DiffSegment[];
    category: string;
    maaserFlag: boolean;
    notes: string | null;
    approved: boolean;
  };
}
export interface AdoptionGroup {
  id: number;
  ambiguous: boolean;
  pairs: AdoptionPair[];
}
export interface AdoptionPreview {
  counters: {
    duplicateById: number;
    proposedA: number;
    proposedB: number;
    ambiguousGroups: number;
    new: number;
    legacyUnmatchedInRange: number;
  };
  groups: AdoptionGroup[];
}
/** The owner's confirmed pair: the file line of the incoming row and the legacy row it adopts. */
export interface AdoptionChoice {
  line: number;
  legacyId: string;
}
export interface Preview {
  counts: {
    new: number;
    duplicate: number;
    unparseable: number;
    zeroAmount: number;
    floatNoiseNormalized: number;
  };
  sample: PreviewRow[];
  duplicates: { line: number; existingId: string }[];
  unparseable: { line: number; code: string }[];
  zeroAmountLines: number[];
  groups: (PreviewRow & { inFile: number; inLedger: number; toAdd: number })[];
  /** "Possible changed row" notes (ADR 0013 reference check, S10): line numbers and IDs only, never the reference. */
  changedRows: {
    line: number;
    existingId: string;
    reason: "reference_differs" | "reference_on_other_row";
  }[];
  adoption: AdoptionPreview;
  warnings: {
    /** The file names several cards or accounts; all of its rows go to the chosen one. */
    severalAccounts?: { accounts: number };
    /** New rows that another account of the same provider already holds. */
    inOtherAccount?: { rows: number };
    sameDayOtherBatch?: { rows: number; dates: string[] };
    lateArrival?: {
      rows: number;
      latestImportedDate: string;
      byMonth: { month: string; rows: number }[];
      inApprovedMonths: number;
    };
  };
}
export interface Staged {
  token: string;
  expiresAt: string;
  preview: Preview;
}
export interface CommitResult {
  batchId: string;
  added: number;
  duplicate: number;
  unparseable: number;
  report: Pick<Preview, "duplicates" | "unparseable">;
}

/** A refusal with the server's error code only; it never carries file content or a file name. */
export class ImportApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    /** When the server takes the file again. */
    readonly retry?: Retry,
  ) {
    super(code);
  }
}

export interface ImportApi {
  options(): Promise<ImportOptions>;
  stage(input: { file: File; provider: string; account: string }): Promise<Staged>;
  commit(token: string, fileName: string, adoptions?: AdoptionChoice[]): Promise<CommitResult>;
  cancel(token: string, keepalive?: boolean): Promise<void>;
}

async function fail(response: Response): Promise<never> {
  const body = (await response.json().catch(() => ({}))) as { error?: { code?: string } };
  throw new ImportApiError(body.error?.code ?? "failed", response.status, retryOf(response));
}

/** The lower-case extension after the last dot, as the preview endpoint expects it (the type check is server-side). */
export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
}

export function httpImportApi(csrfToken: string): ImportApi {
  const headers = { "x-csrf-token": csrfToken };
  return {
    async options() {
      const response = await fetch("/api/import/options", { credentials: "same-origin" });
      if (!response.ok) return fail(response);
      return (await response.json()) as ImportOptions;
    },
    async stage({ file, provider, account }) {
      const query = new URLSearchParams({ provider, account, ext: extensionOf(file.name) });
      const response = await fetch(`/api/import/preview?${query.toString()}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { ...headers, "content-type": "application/octet-stream" },
        body: file,
      });
      if (!response.ok) return fail(response);
      return (await response.json()) as Staged;
    },
    async commit(token, fileName, adoptions = []) {
      const response = await fetch("/api/import/commit", {
        method: "POST",
        credentials: "same-origin",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify({ token, fileName, adoptions }),
      });
      if (!response.ok) return fail(response);
      return (await response.json()) as CommitResult;
    },
    async cancel(token, keepalive = false) {
      await fetch(`/api/import/preview/${encodeURIComponent(token)}`, {
        method: "DELETE",
        credentials: "same-origin",
        headers,
        keepalive,
      });
    },
  };
}
