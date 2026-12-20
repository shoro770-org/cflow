import { unzipSync } from "fflate";
import { FileError, type ImportLimits } from "./types.js";

export type FileKind = "xlsx" | "csv";

const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04];
const REQUIRED_PARTS = ["[Content_Types].xml", "xl/workbook.xml"];

function startsWith(bytes: Uint8Array, prefix: readonly number[]): boolean {
  return prefix.every((value, index) => bytes[index] === value);
}

/**
 * Size and content-signature check (ADR 0006). The extension only narrows the expectation; the
 * bytes decide. Nothing from the file name or content reaches an error.
 */
export function checkFile(bytes: Uint8Array, extension: string, limits: ImportLimits): FileKind {
  if (bytes.length === 0) throw new FileError("empty_file");
  if (bytes.length > limits.maxBytes) throw new FileError("too_large");
  const ext = extension.toLowerCase().replace(/^\./, "");
  if (ext !== "csv" && ext !== "xlsx") throw new FileError("unsupported_type");
  const isZip = startsWith(bytes, ZIP_MAGIC);
  if (ext === "xlsx") {
    if (!isZip) throw new FileError("unsupported_type");
    checkXlsxArchive(bytes, limits);
    return "xlsx";
  }
  if (isZip || startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) throw new FileError("unsupported_type");
  const utf16 =
    (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff);
  if (!utf16 && bytes.subarray(0, 8192).includes(0)) throw new FileError("unsupported_type");
  return "csv";
}

function checkXlsxArchive(bytes: Uint8Array, limits: ImportLimits): void {
  const names = new Set<string>();
  let total = 0;
  try {
    unzipSync(bytes, {
      // Reading the directory only: returning false means nothing is decompressed here.
      filter: (file) => {
        names.add(file.name);
        total += file.originalSize;
        return false;
      },
    });
  } catch {
    throw new FileError("unsupported_type");
  }
  if (!REQUIRED_PARTS.every((part) => names.has(part))) throw new FileError("unsupported_type");
  if (total > limits.maxUnzippedBytes) throw new FileError("too_large");
}
