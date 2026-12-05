// These are project identities, never credentials. A production migration must
// not be retargeted by changing an environment variable to a development/Tradon DB.
export const PRODUCTION_DATABASE = "khothiep_prod";
export const PRODUCTION_RUNTIME_ROLE = "khothiep_app";
export const PRODUCTION_MIGRATION_ROLE = "khothiep_migrate";

const parameters = new Set([
  "schema", "sslmode", "sslcert", "sslidentity", "sslpassword", "sslaccept",
  "connection_limit", "pool_timeout", "connect_timeout", "statement_cache_size", "pgbouncer",
]);

export class ProductionDatabaseError extends Error {
  constructor() { super("PRODUCTION_DATABASE_POLICY_REJECTED"); }
}

function loopbackHost(host: string) {
  // HTTP URL parsing also canonicalizes legacy numeric IPv4 spellings.
  const canonical = new URL(`http://${host}/`).hostname.toLowerCase().replace(/\.$/, "");
  return canonical === "localhost" || canonical.endsWith(".localhost") || /^127\./.test(canonical) ||
    ["0.0.0.0", "[::]", "[::1]"].includes(canonical) || /^\[::ffff:7f[0-9a-f]{2}:/.test(canonical);
}

export function directDatabaseUrl(env: NodeJS.ProcessEnv): string {
  if (env.DIRECT_DATABASE_URL && env.DIRECT_URL && env.DIRECT_DATABASE_URL !== env.DIRECT_URL) {
    throw new ProductionDatabaseError();
  }
  return env.DIRECT_DATABASE_URL || env.DIRECT_URL || "";
}

export function validateProductionDatabaseUrl(
  value: string,
  purpose: "runtime" | "migration",
  env: NodeJS.ProcessEnv,
) {
  try {
    const url = new URL(value);
    if (env.DEPLOYMENT_MODE && !["managed", "self-hosted"].includes(env.DEPLOYMENT_MODE)) throw new Error();
    const selfHosted = env.DEPLOYMENT_MODE === "self-hosted";
    const role = purpose === "runtime" ? PRODUCTION_RUNTIME_ROLE : PRODUCTION_MIGRATION_ROLE;
    if (!["postgres:", "postgresql:"].includes(url.protocol) || url.hash || !url.password ||
        decodeURIComponent(url.username) !== role || decodeURIComponent(url.pathname) !== `/${PRODUCTION_DATABASE}` ||
        // Prisma 6's native engine accepts require, not libpq's verify-* modes.
        // Unsupported modes can fall back to prefer; strict must be explicit
        // because its native default accepts invalid certificates.
        url.searchParams.get("sslmode") !== "require" || url.searchParams.get("sslaccept") !== "strict") throw new Error();
    // Do not permit query parameters to override host/user/DB or session role.
    for (const key of url.searchParams.keys()) {
      if (!parameters.has(key) || url.searchParams.getAll(key).length !== 1) throw new Error();
    }
    if (url.searchParams.has("schema") && url.searchParams.get("schema") !== "public") throw new Error();
    if (url.searchParams.has("pgbouncer") && !["true", "false"].includes(url.searchParams.get("pgbouncer")!)) throw new Error();
    if ((selfHosted || purpose === "migration") && url.searchParams.get("pgbouncer") === "true") throw new Error();
    for (const [key, max] of [["connection_limit", 10], ["pool_timeout", 60], ["connect_timeout", 30], ["statement_cache_size", 1000]] as const) {
      const n = url.searchParams.get(key);
      if (n !== null && (!/^\d+$/.test(n) || Number(n) > max || Number(n) < (key === "statement_cache_size" ? 0 : 1))) throw new Error();
    }
    if (selfHosted) {
      // Exact IPv4 loopback + fixed local port: no DNS aliases, URI host overrides,
      // sockets, remote IPs, or alternate clusters hidden behind a hostname.
      if (url.hostname !== "127.0.0.1" || (url.port || "5432") !== "5432" || !url.searchParams.has("connection_limit")) throw new Error();
    } else if (!url.hostname || loopbackHost(url.hostname)) {
      throw new Error();
    }
    return url;
  } catch { throw new ProductionDatabaseError(); }
}

// Laziness keeps next build offline. Validation runs before a delegate, raw SQL,
// $connect or $transaction can reach the real client, without a build-time bypass.
export function guardProductionDatabaseClient<T extends object>(factory: () => T, environment: () => NodeJS.ProcessEnv = () => process.env): T {
  let client: T | undefined;
  return new Proxy({} as T, {
    get(_target, property) {
      const env = environment();
      if (env.NODE_ENV === "production") validateProductionDatabaseUrl(env.DATABASE_URL ?? "", "runtime", env);
      client ??= factory();
      const value = Reflect.get(client, property, client);
      return typeof value === "function" ? value.bind(client) : value;
    },
  });
}

export interface MigrationDatabaseIdentity {
  database: string;
  role: string;
  sessionRole: string;
  databaseOwner: string;
  superuser: boolean;
  createDatabase: boolean;
  createRole: boolean;
  replication: boolean;
  bypassRls: boolean;
  recovery: boolean;
  readOnly: boolean;
  tls: boolean;
  serverAddress: string | null;
  serverPort: number | null;
}

export function assertMigrationDatabaseIdentity(identity: MigrationDatabaseIdentity, env: NodeJS.ProcessEnv = process.env) {
  if (identity.database !== PRODUCTION_DATABASE || identity.role !== PRODUCTION_MIGRATION_ROLE ||
      identity.sessionRole !== PRODUCTION_MIGRATION_ROLE || identity.databaseOwner !== PRODUCTION_MIGRATION_ROLE ||
      identity.superuser !== false || identity.createDatabase !== false || identity.createRole !== false ||
      identity.replication !== false || identity.bypassRls !== false || identity.recovery !== false ||
      identity.readOnly !== false || identity.tls !== true ||
      (env.DEPLOYMENT_MODE === "self-hosted" && (identity.serverAddress !== "127.0.0.1" || identity.serverPort !== 5432))) {
    throw new ProductionDatabaseError();
  }
}
