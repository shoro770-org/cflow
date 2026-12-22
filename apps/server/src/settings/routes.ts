import { minorToDecimalString, toMinor, parseAmountText } from "@cflow/domain";
import type { FastifyInstance } from "fastify";
import { actorOf, run, type CommandDeps } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { lockOwned, readAs } from "../db/owner.js";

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

/** The longest nickname of an account or card. */
const MAX_NAME = 60;
/** Six digits or more in a row, also with spaces or dashes between them: a card or account number, not a nickname. */
const LONG_NUMBER = /\d(?:[\s-]?\d){5}/;

function bad(): Error {
  return Object.assign(new Error("invalid request"), { statusCode: 400 });
}

/** Two decimals at most, nothing rounded; the limit applies to both signs. */
function openingBalance(value: unknown): bigint {
  if (typeof value !== "string") throw bad();
  const parsed = parseAmountText(value);
  if (!parsed.ok || (parsed.value < 0n ? -parsed.value : parsed.value) > MAX_OPENING_MINOR)
    throw bad();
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

export function registerSettingsRoutes(app: FastifyInstance, options: SettingsRouteDeps): void {
  const { sql } = options;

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

  // A new account or card before its first import (FR-MGT-07). The key is part of every transaction id (ADR 0013),
  // so the server makes it from the provider and a counter; it never holds a number of the real account.
  app.post<{ Body: { provider?: unknown; name?: unknown; openingBalance?: unknown } }>(
    "/api/accounts",
    { config: { action: "account.create" } },
    async (request, reply) => {
      const { provider, name: text } = request.body ?? {};
      if (typeof provider !== "string" || typeof text !== "string") throw bad();
      const name = text.trim().replace(/\s+/g, " ");
      if (name === "" || name.length > MAX_NAME || /\p{C}/u.test(name)) throw bad();
      const opening = openingBalance(request.body?.openingBalance ?? "0.00");
      const refuse = (status: number, code: string, message: string) =>
        reply.status(status).send({ error: { code, message, correlationId: request.id } });
      if (LONG_NUMBER.test(name))
        return refuse(400, "name_has_number", "The nickname looks like a card or account number");
      type Outcome =
        "provider" | "name" | { id: string; key: string; name: string; provider: string };
      const outcome = await run<Outcome>(
        options,
        actorOf(request),
        "account.create",
        async (tx) => {
          await lockOwned(tx, "account:create");
          const [known] = await tx<{ code: string }[]>`
          SELECT code FROM provider WHERE code = ${provider} AND NOT history_only`;
          if (known === undefined) return { result: "provider", audit: [] };
          const present = await tx<{ key: string; display_name: string }[]>`
          SELECT key, display_name FROM account`;
          if (present.some((a) => a.display_name.toLowerCase() === name.toLowerCase()))
            return { result: "name", audit: [] };
          const keys = new Set(present.map((a) => a.key));
          let number = 1;
          while (keys.has(`${provider}-${number}`)) number += 1;
          const key = `${provider}-${number}`;
          const [created] = await tx<{ id: string }[]>`
          INSERT INTO account (key, provider_code, display_name, opening_balance_minor)
          VALUES (${key}, ${provider}, ${name}, ${opening.toString()}) RETURNING id`;
          const id = created?.id ?? "";
          return {
            result: { id, key, name, provider },
            audit: [
              {
                entityType: "account",
                entityId: id,
                changes: [
                  { field: "provider_code", old: null, new: provider },
                  { field: "display_name", old: null, new: name },
                  { field: "opening_balance_minor", old: null, new: opening.toString() },
                ],
              },
            ],
          };
        },
      );
      if (outcome === "provider") throw bad();
      if (outcome === "name")
        return refuse(409, "name_taken", "An account with this nickname already exists");
      return reply.status(201).send({ account: outcome });
    },
  );

  app.put<{ Params: { id: string }; Body: { openingBalance?: unknown } }>(
    "/api/accounts/:id/opening-balance",
    { config: { action: "account.set_opening_balance" } },
    async (request, reply) => {
      const value = openingBalance(request.body?.openingBalance);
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
      if (!found)
        return reply.status(404).send({
          error: { code: "not_found", message: "Account not found", correlationId: request.id },
        });
      return { ok: true };
    },
  );
}
