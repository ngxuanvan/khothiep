import { spawnSync } from "node:child_process";
import { runProductionMigration } from "./production-migration-core.mjs";

// Never put a database password in argv or print Prisma's raw failure output.
async function readIdentity(url) {
  const { PrismaClient } = await import("@prisma/client");
  const client = new PrismaClient({ datasources: { db: { url } }, log: [] });
  try {
    const rows = await client.$queryRaw`
      SELECT current_database()::text AS database, current_user::text AS role, session_user::text AS "sessionRole",
        pg_get_userbyid(d.datdba)::text AS "databaseOwner", r.rolsuper AS superuser,
        r.rolcreatedb AS "createDatabase", r.rolcreaterole AS "createRole",
        r.rolreplication AS replication, r.rolbypassrls AS "bypassRls",
        pg_is_in_recovery() AS recovery, current_setting('transaction_read_only')::boolean AS "readOnly",
        COALESCE((SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid()), false) AS tls,
        host(inet_server_addr()) AS "serverAddress", inet_server_port() AS "serverPort"
      FROM pg_roles r JOIN pg_database d ON d.datname = current_database()
      WHERE r.rolname = current_user`;
    if (rows.length !== 1) throw new Error("DATABASE_IDENTITY");
    return rows[0];
  } finally { await client.$disconnect(); }
}

const result = await runProductionMigration({
  mode: process.argv[2], env: process.env, readIdentity,
  apply(url) {
    const result = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
      env: { ...process.env, DATABASE_URL: url }, encoding: "utf8", stdio: "pipe",
    });
    return result.status === 0;
  },
});
console.log(JSON.stringify({ ...result, rawOutputSuppressed: true }));
process.exitCode = process.argv[2] === "--check" ? (result.directConnectionConfigured ? 0 : 1) : (result.applied ? 0 : 1);
