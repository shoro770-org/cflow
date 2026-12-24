import { minorToDecimalString, toMinor, parseAmountText } from "@cflow/domain";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { actorOf, run, type CommandDeps } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { readAs } from "../db/owner.js";
import { readIncomeCounts } from "../rules/repository.js";
import {
  lockAccounts,
  nameTaken,
  openAccount,
  readNickname,
  type AccountError,
} from "./accounts.js";

// Settings and account opening balances (M6-03, FR-SET-01/02/05/06, FR-APR-09 is the later extra-percentage
// slice). Thin HTTP over the command layer: the server validates every value, changes it and audits it in one
// transaction. Amounts travel as plain decimal strings (ADR 0015).

export interface SettingsRouteDeps extends CommandDeps {
  sql: Sql;
}

export const LANGUAGES = ["he", "en"] as const;
/** `ask` until the user answers (D-139); only `on` and `off` can be chosen. */
export const CHARITY_CHOICES = ["on", "off"] as const;
export const DIRECTIONS = ["auto", "rtl", "ltr"] as const;
/** 99,999,999.99 in agorot: the account opening balance limit in both signs (TC-AUD-014). */
const MAX_OPENING_MINOR = 9_999_999_999n;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** Why an account is not opened or changed; the screens have a text for each code. */
const REFUSALS: Record<AccountError | "balance_invalid", { status: number; message: string }> = {
  name_invalid: { status: 400, message: "The nickname is empty, too long or not plain text" },
  name_has_number: { status: 400, message: "The nickname looks like a card or account number" },
  name_taken: { status: 409, message: "An account with this nickname already exists" },
  provider_unknown: { status: 400, message: "There is no such provider" },
  too_many_accounts: { status: 409, message: "There are too many accounts" },
  balance_invalid: { status: 400, message: "The balance is not an amount in the allowed range" },
};

function bad(): Error {
  return Object.assign(new Error("invalid request"), { statusCode: 400 });
}

/** Two decimals at most, nothing rounded; the limit applies to both signs. Null when it is not such an amount. */
function openingBalance(value: unknown): bigint | null {
  if (typeof value !== "string") return null;
  const parsed = parseAmountText(value);
  if (!parsed.ok || (parsed.value < 0n ? -parsed.value : parsed.value) > MAX_OPENING_MINOR)
    return null;
  return parsed.value;
}

export async function readSettings(
  sql: Sql,
): Promise<{ language: string; direction: string; charityTracking: string }> {
  const rows = await sql<{ key: string; value: string }[]>`
    SELECT key, value FROM setting WHERE key IN ('ui_language', 'ui_direction', 'charity_tracking')`;
  const at = (key: string, fallback: string) => rows.find((r) => r.key === key)?.value ?? fallback;
  return {
    language: at("ui_language", "he"),
    direction: at("ui_direction", "auto"),
    charityTracking: at("charity_tracking", "ask"),
  };
}

/** What the menu and the ma'aser flag on the screens depend on; the session answer carries it (FR-SET-07). */
export async function readCharityChoice(
  sql: Sql,
): Promise<{ charityTracking: string; incomeCounts: boolean }> {
  const { charityTracking } = await readSettings(sql);
  return { charityTracking, incomeCounts: await readIncomeCounts(sql) };
}

export function registerSettingsRoutes(app: FastifyInstance, options: SettingsRouteDeps): void {
  const { sql } = options;
  const refuse = (request: FastifyRequest, reply: FastifyReply, code: keyof typeof REFUSALS) =>
    reply.status(REFUSALS[code].status).send({
      error: { code, message: REFUSALS[code].message, correlationId: request.id },
    });
  const notFound = (request: FastifyRequest, reply: FastifyReply) =>
    reply.status(404).send({
      error: { code: "not_found", message: "Account not found", correlationId: request.id },
    });

  app.get("/api/settings", async (request) => readAs(sql, request, readSettings));

  app.patch<{ Body: { language?: unknown; direction?: unknown; charityTracking?: unknown } }>(
    "/api/settings",
    { config: { action: "setting.change" } },
    async (request) => {
      const { language, direction, charityTracking } = request.body ?? {};
      const wanted: [string, string][] = [];
      if (language !== undefined) {
        if (!(LANGUAGES as readonly unknown[]).includes(language)) throw bad();
        wanted.push(["ui_language", language as string]);
      }
      if (direction !== undefined) {
        if (!(DIRECTIONS as readonly unknown[]).includes(direction)) throw bad();
        wanted.push(["ui_direction", direction as string]);
      }
      // Switching it hides or shows the charity screens; no transaction, flag or figure changes (D-139).
      if (charityTracking !== undefined) {
        if (!(CHARITY_CHOICES as readonly unknown[]).includes(charityTracking)) throw bad();
        wanted.push(["charity_tracking", charityTracking as string]);
      }
      if (wanted.length === 0) throw bad();
      await run(options, actorOf(request), "setting.change", async (tx) => {
        const audit = [];
        for (const [key, value] of wanted) {
          const [old] = await tx<{ value: string }[]>`
            SELECT value FROM setting WHERE key = ${key} FOR UPDATE`;
          await tx`INSERT INTO setting (key, value) VALUES (${key}, ${tx.json(value)})
                   ON CONFLICT (owner_id, key) DO UPDATE SET value = excluded.value`;
          if (old?.value !== value)
            audit.push({
              entityType: "setting",
              entityId: key,
              changes: [{ field: "value", old: old?.value ?? null, new: value }],
            });
        }
        return { result: null, audit };
      });
      return readAs(sql, request, readSettings);
    },
  );

  app.get("/api/accounts", async (request) => {
    const rows = await readAs(
      sql,
      request,
      (db) => db<
        {
          id: string;
          display_name: string;
          provider_code: string;
          provider_name: string;
          opening_balance_minor: bigint;
          active: boolean;
          changed_at: Date | null;
        }[]
      >`
      SELECT a.id, a.display_name, a.provider_code, p.name_he AS provider_name, a.opening_balance_minor,
             a.active,
             (SELECT max(e.occurred_at) FROM audit_entry e
               WHERE e.entity_type = 'account' AND e.entity_id = a.id::text
                 AND e.action = 'account.set_opening_balance') AS changed_at
      FROM account a JOIN provider p ON p.code = a.provider_code
      ORDER BY lower(a.display_name), a.id`,
    );
    return {
      accounts: rows.map((r) => ({
        id: r.id,
        name: r.display_name,
        providerCode: r.provider_code,
        provider: r.provider_name,
        active: r.active,
        openingBalance: minorToDecimalString(toMinor(BigInt(r.opening_balance_minor))),
        changedAt: r.changed_at?.toISOString() ?? null,
      })),
    };
  });

  // A new account or card before its first import (FR-MGT-07).
  app.post<{ Body: { provider?: unknown; name?: unknown; openingBalance?: unknown } }>(
    "/api/accounts",
    { config: { action: "account.create" } },
    async (request, reply) => {
      const { provider, name: text } = request.body ?? {};
      if (typeof provider !== "string" || typeof text !== "string") throw bad();
      const nickname = readNickname(text);
      if ("error" in nickname) return refuse(request, reply, nickname.error);
      const { name } = nickname;
      const openingMinor = openingBalance(request.body?.openingBalance ?? "0.00");
      if (openingMinor === null) return refuse(request, reply, "balance_invalid");
      type Outcome = { id: string; key: string } | { error: AccountError };
      const outcome = await run<Outcome>(
        options,
        actorOf(request),
        "account.create",
        async (tx) => {
          await lockAccounts(tx);
          const opened = await openAccount(
            tx,
            { provider, name, openingMinor },
            { historyOnly: false },
          );
          return "error" in opened
            ? { result: opened, audit: [] }
            : { result: { id: opened.id, key: opened.key }, audit: [opened.audit] };
        },
      );
      if ("error" in outcome) return refuse(request, reply, outcome.error);
      return reply.status(201).send({ account: { ...outcome, name, provider } });
    },
  );

  // Corrects a mistake without touching a transaction (FR-MGT-07#2): the nickname, and whether the account is in
  // use. A switched-off account takes no new file; its rows and figures stay. The key and the company never change,
  // because the transaction ids hold them, and there is no delete.
  app.patch<{ Params: { id: string }; Body: { name?: unknown; active?: unknown } }>(
    "/api/accounts/:id",
    { config: { action: "account.change" } },
    async (request, reply) => {
      const { id } = request.params;
      const { name: text, active } = request.body ?? {};
      if (text === undefined && active === undefined) throw bad();
      if (active !== undefined && typeof active !== "boolean") throw bad();
      const nickname = text === undefined ? undefined : readNickname(text);
      if (nickname !== undefined && "error" in nickname)
        return refuse(request, reply, nickname.error);
      if (!UUID.test(id)) return notFound(request, reply);
      const outcome = await run<"changed" | "not_found" | "name_taken">(
        options,
        actorOf(request),
        "account.change",
        async (tx) => {
          await lockAccounts(tx);
          const [old] = await tx<{ display_name: string; active: boolean }[]>`
            SELECT display_name, active FROM account WHERE id = ${id} FOR UPDATE`;
          if (old === undefined) return { result: "not_found", audit: [] };
          const next = {
            name: nickname?.name ?? old.display_name,
            active: active ?? old.active,
          };
          if (nickname !== undefined && (await nameTaken(tx, next.name, id)))
            return { result: "name_taken", audit: [] };
          const changes = [
            { field: "display_name", old: old.display_name, new: next.name },
            { field: "active", old: old.active, new: next.active },
          ].filter((change) => change.old !== change.new);
          if (changes.length === 0) return { result: "changed", audit: [] };
          await tx`UPDATE account SET display_name = ${next.name}, active = ${next.active}
                   WHERE id = ${id}`;
          return {
            result: "changed",
            audit: [{ entityType: "account", entityId: id, changes }],
          };
        },
      );
      if (outcome === "not_found") return notFound(request, reply);
      if (outcome === "name_taken") return refuse(request, reply, outcome);
      return { ok: true };
    },
  );

  app.put<{ Params: { id: string }; Body: { openingBalance?: unknown } }>(
    "/api/accounts/:id/opening-balance",
    { config: { action: "account.set_opening_balance" } },
    async (request, reply) => {
      const value = openingBalance(request.body?.openingBalance);
      if (value === null) throw bad();
      if (!UUID.test(request.params.id)) return notFound(request, reply);
      const found = await run(
        options,
        actorOf(request),
        "account.set_opening_balance",
        async (tx) => {
          const [old] = await tx<{ opening_balance_minor: bigint }[]>`
          SELECT opening_balance_minor FROM account WHERE id::text = ${request.params.id} FOR UPDATE`;
          if (old === undefined) return { result: false, audit: [] };
          await tx`UPDATE account SET opening_balance_minor = ${value.toString()}
                 WHERE id::text = ${request.params.id}`;
          const before = BigInt(old.opening_balance_minor);
          return {
            result: true,
            audit:
              before === value
                ? []
                : [
                    {
                      entityType: "account",
                      entityId: request.params.id,
                      changes: [
                        {
                          field: "opening_balance_minor",
                          old: before.toString(),
                          new: value.toString(),
                        },
                      ],
                    },
                  ],
          };
        },
      );
      if (!found) return notFound(request, reply);
      return { ok: true };
    },
  );
}
