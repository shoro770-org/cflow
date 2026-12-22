import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

export type Sql = postgres.Sql;

export function connect(
  url: string,
  options: { idleSeconds?: number; max?: number; settings?: Record<string, string> } = {},
): Sql {
  // One connection pool per process; money is bigint end to end (ADR 0015), so the driver returns
  // bigint for int8 columns instead of a JavaScript number.
  return postgres(url, {
    onnotice: () => undefined,
    types: { bigint: postgres.BigInt },
    ...(options.idleSeconds === undefined ? {} : { idle_timeout: options.idleSeconds }),
    ...(options.max === undefined ? {} : { max: options.max }),
    ...(options.settings === undefined ? {} : { connection: options.settings }),
  });
}

export function toDrizzle(sql: Sql) {
  return drizzle(sql);
}
