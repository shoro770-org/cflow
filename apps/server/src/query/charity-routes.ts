import type { FastifyInstance } from "fastify";
import {
  CHARITY_DRILL_FIGURES,
  type CharityDrillFigure,
  type CharityFigures,
  type CharityResponse,
} from "@cflow/contracts";
import type { CharityMonth, CharityYear } from "@cflow/domain";
import type { Sql } from "../db/client.js";
import { readAs } from "../db/owner.js";
import {
  periodBounds,
  queryCharityDrill,
  queryCharityMonths,
  queryCharityYears,
  readCharitySettings,
} from "./charity.js";

// Read-only charity endpoints (M4-03, FR-CHR-04/08/09/10, FR-DASH-07). The figures always cover the whole
// ledger and ignore every dashboard filter; the extra percentage and the opening balance are configuration
// values read from the setting table (editing them is M6-03). Nothing here changes data, so there is no action.

function badRequest(): Error {
  return Object.assign(new Error("invalid request"), { statusCode: 400 });
}

const figures = (m: CharityMonth | CharityYear): CharityFigures => ({
  base: m.base.toString(),
  maaser: m.maaser.toString(),
  extra: m.extra.toString(),
  required: m.required.toString(),
  donated: m.donated.toString(),
  remaining: m.remaining.toString(),
  carriedIn: m.carriedIn.toString(),
  closing: m.closing.toString(),
});

export function registerCharityRoutes(app: FastifyInstance, options: { sql: Sql }): void {
  const { sql } = options;

  // `through` (YYYY-MM) extends the running balance to a month with no rows yet, for example the current one.
  app.get<{ Querystring: { through?: string } }>("/api/charity", async (request) => {
    const { through } = request.query;
    if (
      through !== undefined &&
      (typeof through !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(through))
    ) {
      throw badRequest();
    }
    return readAs(sql, request, async (db) => {
      const settings = await readCharitySettings(db);
      // Never cut the ledger short: the last month reported is the later of `through` and the latest row.
      const [latest] = await db<{ month: string | null }[]>`
      SELECT to_char(max(original_date), 'YYYY-MM') AS month FROM transaction`;
      const last =
        through !== undefined && (latest?.month == null || through > latest.month)
          ? through
          : latest?.month;
      const sqlOptions = {
        extraHundredths: settings.extraHundredths,
        openingBalance: settings.openingBalance,
        ...(last == null ? {} : { throughMonth: last }),
      };
      const [months, years] = await Promise.all([
        queryCharityMonths(db, sqlOptions),
        queryCharityYears(db, sqlOptions),
      ]);
      const body: CharityResponse = {
        extraHundredths: settings.extraHundredths.toString(),
        openingBalanceMinor: settings.openingBalance.toString(),
        months: months.map((m) => ({ month: m.month, ...figures(m) })),
        years: years.map((y) => ({ year: y.year, ...figures(y) })),
      };
      return body;
    });
  });

  // The rows behind one figure of a month (`YYYY-MM`) or a year (`YYYY`), FR-CHR-09.
  app.get<{ Querystring: { period?: string; figure?: string } }>(
    "/api/charity/rows",
    async (request) => {
      const { period, figure } = request.query;
      if (
        typeof period !== "string" ||
        periodBounds(period) === null ||
        !(CHARITY_DRILL_FIGURES as readonly string[]).includes(figure ?? "")
      ) {
        throw badRequest();
      }
      return readAs(sql, request, (db) =>
        queryCharityDrill(db, period, figure as CharityDrillFigure),
      );
    },
  );
}
