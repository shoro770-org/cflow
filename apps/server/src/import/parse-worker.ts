import { parentPort, workerData } from "node:worker_threads";
import { parseCore, type ParseRequest } from "./parse-core.js";
import { FileError } from "./types.js";

// Worker entry: only a result or a bare error code goes back, never a message, stack or content.
parseCore(workerData as ParseRequest).then(
  (result) => parentPort?.postMessage({ ok: true, result }),
  (error: unknown) =>
    parentPort?.postMessage({
      ok: false,
      code: error instanceof FileError ? error.code : "parse_failed",
      column: error instanceof FileError ? error.column : undefined,
    }),
);
