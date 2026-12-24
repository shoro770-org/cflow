import { checkFile } from "./file-check.js";
import { parseSpreadsheet } from "./table.js";
import { mapTable, validateTemplate } from "./template.js";
import {
  DEFAULT_LIMITS,
  FileError,
  type ImportLimits,
  type ParseResult,
  type RawTable,
} from "./types.js";

export interface ParseRequest {
  readonly bytes: Uint8Array;
  /** The upload's extension only (for example "csv"); the file name itself never enters this module. */
  readonly extension: string;
  readonly template: unknown;
  readonly limits?: Partial<ImportLimits>;
}

/** The whole parse in one function: signature, decode, table, template mapping. Runs inside the worker. */
export async function parseCore(request: ParseRequest): Promise<ParseResult> {
  const limits: ImportLimits = { ...DEFAULT_LIMITS, ...request.limits };
  const template = validateTemplate(request.template);
  const kind = checkFile(request.bytes, request.extension, limits);
  // Preamble and footer lines are not data rows, so the raw read allows some headroom.
  const table = await parseSpreadsheet(request.bytes, kind, {
    delimiter: template.delimiter,
    maxRows: limits.maxDataRows + 1_000,
  });
  return mapTable(table, template, limits);
}

/** A file read as a plain table: its bytes and extension only, as in ParseRequest. */
export interface TableFile {
  readonly bytes: Uint8Array;
  readonly extension: string;
}

export interface TablesRequest {
  readonly files: readonly TableFile[];
  readonly limits: ImportLimits;
}

/** The refusal of one of several files, with its place among them. */
export const ofFile = (error: unknown, index: number): FileError =>
  error instanceof FileError
    ? new FileError(error.code, error.column, index)
    : new FileError("parse_failed", undefined, index);

/** Reads files that have no template, one after the other. Runs inside the worker. */
export async function readTables({ files, limits }: TablesRequest): Promise<RawTable[]> {
  const tables: RawTable[] = [];
  for (const [index, { bytes, extension }] of files.entries()) {
    try {
      const kind = checkFile(bytes, extension, limits);
      tables.push(
        await parseSpreadsheet(bytes, kind, {
          delimiter: undefined,
          maxRows: limits.maxDataRows + 1_000,
        }),
      );
    } catch (error) {
      throw ofFile(error, index);
    }
  }
  return tables;
}
