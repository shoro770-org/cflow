import { parentPort, workerData } from "node:worker_threads";
import { parseCore, readTables, type ParseRequest, type TablesRequest } from "./parse-core.js";
import { FileError } from "./types.js";

export type WorkerRequest =
  ({ kind: "rows" } & ParseRequest) | ({ kind: "tables" } & TablesRequest);

const request = workerData as WorkerRequest;

// Worker entry: only a result or a bare error code goes back, never a message, stack or content.
(request.kind === "rows" ? parseCore(request) : readTables(request)).then(
  (result) => parentPort?.postMessage({ ok: true, result }),
  (error: unknown) =>
    parentPort?.postMessage({
      ok: false,
      code: error instanceof FileError ? error.code : "parse_failed",
      column: error instanceof FileError ? error.column : undefined,
      file: error instanceof FileError ? error.file : undefined,
    }),
);
