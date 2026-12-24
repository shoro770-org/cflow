// The Action catalog (ADR 0004, ADR 0009, NFR-EXT-01): every mutation of the system is one of these named,
// stable actions. The server runs each through the command layer (authorize, change, audit in one transaction).
// `audit` states in words what each action must leave in the trail; a catalog entry without it fails the
// registry test (TC-AUD-014).
export interface ActionDefinition {
  readonly audit: string;
}

export const ACTIONS = {
  "auth.sign_in": { audit: "one entry: actor, time, user entity; no e-mail, subject or token" },
  "auth.sign_out": { audit: "one entry: actor, time, session entity" },
  "user.add": {
    audit: "one entry: actor, new user entity; the identity is stored as an account reference",
  },
  "user.remove": {
    audit: "one entry: actor, removed user entity; sessions of that user end at once",
  },
  "user.restore": {
    audit:
      "operator command, one entry in the user's trail (date and kind of the copy, row counts replaced and restored) and one in the operator's (date and kind of the copy)",
  },
  "user.reset": {
    audit:
      "one entry: actor, user entity; the identity binding is cleared and every session of that user ends",
  },
  "user.bootstrap": {
    audit:
      "one entry in the new operator's own trail: the host setting made this user the operator while there was none",
  },
  "user.change_address": {
    audit:
      "operator command, one entry in the operator's trail: user entity; neither the old nor the new address",
  },
  "user.hand_over": {
    audit:
      "operator command, one entry in the previous operator's trail: the new operator's user entity",
  },
  "user.revoke_sessions": {
    audit: "one entry: actor, user entity; every session of that user ends",
  },
  "import.commit": {
    audit:
      "one entry per added row plus one summary entry for the batch, sharing an operation id; ids, line numbers and counts only, never file content or the file name",
  },
  "migration.load": {
    audit:
      "one entry per added row plus one summary entry for the migration batch, sharing an operation id; ids, line numbers and counts only, never sheet content",
  },
  "migration.check": {
    audit:
      "one entry: the account and the pass/fail result with counts only; the uploaded export is held in memory for the dry run and never stored",
  },
  "migration.accept": {
    audit: "one entry: the accepted migration batch entity and the actor; no counts, no content",
  },
  "import.stage": {
    audit:
      "no audit entry (memory only): a preview stages parsed rows for 15 minutes and writes nothing to the ledger, history or audit",
  },
  "import.cancel": {
    audit: "no audit entry (memory only): cancel drops the staged preview and writes nothing",
  },
  "import.undo": { audit: "one entry per removed row plus one summary entry with an operation id" },
  "transaction.classify": {
    audit:
      "one entry: previous and new category, actor, reason when given; a bulk assignment writes one entry per changed row plus one summary entry with an operation id",
  },
  "transaction.flag": { audit: "one entry: previous and new flag" },
  "transaction.note": { audit: "one entry: previous and new note" },
  "transaction.set_effective_date": {
    audit: "one entry: previous and new effective date, reason, source",
  },
  "transaction.approve": { audit: "one entry: approval state change" },
  "transaction.unapprove": { audit: "one entry: approval state change" },
  "transaction.clear_manual_mark": { audit: "one entry: previous and new mark" },
  "transaction.restore": {
    audit:
      "one entry: the restored field with its previous and new value and the entry it came from; a restore to the current value writes nothing",
  },
  "rule.change": { audit: "one entry: previous and new rule values" },
  "rule.reapply": {
    audit: "one entry per changed row plus one summary entry with an operation id",
  },
  "category.change": {
    audit:
      "one entry: previous and new values (cancel, replacement, rename, re-parent, delete, reactivate)",
  },
  "template.validate": {
    audit:
      "no audit entry (memory only): validation and the sample test of a template write nothing and keep no sample",
  },
  "template.change": { audit: "one entry: previous and new template values" },
  "setting.change": {
    audit: "one entry: previous and new value (both percentages for the extra percentage)",
  },
  "account.create": {
    audit: "one entry: provider, nickname and opening balance of the new account",
  },
  "account.set_opening_balance": { audit: "one entry: previous and new opening balance" },
  "account.change": {
    audit: "one entry: previous and new nickname, and whether the account is in use",
  },
  "backup.download": { audit: "one entry: actor and time of the full-copy download; no data" },
  "backup.run": {
    audit:
      "no audit entry (system action without an actor): the result is recorded in backup_run with times and size only",
  },
  "bulk.operation": {
    audit: "one entry per affected row plus one summary entry with an operation id",
  },
} as const satisfies Record<string, ActionDefinition>;

export type ActionName = keyof typeof ACTIONS;

export const ACTION_NAMES = Object.keys(ACTIONS) as ActionName[];

export function isActionName(value: unknown): value is ActionName {
  return typeof value === "string" && Object.hasOwn(ACTIONS, value);
}
