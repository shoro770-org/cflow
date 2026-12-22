import type { Config } from "../config/index.js";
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

function assertPassword(login: { role: string; password: string }): void {
  if (login.password.length < MIN_PASSWORD)
    throw new Error(`The password of ${login.role} needs at least ${MIN_PASSWORD} characters`);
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
    assertPassword(login);
    // A role statement takes no bound parameters; the server quotes both values itself.
    const [statement] = await sql<{ text: string }[]>`
      SELECT format('ALTER ROLE %I LOGIN PASSWORD %L', ${login.role}::text, ${login.password}::text) AS text`;
    await sql.unsafe(statement?.text ?? "");
    enabled.push(login.role);
  }
  return enabled;
}

type Connections = Pick<
  Config,
  "NODE_ENV" | "DATABASE_URL" | "RELEASE_DATABASE_URL" | "BACKUP_DATABASE_URL"
>;

const SECTION = "(runbook section 7)";
const databaseOf = (url: string) => {
  const { hostname, port, pathname } = new URL(url);
  return `${hostname}:${port === "" ? "5432" : port}${pathname}`;
};

/**
 * Checks the connection settings before the release touches anything. The messages name the setting, never its value.
 * Local development may release with one role for everything.
 */
export function checkConnections(config: Connections): void {
  const { DATABASE_URL, RELEASE_DATABASE_URL, BACKUP_DATABASE_URL } = config;
  if (config.NODE_ENV === "development" && RELEASE_DATABASE_URL === undefined) return;
  if (RELEASE_DATABASE_URL === undefined)
    throw new Error(`RELEASE_DATABASE_URL is required ${SECTION}`);
  if (roleLogin(RELEASE_DATABASE_URL) !== undefined)
    throw new Error(`RELEASE_DATABASE_URL must sign in as the owner of the tables ${SECTION}`);
  if (DATABASE_URL === undefined) throw new Error(`DATABASE_URL is required ${SECTION}`);
  for (const [name, url, role] of [
    ["DATABASE_URL", DATABASE_URL, APP_ROLE],
    ["BACKUP_DATABASE_URL", BACKUP_DATABASE_URL, BACKUP_ROLE],
  ] as const) {
    if (url === undefined) continue;
    const login = roleLogin(url);
    if (login?.role !== role) throw new Error(`${name} must sign in as ${role} ${SECTION}`);
    assertPassword(login);
    if (databaseOf(url) !== databaseOf(RELEASE_DATABASE_URL))
      throw new Error(`${name} and RELEASE_DATABASE_URL must name the same database ${SECTION}`);
  }
}

/** Why a role is not limited to the rows that the policies show it; empty when it is. */
async function excessRights(sql: Sql, role: string): Promise<string[]> {
  const [found] = await sql<{ bypass: boolean; member: boolean; owner: boolean }[]>`
    SELECT r.rolsuper OR r.rolbypassrls AS bypass,
      EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member = r.oid) AS member,
      EXISTS (SELECT 1 FROM pg_class c WHERE c.relowner = r.oid) AS owner
    FROM pg_roles r WHERE r.rolname = ${role}`;
  if (found === undefined) return ["it does not exist"];
  return [
    ...(found.bypass ? ["it may bypass row-level security"] : []),
    ...(found.member ? ["it has the rights of another role"] : []),
    ...(found.owner ? ["it owns tables"] : []),
  ];
}

/**
 * The last step of the release, inside its transaction: the roles get their logins, and a role that could see more
 * than it should (for example one that was made in the Neon console) stops the release before anything is saved.
 */
export async function openRoles(
  tx: Sql,
  config: Pick<Config, "DATABASE_URL" | "BACKUP_DATABASE_URL">,
): Promise<void> {
  for (const role of await enableRoleLogins(tx, [
    config.DATABASE_URL,
    config.BACKUP_DATABASE_URL,
  ])) {
    const reasons = await excessRights(tx, role);
    if (reasons.length > 0)
      throw new Error(`The database role ${role} has too many rights: ${reasons.join(", ")}`);
  }
}

/** The start-up check may be skipped only on a developer's own computer, never because NODE_ENV was forgotten. */
export function needsLimitedRole(config: Pick<Config, "NODE_ENV" | "DATABASE_URL">): boolean {
  if (config.DATABASE_URL === undefined) return false;
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(config.DATABASE_URL).hostname);
  return !(config.NODE_ENV === "development" && local);
}

/**
 * Refuses to serve as a role that could see another user's rows (ADR 0023 decision 5), or while a ledger table has
 * its row-level security switched off. Run at start-up, before the server listens.
 */
export async function assertLimitedRole(sql: Sql): Promise<void> {
  const [me] = await sql<{ role: string }[]>`SELECT current_user AS role`;
  const open = await sql<{ name: string }[]>`
    SELECT c.relname AS name FROM pg_class c
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'owner_id' AND NOT a.attisdropped
    WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND NOT c.relrowsecurity
    ORDER BY 1`;
  const reasons = [
    ...(me?.role === APP_ROLE ? [] : ["the setting names another role"]),
    ...(await excessRights(sql, me?.role ?? "")),
    ...open.map((table) => `row-level security is off on ${table.name}`),
  ];
  if (reasons.length > 0)
    throw new Error(
      `DATABASE_URL must sign in as ${APP_ROLE}, limited to the data of one user ${SECTION}: ${reasons.join(", ")}`,
    );
}
