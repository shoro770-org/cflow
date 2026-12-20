import iconv from "iconv-lite";
import { FileError } from "./types.js";

// Bytes with no meaning in Windows-1255: a file holding one is not a valid Windows-1255 file.
const UNDEFINED_1255 = new Set([
  0x81, 0x8a, 0x8c, 0x8d, 0x8e, 0x8f, 0x90, 0x9a, 0x9c, 0x9d, 0x9e, 0x9f, 0xd9, 0xda, 0xdb, 0xdc,
  0xdd, 0xde, 0xdf, 0xfb, 0xfc, 0xff,
]);

const MULTIBYTE_UTF8 = /[\xc2-\xdf][\x80-\xbf]|[\xe0-\xef][\x80-\xbf]{2}/;

function strictUtf8(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return null;
  }
}

/**
 * CSV encoding rules (ADR 0017, D-073): a byte-order mark decides; otherwise strict UTF-8; otherwise
 * Windows-1255. A file that fits neither (mixed encodings, undefined bytes) is refused as a whole.
 */
export function decodeCsv(bytes: Uint8Array): string {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    const text = strictUtf8(bytes.subarray(3));
    if (text === null) throw new FileError("invalid_encoding");
    return text;
  }
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return iconv.decode(Buffer.from(bytes.subarray(2)), "utf-16be");
  }
  const utf8 = strictUtf8(bytes);
  if (utf8 !== null) return utf8;
  for (const byte of bytes) {
    if (UNDEFINED_1255.has(byte)) throw new FileError("invalid_encoding");
  }
  // A file that failed strict UTF-8 but still holds a valid multi-byte UTF-8 sequence is a mix of two encodings.
  if (MULTIBYTE_UTF8.test(Buffer.from(bytes).toString("latin1"))) {
    throw new FileError("invalid_encoding");
  }
  return iconv.decode(Buffer.from(bytes), "windows-1255");
}
