import { directDatabaseUrl, validateProductionDatabaseUrl, assertMigrationDatabaseIdentity } from "../src/lib/production-database-policy.ts";

// Dependencies are injected so tests can prove that rejected targets never
// connect and failed identity checks never invoke a migration.
export async function runProductionMigration({ mode, env, readIdentity, apply }) {
  let url;
  try {
    url = directDatabaseUrl(env);
    validateProductionDatabaseUrl(url, "migration", env);
  } catch { return { directConnectionConfigured: false, applied: false, error: "DATABASE_POLICY" }; }
  // --check is strictly offline: no DB connection, even with approval set.
  if (mode === "--check") return { directConnectionConfigured: true, checkMode: "offline-policy", databaseConnectivityVerified: false, identityVerified: false, applied: false };
  if (mode !== "--apply" || env.PRODUCTION_MIGRATION_APPROVED !== "true") {
    return { directConnectionConfigured: true, applied: false, error: "APPROVAL_REQUIRED" };
  }
  try {
    assertMigrationDatabaseIdentity(await readIdentity(url), env);
  } catch { return { directConnectionConfigured: true, applied: false, error: "DATABASE_IDENTITY" }; }
  try {
    const applied = await apply(url);
    return { directConnectionConfigured: true, identityVerified: true, applied: applied === true,
      ...(applied === true ? {} : { error: "MIGRATION_FAILED" }) };
  } catch { return { directConnectionConfigured: true, identityVerified: true, applied: false, error: "MIGRATION_FAILED" }; }
}
