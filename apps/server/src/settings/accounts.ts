import type { AuditDraft, Tx } from "../command/index.js";
import { lockOwned } from "../db/owner.js";

// What makes an account or card valid, for both ways to open one: the form (FR-MGT-07) and the history migration
// (FR-MIG-01). The nickname never holds a card or account number, and the key, part of every transaction id
// (ADR 0013), is made here from the provider and a counter, so it never holds one either.

/** The longest nickname of an account or card. */
const MAX_NAME = 60;
/** Accounts of one user, switched-off ones included: far above any household, and every request reads them all. */
const MAX_ACCOUNTS = 100;
/** Marks without a width that come along with copied text; a direction mark is not part of a nickname. */
const INVISIBLE = /[\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF\u00AD]/gu;

export type NicknameError = "name_invalid" | "name_has_number";
export type AccountError = NicknameError | "name_taken" | "provider_unknown" | "too_many_accounts";

/** The nickname as it is stored, or why it is refused. */
export function readNickname(text: unknown): { name: string } | { error: NicknameError } {
  if (typeof text !== "string") return { error: "name_invalid" };
  const name = text.replace(INVISIBLE, "").trim().replace(/\s+/g, " ");
  if (name === "" || name.length > MAX_NAME || /[\p{Cc}\p{Cs}]/u.test(name))
    return { error: "name_invalid" };
  // Six digits or more in a row, in any script and whatever stands between them: a card or account number.
  const bare = name.normalize("NFKC").replace(/[^\p{L}\p{N}]/gu, "");
  return /\p{N}{6}/u.test(bare) ? { error: "name_has_number" } : { name };
}

/** Accounts of one user are opened and renamed one at a time: the nickname check has no rule in the database. */
export async function lockAccounts(tx: Tx): Promise<void> {
  await lockOwned(tx, "account:create");
}

export async function nameTaken(tx: Tx, name: string, exceptId?: string): Promise<boolean> {
  const rows = await tx<
    { id: string; display_name: string }[]
  >`SELECT id, display_name FROM account`;
  return rows.some((a) => a.id !== exceptId && a.display_name.toLowerCase() === name.toLowerCase());
}

export interface NewAccount {
  readonly provider: string;
  readonly name: string;
  readonly openingMinor?: bigint;
  /** What the source calls this account (the label of the legacy sheet); never shown. */
  readonly sourceLabel?: string;
}

/**
 * Opens an account in the open data set, after `lockAccounts`. `name` comes from `readNickname`. A provider kept for
 * its old rows only (`amex`, D-083) is accepted for the migration alone.
 */
export async function openAccount(
  tx: Tx,
  input: NewAccount,
  options: { historyOnly: boolean },
): Promise<{ id: string; key: string; audit: AuditDraft } | { error: AccountError }> {
  const { provider, name, openingMinor = 0n, sourceLabel } = input;
  // A code is lower-case letters, digits and underscores; anything else never reaches the database.
  const [known] = /^[a-z0-9_]{1,40}$/.test(provider)
    ? await tx<{ history_only: boolean }[]>`
        SELECT history_only FROM provider WHERE code = ${provider}`
    : [];
  if (known === undefined || (known.history_only && !options.historyOnly))
    return { error: "provider_unknown" };
  if (await nameTaken(tx, name)) return { error: "name_taken" };
  const keys = new Set(
    (await tx<{ key: string }[]>`SELECT key FROM account`).map((account) => account.key),
  );
  if (keys.size >= MAX_ACCOUNTS) return { error: "too_many_accounts" };
  let number = 1;
  while (keys.has(`${provider}-${number}`)) number += 1;
  const key = `${provider}-${number}`;
  const [created] = await tx<{ id: string }[]>`
    INSERT INTO account (key, provider_code, display_name, opening_balance_minor, source_identifiers)
    VALUES (${key}, ${provider}, ${name}, ${openingMinor.toString()},
      ${sourceLabel === undefined ? [] : [sourceLabel]})
    RETURNING id`;
  const id = created?.id ?? "";
  return {
    id,
    key,
    audit: {
      entityType: "account",
      entityId: id,
      changes: [
        { field: "provider_code", old: null, new: provider },
        { field: "display_name", old: null, new: name },
        { field: "opening_balance_minor", old: null, new: openingMinor.toString() },
      ],
    },
  };
}
