import type { Minor } from "@cflow/domain";

/** Hard upload limits (ADR 0006). Defaults; a caller may pass lower values in tests. */
export interface ImportLimits {
  readonly maxBytes: number;
  readonly maxDataRows: number;
  readonly parseTimeoutMs: number;
  /** Heap of the reading thread. The instance has 512 MB for everything (ADR 0002). */
  readonly workerMemoryMb: number;
  /** Cap on the total uncompressed size of an xlsx archive (zip-bomb guard); 20,000 rows of 20 columns take 20 MB. */
  readonly maxUnzippedBytes: number;
}

export const DEFAULT_LIMITS: ImportLimits = {
  maxBytes: 10 * 1024 * 1024,
  maxDataRows: 20_000,
  parseTimeoutMs: 30_000,
  workerMemoryMb: 192,
  maxUnzippedBytes: 64 * 1024 * 1024,
};

/** File-level refusal: the whole file is rejected and nothing is kept. Carries a code only, never file content or name. */
export type FileErrorCode =
  | "empty_file"
  | "too_large"
  | "too_many_rows"
  | "too_many_columns"
  | "unsupported_type"
  | "invalid_encoding"
  | "parse_failed"
  | "parse_timeout"
  | "resource_limit"
  | "template_invalid"
  | "header_not_found"
  | "column_missing"
  | "column_repeated"
  | "column_moved";

export class FileError extends Error {
  readonly code: FileErrorCode;
  /** The template's column label, for column errors. It is template data, not file content. */
  readonly column: string | undefined;
  /** Which file it is, counted from 0, when several are read together and the refusal is about one of them. */
  readonly file: number | undefined;
  constructor(code: FileErrorCode, column?: string, file?: number) {
    super(code);
    this.name = "FileError";
    this.code = code;
    this.column = column;
    this.file = file;
  }
}

/** A spreadsheet cell as read from the file. Text is never normalized. */
export type Cell = string | number | Date | null;

export interface RawTable {
  readonly rows: readonly (readonly Cell[])[];
  /** Physical 1-based line (CSV) or row (xlsx) number of each entry of `rows`. */
  readonly lines: readonly number[];
}

export type RowErrorCode =
  | "date_invalid"
  | "date_pattern_mismatch"
  | "billing_date_invalid"
  | "amount_not_a_number"
  | "amount_precision"
  | "amount_too_large"
  | "amount_sign_ambiguous"
  | "amount_both_columns"
  | "description_empty"
  | "missing_columns"
  | "installment_invalid"
  | "charge_currency_not_shekel"
  | "text_after_data";

/** An unparseable row: physical line and reason code only, never the row's text (FR-IMP-09). */
export interface RowError {
  readonly line: number;
  readonly code: RowErrorCode;
}

export type RowWarningCode = "float_noise_normalized" | "unknown_transaction_type";
export type RowNoteCode = "zero_amount";

export interface ParsedRow {
  readonly line: number;
  readonly direction: "debit" | "credit";
  /** Always non-negative; the direction carries the sign. */
  readonly amountMinor: Minor;
  /** The purchase date for cards (D-047), as YYYY-MM-DD. */
  readonly originalDate: string;
  /** The text as written in the file. */
  readonly description: string;
  readonly account: string | null;
  readonly reference: string | null;
  readonly billingDate: string | null;
  readonly installmentNo: number | null;
  readonly installmentTotal: number | null;
  /** Named extra columns of the template; `transactionType` holds the value of an unknown transaction type (ADR 0017). */
  readonly extras: Readonly<Record<string, string>>;
  readonly warnings: readonly RowWarningCode[];
  readonly notes: readonly RowNoteCode[];
}

export interface ParseResult {
  readonly rows: readonly ParsedRow[];
  readonly errors: readonly RowError[];
}
