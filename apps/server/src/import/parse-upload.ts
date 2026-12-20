import { Worker } from "node:worker_threads";
import { checkFile } from "./file-check.js";
import type { ParseRequest } from "./parse-core.js";
import {
  DEFAULT_LIMITS,
  FileError,
  type FileErrorCode,
  type ImportLimits,
  type ParseResult,
} from "./types.js";

type WorkerMessage =
  { ok: true; result: ParseResult } | { ok: false; code: FileErrorCode; column?: string };

const WORKER_URL = new URL("./parse-worker.ts", import.meta.url);

/**
 * Parses an upload in a worker thread with a memory cap and a timeout (ADR 0006). Cheap checks
 * (size, signature) run first on the caller's thread so an obviously bad file never starts a worker.
 * Resolves to rows and row errors, or rejects with a FileError that carries a code only.
 */
export async function parseUpload(request: ParseRequest): Promise<ParseResult> {
  const limits: ImportLimits = { ...DEFAULT_LIMITS, ...request.limits };
  checkFile(request.bytes, request.extension, limits);
  return new Promise<ParseResult>((resolve, reject) => {
    const worker = new Worker(WORKER_URL, {
      workerData: { ...request, limits },
      execArgv: ["--import", "tsx"],
      resourceLimits: { maxOldGenerationSizeMb: limits.workerMemoryMb },
    });
    let settled = false;
    const finish = (action: () => void): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void worker.terminate();
      action();
    };
    const timer = setTimeout(
      () => finish(() => reject(new FileError("parse_timeout"))),
      limits.parseTimeoutMs,
    );
    worker.once("message", (message: WorkerMessage) =>
      finish(() =>
        message.ok ? resolve(message.result) : reject(new FileError(message.code, message.column)),
      ),
    );
    worker.once("error", (error: NodeJS.ErrnoException) =>
      finish(() =>
        reject(
          new FileError(
            error.code === "ERR_WORKER_OUT_OF_MEMORY" ? "resource_limit" : "parse_failed",
          ),
        ),
      ),
    );
    worker.once("exit", () => finish(() => reject(new FileError("parse_failed"))));
  });
}
