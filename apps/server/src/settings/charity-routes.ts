import {
  microToDecimalString,
  parseExtraPercent,
  toMicro,
  type CharityMonth,
  type CharityYear,
} from "@cflow/domain";
import type { FastifyInstance } from "fastify";
import { RECONFIRM_MS } from "../auth/sessions.js";
import { actorOf, run, type CommandDeps } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { readAs } from "../db/owner.js";
import { queryCharityMonths, queryCharityYears, readCharitySettings } from "../query/index.js";

// The extra percentage setting (M6-03, FR-MGT-04, FR-CHR-03, FR-APR-09). A preview shows the required charity
// amount of every period before and after the change, from the same SQL aggregates the Charity page uses; the
// change itself is one Action with one audit entry holding both percentages. Money is exact `Micro`, never
// rounded (ADR 0015). Nothing but the setting changes: transactions and donations stay as they are (D-033).

export interface CharitySettingsDeps extends CommandDeps {
  sql: Sql;
}

function bad(): Error {
  return Object.assign(new Error("invalid request"), { statusCode: 400 });
}

/** Hundredths of a percent as plain text: 1000 is "10", 1250 is "12.5", 1234 is "12.34". */
export function hundredthsToPercent(hundredths: bigint): string {
  const whole = hundredths / 100n;
  const fraction = (hundredths % 100n).toString().padStart(2, "0").replace(/0+$/, "");
  return fraction === "" ? whole.toString() : `${whole}.${fraction}`;
}

const parsePercent = (value: unknown): bigint => {
  const parsed = typeof value === "string" ? parseExtraPercent(value) : null;
  if (parsed === null || !parsed.ok) throw bad();
  return parsed.hundredths;
};

interface PreviewRow {
  period: string;
  before: string;
  after: string;
  difference: string;
}

function compare(
  before: (CharityMonth | CharityYear)[],
  after: (CharityMonth | CharityYear)[],
): PreviewRow[] {
  return before.map((month, i) => {
    const next = after[i];
    const required = next?.required ?? month.required;
    return {
      period: "month" in month ? month.month : month.year,
      before: microToDecimalString(month.required),
      after: microToDecimalString(required),
      difference: microToDecimalString(toMicro(required - month.required)),
    };
  });
}

export function registerCharitySettingsRoutes(
  app: FastifyInstance,
  options: CharitySettingsDeps,
): void {
  const { sql, now } = options;

  app.get("/api/settings/extra-percentage", async (request) => {
    const { extraHundredths } = await readAs(sql, request, readCharitySettings);
    return { percent: hundredthsToPercent(extraHundredths) };
  });

  // Read-only: nothing is written and nothing is audited.
  app.get<{ Querystring: { percent?: unknown } }>(
    "/api/settings/extra-percentage/preview",
    async (request) => {
      const wanted = parsePercent(request.query.percent);
      return readAs(sql, request, async (db) => {
        const saved = await readCharitySettings(db);
        const changedSettings = { ...saved, extraHundredths: wanted };
        const [before, after, yearsBefore, yearsAfter] = await Promise.all([
          queryCharityMonths(db, saved),
          queryCharityMonths(db, changedSettings),
          queryCharityYears(db, saved),
          queryCharityYears(db, changedSettings),
        ]);
        return {
          from: hundredthsToPercent(saved.extraHundredths),
          to: hundredthsToPercent(wanted),
          years: compare(yearsBefore, yearsAfter),
          months: compare(before, after),
          closingBefore: microToDecimalString(before.at(-1)?.closing ?? toMicro(0n)),
          closingAfter: microToDecimalString(after.at(-1)?.closing ?? toMicro(0n)),
        };
      });
    },
  );

  // Sensitive action: Google re-confirmation within 15 minutes (ADR 0022). `from` is the percentage the
  // preview was made against; a different saved value means the preview is stale and nothing changes.
  app.put<{ Body: { percent?: unknown; from?: unknown; acknowledged?: unknown } }>(
    "/api/settings/extra-percentage",
    { config: { action: "setting.change" } },
    async (request, reply) => {
      const session = request.session;
      if (session === null) throw bad();
      if (now().getTime() - session.lastSignInAt.getTime() > RECONFIRM_MS)
        return reply
          .status(403)
          .send({ error: { code: "reconfirm_required", correlationId: request.id } });
      if (request.body?.acknowledged !== true) throw bad();
      const wanted = parsePercent(request.body?.percent);
      const from = parsePercent(request.body?.from);
      const changed = await run(options, actorOf(request), "setting.change", async (tx) => {
        const [old] = await tx<{ value: string | number }[]>`
            SELECT value FROM setting WHERE key = 'extra_percentage_hundredths' FOR UPDATE`;
        const before = BigInt(old?.value ?? 1000);
        if (before !== from) return { result: false, audit: [] };
        await tx`UPDATE setting SET value = ${tx.json(Number(wanted))}
                   WHERE key = 'extra_percentage_hundredths'`;
        return {
          result: true,
          audit:
            before === wanted
              ? []
              : [
                  {
                    entityType: "setting",
                    entityId: "extra_percentage_hundredths",
                    changes: [
                      {
                        field: "value",
                        old: hundredthsToPercent(before),
                        new: hundredthsToPercent(wanted),
                      },
                    ],
                  },
                ],
        };
      });
      if (!changed)
        return reply.status(409).send({
          error: {
            code: "stale_preview",
            message: "Saved value changed",
            correlationId: request.id,
          },
        });
      return { percent: hundredthsToPercent(wanted) };
    },
  );
}
