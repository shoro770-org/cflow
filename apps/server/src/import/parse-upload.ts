import { Worker } from "node:worker_threads";
import { checkFile } from "./file-check.js";
import { ofFile, type ParseRequest, type TableFile } from "./parse-core.js";
import type { WorkerRequest } from "./parse-worker.js";
import {
  DEFAULT_LIMITS,
  FileError,
  type FileErrorCode,
  type ImportLimits,
  type ParseResult,
  type RawTable,
} from "./types.js";

type WorkerMessage =
  | { ok: true; result: unknown }
  | { ok: false; code: FileErrorCode; column?: string; file?: number };

const WORKER_URL = new URL("./parse-worker.ts", import.meta.url);

/**
 * Parses an upload in a worker thread with a memory cap and a timeout (ADR 0006). Cheap checks
 * (size, signature) run first on the caller's thread so an obviously bad file never starts a worker.
 * Resolves to rows and row errors, or rejects with a FileError that carries a code only.
 */
export async function parseUpload(
  request: ParseRequest,
  signal?: AbortSignal,
): Promise<ParseResult> {
  const limits: ImportLimits = { ...DEFAULT_LIMITS, ...request.limits };
  checkFile(request.bytes, request.extension, limits);
  return (await inWorker({ kind: "rows", ...request, limits }, limits, signal)) as ParseResult;
}

/** The raw tables of files that have no template (the legacy sheet and its lists), read together in one worker. */
export async function parseTables(
  files: readonly TableFile[],
  overrides: Partial<ImportLimits> = {},
  signal?: AbortSignal,
): Promise<RawTable[]> {
  const limits: ImportLimits = { ...DEFAULT_LIMITS, ...overrides };
  for (const [index, file] of files.entries()) {
    try {
      checkFile(file.bytes, file.extension, limits);
    } catch (error) {
      throw ofFile(error, index);
    }
  }
  return (await inWorker({ kind: "tables", files, limits }, limits, signal)) as RawTable[];
}

/** Settles only after the worker has stopped, so the next file never shares the memory with this one. */
function inWorker(
  request: WorkerRequest,
  limits: ImportLimits,
  signal: AbortSignal | undefined,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_URL, {
      workerData: request,
      execArgv: ["--import", "tsx"],
      resourceLimits: { maxOldGenerationSizeMb: limits.workerMemoryMb },
    });
    let settled = false;
    const finish = (action: () => void): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", stop);
      void worker.terminate().then(action, action);
    };
    const refuse = (code: FileErrorCode, column?: string, file?: number) =>
      finish(() => reject(new FileError(code, column, file)));
    // Nobody waits for the answer any more.
    const stop = () => refuse("parse_failed");
    const timer = setTimeout(() => refuse("parse_timeout"), limits.parseTimeoutMs);
    worker.once("message", (message: WorkerMessage) =>
      message.ok
        ? finish(() => resolve(message.result))
        : refuse(message.code, message.column, message.file),
    );
    worker.once("error", (error: NodeJS.ErrnoException) =>
      refuse(error.code === "ERR_WORKER_OUT_OF_MEMORY" ? "resource_limit" : "parse_failed"),
    );
    worker.once("exit", () => refuse("parse_failed"));
    if (signal?.aborted === true) stop();
    else signal?.addEventListener("abort", stop);
  });
}
