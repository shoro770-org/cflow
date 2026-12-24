import { readFile } from "node:fs/promises";
import { decryptBackup } from "./encrypt.js";
import { OperatorError } from "./operator-command.js";

/** Reads a copy for the operator's commands; an `.age` file needs `--identity-file <file>` among the arguments. */
export async function readBackupFile(file: string, args: readonly string[]): Promise<Uint8Array> {
  const bytes = await readFile(file);
  if (!file.endsWith(".age")) return bytes;
  const flag = args.indexOf("--identity-file");
  const identityFile = flag >= 0 ? args[flag + 1] : undefined;
  if (identityFile === undefined) throw new OperatorError("An .age file needs --identity-file");
  const keys = (await readFile(identityFile, "utf8"))
    .trim()
    .split("\n")
    .filter((line) => line.startsWith("AGE-SECRET-KEY-"));
  try {
    return await decryptBackup(bytes, keys[0] ?? "");
  } catch {
    throw new OperatorError("The identity file does not open this copy");
  }
}
