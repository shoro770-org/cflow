import type { Sql } from "../db/client.js";

// The two database roles that have a login (ADR 0023 decision 5). The owner chooses each password once, by
// writing it in the connection setting of that role; the release step sets it in the database, so there is no SQL
// to type by hand. The roles themselves are created by migration 0009.
export const APP_ROLE = "cflow_app";
export const BACKUP_ROLE = "cflow_backup";

const MIN_PASSWORD = 20;

/** The role and password of a connection setting, when it names one of the two roles; otherwise undefined. */
export function roleLogin(url: string | undefined): { role: string; password: string } | undefined {
  if (url === undefined) return undefined;
  const { username, password } = new URL(url);
  const role = decodeURIComponent(username);
  if (role !== APP_ROLE && role !== BACKUP_ROLE) return undefined;
  return { role, password: decodeURIComponent(password) };
}

/** Lets the roles named by the connection settings sign in with the passwords of those settings. */
export async function enableRoleLogins(
  sql: Sql,
  urls: readonly (string | undefined)[],
): Promise<string[]> {
  const enabled: string[] = [];
  for (const url of urls) {
    const login = roleLogin(url);
    if (login === undefined) continue;
    if (login.password.length < MIN_PASSWORD)
      throw new Error(`The password of ${login.role} needs at least ${MIN_PASSWORD} characters`);
    // A role statement takes no bound parameters; the server quotes both values itself.
    const [statement] = await sql<{ text: string }[]>`
      SELECT format('ALTER ROLE %I LOGIN PASSWORD %L', ${login.role}::text, ${login.password}::text) AS text`;
    await sql.unsafe(statement?.text ?? "");
    enabled.push(login.role);
  }
  return enabled;
}

/**
 * Refuses a server role that would skip row-level security (ADR 0023 decision 5): a superuser, a role that may
 * bypass it, or the owner of a protected table. Run at start-up outside local development, before the server listens.
 */
export async function assertLimitedRole(sql: Sql): Promise<void> {
  const [role] = await sql<{ bypass: boolean; owned: number }[]>`
    SELECT r.rolsuper OR r.rolbypassrls AS bypass,
      (SELECT count(*)::int FROM pg_class c
        WHERE c.relrowsecurity AND pg_has_role(current_user, c.relowner, 'USAGE')) AS owned
    FROM pg_roles r WHERE r.rolname = current_user`;
  if (role === undefined || role.bypass || role.owned > 0)
    throw new Error(
      `DATABASE_URL must sign in as ${APP_ROLE}: this role is not limited to the data of one user (runbook section 7)`,
    );
}
