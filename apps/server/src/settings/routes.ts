import { minorToDecimalString, toMinor, parseAmountText } from "@cflow/domain";
import type { FastifyInstance } from "fastify";
import { actorOf, run, type CommandDeps } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { readAs } from "../db/owner.js";

// Settings and account opening balances (M6-03, FR-SET-01/02/05/06, FR-APR-09 is the later extra-percentage
// slice). Thin HTTP over the command layer: the server validates every value, changes it and audits it in one
// transaction. Amounts travel as plain decimal strings (ADR 0015).

export interface SettingsRouteDeps extends CommandDeps {
  sql: Sql;
}

export const LANGUAGES = ["he", "en"] as const;
export const DIRECTIONS = ["auto", "rtl", "ltr"] as const;
/** 99,999,999.99 in agorot: the account opening balance limit in both signs (TC-AUD-014). */
const MAX_OPENING_MINOR = 9_999_999_999n;

function bad(): Error {
  return Object.assign(new Error("invalid request"), { statusCode: 400 });
}

export async function readSettings(sql: Sql): Promise<{ language: string; direction: string }> {
  const rows = await sql<{ key: string; value: string }[]>`
    SELECT key, value FROM setting WHERE key IN ('ui_language', 'ui_direction')`;
  const at = (key: string, fallback: string) => rows.find((r) => r.key === key)?.value ?? fallback;
  return { language: at("ui_language", "he"), direction: at("ui_direction", "auto") };
}

export function registerSettingsRoutes(app: FastifyInstance, options: SettingsRouteDeps): void {
  const { sql } = options;

  app.get("/api/settings", async (request) => readAs(sql, request, readSettings));

  app.patch<{ Body: { language?: unknown; direction?: unknown } }>(
    "/api/settings",
    { config: { action: "setting.change" } },
    async (request) => {
      const { language, direction } = request.body ?? {};
      const wanted: [string, string][] = [];
      if (language !== undefined) {
        if (!(LANGUAGES as readonly unknown[]).includes(language)) throw bad();
        wanted.push(["ui_language", language as string]);
      }
      if (direction !== undefined) {
        if (!(DIRECTIONS as readonly unknown[]).includes(direction)) throw bad();
        wanted.push(["ui_direction", direction as string]);
      }
      if (wanted.length === 0) throw bad();
      await run(options, actorOf(request), "setting.change", async (tx) => {
        const audit = [];
        for (const [key, value] of wanted) {
          const [old] = await tx<{ value: string }[]>`
            SELECT value FROM setting WHERE key = ${key} FOR UPDATE`;
          await tx`UPDATE setting SET value = ${tx.json(value)} WHERE key = ${key}`;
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

  app.put<{ Params: { id: string }; Body: { openingBalance?: unknown } }>(
    "/api/accounts/:id/opening-balance",
    { config: { action: "account.set_opening_balance" } },
    async (request, reply) => {
      const text = request.body?.openingBalance;
      if (typeof text !== "string") throw bad();
      // Two decimals at most, nothing rounded; the limit applies to both signs.
      const parsed = parseAmountText(text);
      if (!parsed.ok || (parsed.value < 0n ? -parsed.value : parsed.value) > MAX_OPENING_MINOR)
        throw bad();
      const value = parsed.value;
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
